// Native artwork coordinates shared by the instruments, wheel and hands.
export function instruments(setHeat){
  const dash=document.getElementById('dash'),layer=document.createElement('canvas');
  const W=1774,H=887;
  layer.id='instruments';layer.width=W;layer.height=H;
  dash.after(layer);
  const arms=new Image();
  const trim=document.createElement('canvas')
  trim.width=W
  trim.height=H
  const lighting=document.createElement('canvas')
  lighting.width=222
  lighting.height=111
  const lit=lighting.getContext('2d')
  const material=document.createElement('canvas')
  material.width=W
  material.height=H
  const c=material.getContext('2d'),paint=layer.getContext('2d')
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
    base.save()
    base.clip(gauges)
    base.clearRect(635,608,490,155)
    base.restore()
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
  function lightCabin(lamps,traffic){
    // A broad diffuse field, with no projected beams or specular streaks.
    lit.fillStyle='rgb(48,46,48)'
    lit.fillRect(0,0,lighting.width,lighting.height)
    lit.save()
    lit.globalCompositeOperation='lighter'
    for(const lamp of [...lamps,...traffic]){
      if(!lamp.strength)continue
      const side=Math.tanh(lamp.across/9)
      const depth=Math.tanh(lamp.ahead/10)
      const x=111+side*57,y=lamp.headlight?79:69-depth*31
      const color=lamp.headlight?'202,192,168':lamp.warm?'206,166,115':'150,178,207'
      const diffuse=lit.createRadialGradient(x,y,0,x,y,168)
      diffuse.addColorStop(0,'rgba('+color+',1)')
      diffuse.addColorStop(1,'rgba('+color+',.22)')
      lit.fillStyle=diffuse
      lit.globalAlpha=lamp.strength
      lit.fillRect(0,0,222,111)
    }
    lit.restore()
    // Multiply the material itself, then restore its original silhouette.
    paint.clearRect(0,0,W,H)
    paint.drawImage(material,0,0)
    paint.globalCompositeOperation='multiply'
    paint.drawImage(lighting,0,0,W,H)
    paint.globalCompositeOperation='destination-in'
    paint.drawImage(material,0,0)
    paint.globalCompositeOperation='destination-over'
    paint.drawImage(cluster,635,608)
    paint.globalCompositeOperation='source-over'
  }
  let vent=-1,ventTarget=-1,dragY=0,dragStart=0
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

  const slats=[650,667.5,684.5,702]
  const recess=document.createElement('canvas')
  recess.width=127
  recess.height=86
  function drawVent(dt){
    vent+=(ventTarget-vent)*(-Math.expm1(-dt*22))
    if(Math.abs(vent-ventTarget)<.001)vent=ventTarget
    const tilt=Math.sin(vent*.85)
    const leverOffset=tilt*13
    ventControl.style.transform='translateY('+100*leverOffset/26+'%)'
    if(!vent)return
    if(!recess.ready){
      // Reuse the dark gaps in the artwork behind the moving blades.
      const backing=recess.getContext('2d')
      backing.drawImage(dash,412,634,127,86,0,0,127,86)
      for(const y of slats){
        const row=Math.floor(y)
        backing.drawImage(dash,412,row+4,127,4,0,row-638,127,9)
      }
      backing.drawImage(dash,412,688,127,5,0,36,127,18)
      recess.ready=true
    }
    c.save()
    c.beginPath()
    c.rect(412,634,127,86)
    c.clip()
    c.drawImage(recess,412,634)
    // Each blade pivots around its own horizontal axis, with a shared angle.
    const thickness=4*Math.cos(vent*.85)+9*Math.abs(tilt)
    for(const axis of slats){
      const y=axis+tilt*4-thickness/2
      const row=Math.floor(axis)-1
      if(axis===684.5){
        c.drawImage(dash,412,row,43,4,412,y,43,thickness)
        c.drawImage(dash,493,row,46,4,493,y,46,thickness)
        c.drawImage(dash,412,row,43,4,455,y,38,thickness)
      }else c.drawImage(dash,412,row,127,4,412,y,127,thickness)
    }
    c.drawImage(dash,456,670,36,16,456,670+leverOffset,36,16)
    c.restore()
  }

  const spoke=new Path2D('M562 789 Q564 827 604 819 L745 796 Q748 783 773 783 L951 783 Q969 784 974 796 L1121 818 Q1153 823 1157 791 L1177 882 Q1166 850 1127 857 L978 866 Q978 886 956 887 L759 887 Q744 884 742 866 L598 857 Q562 855 550 882Z');
  const lower=new Path2D('M565 790 Q567 826 596 815 L742 793 Q747 782 764 782 H957 Q974 782 978 793 L1124 814 Q1153 820 1153 790 L1170 887 H551Z');
  const shadow=c.createLinearGradient(0,771,0,878);
  shadow.addColorStop(0,'#100806');shadow.addColorStop(.24,'#070301');shadow.addColorStop(.65,'#030201');shadow.addColorStop(1,'#000');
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
  const gloves=document.createElement('canvas')
  gloves.width=1536
  gloves.height=1440
  arms.onload=()=>{
    const g=gloves.getContext('2d')
    g.filter='brightness(.74) saturate(.78)'
    g.drawImage(arms,0,0)
    g.translate(0,2048)
    g.scale(1,-1)
    g.drawImage(arms,0,608,1536,416,0,608,1536,416)
    softenHighlights(g)
  }
  arms.src='./grip.png?v=8'
  let reach=0,hold=0,prior
  // Two fixed-length segments. Select the elbow on the outside of the driver.
  function forearmAngle(side,wx,wy){
    const dx=860+side*425-wx,dy=1120-wy
    const length=Math.hypot(dx,dy)
    const forearm=365,upperArm=245
    const cosine=(length*length+forearm*forearm-upperArm*upperArm)/(2*length*forearm)
    const elbow=Math.acos(Math.max(-1,Math.min(1,cosine)))
    return Math.atan2(-dx,dy)-side*elbow
  }
  // The slot between thumb and index finger stays fixed in wheel coordinates.
  function gripPose(side,angle){
    const radius=side<0?293:299
    const contact=angle+side*.745
    const x=860+Math.sin(contact)*radius
    const y=835-Math.cos(contact)*radius
    // Let the lower wrist open towards the elbow around the contact point.
    const down=Math.max(0,side*angle)
    const rotation=angle+side*.25-side*.62*down*down
    return {x,y,rotation}
  }
  function hands(angle){
    for(const side of [-1,1]){
      const t=side>0?reach*reach*(3-2*reach):0
      const grip=gripPose(side,angle)
      const px=grip.x+(1250-grip.x)*t,py=grip.y+(1080-grip.y)*t-45*Math.sin(Math.PI*t)
      const source=side<0?0:768
      const gripX=side<0?476:280,gripY=203
      const wristX=side<0?218:550
      const rotation=grip.rotation*(1-t)-.38*t
      const scale=.36,wristStart=392,wristEnd=600
      const dx=(wristX-gripX)*scale,dy=(wristStart-gripY)*scale
      const wx=px+dx*Math.cos(rotation)-dy*Math.sin(rotation)
      const wy=py+dx*Math.sin(rotation)+dy*Math.cos(rotation)
      const sleeve=forearmAngle(side,wx,wy)
      c.save()
      c.translate(px,py)
      c.rotate(rotation)
      c.scale(scale,scale)
      c.drawImage(gloves,source,0,768,wristStart,-gripX,-gripY,768,wristStart)
      // Finish the bend above the fur so the cuff rotates as one piece.
      const bend=Math.max(-.94,Math.min(.94,sleeve-rotation+side*.06))*(1-t)
      c.translate(wristX-gripX,wristStart-gripY)
      let previous=0
      for(let y=wristStart;y<wristEnd;y+=8){
        const progress=(y+4-wristStart)/(wristEnd-wristStart)
        const turn=bend*progress*progress*(3-2*progress)
        c.rotate(turn-previous)
        previous=turn
        c.drawImage(gloves,source,y,768,19,-wristX,0,768,19)
        c.translate(0,8)
      }
      c.rotate(bend-previous)
      c.drawImage(gloves,source,wristEnd,768,1440-wristEnd,-wristX,0,768,1440-wristEnd)
      c.restore()
    }
  }
  return (s,steer,input,dt,third)=>{
    layer.hidden=third
    if(prior!==undefined&&prior!==s.gear)hold=.32
    prior=s.gear
    hold=Math.max(0,hold-dt)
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
    c.clearRect(0,0,W,H)
    c.drawImage(trim,0,0)
    c.clearRect(W*.72,H*.27,W*.07,H*.18)
    c.fillStyle=shadow;c.fill(lower);
    c.save();c.translate(860,835);c.rotate(wheel);c.translate(-860,-835);
    c.save();c.clip(spoke);c.drawImage(trim,0,0,W,H);c.restore();
    // A leather seam makes the rotation legible even when the spokes dip out of view.
    c.strokeStyle='#130b07';c.lineWidth=3;c.beginPath();c.moveTo(860,523);c.lineTo(860,555);c.stroke();
    c.strokeStyle='#b9814c';c.lineWidth=1;c.stroke();
    c.restore();
    c.save();c.translate(860,835);c.rotate(wheel);
    c.fillStyle='#211811';c.strokeStyle='#b28352';c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,35,24,0,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle='#ddb57f';c.lineWidth=3;c.lineCap='round';
    c.beginPath();c.moveTo(-25,-22);c.lineTo(24,22);c.moveTo(25,-22);c.lineTo(-24,22);c.stroke();
    c.fillStyle='#d5b080';c.beginPath();c.moveTo(-20,5);c.quadraticCurveTo(0,14,20,5);c.lineTo(14,15);c.quadraticCurveTo(0,20,-14,15);c.closePath();c.fill();c.restore();
    c.save();c.fillStyle='#160f0b';c.fillRect(1588,648,132,34);c.strokeStyle='#8c6545';c.lineWidth=1.5;c.strokeRect(1589,649,130,32);
    c.fillStyle='#c2a17e';c.font='bold 16px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('ТАЗ 2107',1654,665);c.restore();
    drawVent(dt)
    c.save()
    c.font='bold 15px monospace';c.textAlign='center';c.textBaseline='middle'
    c.fillStyle='#ffb254';c.fillText('FM',1287,816)
    c.restore()
    hands(wheel);
    dials.fillStyle='#0c0805'
    dials.fillRect(635,608,490,155)
    dials.drawImage(markings,635,608)
    needle(803,684,-50,33,2.553+Math.min(1,km/180)*4.30);
    needle(960,684,-49,23,2.553+(rpm+22*Math.sin(time*23))/8000*4.30);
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
    lightCabin(s.cabinLamps,s.trafficLights)
  };
}
