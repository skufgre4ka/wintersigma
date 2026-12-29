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
  // Outside sounds reach the driver through the closed windows. Keep local
  // switches, the heater and the dashboard on the cabin side of this filter.
  const windows=ctx.createBiquadFilter()
  windows.type='lowpass';windows.frequency.value=1850;windows.Q.value=-2
  windows.connect(destination)
  function voice(buf,position,out=windows){
    const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=buf;src.loop=true;
    gain.gain.value=0;pan.pan.value=position;
    src.connect(gain).connect(pan).connect(out);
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

  // A crash: the thump of the body, folding metal and falling glass.
  const deep=band(68,30),boom=band(140,90),fold=band(430,260),clank=band(1240,170),ring=band(3900,260),shard=band(6100,420);
  const thump=buffer(.5,t=>{
    const v=noise();
    return (1.5*deep(v)+boom(v))*Math.exp(-t*13)+.25*fold(v)*Math.exp(-t*26);
  },false);
  let bend=0;
  const crumple=buffer(.8,t=>{
    const v=noise();
    bend*=1-1/(sr*.012);
    if(noise()>1-90/sr)bend+=.4+noise()**2;
    return (fold(v)+.55*clank(v))*(.25*Math.exp(-t*9)+bend*Math.exp(-t*5));
  },false);
  let ping=0;
  const glass=buffer(1.1,t=>{
    const v=noise();
    ping*=1-1/(sr*.006);
    if(noise()>1-110/sr)ping+=noise()**2;
    return (ring(v)+.8*shard(v))*(ping*Math.exp(-t*3.4)+.5*Math.exp(-t*30));
  },false);
  const grind=voice(buffer(1.37,t=>{
    const v=noise();
    return (fold(v)+.8*clank(v)+.2*ring(v))*(.8+.3*Math.sin(61*t)+.2*Math.sin(143*t));
  }),0);
  function once(buf,level,rate,across,delay=0){
    const src=ctx.createBufferSource(),g=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=buf;src.playbackRate.value=rate;g.gain.value=level;pan.pan.value=across;
    src.connect(g).connect(pan).connect(destination);src.start(ctx.currentTime+delay);
  }

  const fanMotor=band(138,19),duct=band(468,260),vent=band(1810,900)
  const heater=voice(buffer(2.27,()=>{
    const v=noise()
    return .69*fanMotor(v)+duct(v)+.23*vent(v)
  }),.19,destination)
  // Soft spray on slush and a higher, more continuous rasp on ice.
  const splash=band(580,450),foam=band(1790,1120),glide=band(2560,620)
  const puddle=voice(buffer(1.95,t=>{
    const v=noise()
    return (.74+.17*Math.sin(13*t)+.18*Math.sin(31*t))*(splash(v)+.62*foam(v))
  }),-.08)
  const runner=voice(buffer(1.64,()=>{
    const v=noise()
    return .6*glide(v)+.18*v
  }),.11)
  const dash=band(620,130),clip=band(1620,190),spring=band(232,73)
  const rattle=buffer(.134,t=>{
    const v=noise(),bounce=t<.028?1:.76
    return bounce*(dash(v)+.51*clip(v))*Math.exp(-95*(t<.028?t:t-.028))
  },false)
  const creak=buffer(.23,t=>{
    const v=noise()
    return spring(v)*Math.sin(t*67)*Math.exp(-t*14)
  },false)
  const grit=buffer(.065,t=>foam(noise())*Math.exp(-100*t),false)
  const crush=band(190,130),sift=band(1210,1040)
  const bank=buffer(.67,t=>{
    const v=noise(),brittle=.48+.52*Math.sin(120*t+Math.sin(310*t))
    return crush(v)*Math.exp(-t*12)+.73*sift(v)*brittle*Math.exp(-t*6)
  },false)
  const regulator=voice(buffer(1,t=>Math.sin(2*Math.PI*114*t+.21*Math.sin(2*Math.PI*9*t))+.55*noise()),-.78,destination)
  let ignition,previous=1,heat,gear,beam,cooldown=0,sprayDelay=0,settling=0
  return (s,input,dt,third,phase=1,snow=0)=>{
    const t=ctx.currentTime;
    const speed=Math.min(1,Math.abs(s.v)/38);
    const rolling=Math.min(1,Math.abs(s.v)/3);
    const breeze=Math.min(1,Math.abs(s.wind||0)/1.65);
    const slide=Math.min(1,Math.abs(Math.sin(s.slip))*Math.abs(s.v)/8+(input.hand ? .36 : 0));
    const level=third ? 1.27 : 1.10;
    const smooth=(param,value,tau=.055)=>param.setTargetAtTime(value,t,tau);
    const iceRoad=input.cover==='ice',slush=input.cover==='slush'
    const cabin=third?0:1,fan=s.ignition==='off'?0:input.heat??1
    const open=cabin*(s.windowOpen??0)
    if(s.ignition!==ignition){
      if(s.starter||ignition!==undefined)click(s.starter ? .25 : .14,s.starter ? .73 : 1.04)
      ignition=s.ignition
    }
    if(s.bankHit){
      const {strength,side}=s.bankHit
      once(bank,.035+.75*strength,1.12-.33*strength,.76*side)
      if(strength>.26)once(thump,.32*strength,.64,.5*side)
    }
    smooth(regulator.gain,s.windowMoving ? .088*cabin : 0,.028)
    smooth(windows.frequency,third?10200:1850+speed*350+open*7500,.11)
    smooth(heater.rate,fan===2?1.26:.83,.26)
    smooth(heater.gain,cabin*[0,.044,.094][fan],.23)
    smooth(puddle.gain,slush?level*rolling*(.08+.25*speed):0,.12)
    smooth(puddle.rate,.67+.62*speed)
    smooth(runner.gain,iceRoad?level*rolling*(.052+.11*speed+.09*slide):0)
    smooth(runner.rate,.65+.63*speed)
    if(cabin&&beam!==undefined){
      if(input.highBeam!==beam){click(.18,1.43);once(rattle,.064,1.3,-.38,.037)}
      if(fan!==heat)click(.125,1.14)
      if(gear!==s.gear)once(pivot,s.manual?.27:.115,.61,.41)
    }
    heat=fan;beam=input.highBeam;gear=s.gear
    const motion=s.ride
    const flex=motion?Math.abs(motion.verticalSpeed)+.37*Math.abs(motion.rollSpeed):0
    cooldown-=dt;sprayDelay-=dt;settling=Math.max(0,settling-dt)
    for(const hit of s.impacts??[])if(hit.own&&hit.force>.13){
      settling=Math.max(settling,hit.force*1.35)
      once(creak,.22*hit.force,.8,hit.across,.18)
    }
    if(cabin&&cooldown<=0&&(settling>.1||flex>.105)){
      const strain=Math.min(1,flex*2.7+settling*.5)
      once(rattle,.14*strain,.84+.18*noise(),noise()*.54)
      if(flex>.15)once(creak,.095*strain,.96+.23*noise(),-.28,.024)
      cooldown=.16+.18*(noise()+1)
    }
    if(sprayDelay<=0&&rolling>.1&&!iceRoad){
      const intensity=(slush?.65:.12)+speed*.35+slide*.28
      once(grit,.084*intensity*rolling,.83+.27*noise(),noise()>0 ? .72 : -.72)
      sprayDelay=(.13+.095*noise())/intensity
    }
    smooth(wind.rate,.67+.31*speed+.19*breeze,.19);
    smooth(wind.gain,level*(.025+.15*breeze+.095*speed+open*(.06+.35*speed+.11*breeze)),.17);
    smooth(wind.pan,Math.max(-1,-.34*(s.wind||0)-.5*open),.24);
    smooth(crunch.rate,.44+.86*speed);
    smooth(crunch.gain,level*rolling*(.119+.135*Math.sqrt(speed)+.032*snow)*(iceRoad?.28:slush?.56:1));
    smooth(skid.rate,.67+.37*speed+.2*slide);
    smooth(skid.gain,level*rolling*slide*(.295+.108*speed)*(iceRoad?.64:1),.039);
    smooth(skid.pan,-.26*Math.sin(s.slip));

    passers.forEach((passer,n)=>{
      const {near=0,across=0,closing=0,pace=0,deep}=s.passing?.[n]??{};
      smooth(passer.gain,(third?1.25:.95)*.62*near*Math.min(1,.15+pace/15),.035);
      smooth(passer.rate,(deep?.8:1)*(.8+.02*pace)*343/(343-Math.max(-60,Math.min(60,closing*1.3))),.04);
      smooth(passer.pan,Math.max(-.85,Math.min(.85,across)),.04);
    });

    for(const {force,across,own} of s.impacts??[]){
      const loud=(own?1:.4)*(third?.85:1),pitch=.9+.2*Math.random();
      once(thump,loud*(.38+.75*force),pitch*(1.15-.35*force),across*.5);
      if(force>.1)once(crumple,loud*.8*force,pitch,across);
      if(force>.32)once(glass,loud*.6*force,pitch,across);
    }
    const scrub=Math.min(1,(s.scrape||0)/14);
    smooth(grind.gain,1.15*Math.sqrt(scrub),scrub?.012:.05);
    smooth(grind.rate,.6+.6*scrub);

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

