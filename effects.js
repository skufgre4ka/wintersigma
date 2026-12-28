// Filtered air, sheared snow and grains of ice. All loops come from local
// noise, with a crossfade at the seam. No fetch, timers or audio worklets.
export function effects(ctx,destination){
  const sr=ctx.sampleRate;
  let seed=812034;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  function band(hz,spread){
    const decay=Math.exp(-Math.PI*spread/sr);
    const a=2*decay*Math.cos(2*Math.PI*hz/sr),b=decay*decay;
    let x=0,y=0;
    return v=>{
      const z=v+a*x-b*y;
      const out=z-y;
      y=x;x=z;
      return out*Math.sqrt(1-b);
    };
  }
  function buffer(seconds,sample,loop=true){
    const n=Math.round(seconds*sr),overlap=loop?Math.round(.1*sr):0;
    const buf=ctx.createBuffer(1,n,sr),pcm=buf.getChannelData(0);
    for(let i=0;i<n;i++)pcm[i]=sample(i/sr);
    for(let i=0;i<overlap;i++){
      const a=i/overlap*Math.PI*.5;
      pcm[i]=pcm[i]*Math.sin(a)+sample((n+i)/sr)*Math.cos(a);
    }
    let energy=0;
    for(let i=0;i<n;i++)energy+=pcm[i]*pcm[i];
    const amp=.16/Math.sqrt(energy/n);
    for(let i=0;i<n;i++)pcm[i]=Math.tanh(pcm[i]*amp);
    return buf;
  }
  function voice(buf,position){
    const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=buf;src.loop=true;
    gain.gain.value=0;pan.pan.value=position;
    src.connect(gain).connect(pan).connect(destination);
    src.start();
    return {gain:gain.gain,rate:src.playbackRate,pan:pan.pan};
  }

  const rumble=band(88,78),air=band(260,200),edge=band(760,350);
  const wind=voice(buffer(4.79,t=>{
    const v=noise();
    const gust=.8+.18*Math.sin(t*5.25)+.12*Math.sin(t*11.83);
    return gust*(rumble(v)+.55*air(v)+.16*edge(v));
  }),0);

  const tread=band(150,133),pack=band(423,282),ice=band(1360,800),chip=band(3350,960);
  let impact=0;
  const release=Math.exp(-1/(sr*.005));
  const crunch=voice(buffer(3.88,()=>{
    const v=noise();
    impact*=release;
    if(noise()>1-245/sr)impact+=.18+.82*noise()**2;
    return .52*tread(v)+(.13+impact)*(.93*pack(v)+.72*ice(v)+.33*chip(v));
  }),.035);

  const spray=band(890,780),hiss=band(2370,1880),scrape=band(365,225);
  const skid=voice(buffer(2.94,t=>{
    const v=noise();
    return (.9+.07*Math.sin(49*t)+.06*Math.sin(13*t))*
      (scrape(v)+.82*spray(v)+.55*hiss(v)+.09*v);
  }),0);

  const rubber=band(285,115),wet=band(940,380),bristle=band(2040,1020);
  const blade=voice(buffer(1.71,()=>{
    const v=noise();
    return rubber(v)+.61*wet(v)+.38*bristle(v);
  }),0);
  const knock=band(172,88),tick=band(1150,480);
  const pivot=buffer(.106,t=>{
    const v=noise();
    return knock(v)*Math.exp(-t*54)+tick(v)*.48*Math.exp(-t*142);
  },false);
  function click(level,rate){
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=pivot;src.playbackRate.value=rate;g.gain.value=level;
    src.connect(g).connect(destination);
    src.start();
  }

  // A car going by: tires hissing on snow over the beat of its engine. The
  // pitch falls as it passes. A van is lower.
  const roar=band(210,190),hum=band(620,420),hush=band(1900,1500);
  const rush=buffer(3.31,t=>{
    const v=noise(),beat=Math.sin(2*Math.PI*78*t);
    return .8*roar(v)+.75*hum(v)+.3*hush(v)+(.05*beat+.03*Math.sin(2*Math.PI*156*t+beat));
  });
  const passers=[0,1,2,3].map(()=>voice(rush,0));

  let previous=1;
  return (s,input,dt,third,phase=1,snow=0)=>{
    const t=ctx.currentTime;
    const speed=Math.min(1,Math.abs(s.v)/38);
    const rolling=Math.min(1,Math.abs(s.v)/3);
    const breeze=Math.min(1,Math.abs(s.wind||0)/1.65);
    const slide=Math.min(1,Math.abs(Math.sin(s.slip))*Math.abs(s.v)/8+(input.hand ? .36 : 0));
    const level=third ? 1.27 : 1.10;
    const smooth=(param,value,tau=.055)=>param.setTargetAtTime(value,t,tau);
    smooth(wind.rate,.67+.31*speed+.19*breeze,.19);
    smooth(wind.gain,level*(.025+.15*breeze+.095*speed),.17);
    smooth(wind.pan,-.34*(s.wind||0),.24);
    smooth(crunch.rate,.44+.86*speed);
    smooth(crunch.gain,level*rolling*(.119+.135*Math.sqrt(speed)+.032*snow));
    smooth(skid.rate,.67+.37*speed+.2*slide);
    smooth(skid.gain,level*rolling*slide*(.295+.108*speed),.039);
    smooth(skid.pan,-.26*Math.sin(s.slip));

    passers.forEach((passer,n)=>{
      const {near=0,across=0,closing=0,pace=0,deep}=s.passing?.[n]??{};
      smooth(passer.gain,(third?1.25:.95)*.62*near*Math.min(1,.15+pace/15),.035);
      smooth(passer.rate,(deep?.8:1)*(.8+.02*pace)*343/(343-Math.max(-60,Math.min(60,closing*1.3))),.04);
      smooth(passer.pan,Math.max(-.85,Math.min(.85,across)),.04);
    });

    const pass=phase<1?Math.abs(Math.sin(phase*Math.PI*2)):0;
    const inside=third ? .29 : 1.39;
    smooth(blade.gain,inside*(.19+.075*snow)*Math.sqrt(pass),.017);
    smooth(blade.rate,(phase<.5 ? .71 : .6)+pass*.47,.019);
    smooth(blade.pan,.22*Math.cos(phase*Math.PI*2),.027);
    if(phase<previous)click(.092*inside,.86);
    if(previous<.5&&phase>=.5)click(.113*inside,1.08);
    if(previous<1&&phase>=1)click(.13*inside,.82);
    previous=phase;
  };
}

