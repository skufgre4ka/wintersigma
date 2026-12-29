import {cockpit} from './cockpit.js?v=3'
// Native artwork coordinates shared by the instruments, wheel and hands.
export function instruments(setHeat,turnKey){
  const dash=document.getElementById('dash'),layer=document.createElement('canvas');
  const W=1774,H=887;
  layer.id='instruments';layer.width=W;layer.height=H;
  dash.after(layer);
  const trim=document.createElement('canvas')
  trim.width=W
  trim.height=H
  let prepared=false
  // Build a neutral diffuse texture once. The original dash supplies the lit dials.
  function softenHighlights(ctx){
    const {width,height}=ctx.canvas
    const pixels=ctx.getImageData(0,0,width,height)
    const data=pixels.data
    for(let i=0;i<data.length;i+=4){
      if(!data[i+3])continue
      const value=.3*data[i]+.55*data[i+1]+.15*data[i+2]
      const gain=3.1/(1+value/42)
      for(let j=0;j<3;j++)data[i+j]=(data[i+j]*.54+value*.46)*gain
    }
    ctx.putImageData(pixels,0,0)
  }
  function prepareTrim(){
    const base=trim.getContext('2d')
    base.drawImage(dash,0,0,W,H)
    softenHighlights(base)
    // The projected panel ends at the instrument pod. The driver now sees
    // the wheel, hands and binnacle in front of it as separate solid parts.
    base.clearRect(W*.72,H*.27,W*.07,H*.18)
    base.clearRect(647,500,451,56)
    base.fillStyle='#151415'
    base.beginPath();base.moveTo(647,543);base.lineTo(1098,535)
    base.lineTo(1098,609);base.lineTo(647,609);base.fill()
    base.drawImage(trim,1210,543,300,66,647,543,451,66)
    base.fillStyle='#100f11'
    base.fillRect(555,600,632,287)
    base.fillRect(508,744,700,143)
    base.fillStyle='#312827';base.fillRect(1588,648,132,34)
    base.strokeStyle='#b59478';base.strokeRect(1589,649,130,32)
    base.fillStyle='#e7e0ce';base.font='bold 16px system-ui';base.textAlign='center'
    base.fillText('ТАЗ 2107',1654,670)
    // Keep illuminated markings only. The dial faces follow the cabin light.
    dials.drawImage(dash,635,608,490,155,635,608,490,155)
    const marks=dials.getImageData(0,0,490,155)
    const pixels=marks.data
    for(let i=0;i<pixels.length;i+=4){
      const amber=pixels[i]-pixels[i+2]
      const emissive=Math.max(0,Math.min(1,(amber-38)/105))
      pixels[i+3]*=emissive
    }
    dials.putImageData(marks,0,0)
    markings.getContext('2d').drawImage(cluster,0,0)
    dash.style.visibility='hidden'
    prepared=true
  }
  const gauges=new Path2D()
  for(const [x,y,r] of [[683,712,39],[803,684,71],[960,684,71],[1078,712,39]]){
    gauges.moveTo(x+r,y)
    gauges.arc(x,y,r,0,Math.PI*2)
  }
  const cluster=document.createElement('canvas')
  cluster.width=490
  cluster.height=155
  const markings=document.createElement('canvas')
  markings.width=cluster.width
  markings.height=cluster.height
  const dials=cluster.getContext('2d')
  dials.translate(-635,-608)
  dials.clip(gauges)
  let vent=-1,ventTarget=-1,dragY=0,dragStart=0
  const key=document.createElement('button')
  key.type='button';key.title='I · Зажигание'
  key.setAttribute('aria-label',key.title)
  Object.assign(key.style,{position:'absolute',left:100*1286/W+'%',top:100*688/H+'%',width:100*68/W+'%',height:100*80/H+'%',padding:0,
    border:0,background:'transparent',cursor:'pointer',pointerEvents:'auto'})
  key.onclick=()=>{turnKey();key.blur()}
  dash.parentElement.append(key)
  const ventControl=document.createElement('button')
  ventControl.type='button'
  function selectHeat(position){
    ventTarget=position
    const level=position<0?1:position>0?2:0
    setHeat(level)
    document.getElementById("heatPhone").textContent="Печка · "+["выкл","I","II"][level]
    ventControl.title='Печка · '+['выкл','I','II'][level]+' — вверх I, центр выкл, вниз II'
    ventControl.setAttribute('aria-label',ventControl.title)
  }
  document.getElementById("heatPhone").onclick=()=>selectHeat(ventTarget<0?1:ventTarget>0?0:-1)
  selectHeat(-1)
  Object.assign(ventControl.style,{position:'absolute',left:100*450/W+'%',top:100*665/H+'%',width:100*46/W+'%',height:100*26/H+'%',padding:0,
    border:0,borderRadius:'5px',background:'transparent',cursor:'ns-resize',touchAction:'none',pointerEvents:'auto'})
  dash.parentElement.append(ventControl)
  ventControl.onpointerdown=e=>{
    dragY=e.clientY
    dragStart=ventTarget
    e.preventDefault()
    ventControl.setPointerCapture(e.pointerId)
  }
  ventControl.onpointermove=e=>{
    if(!ventControl.hasPointerCapture(e.pointerId))return
    const distance=(e.clientY-dragY)*H/dash.getBoundingClientRect().height
    ventTarget=Math.max(-1,Math.min(1,dragStart+distance/14))
  }
  ventControl.onpointerup=e=>{
    if(!ventControl.hasPointerCapture(e.pointerId))return
    ventControl.onpointermove(e)
    selectHeat(Math.abs(ventTarget)<.45?0:Math.sign(ventTarget))
  }
  ventControl.onpointercancel=()=>selectHeat(dragStart)
  ventControl.onwheel=e=>{
    e.preventDefault()
    if(e.deltaY)selectHeat(Math.sign(e.deltaY))
  }
  ventControl.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown','Enter',' '].includes(e.key))return
    e.preventDefault()
    e.stopPropagation()
    selectHeat(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0)
  }

  const render=cockpit(layer,trim,cluster)
  function drawVent(dt){
    vent+=(ventTarget-vent)*(-Math.expm1(-dt*22))
    if(Math.abs(vent-ventTarget)<.001)vent=ventTarget
    ventControl.style.transform='translateY('+100*Math.sin(vent*.85)*13/26+'%)'
  }
  let wheel=0,km=0,rpm=900,time=0;
  function needle(x,y,dx,dy,angle){
    const c=dials
    c.save();c.translate(x,y);
    // Cover the parked needle while retaining the dial and the odometer.
    c.strokeStyle='#160b03';c.lineWidth=8;c.lineCap='round';
    c.beginPath();c.moveTo(7,-4);c.lineTo(dx,dy);c.stroke();
    c.font='bold 11px sans-serif';c.fillStyle='#ffae3d';c.fillText('0',-45,34);
    c.rotate(angle);c.shadowBlur=5;c.shadowColor='#ff6c00';
    c.fillStyle='#ffac40';
    c.beginPath();c.moveTo(-9,-2);c.lineTo(59,-.7);c.lineTo(59,.7);c.lineTo(-9,2);c.fill();
    c.shadowBlur=0;c.fillStyle='#140d08';c.beginPath();c.arc(0,0,6,0,Math.PI*2);c.fill();
    c.restore();
  }
  let reach=0,hold=0,prior
  return (s,steer,input,dt,third)=>{
    layer.hidden=third
    if(prior!==undefined&&prior!==s.gear)hold=.32
    prior=s.gear
    hold=Math.max(0,hold-dt)
    key.hidden=third
    reach=Math.max(0,Math.min(1,reach+dt*(s.shiftingHand||hold>0?5.8:-4.3)))
    time+=dt;
    const speed=s.v*3.6;
    const gear=speed<36?0:speed<65?1:speed<99?2:speed<137?3:4;
    const revs=s.rpm??Math.max(875,speed*[145,82,55,40,31][gear]+input.gas*(340+1400*Math.abs(s.slip)));
    rpm+=(Math.min(7600,revs)-rpm)*(-Math.expm1(-dt*9));
    km+=(speed-km)*(-Math.expm1(-dt*12));
    wheel+=((s.rack??steer)*(s.direction||1)*.54-wheel)*(-Math.expm1(-dt*17));
    if(third||!dash.complete||!dash.naturalWidth)return;
    if(!prepared)prepareTrim()
    drawVent(dt)
    dials.fillStyle='#0c0805'
    dials.fillRect(635,608,490,155)
    dials.drawImage(markings,635,608)
    needle(803,684,-50,33,2.553+Math.min(1,km/180)*4.30);
    needle(960,684,-49,23,2.553+(rpm+22*Math.sin(time*23))/8000*4.30);
    if(s.starter){
      dials.save()
      dials.fillStyle='#ff4932';dials.shadowColor='#ff2400';dials.shadowBlur=9
      dials.fillRect(945,728,9,5);dials.fillRect(964,728,9,5)
      dials.restore()
    }
    // Retain the pump symbol between the two parts of the baked needle.
    dials.save()
    dials.fillStyle='#0c0805'
    dials.fillRect(1074,682,9,13)
    dials.fillRect(1074,709,9,12)
    dials.translate(1078,719)
    dials.rotate(((s.fuel??42)/42-.5)*2.12)
    dials.strokeStyle=s.fuel<5?'#ff592c':'#ffaf40'
    dials.lineWidth=2.4;dials.lineCap='round'
    dials.beginPath();dials.moveTo(0,0);dials.lineTo(0,-29);dials.stroke()
    dials.restore()
    render(s,wheel,reach,vent)
  }
}
