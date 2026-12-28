import {engine} from './engine.js'
import {effects} from './effects.js'

export function mix(ctx,out){
  const limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-7;limit.knee.value=5;limit.ratio.value=12
  limit.attack.value=.004;limit.release.value=.13
  const master=ctx.createGain(),motor=ctx.createGain(),road=ctx.createGain()
  motor.connect(limit);road.connect(limit);limit.connect(master);master.connect(out)
  const rev=engine(ctx,motor),fx=effects(ctx,road)
  return {master,motor,road,update(s,input,dt,third,phase,snow){
    rev(s,input,dt,third)
    fx(s,input,dt,third,phase,snow)
  }}
}

export function sound(){
  const btn=document.getElementById('sound'),menu=document.getElementById('levels')
  const sliders=[...menu.querySelectorAll('input')],mute=document.getElementById('quiet')
  let ctx,bus,muted=false
  function save(){
    try{localStorage.setItem('winter.mix',JSON.stringify([muted,...sliders.map(el=>el.value)]))}catch{}
  }
  try{
    const prefs=JSON.parse(localStorage.getItem('winter.mix'))
    if(Array.isArray(prefs)&&prefs.length===3){
      muted=!!prefs[0];sliders.forEach((el,i)=>el.value=prefs[i+1])
    }
  }catch{}
  function apply(){
    btn.textContent=muted?'Звук выкл.':'Звук'
    mute.textContent=muted?'M · Включить':'M · Выключить'
    for(const el of sliders){
      el.nextElementSibling.textContent=el.value+'%'
      if(bus)bus[el.name].gain.setTargetAtTime(el.value/100,ctx.currentTime,.025)
    }
    if(bus)bus.master.gain.setTargetAtTime(muted||document.hidden?0:1,ctx.currentTime,.035)
  }
  function unlock(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      ctx=new Audio({latencyHint:'interactive'})
      bus=mix(ctx,ctx.destination)
      bus.master.gain.value=0
      apply()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  for(const type of ['pointerdown','keydown','touchend'])addEventListener(type,unlock,true)
  document.addEventListener('visibilitychange',apply)
  for(const el of sliders){
    el.oninput=()=>{apply();save()}
    el.onchange=()=>el.blur()
  }
  btn.onclick=()=>{menu.hidden=!menu.hidden;btn.blur()}
  addEventListener('pointerdown',e=>{if(e.target!==btn&&!menu.contains(e.target))menu.hidden=true})
  mute.onclick=()=>{muted=!muted;apply();save();mute.blur()}
  addEventListener('keydown',e=>{
    if(e.code==='Escape')menu.hidden=true
    if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target.tagName!=='INPUT')mute.click()
  })
  apply()
  return (...args)=>bus?.update(...args)
}
