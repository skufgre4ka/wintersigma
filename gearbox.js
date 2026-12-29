// Five-speed, synchronized H gate. Vehicle speed is unsigned; the caller applies the direction of reverse.
export function gearbox(){
  const ratios=[0,3.67,2.1,1.36,1,.82], ratio=g=>g===-1?3.53:ratios[g]
  const shaft=v=>v*60*3.9/1.82
  const label=g=>g===-1?'R':g===0?'N':String(g)
  const slots=[1,3,5,2,4,-1],clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
  const position=g=>g===0?[0,0]:[slots.indexOf(g)%3-1,slots.indexOf(g)<3?-1:1]
  const menu=document.createElement('button'),holder=document.createElement('div')
  menu.id='transmission';menu.title='G · Автомат или механика'
  document.querySelector('header').append(menu)
  document.querySelector('footer').append(holder)
  holder.innerHTML=`
<style>
#stick{position:fixed;right:2%;bottom:13.6%;width:clamp(148px,min(16vw,30vh),224px);border:1px solid #d5bd9754;border-radius:20px;box-shadow:0 6px 23px #0009,inset 0 1px #fff2;background:radial-gradient(ellipse at 32% 3%,#34302bfa,#141416f7 65%,#0a0a0be8);padding:6px 9px 9px;font:600 12px system-ui;user-select:none;touch-action:none;z-index:2}
#stick output{color:#ffb260;display:block;text-align:center;min-height:1.35em;font-size:clamp(10px,1vw,12px);white-space:nowrap}
#gate{position:relative;aspect-ratio:1.24;cursor:grab;touch-action:none;outline:none}
#gate:focus-visible{outline:1px solid #ffbc65}
#gate svg{width:100%;height:100%;pointer-events:none;position:absolute;inset:0}
#gate strong,#knob{position:absolute;transform:translate(-50%,-50%);pointer-events:none;display:grid;place-items:center}
#gate strong{width:18%;aspect-ratio:1;color:#ede2d3;text-shadow:0 1px 3px #000;font-size:clamp(12px,1.1vw,16px);background:#100f10;border-radius:50%;border:1px solid #81786a75}
#gate strong[data-g="-1"]{color:#ff956b}
#knob{width:27%;aspect-ratio:1;border-radius:50%;box-shadow:1px 6px 9px #000b,inset 0 1px 2px #c09976,inset -2px -5px 8px #000;border:1px solid #090806;background:radial-gradient(ellipse at 34% 19%,#a38c73 1%,#594b40 10%,#2d2726 26%,#131212 61%,#030302 90%);transition:filter .1s}
#knob span{font:600 clamp(13px,1.3vw,20px) system-ui;color:#ffbc74;text-shadow:0 0 6px #f6650b;width:68%;aspect-ratio:1;display:grid;place-items:center;background:linear-gradient(145deg,#463f38,#12100f 54%);border-radius:50%;border:1px solid #a68e6a}
#gate.drag{cursor:grabbing}#gate.drag #knob{transition:none}
@media(pointer:coarse){#stick{bottom:19%;width:clamp(135px,31vh,185px)}}
@media(max-height:460px){#stick{bottom:20%;width:128px;padding:4px}#stick output{font-size:9px}}
</style>
<div id="stick" hidden><div id="gate" role="group" aria-label="Рычаг КПП. Перетащите через нейтраль к передаче.">
<svg viewBox="0 0 200 160" aria-hidden="true"><defs><path id="rails" fill="none" stroke-linecap="round" d="M37 29V131 M100 29V131 M163 29V131 M37 80H163"/></defs>
<use href="#rails" stroke="#65605a" stroke-width="16" transform="translate(0 1)"/>
<use href="#rails" stroke="#070708" stroke-width="14"/><use href="#rails" stroke="#3b3631" stroke-width="2"/></svg>
<div id="knob"><span></span></div></div><output></output></div>`
  const stick=holder.querySelector('#stick'),gate=holder.querySelector('#gate'),knob=holder.querySelector('#knob'),hint=holder.querySelector('output')
  function place(el,x,y){el.style.left=50+31.5*x+'%';el.style.top=50+32*y+'%'}
  for(const g of slots){
    const tag=document.createElement('strong');tag.dataset.g=g;tag.textContent=label(g)
    place(tag,...position(g));gate.insertBefore(tag,knob)
  }
  let rolling=1,manual=false,gear=1,shift=0,lock=0,throttle=0,elapsed=0,speed=0,rpm=890,drag=null,warning=0
  function message(text){hint.textContent=text;warning=1.6}
  function show(){
    menu.textContent=manual?'G · МКПП':'G · Авто'
    menu.setAttribute('aria-pressed',String(manual))
    stick.hidden=!manual
    place(knob,...position(gear));knob.firstChild.textContent=label(gear)
  }
  function stopDrag(){
    drag=null;gate.classList.remove('drag');show()
  }
  function select(g){
    if(g && rolling!==Math.sign(g)&&speed>.25){message('Сначала остановитесь');return}
    if(g!==gear){gear=g;shift=.21;lock=.44;warning=0}
  }
  menu.onclick=()=>{
    menu.blur()
    if(rolling<0&&speed>.25){message('Сначала остановитесь');return}
    manual=!manual
    if(!manual){
      gear=1;while(gear<5&&shaft(speed)*ratio(gear)>5300)gear++
    }else if(speed<.25)gear=0
    shift=.16;lock=.3;warning=0;stopDrag()
  }
  addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='INPUT')return
    if(e.code==='KeyG')menu.click()
    if(e.code==='Escape'&&drag)stopDrag()
  })
  function coords(e){
    const r=gate.getBoundingClientRect()
    return [clamp(((e.clientX-r.left)/r.width-.5)/.315,-1,1),clamp(((e.clientY-r.top)/r.height-.5)/.32,-1,1)]
  }
  gate.onpointerdown=e=>{
    if(drag||e.button!==0)return
    e.preventDefault()
    const [x,y]=coords(e),[a,b]=position(gear)
    if(Math.abs(x-a)>.62||Math.abs(y-b)>.68){message('Тяните за рукоять');return}
    gate.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:a,y:b,col:a,neutral:gear===0,g:gear,dx:x-a,dy:y-b}
    gate.classList.add('drag');warning=0
  }
  gate.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    let [x,y]=coords(e)
    x=clamp(x-drag.dx,-1,1);y=clamp(y-drag.dy,-1,1)
    // The lever must leave its current slot before moving across the gate.
    // A fast diagonal drag can skip the neutral row between pointer events.
    if(!drag.neutral&&(Math.abs(y)<.39||drag.y*y<=0||Math.abs(x-drag.col)>.65))drag.neutral=true
    if(drag.neutral){
      drag.col=Math.round(x)
      if(Math.abs(y)<.57||Math.abs(x-drag.col)>.32)y=0
      else drag.neutral=false
    }
    if(!drag.neutral)x=drag.col
    drag.x=x;drag.y=y
    drag.g=Math.abs(y)<.53?0:slots[drag.col+1+(y>0?3:0)]
    place(knob,x,y);knob.firstChild.textContent=label(drag.g)
  }
  gate.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return
    gate.onpointermove(e);select(drag.g);stopDrag()
  }
  gate.onlostpointercapture=gate.onpointercancel=stopDrag
  addEventListener('blur',stopDrag)
  // One step along R N 1 2 3 4 5 from the keyboard or a gamepad.
  function sequential(step){
    if(!manual||drag)return
    select(clamp(gear+step,-1,5));show()
  }
  show()
  const transmit=(s,input,dt,third)=>{
    // A direction request first brakes the rolling car, even in neutral.
    if(!manual){
      let reverse=s.direction===-1
      if(!reverse && gear<0)gear=1
      const request=reverse?input.gas:input.brake
      s.reverseHold=request && !input.hand && s.v<.08
        ? (s.reverseHold||0)+dt : 0
      if(s.reverseHold>.32){
        reverse=!reverse;s.reverseHold=0;s.v=0
        gear=reverse?-1:1;shift=.15;lock=.3
      }
      if(reverse)[input.gas,input.brake]=[input.brake,input.gas]
      if(reverse)gear=-1
    }
    const sign=gear<0?-1:gear>0?1:(s.direction||1)
    if(sign!==(s.direction||1)){
      s.v=s.slip=s.slipRate=s.courseRate=0
      throttle=0
    }
    rolling=s.direction=sign
    const prior=speed;speed=s.v
    elapsed+=dt;warning=Math.max(0,warning-dt)
    throttle+=(input.gas-throttle)*(-Math.expm1(-dt*13))
    const spin=throttle*Math.min(1,Math.abs(s.slip)*1.8)
    lock=Math.max(0,lock-dt);shift=Math.max(0,shift-dt)
    if(!manual && gear>0){
      const coupled=shaft(speed)*ratio(gear)
      if(Math.abs(speed-prior)>7||speed<.5){
        gear=1;while(gear<5&&shaft(speed)*ratio(gear)>5500)gear++
        lock=shift=0
      }else if(!lock){
        const up=gear<5&&coupled>3500+throttle*2180
        const down=gear>1&&coupled<1450+throttle*620
        if(up||down){gear+=up?1:-1;shift=up?.26:.15;lock=.44}
      }
    }
    const free=!gear||!!drag
    const clutch=drag?1:Math.min(1,shift/.16)
    const load=throttle*(1-.94*clutch)
    const idle=890+24*Math.sin(elapsed*8.3)+17*Math.sin(elapsed*17.2)
    const coupled=shaft(speed)*ratio(gear)
    const target=free?idle+load*5530:Math.min(6650,Math.max(idle+load*1100,coupled*(1+.13*spin)+spin*540+shaft(s.freeSpin||0)*ratio(gear)))
    rpm+=(target-rpm)*(-Math.expm1(-dt*(free?5:shift?10:14)))
    s.gear=gear;s.rpm=rpm;s.shift=clutch;s.manual=manual;s.shiftingHand=manual&&(!!drag||shift>0)
    const torque=gear<0?.65:[0,1.08,1,.96,.91,.86][gear]
    const bog=gear>1?clamp((coupled-320)/1570,.12,1):1
    const limit=clamp((6500-coupled)/480,0,1)*(gear===-1?clamp((9-speed)/2,0,1):1)
    input.drive=free?0:torque*bog*limit*(1-clutch)
    // Keep the selected gear and slow the car progressively above the rev limit.
    const excess=clamp((coupled-6000)/1800,0,1)
    input.engineBrake=manual&&gear>0&&!free ? 3*excess*(1-clutch) : 0
    if(manual&&!warning){
      const text=drag?'Отпустите на '+label(drag.g):!gear?'Рычаг или X · Z':rpm>5450&&gear>0&&gear<5?'↑ Выше · '+(gear+1):gear>1&&rpm<1670?'↓ Ниже · '+(gear-1):'Автосцепление'
      if(hint.textContent!==text)hint.textContent=text
    }
  }
  transmit.sequential=sequential
  return transmit
}
