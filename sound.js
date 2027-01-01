import {engine} from './engine.js?v=65'
import {effects} from './effects.js?v=5'

export function mix(ctx,out){
  const limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-7;limit.knee.value=5;limit.ratio.value=12
  limit.attack.value=.004;limit.release.value=.13
  const master=ctx.createGain(),motor=ctx.createGain(),road=ctx.createGain()
  motor.connect(limit);road.connect(limit);limit.connect(master);master.connect(out)
  const rev=engine(ctx,motor),fx=effects(ctx,road)
  let horn
  function signal(level){
    if(level&&!horn){
      horn=ctx.createGain();horn.gain.value=0;horn.connect(road)
      const tones=[405,508].map(f=>{
        const osc=ctx.createOscillator()
        osc.type='triangle';osc.frequency.value=f;osc.connect(horn);osc.start()
        return osc
      })
      horn.tones=tones
    }
    if(!horn)return
    horn.gain.setTargetAtTime(level*.12,ctx.currentTime,.035)
    if(!level){
      for(const osc of horn.tones)osc.stop(ctx.currentTime+.18)
      horn=null
    }
  }
  return {master,motor,road,update(s,input,dt,third,phase,snow){
    signal(s.horn||0)
    rev(s,input,dt,third)
    fx(s,input,dt,third,phase,snow)
  }}
}

export function sound(radio){
  const btn=document.getElementById('sound'),menu=document.getElementById('levels')
  const sliders=[...menu.querySelectorAll('input')],mute=document.getElementById('quiet')
  let ctx,bus,muted=new URLSearchParams(location.search).has('silent')
  function save(){
    try{localStorage.setItem('winter.mix.v2',JSON.stringify([muted,...sliders.map(el=>el.value)]))}catch{}
  }
  try{
    const prefs=JSON.parse(localStorage.getItem('winter.mix.v2'))
    if(Array.isArray(prefs)&&prefs.length===3){
      sliders.forEach((el,i)=>el.value=prefs[i+1])
    }
  }catch{}
  function apply(){
    radio.mute(muted)
    btn.textContent=muted?'Звук выкл.':'Звук'
    mute.textContent=muted?'M · Включить':'M · Выключить'
    for(const el of sliders){
      el.nextElementSibling.textContent=el.value+'%'
      if(bus)bus[el.name].gain.setTargetAtTime(el.value/100,ctx.currentTime,.025)
    }
    if(bus){
      const gain=bus.master.gain
      gain.cancelScheduledValues(ctx.currentTime)
      if(muted||document.hidden||document.body.classList.contains("setup"))gain.value=0
      else gain.setTargetAtTime(1,ctx.currentTime,.035)
    }
  }
  function unlock(){
    if(muted)return
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      ctx=new Audio({latencyHint:'interactive'})
      bus=mix(ctx,ctx.destination)
      radio.connect(ctx,bus.master)
      bus.master.gain.value=0
      apply()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  for(const type of ['pointerdown','keydown','touchend'])addEventListener(type,unlock,true)
  document.addEventListener('visibilitychange',apply)
  document.addEventListener('setupchange',apply)
  for(const el of sliders){
    el.oninput=()=>{apply();save()}
    el.onchange=()=>el.blur()
  }
  btn.onclick=()=>{menu.hidden=!menu.hidden;btn.blur()}
  addEventListener('pointerdown',e=>{if(!menu.closest("#start")&&e.target!==btn&&!menu.contains(e.target))menu.hidden=true})
  mute.onclick=()=>{muted=!muted;if(!muted)unlock();apply();save();mute.blur()}
  addEventListener('keydown',e=>{
    if(e.code==='Escape')menu.hidden=true
    if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=='INPUT')mute.click()
  })
  apply()
  return (s,input,dt,third,phase,snow,viewAngle)=>{
    bus?.update(s,input,dt,third,phase,snow)
    radio.orient(viewAngle,third)
  }
}
