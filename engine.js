// A four-stroke inline four. Each repeat spans 30 complete 720-degree cycles,
// with small variations in combustion timing and pressure between cylinders.
export function engine(ctx,destination){
  const sr=ctx.sampleRate;
  let seed=2107;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  function amp(to,value=1){
    const g=ctx.createGain();g.gain.value=value;g.connect(to);return g;
  }
  function filter(to,type,freq,q){
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
    f.connect(to);return f;
  }
  function loop(n){
    const src=ctx.createBufferSource();
    src.buffer=ctx.createBuffer(1,n,sr);src.loop=true;
    return src;
  }
  const master=amp(destination,0);
  // A geared starter, slowing slightly at each compression stroke.
  const crankGain=amp(destination,0)
  const starter=loop(sr)
  const winding=starter.buffer.getChannelData(0)
  for(let j=0;j<winding.length;j++){
    const t=2*Math.PI*j/sr,load=Math.sin(6*t)
    const angle=34*t+.72*load
    winding[j]=(.78+.18*load)*(.42*Math.sin(angle)+.23*Math.sin(2*angle)+.25*Math.sin(12*angle)+.16*noise())
  }
  starter.connect(filter(crankGain,'lowpass',1600,-2))
  starter.start()

  const clip=ctx.createWaveShaper();
  clip.curve=Float32Array.from({length:4097},(_,i)=>Math.tanh((i/2048-1)*4.5));
  clip.connect(master);
  const cabin=filter(amp(clip,.4),'lowpass',1600,-2);
  const mix=filter(cabin,'highpass',34,-3);
  const exhaust=amp(mix,.36),intake=amp(mix,.15),metal=amp(mix,.1);
  const muffler=filter(exhaust,'lowpass',660,-2);
  const horn=filter(intake,'bandpass',540,1.08);
  const chain=filter(metal,'bandpass',1850,.95);
  // User supplied VAZ-2107 recording adds the real engine's rough timbre;
  // procedural layers below keep throttle and RPM response immediate.
  const reference=filter(amp(cabin,0),'lowpass',1250,-1.2);
  const pulse=loop(2*sr),valves=loop(2*sr),gate=loop(2*sr),air=loop(3*sr);
  const p=pulse.buffer.getChannelData(0),v=valves.buffer.getChannelData(0);
  const g=gate.buffer.getChannelData(0),h=air.buffer.getChannelData(0);
  const firing=[1,.94,1.025,.97],offset=[0,.011,-.008,.005];
  const times=Array.from({length:121},(_,i)=>i+offset[i%4]+(i&&i<120?noise()*.014:0));

  const gains=times.map((_,i)=>firing[i%4]*(1+.072*noise()));
  for(let j=0,k=0;j<p.length;j++){
    const t=j*60/sr;
    while(t>=times[k+1])k++;
    const a=(t-times[k])/(times[k+1]-times[k]);
    // Rapid exhaust blowdown followed by a negative pressure wave.
    const pressure=gains[k];
    p[j]=pressure*(6.4*Math.exp(-10*a)*Math.sin(7*a)-1.12*Math.exp(-4*a)*Math.sin(4*a)
      +.22*Math.exp(-16*a)*Math.sin(55*a));
    const b=(a+.28)%1;
    v[j]=(noise()*.8+.28*Math.sin(b*168))*Math.exp(-34*b)
      +noise()*.72*Math.exp(-50*((a+.65)%1));
    g[j]=.12+.92*pressure*Math.exp(-4*b);
  }
  for(let j=0;j<h.length;j++)h[j]=noise();
  pulse.connect(muffler);
  // Fixed-frequency resonances stay put as the firing rate rises.
  pulse.connect(filter(amp(exhaust,.66),'bandpass',113,1.45));
  pulse.connect(filter(amp(exhaust,.44),'bandpass',247,2.1));
  pulse.connect(amp(horn,.65));
  valves.connect(chain);
  const turbulent=amp(horn,0);
  gate.connect(turbulent.gain);air.connect(turbulent);
  turbulent.connect(filter(amp(exhaust,.8),'bandpass',325,.76));
  const start=ctx.currentTime;
  for(const src of [pulse,valves,gate,air]){
    src.playbackRate.value=src===air?1:.5;
    src.start(start);
  }
  let referenceSource;
  fetch(new URL('./assets/vaz2107-engine.m4a',import.meta.url))
    .then(r=>{if(!r.ok)throw Error('engine reference unavailable');return r.arrayBuffer()})
    .then(data=>ctx.decodeAudioData(data))
    .then(buffer=>{
      if(ctx.state==='closed')return;
      const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;
      if(buffer.duration>1){src.loopStart=.15;src.loopEnd=buffer.duration-.15}
      src.connect(reference);src.start();referenceSource=src;
    })
    .catch(()=>{});
  let throttle=0
  return (s,input,dt,third)=>{
    throttle+=(input.gas-throttle)*(-Math.expm1(-dt*13))
    const clutch=s.shift??0, rpm=s.rpm??890
    const load=throttle*(1-.94*clutch)
    const now=ctx.currentTime;
    const smooth=(param,val,t=.03)=>param.setTargetAtTime(val,now,t);
    const rate=rpm/1800;
    const running=!s.ignition||s.ignition==='running'
    const open=third?1:s.windowOpen??0
    smooth(crankGain.gain,s.starter ? .23 : 0,.018)
    smooth(starter.playbackRate,.82+.21*Math.min(1,s.starter||0),.05)
    smooth(master.gain,running?(.19+.115*load+.038*Math.min(1,rpm/5500))*(1-.18*clutch):0,.032);
    for(const src of [pulse,valves,gate])smooth(src.playbackRate,rate,.019);
    smooth(exhaust.gain,(.31+.138*load)*(1-.32*clutch)*(third?1.09:1));
    smooth(intake.gain,.14+.39*load);
    smooth(metal.gain,.16+.09*rate);
    smooth(muffler.frequency,450+load*520+100*rate);
    smooth(horn.frequency,410+155*load+30*rate);
    smooth(cabin.frequency,1250+load*700+open*3000,.09);
    smooth(reference.gain,(.13+.13*load)*(1-.28*clutch),.07);
    if(referenceSource)smooth(referenceSource.playbackRate,Math.max(.7,Math.min(2.15,Math.pow(rpm/1500,.52))),.055);
  };
}


