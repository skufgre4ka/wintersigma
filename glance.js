// The view follows a touch drag, Q/E or the right stick. Preserve the existing
// hit targets for the heater, gearbox, radio, pedals and menus.
export function glance(cabin,enabled){
  let drag=null,yaw=0,pitch=0,opening=0,target=0
  const release=()=>{drag=null}
  // A tap on the driver’s door glass also works on touch screens.
  function tap(e){
    if(!enabled()||drag?.id!==e.pointerId||Math.hypot(drag.h,drag.v)>.035)return
    const box=cabin.getBoundingClientRect()
    const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height
    if(x<.145&&y>.21&&y<.49)target=1-target
  }
  addEventListener('pointerup',tap)
  addEventListener('pointerdown',e=>{
    if(!enabled()||e.button!==0||drag||e.target.closest('button,input,select,a,header,footer,#stick,#tape,#levels,#touch,#cabin'))return
    // Track mouse travel only to distinguish a window click from a drag.
    drag={id:e.pointerId,look:e.pointerType!=='mouse',x:e.clientX,y:e.clientY,h:0,v:0}
  })
  addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    drag.h=(e.clientX-drag.x)/innerWidth*1.6
    drag.v=(drag.y-e.clientY)/innerHeight*.44
  })
  for(const event of ['pointerup','pointercancel'])addEventListener(event,e=>{
    if(drag?.id===e.pointerId)release()
  })
  addEventListener('blur',release)
  const frame=document.createElement('canvas')
  frame.width=2304;frame.height=950
  Object.assign(frame.style,{position:'absolute',left:'-30%',top:'-16%',width:'160%',height:'132%',pointerEvents:'none'})
  cabin.prepend(frame)
  const ctx=frame.getContext('2d')
  ctx.translate(432,115)
  // Extend the window seals and door trim beyond the standard field of view.
  function paint(){
    ctx.clearRect(-432,-115,2304,950)
    function shape(path,fill,stroke,width=1){
      const p=new Path2D(path)
      ctx.fillStyle=fill;ctx.fill(p)
      if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(p)}
    }
    const liner=ctx.createLinearGradient(0,-75,0,45)
    liner.addColorStop(0,'#1c1919');liner.addColorStop(1,'#080709')
    shape('M-432 -115H1872V16L1460 80H1437V3H4V32L-432 4Z',liner)
    const door=ctx.createLinearGradient(0,456,0,761)
    door.addColorStop(0,'#1c130f');door.addColorStop(.52,'#0c0907');door.addColorStop(1,'#060404')
    shape('M-432 650L4 549V730H1436V432L1872 557V835H-432Z',door)
    const pillar=ctx.createLinearGradient(1436,260,1548,238)
    pillar.addColorStop(0,'#050405');pillar.addColorStop(.13,'#241913')
    pillar.addColorStop(.21,'#120c09');pillar.addColorStop(.8,'#080606')
    pillar.addColorStop(.94,'#251a12');pillar.addColorStop(1,'#110c0a')
    shape('M1437 78L1498 71L1554 466L1438 442Z',pillar,'#120b09',4)
    shape('M1501 86L1516 81L1568 464L1554 459Z','#070608')
    shape('M-430 650L1 550L0 566L-430 680Z','#241e1b','#090708',5)
    shape('M1548 459L1872 552V576L1552 482Z','#221e1c','#090708',6)
    for(const [x,y,a] of [[-176,665,-.23],[1690,590,.28]]){
      ctx.save();ctx.translate(x,y);ctx.rotate(a)
      ctx.fillStyle='#050406';ctx.beginPath();ctx.roundRect(-72,-18,144,36,9);ctx.fill()
      ctx.fillStyle='#433936';ctx.fillRect(-53,-9,106,13)
      ctx.fillStyle='#957763';ctx.fillRect(-53,-9,106,1);ctx.restore()
    }
    const top=30+opening*690
    ctx.save()
    ctx.clip(new Path2D('M-432 4L0 32L217 120L281 368L265 469L0 551L-432 648Z'))
    const glass=ctx.createLinearGradient(0,top,0,660)
    glass.addColorStop(0,'rgba(169,196,219,.116)');glass.addColorStop(1,'rgba(118,158,174,.04)')
    shape('M-432 '+(top-42)+'L298 '+(top+29)+'V680H-432Z',glass,opening>.01?'rgba(181,203,210,.56)':null,2.4)
    ctx.restore()
  }
  paint()
  return {
    toggle(){target=1-target},
    update(s,dt,key,stick,view,fov){
      const active=enabled()
      if(!active)release()
      const rate=-Math.expm1(-dt*11)
      const depth=2*Math.tan(fov*Math.PI/360)
      const limit=Math.min(.53,.235*view.width*innerWidth/innerHeight*depth)
      const gesture=drag?.look?drag:null
      const horizontal=active?(gesture?.h??((key.KeyE||0)-(key.KeyQ||0)||stick||0)):0
      yaw+=(Math.max(-limit,Math.min(limit,horizontal))-yaw)*rate
      pitch+=(Math.max(-.088,Math.min(.08,gesture?.v||0))-pitch)*rate
      const prior=opening
      opening+=Math.sign(target-opening)*Math.min(Math.abs(target-opening),dt*.68)
      if(opening!==prior)paint()
      s.windowOpen=opening
      s.windowMoving=opening!==prior
      s.glance=active?yaw:0
      s.glancePitch=active?pitch:0
      s.cabinPose.x-=Math.tan(s.glance)/depth
      s.cabinPose.y+=Math.tan(s.glancePitch)/depth
    }
  }
}
