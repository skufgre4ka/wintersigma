// A persistent frost buffer in windshield coordinates. Only new impacts and
// the swept sectors touch it, independent of the display resolution.
const W=1440,H=720;
export const drops=[]
// Glass apertures in the same 1440 × 720 coordinates as the wipers.
// Follow the seals in dash.png. The moving air freshener sits in front of the glass.
const windshield=new Path2D('M308 145 Q309 104 390 91 Q650 61 1065 76 L1440 78 L1440 402 Q1438 435 1404 438 L810 435 Q700 414 604 437 L400 444 Q367 444 357 400 L310 186 Z')
const sideWindow=new Path2D('M0 32 Q135 72 197 112 Q219 128 225 160 L281 368 L270 470 L0 552 Z')
const filmHeight=560
export const condensation={canvas:null,strength:0,version:0}
let warmth=.28,mist=.82,fog,film,tracks,elapsed=0
function water(dt,heat,snow,car){
  const supply=car?.ignition==='off'?0:.42+.58*(car?.warmth??1)
  warmth+=([.02,.52,1][heat]*supply-warmth)*(1-Math.exp(-dt*.14))
  mist+=(Math.min(1,(1.08+.35*snow)*(1-warmth))-mist)*(1-Math.exp(-dt*.19))
  elapsed+=dt
  tracks.globalCompositeOperation='source-over'
  tracks.lineCap='round'
  for(let i=drops.length-1;i>=0;i--){
    const a=drops[i]
    if(a.melt>0){
      a.melt-=dt*warmth
      if(a.melt>0)continue
      frost.save();frost.globalCompositeOperation='destination-out';frost.globalAlpha=1
      frost.beginPath();frost.arc(a.x,a.y,Math.max(a.r*2.1,a.size||0),0,Math.PI*2);frost.fill();frost.restore()
    }
    a.r-=dt*(.04+warmth*.12)
    if(a.y>430||a.r<.55){drops.splice(i,1);continue}
    // Surface tension pins small drops; larger ones slide in short bursts.
    a.seed??=Math.random()*6.28
    const release=Math.max(0,a.r-1.46-.42*Math.sin(a.y*.12+a.seed))
    a.speed=((a.speed||0)+dt*release*190)/(1+dt*6)
    if(a.speed<.15)continue
    const dy=a.speed*dt
    const x=a.x,y=a.y
    a.y+=dy;a.x+=Math.sin(a.y*.085+a.seed)*dy*.31
    if(dy>.045){
      tracks.lineWidth=Math.min(4.3,a.r*1.12)
      tracks.beginPath();tracks.moveTo(x,y);tracks.lineTo(a.x,a.y);tracks.stroke()
    }
    for(let j=0;j<drops.length;j++){
      if(j===i)continue
      const b=drops[j]
      if(b.melt>0||Math.abs(a.y-b.y)>a.r+b.r)continue
      if((a.x-b.x)**2+(a.y-b.y)**2<(a.r+b.r)**2){
        b.r=Math.min(4.5,Math.hypot(a.r,b.r));drops.splice(i,1);break
      }
    }
  }
}
function updateFilm(open){
  condensation.strength=mist
  if(elapsed<.05&&condensation.version)return
  tracks.globalCompositeOperation='destination-out'
  tracks.globalAlpha=1-Math.exp(-elapsed*.54)
  tracks.fillRect(0,0,W,filmHeight);tracks.globalAlpha=1
  film.globalCompositeOperation='copy'
  film.drawImage(fog.canvas,0,0)
  film.globalCompositeOperation='destination-out'
  film.drawImage(tracks.canvas,0,0)
  if(open>0){
    film.save()
    film.scale(.5,.5)
    film.clip(sideWindow)
    film.clearRect(0,0,300,30+690*open)
    film.restore()
  }
  condensation.version++;elapsed=0
}
let frost,flake,crystals,phase=1,carry=0,age=0,wet,edgeIce,reflection;
let ice,innerIce,mirrorCarry=0;
const pivots=[525,974];
const pivotY=449,armLength=224,halfBlade=164,parkAngle=-.235;
const reflections=['#9d7048','#bc8045','#6b7b92','#787474'];
const blades=pivots.map(x=>({x,flakes:[],load:[]}));
function layer(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function prepare(){
  fog=layer(720,filmHeight/2);film=layer(720,filmHeight/2);tracks=layer(720,filmHeight/2)
  edgeIce=layer(W,435)
  // Downsampling the live dials softens the virtual image in the glass.
  reflection=layer(164,52)
  condensation.canvas=film.canvas
  tracks.scale(.5,.5)
  fog.scale(.5,.5)
  fog.fillStyle='#bdcad4'
  fog.fill(windshield,'evenodd');fog.fill(sideWindow)
  fog.globalCompositeOperation='destination-out'
  // Both arcs share a feathered boundary where water collects.
  const swept=new Path2D()
  for(const x of pivots)swept.addPath(sweptArea(x,0,-1.69))
  fog.filter='blur(4px)'
  fog.globalAlpha=.82
  fog.fill(swept)
  fog.filter='none'
  fog.globalAlpha=1
  const dash=document.getElementById('dash')
  function trimFilm(){
    fog.save()
    fog.beginPath();fog.rect(0,0,W,filmHeight);fog.rect(1030,205,116,129)
    fog.clip('evenodd')
    fog.drawImage(dash,0,0,W,H)
    fog.restore()
    elapsed=.06
  }
  if(dash.naturalWidth)trimFilm()
  else dash.addEventListener('load',trimFilm,{once:true})
  // Cold patches form around the seals. Keep this pattern fixed to the glass.
  const mask=fog.getImageData(0,0,720,filmHeight/2)
  for(let y=0;y<filmHeight/2;y++)for(let x=0;x<720;x++){
    const i=4*(720*y+x)+3
    if(!mask.data[i])continue
    const patch=Math.sin(.063*x+.8*Math.cos(.09*y))*Math.sin(.085*y+.7*Math.sin(.11*x))
    mask.data[i]*=.94+.13*patch+.15*(Math.random()-.5)
  }
  fog.putImageData(mask,0,0)
  frost=layer(W,435);
  wet=layer(W,435);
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
  crystals=Array.from({length:8},(_,n)=>n<5?star():clump());
  // Frost grows inward from the cold seals. Reuse this pattern as it thaws.
  edgeIce.clip(windshield)
  for(let i=0;i<3200;i++){
    const x=308+Math.random()*1132
    const depth=Math.random()**3*(18+11*Math.sin(x*.042)+8*Math.cos(x*.17))
    const top=76+Math.max(0,600-x)**2*.00028
    const size=2+Math.random()*10
    edgeIce.globalAlpha=.15+Math.random()*.5
    edgeIce.drawImage(flake,x,i%3?top+depth:429-depth,size,size)
  }
}
// A six-armed snowflake, slightly irregular and half melted at the centre.
function star(){
  const c=layer(64,64);
  c.translate(32,32);c.lineCap='round';
  c.shadowColor='rgba(214,228,244,.8)';c.shadowBlur=3;
  const twigs=[.36,.56,.76].map(at=>[at+.08*(Math.random()-.5),.16+.17*Math.random()]);
  for(let arm=0;arm<6;arm++){
    c.save();c.rotate(arm*Math.PI/3+.08*(Math.random()-.5));
    const reach=24+4*Math.random();
    c.strokeStyle='rgba(242,247,255,.92)';c.lineWidth=3;
    c.beginPath();c.moveTo(0,0);c.lineTo(reach,0);c.stroke();
    c.lineWidth=2.1;
    for(const [at,size] of twigs)for(const side of [-1,1]){
      if(Math.random()<.12)continue;
      const x=at*reach,d=size*reach;
      c.beginPath();c.moveTo(x,0);c.lineTo(x+d*.62,side*d);c.stroke();
    }
    c.restore();
  }
  c.fillStyle='rgba(236,243,253,.7)';c.beginPath();c.arc(0,0,6,0,6.284);c.fill();
  return c.canvas;
}
// Several flakes stuck together.
function clump(){
  const c=layer(64,64);
  for(let n=0;n<26;n++){
    const a=Math.random()*6.284,r=19*Math.random()**.8,size=5+13*Math.random();
    c.globalAlpha=.35+.5*Math.random();
    c.drawImage(flake,32+r*Math.cos(a)-size/2,32+r*Math.sin(a)*.8-size/2,size,size);
  }
  return c.canvas;
}
// A large flake sticks to the glass until a wiper takes it or it melts.
function stick(x,y){
  const d=9+11*Math.random()**1.6;
  frost.save();
  frost.globalAlpha=.72+.28*Math.random();
  frost.translate(x,y);frost.rotate(Math.random()*6.284);
  frost.scale(1,.78+.22*Math.random());
  frost.drawImage(crystals[Math.floor(Math.random()*crystals.length)],-d/2,-d/2,d,d);
  frost.restore();
  if(drops.length<128)
    drops.push({x,y,r:1.1+d*.055,size:d*.56,seed:Math.random()*6.28,melt:1.4+2.6*Math.random()})
}
function impact(rim){
  const x=355+Math.random()*1085;
  const y=rim ? 431-35*Math.random()**2 : 86+345*Math.random();
  const large=!rim&&Math.random()<.06;
  const d=large?9:(rim?4.7:1.1)+(rim?12.8:6.6)*Math.random()**4;
  frost.globalAlpha=.38+Math.random()*.55;
  if(large)stick(x,y);
  else frost.drawImage(flake,x-d/2,y-d/2,d,d);
  if(!rim && !large && d>2.4 && drops.length<96 && Math.random()<.94)
    drops.push({x,y,r:.42+d*.43*Math.random()**.48,seed:Math.random()*6.28,melt:.055+Math.random()*.26})
  // Store the angle at which the rubber will meet this flake.
  const normal=armLength*Math.sin(parkAngle+.025);
  const along=armLength*Math.cos(parkAngle+.025);
  for(const blade of blades){
    const dx=x-blade.x,dy=y-pivotY;
    const distance=Math.sqrt(dx*dx+dy*dy-normal*normal);
    const u=(distance-along)/halfBlade;
    if(!(Math.abs(u)<1))continue;
    const angle=Math.atan2(dy,dx)-Math.atan2(normal,distance)+.025;
    if(angle>=-1.69&&angle<=0)blade.flakes.push({angle,u,d,opacity:frost.globalAlpha});
  }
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
const wipeTravel=t=>.5-.5*Math.cos(t*Math.PI*2);
const wipeAngle=t=>-1.69*wipeTravel(t);
// The arms and blades move together, with the blade mounted at its midpoint.
function pose(x,angle){
  const arm=angle+parkAngle, rubber=angle-.025;
  const cx=x+armLength*Math.cos(arm),cy=pivotY+armLength*Math.sin(arm);
  const dx=halfBlade*Math.cos(rubber),dy=halfBlade*Math.sin(rubber);
  return {cx,cy,rubber,x1:cx-dx,y1:cy-dy,x2:cx+dx,y2:cy+dy};
}
function snowLine(ctx,blade,angle,direction,settled){
  const p=pose(blade.x,angle);
  const cos=Math.cos(p.rubber),sin=Math.sin(p.rubber);
  ctx.save();
  for(const snow of blade.load){
    const travel=Math.abs(angle-snow.angle);
    const side=snow.u<0?-1:1;
    const u=snow.u+side*travel*.54;
    const along=halfBlade*Math.max(-1.08,Math.min(1.08,u));
    const scatter=settled?Math.sin(snow.angle*81+snow.u*53)*5:0;
    const front=direction*(6+snow.d*.8+scatter);
    const x=p.cx+along*cos-front*sin,y=p.cy+along*sin+front*cos;
    const size=Math.max(5,snow.d*(settled?2.1:1.9));
    ctx.globalAlpha=snow.opacity*(settled&&Math.abs(u)<.9?.48:1);
    ctx.drawImage(flake,x-size/2,y-size/2,size,size);
    if(Math.abs(u)>.85){
      const spread=side*(4+snow.d*1.6);
      ctx.globalAlpha=snow.opacity*.65;
      ctx.drawImage(flake,x+spread*cos-size*.6,y+spread*sin-size*.6,size*1.2,size*1.2);
    }
  }
  ctx.restore();
}
function sweptArea(x,a,b){
  const area=new Path2D()
  const steps=Math.max(1,Math.ceil(Math.abs(b-a)/.035));
  let prev=pose(x,a);
  for(let i=1;i<=steps;i++){
    const next=pose(x,a+(b-a)*i/steps)
    area.moveTo(prev.x1,prev.y1)
    area.lineTo(prev.x2,prev.y2)
    area.lineTo(next.x2,next.y2)
    area.lineTo(next.x1,next.y1)
    area.closePath()
    prev=next
  }
  return area
}
function sweep(blade,a,b,finish){
  const x=blade.x,area=sweptArea(x,a,b)
  frost.fill(area)
  // External blades remove drops but leave the thin interior film intact.
  for(let j=drops.length-1;j>=0;j--)if(frost.isPointInPath(area,drops[j].x,drops[j].y))drops.splice(j,1)
  const lo=Math.min(a,b),hi=Math.max(a,b);
  const pending=blade.flakes;
  let count=0;
  for(const snow of pending){
    if(snow.angle>=lo&&snow.angle<=hi)blade.load.push(snow);
    else pending[count++]=snow;
  }
  pending.length=count;
  if(blade.load.length||salt>.025){
    // Thin wet trails follow fixed points along the rubber.
    const start=pose(x,a);
    for(const offset of [-122,-116,-45,74,78,139]){
      const dx=start.cx-x+offset*Math.cos(start.rubber);
      const dy=start.cy-pivotY+offset*Math.sin(start.rubber);
      const from=Math.atan2(dy,dx);
      const moisture=.5+.5*Math.sin(5*b+offset*.13);
      wet.strokeStyle=(salt>.1?'rgba(181,165,144,':'rgba(220,229,240,')+(.015+(.055+.09*salt)*moisture)+')';
      wet.lineWidth=offset===-45||offset===74?3.5:1.2;
      wet.beginPath();
      wet.arc(x,pivotY,Math.hypot(dx,dy),from,from+b-a,b<a);
      wet.stroke();
    }
    if(finish){
      frost.globalCompositeOperation='source-over';
      if(blade.load.length)snowLine(frost,blade,b,Math.sign(b-a),true);
      blade.load.length=0;
      frost.globalCompositeOperation='destination-out';
    }
  }
}
function blade(c,x,a,look){
  const {cx,cy,rubber}=pose(x,a);
  c.save();
  c.lineCap='round';
  function line(color,width,x1,y1,x2,y2){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  }
  const light=reflections[look]||reflections[0];
  c.translate(x,pivotY);c.rotate(a+parkAngle);
  line('#100c09',10,0,0,58,0);
  line('#191410',6,52,0,armLength,0);
  c.globalAlpha=.46;
  line(light,1,6,-3,armLength-4,-2);
  c.restore();
  c.fillStyle='#100c09';
  c.beginPath();c.arc(x,pivotY,10,0,Math.PI*2);c.fill();
  c.fillStyle='#382a20';
  c.beginPath();c.arc(x,pivotY,4,0,Math.PI*2);c.fill();
  c.save();c.translate(cx,cy);c.rotate(rubber);c.lineCap='round';
  line('#0c0907',10,-halfBlade,0,halfBlade,0);
  line('#1c1510',5,-halfBlade+3,-1,halfBlade-3,-1);
  const edge=c.createLinearGradient(-halfBlade,0,halfBlade,0);
  edge.addColorStop(0,'#241a12');
  edge.addColorStop(.4,light);
  edge.addColorStop(1,'#291d14');
  c.globalAlpha=.52;
  line(edge,1.3,-halfBlade+2,-3,halfBlade-2,-3);
  c.globalAlpha=1;
  c.fillStyle='#100c09';c.fillRect(-28,-7,56,14);
  c.fillStyle='#36271b';c.fillRect(-23,-4,46,3);
  c.fillStyle='#100c09';c.fillRect(-16,-4,32,8);
  c.fillStyle='#57402d';c.fillRect(-4,-2,8,4);
  c.restore();
}
let deposits=0
// Slush hits the outside layer. The existing swept polygons remove the
// splashes and the refracting beads together, leaving thin dirty arcs.
let sprayCarry=0,salt=0
function splash(spray,dt){
  salt*=Math.exp(-dt*.44)
  if(!spray?.strength)return
  const {strength,side,wet:water}=spray
  salt=Math.min(1,salt+dt*strength*water*4)
  deposits=Math.min(1,deposits+dt*strength*5)
  sprayCarry+=dt*strength*670
  frost.save()
  while(sprayCarry>=1){
    sprayCarry--
    const x=820+side*272+(Math.random()-.5)*675
    const y=415-255*Math.random()**1.65
    const r=1+Math.random()**3*9
    frost.globalAlpha=.16+Math.random()*.37
    frost.fillStyle=Math.random()<water?'#827366':'#d7e1eb'
    frost.beginPath()
    frost.ellipse(x,y,r*.64,r*1.5,side*.77,0,Math.PI*2)
    frost.fill()
    if(r>4&&drops.length<125)drops.push({x,y,r:Math.min(4.2,r*.46),seed:Math.random()*6.28,melt:0})
  }
  frost.restore()
}

function reflectedDials(ctx,cluster,car){
  if(!cluster)return
  reflection.clearRect(0,0,164,52)
  reflection.drawImage(cluster,0,0,164,52)
  const {ride,head,cabinLight}=car
  const dim=1/(1+2.6*cabinLight.r+1.5*(car.eye||0))
  const x=718+ride.roll*90-head.lean*140,y=391+ride.pitch*56+head.nod*90
  ctx.save()
  ctx.globalCompositeOperation='screen'
  ctx.globalAlpha=(.135+.07*car.dark)*dim
  ctx.translate(x,y)
  ctx.transform(1,-.018,-.22,-1,0,0)
  ctx.drawImage(reflection.canvas,-195,-39,390,78)
  // Fainter second image from the outer surface of the laminated pane.
  ctx.globalAlpha*=.28
  ctx.drawImage(reflection.canvas,-194,-36,390,78)
  ctx.restore()
}

export function glass(ctx,w,h,dt,snow,speed,wipe,wind,auto,look=0,heat=1,spray=null,car=null,cluster=null){
  const bank=car?.bankHit
  deposits=Math.min(1,deposits+dt*snow*(.37+.016*speed+.09*Math.abs(wind)))
  if(!snow)deposits=Math.max(0,deposits-dt*.3)

  if(!frost){
    prepare();
    for(let n=0;n<440*snow;n++)impact(n%3===0);
    for(let n=0;n<330*snow;n++){deposit(ice);deposit(innerIce);}
  }
  if(bank?.front&&bank.strength>.14){
    frost.globalCompositeOperation="source-over"
    const {side,strength}=bank
    // Loose clumps land on the struck side of the windscreen. The same
    // melt and wiper paths apply to them as to falling snow.
    for(let i=0;i<strength*67;i++){
      const x=820+side*(492-Math.random()**1.5*555)
      const y=421-Math.random()**1.35*(85+211*strength)
      stick(x,y)
    }
    deposits=Math.min(1,deposits+strength*1.6)
  }
  if(car?.firGlass){
    const {across,down}=car.firGlass
    frost.globalCompositeOperation='source-over'
    for(let i=0;i<10;i++)stick(875+446*across+48*(Math.random()-.5),122+272*down+42*(Math.random()-.5))
    deposits=1
  }
  splash(spray,dt)
  if(auto&&deposits>=1&&(snow>0||salt>.025||bank?.front||car?.firGlass))wipe=true
  if(wipe && phase>=1){phase=0;deposits=0}
  water(dt,heat,snow,car)
  age+=dt;
  if(age>.33){
    frost.globalCompositeOperation='destination-out';
    frost.globalAlpha=1-Math.exp(-age*(snow>.05?.027+.37*warmth:.75));
    frost.fillRect(0,0,W,435);
    wet.globalCompositeOperation='destination-out';
    wet.globalAlpha=1-Math.exp(-age*.8);
    wet.fillRect(0,0,W,435);
    wet.globalCompositeOperation='source-over';
    wet.globalAlpha=1;
    for(const blade of blades){
      for(const snow of blade.flakes)snow.opacity*=1-frost.globalAlpha;
      blade.flakes=blade.flakes.filter(snow=>snow.opacity>.04);
    }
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
  carry+=Math.min(.1,dt)*snow*(75+speed*7);
  while(carry>=1){impact(Math.random()<.13);carry--;}
  const old=phase;
  phase=Math.min(1,phase+dt/.97);
  if(old<1){
    frost.globalCompositeOperation='destination-out';frost.globalAlpha=1;
    for(const arm of blades){
      const a=wipeAngle(phase),b=wipeAngle(old);
      if(old<.5&&phase>=.5){
        sweep(arm,b,wipeAngle(.5),true);
        if(phase>.5)sweep(arm,wipeAngle(.5),a,false);
      }else sweep(arm,b,a,phase===1);
    }
  }
  if(!ctx)return phase;
  ctx.save();
  ctx.scale(w/W,h/H);
  updateFilm(car?.windowOpen??0)
  ctx.save()
  ctx.clip(windshield,'evenodd')
  ctx.globalAlpha=mist*mist*(.17+.59*snow)
  ctx.drawImage(edgeIce.canvas,0,0)
  reflectedDials(ctx,cluster,car)
  ctx.globalAlpha=1
  ctx.drawImage(frost.canvas,0,0);
  ctx.drawImage(wet.canvas,0,0);

  for(const arm of blades)if(arm.load.length)snowLine(ctx,arm,wipeAngle(phase),phase<.5?-1:1,false);
  ctx.restore()
  for(const x of pivots)blade(ctx,x,wipeAngle(phase),look);
  ctx.restore();
  return phase;
}
