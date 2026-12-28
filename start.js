export function startMenu(touch,resetInput,third){
  const $=id=>document.getElementById(id),body=document.body
  const panel=$('start'),bar=$('layoutBar')
  const ui={open:false,paused:()=>ui.open&&started}
  let started=false,editing=false
  const tabs=[...panel.querySelectorAll('[data-tab]')]
  function tab(name){
    for(const b of tabs){
      const on=b.dataset.tab===name
      b.setAttribute('aria-pressed',on)
      $(b.dataset.tab).hidden=!on
    }
    panel.querySelector('.pages').scrollTop=0
  }
  for(const b of tabs)b.onclick=()=>tab(b.dataset.tab)
  const moved=[]
  function insert(el,parent){
    const mark=document.createComment(el.id)
    el.before(mark)
    moved.push({el,mark,parent})
  }
  function field(page,title){
    const label=document.createElement('label')
    label.textContent=title
    $(page).append(label)
    return label
  }
  for(const [id,title] of [['mode','Вождение'],['surface','Покрытие'],['weather','Погода'],['air','Ветер'],['look','Цвет'],['toy','На панели']]){
    insert($(id),field(id==='toy'?'inside':'ride',title))
  }
  let hideHUD=false
  const screen=document.createElement('button')
  screen.id='screenMode'
  const syncScreen=()=>screen.textContent=document.fullscreenElement||document.webkitFullscreenElement?'Полный экран':'Обычный'
  screen.onclick=()=> $('full').click()
  document.addEventListener('fullscreenchange',syncScreen)
  document.addEventListener('webkitfullscreenchange',syncScreen)
  field('inside','Экран').append(screen)
  const hud=document.createElement('button')
  function syncHUD(){hud.textContent=hideHUD?'Скрыт':'Виден'}
  hud.onclick=()=>{hideHUD=!hideHUD;syncHUD()}
  field('ride','Интерфейс').append(hud)
  const refresh=[syncScreen,syncHUD]
  for(const [page,id,title,value] of [
    ['ride','transmission','Коробка',()=>$('transmission').getAttribute('aria-pressed')==='true'?'Механика':'Автомат'],
    ['inside','cam','Камера',()=>third()?'От третьего лица':'Из салона'],
    ['inside','beam','Свет',()=>$('beam').getAttribute('aria-pressed')==='true'?'Дальний':'Ближний'],
    ['inside','autoWipe','Автодворники',()=>$('autoWipe').getAttribute('aria-pressed')==='true'?'Включены':'Выключены'],
    ['inside','heatPhone','Печка',()=>$('heatPhone').textContent.split('·')[1].trim()]
  ]){
    const btn=document.createElement('button')
    const update=()=>btn.textContent=value()
    btn.onclick=()=>{$(id).click();update()}
    field(page,title).append(btn);refresh.push(update)
  }
  for(const id of ['levels','tape'])insert($(id),$('audioPane'))
  const settings=document.createElement('button')
  settings.id='settings'
  settings.textContent='Настройки'
  document.querySelector('header').append(settings)
  const controls=['wheel','hand','brake','gas'].map($)
  function key(){return 'winter.controls.v1.'+(innerWidth>innerHeight?'wide':'tall')}
  function saved(){try{return JSON.parse(localStorage.getItem(key()))||{}}catch{return {}}}
  let layout=saved(),draft=null,drag=null
  function place(){
    const area=$('touch').getBoundingClientRect()
    for(const el of controls){
      const coords=(draft||layout)[el.id]
      if(!coords){el.style.removeProperty('position');el.style.removeProperty('left');el.style.removeProperty('top');el.style.removeProperty('bottom');continue}
      const w=el.offsetWidth,h=el.offsetHeight
      const x=area.left+coords[0]*Math.max(0,area.width-w)
      const y=54+coords[1]*Math.max(0,area.bottom-54-h)
      Object.assign(el.style,{position:'fixed',left:x+'px',top:y+'px',bottom:'auto'})
    }
  }
  function edit(on){
    editing=on
    drag=null
    draft=on?{...layout}:null
    body.classList.toggle('editing',on)
    panel.hidden=on;bar.hidden=!on
    touch.clear();place()
  }
  $('arrange').onclick=()=>edit(true)
  $('defaults').onclick=()=>{draft={};place()}
  $('cancelEdit').onclick=()=>edit(false)
  $('saveEdit').onclick=()=>{
    layout=draft
    try{localStorage.setItem(key(),JSON.stringify(layout))}catch{}
    edit(false)
  }
  const clamp=x=>Math.max(0,Math.min(1,x))
  for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    $('touch').addEventListener(event,e=>{
      if(!editing)return
      e.stopPropagation()
      const el=e.target.closest('#wheel,[data-action]')
      if(!el)return
      if(event==='pointerdown'&&!drag){
        const b=el.getBoundingClientRect()
        drag={id:e.pointerId,x:e.clientX-b.left,y:e.clientY-b.top,el,old:draft[el.id]}
        el.setPointerCapture(e.pointerId)
      }
      if(!drag||drag.id!==e.pointerId)return
      if(event==='pointermove'){
        const a=$('touch').getBoundingClientRect()
        draft[el.id]=[clamp((e.clientX-drag.x-a.left)/(a.width-el.offsetWidth)),clamp((e.clientY-drag.y-54)/(a.bottom-54-el.offsetHeight))]
        place()
      }else if(event!=='pointerdown'){
        const b=el.getBoundingClientRect()
        if(controls.some(other=>{
          if(other===el)return false
          const c=other.getBoundingClientRect()
          return b.left<c.right&&b.right>c.left&&b.top<c.bottom&&b.bottom>c.top
        }))draft[el.id]=drag.old
        drag=null;place()
      }
    },true)
  }
  let orientation=key()
  addEventListener('resize',()=>{
    if(key()!==orientation){
      orientation=key();layout=saved()
      if(editing)draft={...layout}
      drag=null
    }
    place()
  })
  function open(){
    if(ui.open)return
    touch.clear();resetInput()
    hideHUD=body.classList.contains('clean')
    body.classList.remove('menu','clean')
    body.classList.add('setup')
    ui.open=true;panel.hidden=false
    for(const {el,parent} of moved){parent.append(el);el.hidden=false}
    refresh.forEach(f=>f())
    tab('ride')
    $('go').textContent=started?'Продолжить　→':'Начать заезд　→'
    document.dispatchEvent(new Event('setupchange'))
  }
  function close(){
    for(const {el,mark} of moved){
      mark.after(el)
      if(el.id==='levels'||el.id==='tape')el.hidden=true
    }
    panel.hidden=true;body.classList.remove('setup')
    ui.open=false;started=true
    resetInput();touch.clear();place()
    if(hideHUD)touch.toggleUI()
    document.activeElement?.blur()
    document.dispatchEvent(new Event('setupchange'))
  }
  $('go').onclick=close
  settings.onclick=open
  document.addEventListener('keydown',e=>{
    if(!ui.open)return
    e.stopPropagation()
    if(e.code==='Escape'){
      if(editing)edit(false)
      else if(started)close()
    }
  },true)
  open()
  return ui
}