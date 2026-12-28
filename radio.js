export function radio(){
  const box=document.createElement('section')
  box.innerHTML=`
<style>
#deck{position:fixed;z-index:1;left:70.6%;top:87%;width:14.6%;height:10%;border:0;background:transparent;padding:0}
#deck span{position:absolute;left:30.5%;width:37.5%;height:27%;top:40%;overflow:hidden;background:#120a05e0;border:0;display:flex;align-items:center;color:#e79b49;text-shadow:0 0 2px #a84c00;font:bold min(.68vw,1.45vh) monospace}
#deck em{white-space:pre;font-style:normal;text-transform:uppercase;display:block}
@keyframes tapeRoll{to{transform:translateX(-50%)}}
#tape{position:fixed;right:4%;bottom:21%;padding:14px;width:min(330px,92vw);background:#100f0feb;border:1px solid #ffc08b55;border-radius:12px;max-height:60vh;overflow:auto;font-size:14px}
#tape button{padding:7px 10px}
#tape [data-radio][aria-pressed=true]{color:#ffb254;border-color:#bd874c}
#stations{width:100%;margin-top:12px;padding:8px;color:#ffb254}
#fm{position:fixed;left:71.1%;top:89%;width:2.9%;height:6%;z-index:3;padding:0;border:0;background:transparent;color:#ffb254;font:bold min(.82vw,1.8vh) monospace;text-shadow:0 1px 3px #000}
#fm:hover,#fm:focus-visible{outline:1px solid #ffb254;border-radius:50%}
#tape output{display:block;color:#ffb254;font:14px monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:12px 0}
#tape label{margin-top:10px;display:flex;align-items:center;gap:8px}
#tape input{accent-color:#ffa953;flex:1}
#hint{width:42vw;margin-right:27vw;text-align:center;line-height:1.55}
@media(pointer:coarse){#deck{top:86%}#deck span{top:42%}}

#dial{position:fixed;left:82.25%;top:89.1%;width:2.9%;height:6%;z-index:3;cursor:ns-resize;touch-action:none;padding:0;border:0;background:transparent}
#dial i{display:block;position:absolute;inset:10%;border-radius:50%}
#dial i:after{content:"";position:absolute;top:3%;left:47%;width:7%;height:23%;background:#ffab4a;box-shadow:0 0 4px #e68e30}
#dial span{display:none;position:absolute;bottom:115%;left:-55%;background:#120c07e6;color:#ffad42;font:bold 13px monospace;padding:6px;white-space:nowrap;border-radius:4px}
#dial:hover span,#dial:focus span,#dial:active span{display:block}

</style>
<button id="fm" title="Магнитола · ваши треки" aria-label="Магнитола · ваши треки"></button>
<button id="dial" aria-label="Громкость" title="Потяните вверх или вниз либо вращайте колесо мыши"><i></i><span></span></button>
<button id="deck" title="О · Магнитола" aria-label="Открыть магнитолу"><span><em> O · RADIO</em></span></button>
<div id="tape" hidden>
<button data-open>Выбрать треки</button><input type="file" accept="audio/*,.mp3,.ogg,.flac,.wav,.m4a" multiple hidden>
<button style="float:right" data-close aria-label="Закрыть">✕</button>
<output aria-live="polite">Музыка с компьютера</output>
<button data-back aria-label="Назад">◀◀</button>
<button data-play>Слушать</button>
<button data-next aria-label="Вперёд">▶▶</button>
<label>Громкость <input type="range" min="0" max="100" value="55"></label>
</div>`
  document.querySelector('footer').before(box)
  const q=s=>box.querySelector(s),tape=q('#tape'),deck=q('#deck'),file=q('[type=file]'),label=q('output'),play=q('[data-play]'),ticker=q('em')
  const hint=document.querySelector('#hint')
  if(hint&&!hint.textContent.includes("Радио"))hint.append('　O · Музыка')
  const dash=document.querySelector('#dash')
  const fm=q('#fm'),dial=q('#dial')
  function sync(){
    const hide = dash.hidden
    deck.hidden=hide;dial.hidden=hide;fm.hidden=hide
  }
  for(const el of [dash])new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['hidden']})
  new MutationObserver(sync).observe(box,{childList:true})
  sync()
  function toggle(){
    tape.hidden=!tape.hidden
    document.activeElement?.blur()
  }
  deck.onclick=q('[data-close]').onclick=toggle
  const audio=new Audio()
  const spatial=audio
  let muted=true, listener, context, lastAngle, lastView
  function connect(ctx,output){
    const source=ctx.createMediaElementSource(spatial)
    const mix=ctx.createGain()
    mix.connect(output)
    const input=ctx.createGain()
    const stereo=ctx.createChannelSplitter(2)
    input.channelCount=2
    input.channelCountMode='explicit'
    source.connect(input).connect(stereo)
    context=ctx
    listener=ctx.listener
    for(const [index,side] of [-1,1].entries()){
      const panel=ctx.createBiquadFilter()
      panel.type='peaking'
      panel.frequency.value=side<0?142:151
      panel.Q.value=1.35
      panel.gain.value=1.8
      const door=ctx.createPanner()
      door.panningModel='equalpower'
      door.distanceModel='inverse'
      door.refDistance=.85
      door.rolloffFactor=.42
      door.setPosition(side*.78,.54,-.74)
      stereo.connect(panel,index)
      panel.connect(door)
      door.connect(mix)
      const reflection=ctx.createDelay(.04)
      reflection.delayTime.value=side<0?.009:.013
      const damp=ctx.createBiquadFilter()
      damp.frequency.value=3200
      const level=ctx.createGain()
      level.gain.value=.12
      panel.connect(reflection).connect(damp).connect(level).connect(mix)
    }
  }
  function orient(angle,third){
    if(!listener||(angle===lastAngle&&third===lastView))return
    lastAngle=angle
    lastView=third
    const sin=Math.sin(angle),cos=Math.cos(angle)
    const x=third?-6.3*sin:-.32,y=third?2.65:1.26,z=third?6.3*cos:0
    if(listener.forwardX){
      const time=context.currentTime
      listener.forwardX.setTargetAtTime(sin,time,.025)
      listener.forwardZ.setTargetAtTime(-cos,time,.025)
      listener.positionX.setTargetAtTime(x,time,.035)
      listener.positionY.setTargetAtTime(y,time,.035)
      listener.positionZ.setTargetAtTime(z,time,.035)
    }else{
      listener.setOrientation(sin,0,-cos,0,1,0)
      listener.setPosition(x,y,z)
    }
  }
  audio.muted=true
  audio.volume=.55
  const volume=q('[type=range]')
  let origin
  function setVol(v){
    volume.value=Math.round(v);audio.volume=+volume.value/100
    dial.querySelector('i').style.transform='rotate('+(+volume.value*2.7-135)+'deg)'
    dial.querySelector('span').textContent='VOL '+volume.value+'%'
  }
  setVol(55)
  dial.onwheel=e=>{e.preventDefault();setVol(+volume.value-5*Math.sign(e.deltaY))}
  dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);origin=e.clientY+Number(volume.value)}
  dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))setVol(origin-e.clientY)}
  dial.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.stopPropagation();e.preventDefault();setVol(+volume.value+(/Up|Right/.test(e.key)?5:-5))}}
  volume.oninput=()=>setVol(+volume.value)
  volume.onchange=()=>volume.blur()
  let list=[],index=0,url=''
  function display(text){
    const line=text+'   •   '
    ticker.textContent=line+line
    ticker.style.animation='tapeRoll '+Math.max(4,line.length*.3)+'s linear infinite'
    ticker.style.animationPlayState='running'
  }
  fm.onclick=()=>{if(tape.hidden)toggle()}
  function start(){
    const current=url
    audio.play().catch(e=>{
      if(url===current && e.name!=='AbortError')label.textContent='Не удалось открыть этот трек'
    })
  }
  function load(n){
    if(!list.length){file.click();return}
    index=(n+list.length)%list.length
    if(url)URL.revokeObjectURL(url)
    const f=list[index],name=f.name.replace(/\.[^.]+$/,'')
    audio.src=url=URL.createObjectURL(f)
    label.textContent=(index+1)+' / '+list.length+'  '+name
    display(name)
    start()
  }
  function pause(){
    if(!list.length)file.click()
    else if(audio.paused)start()
    else audio.pause()
  }
  audio.onplay=()=>{play.textContent='Пауза';ticker.style.animationPlayState='running'}
  audio.onpause=()=>{play.textContent='Слушать';ticker.style.animationPlayState='paused'}
  audio.onerror=()=>{if(audio.hasAttribute('src'))label.textContent='Не удалось открыть этот трек'}
  q('[data-open]').onclick=()=>file.click()
  file.onchange=()=>{if(file.files.length){list=Array.from(file.files);file.value='';load(0)}}
  function skip(step){
    load(index+step)
  }
  q('[data-next]').onclick=()=>skip(1)
  q('[data-back]').onclick=()=>skip(-1)
  audio.onended=()=>load(index+1)
  play.onclick=pause
  for(const button of [deck,fm,dial])button.addEventListener('click',()=>button.blur())
  box.addEventListener('click',e=>{if(e.target instanceof HTMLButtonElement)e.target.blur()})
  addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input:not([type=range]),textarea'))return
    if(e.code==='KeyO'||(e.code==='Escape'&&!tape.hidden))toggle()
    if(e.code==='KeyK')pause()
    if(e.code==='BracketRight')skip(1)
    if(e.code==='BracketLeft')skip(-1)
  })
  return {connect,orient,mute(value){audio.muted=value}}
}
