export function mobile(){
  const $=id=>document.getElementById(id)
  const body=document.body,root=document.documentElement
  const wheel=$('wheel'),pedals=[...document.querySelectorAll('#pedals button')]
  $('tracks').onclick=()=>$('deck').click()
  const active=new Map()
  let owner=null,angle=0,previous=null,handTap=false
  function rotate(value){
    angle=Math.max(-120,Math.min(120,value))
    wheel.style.transform='rotate('+angle+'deg)'
    wheel.setAttribute('aria-valuenow',Math.round(angle/1.2))
  }
  function polar(e){
    const b=wheel.getBoundingClientRect()
    const dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
    return Math.hypot(dx,dy)<12?null:Math.atan2(dy,dx)
  }
  wheel.onpointerdown=e=>{
    if(owner!==null)return
    owner=e.pointerId
    wheel.setPointerCapture(owner)
    wheel.classList.add('active')
    previous=polar(e)
  }
  wheel.onpointermove=e=>{
    if(e.pointerId!==owner)return
    const a=polar(e)
    if(a!==null&&previous!==null){
      const diff=a-previous
      rotate(angle+Math.atan2(Math.sin(diff),Math.cos(diff))*180/Math.PI)
    }
    previous=a
  }
  function center(){
    owner=previous=null
    wheel.classList.remove('active')
    rotate(0)
  }
  wheel.onpointerup=wheel.onpointercancel=wheel.onlostpointercapture=e=>{
    if(e.pointerId===owner)center()
  }
  for(const pedal of pedals){
    pedal.onpointerdown=e=>{
      pedal.setPointerCapture(e.pointerId)
      active.set(e.pointerId,pedal)
      pedal.classList.add('active')
      if(pedal.id==='hand')handTap=true
    }
    pedal.onpointerup=pedal.onpointercancel=pedal.onlostpointercapture=e=>{
      active.delete(e.pointerId)
      if(![...active.values()].includes(pedal))pedal.classList.remove('active')
      if(e.type==='pointercancel')handTap=false
    }
  }
  function clear(){
    center();active.clear();handTap=false
    for(const p of pedals)p.classList.remove('active')
  }
  addEventListener('blur',clear)
  addEventListener('orientationchange',clear)
  addEventListener('pagehide',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  $('touch').oncontextmenu=e=>e.preventDefault()
  $('touch').ondblclick=e=>e.preventDefault()
  function menu(show){
    body.classList.toggle('menu',show)
    $('menuToggle').setAttribute('aria-expanded',show)
  }
  $('menuToggle').onclick=()=>menu(!body.classList.contains('menu'))
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('header,#viewTools'))menu(false)
  })
  document.querySelector('header').addEventListener('click',e=>{
    if(e.target.closest('button')&&e.target.id!=='heatPhone')menu(false)
  })
  function toggleUI(){
    menu(false)
    const hide=body.classList.toggle('clean')
    $('minimal').setAttribute('aria-pressed',hide)
    $('minimal').setAttribute('aria-label',hide?'Вернуть интерфейс':'Скрыть интерфейс')
    for(const id of ['levels','tape'])$(id).hidden=true
  }
  $('minimal').onclick=toggleUI
  const full=$('full')
  function sync(){
    const on=!!(document.fullscreenElement||document.webkitFullscreenElement)
    full.setAttribute('aria-pressed',on)
    full.setAttribute('aria-label',on?'Выйти из полного экрана':'На весь экран')
  }
  document.addEventListener('fullscreenchange',sync)
  document.addEventListener('webkitfullscreenchange',sync)
  full.onclick=async()=>{
    menu(false)
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)
        await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
      else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
    }catch{
      if(body.classList.contains('setup')){
        const label=$('screenMode')
        label.textContent='Недоступен'
      }else if(!body.classList.contains('clean'))toggleUI()
    }
  }
  return {clear,toggleUI,apply(input){
    if(owner!==null){input.steer=angle/120;input.analog=true}
    for(const p of active.values())input[p.dataset.action]=1
    if(handTap){input.hand=1;handTap=false}
  }}
}
