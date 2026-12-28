// Native artwork coordinates. Only the lower cockpit needs its own drawing surface.
export function instruments(){
  const dash=document.getElementById('dash'),layer=document.createElement('canvas');
  const W=1774,H=887,top=310;
  layer.id='instruments';layer.width=W;layer.height=H-top;
  layer.style.top=100*top/H+'%';layer.style.height=100*(H-top)/H+'%';
  dash.after(layer);
  const c=layer.getContext('2d'),arms=new Image();

  c.translate(0,-top);
  const spoke=new Path2D('M562 789 Q564 827 604 819 L745 796 Q748 783 773 783 L951 783 Q969 784 974 796 L1121 818 Q1153 823 1157 791 L1177 882 Q1166 850 1127 857 L978 866 Q978 886 956 887 L759 887 Q744 884 742 866 L598 857 Q562 855 550 882Z');
  const lower=new Path2D('M565 790 Q567 826 596 815 L742 793 Q747 782 764 782 H957 Q974 782 978 793 L1124 814 Q1153 820 1153 790 L1170 887 H551Z');
  const shadow=c.createLinearGradient(0,771,0,878);
  shadow.addColorStop(0,'#100806');shadow.addColorStop(.24,'#070301');shadow.addColorStop(.65,'#030201');shadow.addColorStop(1,'#000');
  let wheel=0,km=0,rpm=900,time=0;
  function needle(x,y,dx,dy,angle){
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
  const gloves=document.createElement('canvas');

  gloves.width=1024;gloves.height=1024
  arms.onload=()=>{
    const g=gloves.getContext('2d')
    g.filter='brightness(.56) saturate(.72)'
    g.drawImage(arms,0,0,1024,1024)
  }
  arms.src='./grip.png'
  let reach=0,hold=0,prior
  function hands(angle){
    for(const side of [-1,1]){
      const t=side>0?reach*reach*(3-2*reach):0
      const x=side<0?0:512
      const a=angle+side*1.14
      const cx=860+Math.sin(a)*306,cy=835-Math.cos(a)*306
      const px=cx+(1250-cx)*t,py=cy+(1080-cy)*t-45*Math.sin(Math.PI*t)
      c.save()
      c.translate(px,py)
      c.rotate((angle*.38-side*.18)*(1-t)-.38*t)
      c.scale(.41,.41)
      c.translate(side<0?-241:-271,-292)
      c.drawImage(gloves,x,0,512,730,0,0,512,730)
      c.drawImage(gloves,x,729,512,295,0,729,512,Math.max(310,(H-py)*3.2))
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
    wheel+=((s.rack??steer)*(s.gear===-1?-1:1)*.54-wheel)*(-Math.expm1(-dt*17));
    if(third||!dash.complete||!dash.naturalWidth)return;
    c.clearRect(0,top,W,H-top);
    needle(803,684,-50,33,2.553+Math.min(1,km/180)*4.30);
    needle(960,684,-49,23,2.553+(rpm+22*Math.sin(time*23))/8000*4.30);
    c.fillStyle=shadow;c.fill(lower);
    c.save();c.translate(860,835);c.rotate(wheel);c.translate(-860,-835);
    c.save();c.clip(spoke);c.drawImage(dash,0,0,W,H);c.restore();
    // A leather seam makes the rotation legible even when the spokes dip out of view.
    c.strokeStyle='#130b07';c.lineWidth=3;c.beginPath();c.moveTo(860,523);c.lineTo(860,555);c.stroke();
    c.strokeStyle='#b9814c';c.lineWidth=1;c.stroke();
    c.restore();
    c.save();c.translate(860,835);
    c.fillStyle='#211811';c.strokeStyle='#b28352';c.lineWidth=2;
    c.beginPath();c.ellipse(0,0,35,24,0,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle='#ddb57f';c.lineWidth=3;c.lineCap='round';
    c.beginPath();c.moveTo(-25,-22);c.lineTo(24,22);c.moveTo(25,-22);c.lineTo(-24,22);c.stroke();
    c.fillStyle='#d5b080';c.beginPath();c.moveTo(-20,5);c.quadraticCurveTo(0,14,20,5);c.lineTo(14,15);c.quadraticCurveTo(0,20,-14,15);c.closePath();c.fill();c.restore();
    c.save();c.fillStyle='#160f0b';c.fillRect(1588,648,132,34);c.strokeStyle='#8c6545';c.lineWidth=1.5;c.strokeRect(1589,649,130,32);
    c.fillStyle='#c2a17e';c.font='bold 16px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('ТАЗ 2107',1654,665);c.restore();
    hands(wheel);
  };
}
