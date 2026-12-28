export function radio(){
  const box=document.createElement('section')
  box.innerHTML=`
<style>
#deck{position:fixed;z-index:1;left:70.6%;top:87%;width:14.6%;height:10%;border:0;background:transparent;padding:0}
#deck span{position:absolute;left:24%;width:52%;height:38%;top:32%;overflow:hidden;background:#190e05eb;border:1px solid #633911;display:flex;align-items:center;color:#ffad42;text-shadow:0 0 4px #f86a00;font:bold min(.82vw,1.8vh) monospace}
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
<button id="fm" title="Магнитола · ваши треки" aria-label="Магнитола · ваши треки">FM</button>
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
  const dash=document.querySelector('#dash'),panel=document.querySelector('#panel')
  const fm=q('#fm'),dial=q('#dial')
  function sync(){
    const hide = dash.hidden
    deck.hidden=hide;dial.hidden=hide;fm.hidden=hide
    if(panel&&!panel.hidden)tape.hidden=true
  }
  for(const el of [dash,panel].filter(Boolean))new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['hidden']})
  new MutationObserver(sync).observe(box,{childList:true})
  sync()
  function toggle(){
    if(tape.hidden&&panel)panel.hidden=true
    tape.hidden=!tape.hidden
    document.activeElement?.blur()
  }
  deck.onclick=q('[data-close]').onclick=toggle
  const audio=new Audio()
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
}
