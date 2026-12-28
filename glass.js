// A persistent frost buffer in windshield coordinates. Only new impacts and
// the swept sectors touch it, independent of the display resolution.
const W=1440,H=720;
let frost,flake,phase=1,carry=0,age=0;
let ice,innerIce,mirrorCarry=0;
const pivots=[820,1260];
function layer(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function prepare(){
  frost=layer(W,435);
  ice=layer(248,156);
  innerIce=layer(248,156);
  const c=layer(64,64);
  const g=c.createRadialGradient(32,32,1,32,32,31);
  g.addColorStop(0,'rgba(249,250,255,.92)');
  g.addColorStop(.42,'rgba(212,226,240,.55)');
  g.addColorStop(.76,'rgba(189,202,227,.17)');
  g.addColorStop(1,'rgba(197,218,237,0)');
  c.fillStyle=g;c.fillRect(0,0,64,64);
  for(let n=0;n<56;n++){
    const a=Math.random()*6.283,r=27*Math.random();
    c.fillStyle=n%4?'rgba(246,249,255,.58)':'rgba(77,82,94,.36)';
    c.beginPath();c.arc(32+r*Math.cos(a),32+r*Math.sin(a),1+Math.random()*4,0,6.284);c.fill();
  }
  flake=c.canvas;
}
function impact(rim){
  const x=355+Math.random()*1085;
  const y=rim ? 431-35*Math.random()**2 : 86+345*Math.random();
  const d=(rim?4.7:1.1)+(rim?12.8:6.6)*Math.random()**4;
  frost.globalAlpha=.38+Math.random()*.55;
  frost.drawImage(flake,x-d/2,y-d/2,d,d);
}
// Ice collects mostly along the top seal and the outside edge.
function deposit(ice){
  const edge=Math.random(),x=edge<.19 ? 4+27*Math.random()**2 : Math.random()*248;
  const y=edge<.19 || edge>.89 ? Math.random()*156 :
    6+.0009*(x-170)**2 + 25*Math.random()**2;
  const size=edge>.89 ? 2+Math.random()*5 : 4+Math.random()*11;
  ice.globalAlpha=.34+.47*Math.random();
  ice.drawImage(flake,x-size*.5,y-size*.5,size,size);
}
export function mirrorIce(ctx,outline,x=80,y=298,w=124,h=78,inner=false){
  if(!ice)return;
  ctx.save();ctx.clip(outline);
  ctx.globalAlpha=.85;
  ctx.drawImage((inner?innerIce:ice).canvas,x,y,w,h);
  ctx.restore();
}
const wipeAngle=t=>Math.PI+1.797-1.76*(.5-.5*Math.cos(t*Math.PI*2));
function sweep(x,a,b){
  const lo=Math.min(a,b)-.008,hi=Math.max(a,b)+.008;
  frost.beginPath();
  frost.arc(x,444,374,lo,hi);
  frost.arc(x,444,53,hi,lo,true);
  frost.closePath();frost.fill();
}
function blade(c,x,a){
  c.save();c.translate(x,444);c.rotate(a);
  c.lineCap='round';
  function line(color,width,x1,y1,x2,y2){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  }
  line('#050506',8,54,0,373,0);
  line('#3c3935',1,55,3,368,3);
  line('#101013',4,104,1,195,-5);
  line('#101013',4,195,-5,328,1);
  line('#070709',7,0,0,193,-5);
  line('#111113',9,-4,-10,52,1);
  line('#524e46',1,0,-6,51,3);
  line('#4d4438',1,12,2,188,-3);
  line('#0c0b0b',11,190,-3,215,-3);
  c.restore();
  c.fillStyle='#0c0c0c';
  c.beginPath();c.arc(x,444,10,0,Math.PI*2);c.fill();
  c.fillStyle='#343233';
  c.beginPath();c.arc(x,444,4,0,Math.PI*2);c.fill();
}
let deposits=0
export function glass(ctx,w,h,dt,snow,speed,wipe,wind,auto){
  deposits=Math.min(1,deposits+dt*snow*(.37+.016*speed+.09*Math.abs(wind)))
  if(!snow)deposits=Math.max(0,deposits-dt*.3)
  if(auto&&deposits>=1&&snow>0)wipe=true
  if(!frost){
    prepare();
    for(let n=0;n<850*snow;n++)impact(n%3===0);
    for(let n=0;n<330*snow;n++){deposit(ice);deposit(innerIce);}
  }
  if(wipe && phase>=1){phase=0;deposits=0}
  age+=dt;
  if(age>.33){
    frost.globalCompositeOperation='destination-out';
    frost.globalAlpha=1-Math.exp(-age*(snow>.05?.027:.75));
    frost.fillRect(0,0,W,435);
    for(const mirror of [ice,innerIce]){
      mirror.globalCompositeOperation='destination-out';
      mirror.globalAlpha=1-Math.exp(-age*(snow>.05?.046:.85));
      mirror.fillRect(0,0,248,156);
      mirror.globalCompositeOperation='source-over';
    }
    age=0;
  }
  mirrorCarry+=Math.min(.1,dt)*snow*(14+speed*.5+snow*19);
  while(mirrorCarry>=1){deposit(ice);deposit(innerIce);mirrorCarry--;}
  frost.globalCompositeOperation='source-over';
  carry+=Math.min(.1,dt)*snow*(110+speed*10);
  while(carry>=1){impact(Math.random()<.13);carry--;}
  const old=phase;
  phase=Math.min(1,phase+dt/.97);
  const a=wipeAngle(phase);
  if(old<1){
    frost.globalCompositeOperation='destination-out';frost.globalAlpha=1;
    for(const x of pivots){
      const b=wipeAngle(old);
      if(old<.5 && phase>.5)sweep(x, wipeAngle(.5),Math.min(a,b));
      else sweep(x,b,a);
    }
  }
  if(!ctx)return phase;
  ctx.save();
  ctx.scale(w/W,h/H);
  ctx.beginPath();ctx.moveTo(265,86);ctx.lineTo(W,86);ctx.lineTo(W,450);
  ctx.lineTo(355,450);ctx.closePath();ctx.clip();
  ctx.drawImage(frost.canvas,0,0);
  for(const x of pivots)blade(ctx,x,a);
  ctx.restore();
  return phase;
}
