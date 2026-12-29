import {elevation,grade} from './terrain.js'
import {rounded,winterSky,coachwork,wheels,fenders} from './car.js?v=6';
import {winterCoat} from './coat.js';
import {ribbons} from './marks.js?v=6';
import {plume} from './plume.js?v=4';
import {roofTree} from './fir.js';
import {touch,strike,coast} from './crash.js';
import {debris} from './debris.js?v=2';
import {bridge,ground,railed,serviceSide} from './route.js';
// Bulbs differ from car to car: tired, ordinary and cold white ones.
const bulbs=[[0xffc27a,.74],[0xffe2b4,1],[0xffe8c4,1],[0xdfe9ff,1.12]];
// Local +Z points toward the player. Batch bodywork and luminous trim separately.
export function traffic(T,scene,road){
  const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:62,specular:0x57524d,envMap:winterSky(T),reflectivity:.092,combine:T.MixOperation});
  const windowMat=new T.MeshPhongMaterial({color:0x11151d,emissive:0x080a0c,shininess:85,specular:0x89857d,envMap:winterSky(T),reflectivity:.29,combine:T.MixOperation});
  function surface(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  const screen=surface(384,192,g=>{
    const tint=g.createLinearGradient(0,0,0,192);
    tint.addColorStop(0,'#1b1916');tint.addColorStop(.4,'#645a54');tint.addColorStop(1,'#141317');
    g.fillStyle=tint;g.fillRect(0,0,384,192);g.fillStyle='#100e10';
    g.fillRect(0,159,384,33);g.fillRect(185,0,6,36);g.fillRect(156,32,63,12);
    for(const x of [88,290]){g.beginPath();g.roundRect(x-44,86,88,82,16);g.fill()}
    g.beginPath();g.ellipse(289,80,22,32,.16,0,Math.PI*2);g.fill();
    g.beginPath();g.ellipse(282,141,54,39,-.1,0,Math.PI*2);g.fill();
    g.strokeStyle='#121110';g.lineWidth=9;g.strokeRect(0,0,384,192);
    for(let i=0;i<1000;i++){g.fillStyle='#fff5df42';g.fillRect(Math.random()*384,192-Math.random()**3*22,2,2)}
  });
  const windowFace=new T.MeshBasicMaterial({map:screen,envMap:winterSky(T),combine:T.MixOperation,reflectivity:.21});
  const lens=surface(256,96,g=>{
    const gradient=g.createLinearGradient(0,0,0,96);
    for(const [k,c] of [[0,'#131111'],[.17,'#e1ddc2'],[.34,'#837559'],[.67,'#fff7dd'],[1,'#403625']])gradient.addColorStop(k,c);
    g.fillStyle=gradient;g.fillRect(0,0,256,96);
    for(const x of [68,184]){
      const light=g.createRadialGradient(x,46,3,x,46,53);
      for(const [k,c] of [[0,'#ffffff'],[.38,'#fffde7'],[.82,'#e6c594'],[.95,'#513620'],[1,'#e1bd8377']])light.addColorStop(k,c);
      g.fillStyle=light;g.fillRect(x-58,0,116,96);
    }
    g.fillStyle='#3c2c1a55';for(let i=0;i<256;i+=6)g.fillRect(i,0,1,96);
  });
  const lensMat=new T.MeshBasicMaterial({map:lens});
  const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [t,a] of [[0,1],[.08,.72],[.22,.28],[.5,.075],[1,0]])
    grad.addColorStop(t,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(cv);
  const glow=new T.SpriteMaterial({map:tex,opacity:.76,color:0xffe6af,blending:T.AdditiveBlending,depthWrite:false,transparent:true});
  const pool=new T.MeshBasicMaterial({map:tex,color:0xffdfa6,blending:T.AdditiveBlending,transparent:true,opacity:.48,depthWrite:false});
  const poolGeo=new T.PlaneGeometry(6.6,17).rotateX(-Math.PI/2);
  function build(type,body){
    const g=new T.Group(),shell=new T.Group(),van=type===2,wagon=type===1,suv=type===3;
    const headlights=g.userData.headlights={lens:lensMat.clone(),dead:lensMat.clone(),glow:glow.clone(),pool:pool.clone(),tint:new T.Color(),power:1}
    headlights.dead.color.setScalar(.13);
    const tails=g.userData.tails={lamp:new T.MeshBasicMaterial({toneMapped:false}),glow:glow.clone(),pool:pool.clone()};
    tails.blink=glow.clone();tails.blink.color.setHex(0xff8a18);tails.blink.opacity=0;tails.blinkers=[];
    tails.glow.color.setHex(0xff2412);tails.pool.color.setHex(0xff2010);tails.halos=[]
    const dark=0x141519,glass=0x22303a,trim=0x969da4,snow=0xd4dce4;
    const w=van?1.98:suv?1.835:wagon?1.79:1.705,h=van?1.15:suv?1.044:wagon?.954:.865,roof=van?2.13:suv?1.796:wagon?1.565:1.428;
    const f=van?1.71:suv?1.064:wagon?1.23:1.067,b=van||wagon||suv?-2.02:-1.48;
    const axle=van?1.411:suv?1.277:wagon?1.336:1.292,radius=van?.352:suv?.369:wagon?.326:.312;
    g.userData.roll=wheels(T,g,w/2,axle,radius,type+1,1);
    // The wheels stay on the road. The wheel wells lean with the body.
    shell.add(...g.children.filter(child=>child.isMesh));g.add(shell);
    const coat=winterCoat(fenders(T,paint,axle,radius),axle,h);
    Object.assign(g.userData,{shell,half:w/2+.02,coat:coat.look,lamps:[],track:w/2-radius*.276,axle});
    const groups=[[],[]];
    function part(geo,color,x,y,z,lit=false){
      geo.translate(x,y,z);
      const rgb=new T.Color(color);
      groups[+lit].push([geo,rgb]);
    }
    function box(x,y,z,dx,dy,dz,color,lit){
      part(Math.min(dx,dy,dz)>.044?rounded(T,dx,dy,dz,.115):new T.BoxGeometry(dx,dy,dz),color,x,y,z,lit);
    }
    box(0,.37,0,w-.51,.24,4,dark);
    const half=w*.5,front=f-(van?.372:suv?.401:wagon?.698:.646),back=b+(van||wagon||suv?.14:.549);
    part(coachwork(T,[
      [.244,half-.1,-1.928,1.98,.147],[.32,half-.035,-2.05,2.088,.159],
      [.458,half,-2.109,2.11,.158],[h-.211,half,-2.111,2.11,.147],
      [h-.139,half-.012,-2.09,2.082,.139],[h-.087,half-.036,-2.066,2.023,.163],
      [h-.036,half-.049,-2.05,1.846,.175],[h+.024,half-.082,-1.993,f,.183],
      [h+.04,half-.183,-1.65,f-.15,.216]
    ]),body,0,0,0);
    const cab=new T.Mesh(coachwork(T,[
      [h,half-.049,b,f,.121],[h+.091,half-.061,b+.026,f-.078,.12],
      [roof-.09,half-.14,back-.045,front+.097,.129],[roof,half-.175,back,front,.139]
    ]),windowMat);
    shell.add(cab);
    const sideWindows=surface(512,160,ctx=>{
      const bg=ctx.createLinearGradient(0,0,0,160);
      bg.addColorStop(0,'#131517');bg.addColorStop(.58,'#494949');bg.addColorStop(1,'#231e1a');
      ctx.fillStyle=bg;ctx.fillRect(0,0,512,160);
      ctx.fillStyle='#191919';
      for(const x of [133,312]){
        ctx.beginPath();ctx.roundRect(x,72,49,49,11);ctx.fill();
        ctx.fillRect(x-9,118,71,42);
      }
      ctx.beginPath();ctx.ellipse(382,63,21,34,.14,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(377,128,47,51,.1,0,Math.PI*2);ctx.fill();
      ctx.lineWidth=7;ctx.strokeStyle='#090909';ctx.strokeRect(0,0,512,160);
      ctx.fillRect(240,0,7,160);
      if(suv||wagon)ctx.fillRect(104,0,10,160);
    });
    const paneMat=new T.MeshBasicMaterial({map:sideWindows,envMap:winterSky(T),reflectivity:.173,combine:T.MixOperation,side:T.DoubleSide});
    for(const dir of [-1,1]){
      const panel=new T.BufferGeometry();
      const last=van?.352:b+.085,first=van?.352:back+.065;
      panel.setAttribute('position',new T.Float32BufferAttribute([
        dir*(half-.124),roof-.048,first, dir*(half-.124),roof-.048,front-.018,
        dir*(half-.038),h+.037,last,dir*(half-.038),h+.037,f-.087],3));
      panel.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,0,0,1,0],2));
      panel.setIndex([0,2,1,1,2,3]);panel.computeVertexNormals();shell.add(new T.Mesh(panel,paneMat));
    }
    const top=half-.138;
    part(coachwork(T,[
      [roof-.045,top,back-.054,front+.062,.134],[roof-.012,top+.011,back-.048,front+.045,.144],
      [roof+.032,top-.031,back+.026,front-.021,.16],[roof+.071,top-.15,back+.14,front-.126,.193],
      [roof+.078,top-.258,back+.27,front-.227,.204]
    ]),body,0,0,0);
    // A slab of snow nobody bothered to sweep off.
    const slab=coachwork(T,[
      [roof+.02,top-.075,back+.03,front-.09,.17],[roof+.1,top-.07,back+.025,front-.1,.18],
      [roof+.137,top-.1,back+.06,front-.15,.2],[roof+.155,top-.19,back+.17,front-.28,.2]
    ]),lumps=slab.attributes.position;
    for(let i=0;i<lumps.count;i++){
      const x=lumps.getX(i),z=lumps.getZ(i);
      lumps.setXYZ(i,x*(1+.03*Math.sin(z*9+type)),lumps.getY(i)+.014*Math.sin(z*5.1+x*4+type)+.008*Math.sin(x*13),z);
    }
    slab.computeVertexNormals();
    const cap=new T.Mesh(slab,new T.MeshLambertMaterial({color:0xc6ceda}));shell.add(cap);
    Object.assign(g.userData,{cap,roof:roof+.078,rack:front});
    const wind=new T.PlaneGeometry(w-.236,Math.hypot(f-front,roof-h)*.926),a=wind.attributes.position;
    for(let i=0;i<4;i++)if(a.getY(i)>0)a.setX(i,a.getX(i)*.866);
    const ws=new T.Mesh(wind,windowFace);ws.rotation.x=-Math.atan2(f-front,roof-h);
    ws.position.set(0,(roof+h)/2,(f+front)/2+.049);shell.add(ws);
    box(0,h-.225,2.085,w*.466,.194,.081,dark);
    part(new T.CylinderGeometry(.062,.062,.032,20).rotateX(Math.PI/2),trim,0,h-.225,2.159);
    box(0,.307,2.11,w*.57,.09,.046,dark);
    for(const dir of [-1,1]){
      box(dir*.584,.326,2.115,.154,.065,.044,0xffd686,true);
      box(dir*.35,h+.049,f-.012,.58,.019,.027,dark);
      for(const z of [-1.12,-.20])box(dir*w*.5,h-.102,z,.036,.041,.19,trim);
      if(wagon||suv){
        box(dir*.556,roof+.113,-.692,.051,.056,1.98,trim);
        for(const z of [-1.527,.125])box(dir*.556,roof+.062,z,.095,.123,.164,dark);
      }
      if(van){
        const cargo=rounded(T,.148,1.026,2.307,.06),cargoPos=cargo.attributes.position;
        for(let i=0;i<cargoPos.count;i++)cargoPos.setX(i,cargoPos.getX(i)-dir*cargoPos.getY(i)*.111);
        part(cargo,body,dir*(half-.14),1.63,-.81);
        for(let l=0;l<3;l++)box(dir*(half-.071-l*.0055),1.707+l*.05,-1.31,.015,.022,.37,dark);
      }
    }
    for(let n=0;n<4;n++)box(0,h-.291+n*.044,2.136,w*.45,.009,.02,trim);
    for(const dir of [-1,1]){
      box(0,.424,dir*2.075,w-.043,.184,.174,wagon?body:dark);
      box(0,.467,dir*2.164,w-.116,.019,.016,trim);
      box(0,.398,dir*2.174,.546,.14,.026,dark);
      const tag=surface(256,60,ctx=>{
        ctx.fillStyle='#cdc8b6';ctx.fillRect(0,0,256,60);ctx.fillStyle='#161514';
        ctx.font='bold 43px Arial';ctx.fillText(['M 231 CO','A 694 XP','B 047 AH','P 836 TA'][type],6,46,176);
        ctx.fillRect(189,0,2,60);ctx.font='bold 32px Arial';ctx.fillText('  47',193,32);ctx.font='bold 17px Arial';ctx.fillText('RUS',197,51);
      });
      const plate=new T.Mesh(new T.PlaneGeometry(.516,.111),new T.MeshBasicMaterial({map:tag,color:0xbdb6a4}));
      plate.position.set(0,.398,dir*2.191);plate.rotation.y=dir>0?0:Math.PI;shell.add(plate);
    }
    for(const sign of [-1,1]){
      const flank=sign*w/2;
      for(const [lo,hi] of [[b,back],[-.42,-.42],[f,front]]){
        const pillar=new T.BoxGeometry(.074,roof-h,.086),a=pillar.attributes.position;
        for(let j=0;j<a.count;j++)if(a.getY(j)>0){
          a.setX(j,a.getX(j)-sign*(w-.07)*.06);
          a.setZ(j,a.getZ(j)+hi-lo);
        }
        part(pillar,body,flank-sign*.035,(roof+h)/2,lo);
      }
      box(flank,h-.234,0,.026,.032,1.702,dark);
      for(const z of [-1.012,-.412,.79])box(flank,h-.297,z,.006,.22,.012,dark);
      box(flank-sign*.048,h+.021,(b+f)/2,.035,.041,f-b-.082,trim);
      if(suv){
        box(flank,.32,0,.088,.074,1.66,trim);
        box(flank-sign*.076,1.397,-1.263,.059,.706,.099,body);
      }
      box(flank+sign*.09,h+.082,f-.27,.213,.13,.108,dark);
      const tail=new T.Mesh(new T.BoxGeometry(.37,.16,.036),tails.lamp);
      tail.position.set(sign*.6,h-.19,-2.116);shell.add(tail);
      const ember=new T.Sprite(tails.glow);ember.position.set(sign*.6,h-.19,-2.2);shell.add(ember);
      tails.halos.push(ember);
      for(const [side,along] of [[half-.07,2.19],[.8,-2.2]]){
        const blink=new T.Sprite(tails.blink);blink.position.set(sign*side,h-.2,along);blink.scale.setScalar(.85);
        blink.visible=false;shell.add(blink);tails.blinkers.push(blink);
      }
      const x=sign*(half-.259),y=h-.222;
      const angle=sign*(wagon?.164:van?.032:.087);
      const surround=rounded(T,.435,.194,.095,.044);surround.rotateZ(angle);part(surround,dark,x,y,2.079);
      const lamp=new T.Mesh(suv?new T.CircleGeometry(.098,24):new T.PlaneGeometry(van?.39:.346,van?.178:.139),headlights.lens);
      lamp.position.set(x,y,2.132);lamp.rotation.z=angle;shell.add(lamp);
      box(x+sign*.19,y+.016,2.13,.052,.129,.025,0xf29a39,true);
      const halo=new T.Sprite(headlights.glow);halo.scale.set(2.45,1.79,1);halo.position.set(x,y,2.196);shell.add(halo);
      g.userData.lamps.push({lamp,halo});
    }
    groups.forEach((batch,j)=>{
      const pos=[],norm=[],colors=[];
      for(const [geo,c] of batch){
        const a=geo.attributes.position,n=geo.attributes.normal;
        for(const k of geo.index.array){
          pos.push(a.getX(k),a.getY(k),a.getZ(k));
          norm.push(n.getX(k),n.getY(k),n.getZ(k));
          colors.push(c.r,c.g,c.b);
        }
        geo.dispose();
      }
      const result=new T.BufferGeometry();
      for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])
        result.setAttribute(key,new T.Float32BufferAttribute(data,3));
      if(pos.length)shell.add(new T.Mesh(result,j?light:coat.material));
    });
    const shade=new T.Mesh(poolGeo,new T.MeshBasicMaterial({map:tex,color:0x08090a,transparent:true,opacity:.91,depthWrite:false}));shade.position.y=.045;shade.scale.set(.74,.58,1);g.add(shade);
    const beam=new T.Mesh(poolGeo,headlights.pool);beam.position.set(0,.036,6.6);g.add(beam);
    headlights.beam=beam;
    const blush=new T.Mesh(poolGeo,tails.pool);blush.position.set(0,.034,-3.1);blush.scale.set(.85,1,.33);g.add(blush);
    scene.add(g);return g;
  }
  const fleet=[0x963c2b,0x426576,0xaaa79a,0x375541].map((c,k)=>({
    g:build(k,c),v:[14,17,12,16][k],dir:k%2?1:-1, start:[93,65,231,211][k], speed:0
  }));


  const trails=fleet.map(()=>ribbons(T,scene,road,{wheels:2,quads:330,step:.6,reach:190}));
  const dust=plume(T,scene),shards=debris(T,scene);
  const weights=[1,1.1,1.6,1.35];

  // Every car that comes onto the road is a different one: its snow, salt,
  // bulbs and habits change. One in sixty carries a fir home on the roof.
  const tree=roofTree(T);
  // Add ?tree to the address to see it right away.
  const always=new URLSearchParams(location.search).has('tree');
  let fallen=null;
  function dress(a){
    const {coat,cap,headlights,lamps,shell,roof,rack}=a.g.userData;
    a.snowed=.45+.55*Math.random();
    coat.salt.value=.25+.75*Math.random();
    coat.patch.value=50*Math.random();
    const [hue,power]=bulbs[Math.floor(Math.random()*bulbs.length)];
    const dead=Math.random()<.09?Math.floor(Math.random()*2):-1;
    headlights.tint.setHex(hue);
    headlights.power=power*(dead<0?1:.6);
    lamps.forEach(({lamp,halo},n)=>{
      lamp.material=n===dead?headlights.dead:headlights.lens;
      halo.visible=n!==dead;
    });
    headlights.glow.color.copy(headlights.tint);
    headlights.pool.color.copy(headlights.tint);
    a.habit={shift:.36*Math.random()-.18,phase:100*Math.random(),nerve:1.9+.9*Math.random(),reaction:.25+.4*Math.random()};
    a.accel=a.turn=a.brake=a.closing=0;a.braking=a.fresh=false;a.far=null;
    a.pose={y:0,pitch:0,roll:0,vy:0,vp:0,vr:0};
    if(tree.parent===shell){tree.removeFromParent();fallen=null}
    if(!tree.parent&&(always||Math.random()<1/60)){
      tree.position.set(0,roof,rack+.12);tree.rotation.set(0,0,0);
      for(const rope of tree.userData.ropes)rope.visible=true;
      shell.add(tree);
    }
    cap.visible=tree.parent!==shell&&a.snowed>.73;
  }
  // Nobody keeps a perfect line on a snowy road.
  const drift=(a,d)=>a.habit.shift+.13*Math.sin(d*.031+a.habit.phase)+.06*Math.sin(d*.083+a.habit.phase*2);

  // The speed a careful driver holds here, already braking for the bend ahead.
  function prudent(a){
    let square=a.v*a.v;
    for(let ahead=0;ahead<=60;ahead+=5){
      const d=a.d+a.dir*ahead,slope=(road(d+3)-road(d-3))/6;
      const bend=Math.abs(road(d+3)-2*road(d)+road(d-3))/9/(1+slope*slope)**1.5;
      square=Math.min(square,a.habit.nerve/Math.max(bend,.001)+3.2*ahead);
    }
    return Math.sqrt(square);
  }

  // The body follows the road, the bends and the pedals on soft springs.
  function lean(a,dt,pull){
    const {shell,tails}=a.g.userData,p=a.pose,soft=[1,1.05,1.5,1.25][fleet.indexOf(a)];
    const pace=Math.min(1,a.speed/12),k=a.d+a.habit.phase;
    const y=pace*(.008*Math.sin(k*.42)+.004*Math.sin(k*1.07));
    const pitch=-.03*soft*Math.tanh(a.accel/6)+pace*.005*Math.sin(k*.59);
    const roll=-.05*soft*Math.tanh(pull/6)+pace*.006*soft*Math.sin(k*.37+1);
    for(let t=dt;t>0;t-=1/60){
      const h=Math.min(t,1/60);
      p.vy+=(420*(y-p.y)-22*p.vy)*h;p.y+=p.vy*h;
      p.vp+=(200*(pitch-p.pitch)-13*p.vp)*h;p.pitch+=p.vp*h;
      p.vr+=(120*(roll-p.roll)-10*p.vr)*h;p.roll+=p.vr*h;
    }
    // Bodies roll about a point above the road, not about the road itself.
    shell.position.set(.35*Math.sin(p.roll),p.y,-.35*Math.sin(p.pitch));
    shell.rotation.set(p.pitch,0,p.roll);
    a.braking=a.accel<(a.braking?-.4:-.9);
    a.brake+=((a.pedal||a.braking?1:0)-a.brake)*-Math.expm1(-dt*16);
    tails.lamp.color.setRGB(.5+.5*a.brake,.012+.03*a.brake,.006+.012*a.brake);
    tails.glow.opacity=.2+.65*a.brake;
    tails.pool.opacity=.11+.26*a.brake;
    for(const halo of tails.halos)halo.scale.setScalar(.75+.8*a.brake);
  }

  // One real light follows the nearest oncoming car and fades between cars.
  const headlight=new T.SpotLight(0xffe4b8,0,48,.5,.8,1);
  scene.add(headlight,headlight.target);
  let lit=null,level=0;
  function shine(s,dt){
    let next=null;
    for(const a of fleet){
      const gap=a.d-s.d;
      if(a.dir<0&&gap>-1.5&&gap<75&&(!next||a.d<next.d))next=a;
    }
    if(next===lit)level=Math.min(1,level+dt*1.6);
    else{
      level=Math.max(0,level-dt*4);
      if(!level)lit=next;
    }
    const high=lit?.high??0;
    let bulb=1;
    if(lit){
      const {tint,power}=lit.g.userData.headlights;
      headlight.color.copy(tint);bulb=power;
      const yaw=lit.g.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw),{x,z}=lit.g.position;
      const reach=17+16*high;
      const height=elevation(-z),slope=grade(-z)*cos;
      headlight.position.set(x+2.3*sin,height+.72-2.3*slope,z+2.3*cos);
      headlight.target.position.set(x+reach*sin,height-.35-reach*slope,z+reach*cos);
      // The painted pool of light gives way to the real one.
      lit.g.userData.headlights.pool.opacity*=1-.75*level;
    }
    headlight.intensity=(34+14*high)*level*bulb;
    headlight.userData.glow=.95*level*bulb;
    headlight.userData.lenses=lit?.g.userData.lamps;
    s.oncoming=headlight;
  }

  let prev=0;
  const clamp=T.MathUtils.clamp,white=new T.Color(1,1,1);
  const lights=fleet.map(()=>({headlight:true,across:0,ahead:0,strength:0}))
  function illuminate(car,light,s,gap,dt){
    const {headlights}=car.g.userData
    const target=car.flash?+(Math.sin(car.flash*19)>-.2):car.dir<0&&(gap>50||gap< -12)?1:0
    car.high=(car.high??target)
    car.high+=(target-car.high)*(-Math.expm1(-dt*11))
    const power=car.high
    headlights.pool.opacity=(.46+.44*power)*headlights.power
    headlights.glow.opacity=(.48+.50*power)*Math.min(1,headlights.power+.2)
    headlights.lens.color.copy(headlights.tint).lerp(white,.55).multiplyScalar(.68+.32*power)
    headlights.beam.scale.y=1+1.35*power
    headlights.beam.position.z=6.6+10.5*power
    const yaw=car.g.rotation.y
    const dx=car.g.position.x+2.13*Math.sin(yaw)-s.x
    const dz=gap-2.13*Math.cos(yaw)
    const forward=dz*Math.cos(yaw)-dx*Math.sin(yaw)
    const lateral=dx*Math.cos(yaw)+dz*Math.sin(yaw)
    const distance=Math.hypot(dx,dz)
    const facing=dz*Math.cos(s.yaw)+dx*Math.sin(s.yaw)
    const falloff=1-T.MathUtils.smoothstep(distance,6,32)
    const spread=4.5+Math.max(0,forward)*.4
    const cone=1/(1+(lateral/spread)**2)
    light.strength=falloff*cone*T.MathUtils.smoothstep(forward,-2,3)*
      T.MathUtils.smoothstep(facing,-3,2)*(.88+.12*power)
    light.across=dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw)
    light.ahead=facing
  }
  // A driver is on the road ('road'), out of control after a blow ('loose'),
  // steering back or to the shoulder ('steer') or standing there ('parked').
  function place(a,d){
    dress(a);
    a.d=d;a.lane=2.8*a.dir+drift(a,d);a.lastLane=a.lane;a.speed=prudent(a);
    a.mode='road';a.blow=0;a.skew=0;a.spin=0;a.timer=0;a.alarm=0;a.flash=0;a.honk=0;a.stuck=0;a.pedal=false;
    a.hazard=false;a.pull=0;a.heading=route(a);a.goal=0;
  }
  // Heading of a car that follows the road, 0 is along +d.
  const slope=d=>(road(d+2)-road(d-2))*.25;
  const route=a=>(a.dir>0?0:Math.PI)+Math.atan(slope(a.d)+(a.turn||0));
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  for(const [k,a] of fleet.entries()){
    a.mass=weights[k];a.half=a.g.userData.half;a.long=2.15;place(a,a.start);
  }
  // What the driver hears of each car: distance, side, approach, pace, size.
  const passing=fleet.map((a,k)=>({near:0,across:0,closing:0,pace:0,deep:k===2}));

  // Everything that stands on the road: how wide it is across the lane.
  const obstacles=[];
  function survey(s,dt,offset){
    obstacles.length=0;
    const add=(it,d,lane,yaw,half,long)=>obstacles.push({it,d,lane,
      wide:half*Math.abs(Math.cos(yaw))+long*Math.abs(Math.sin(yaw))});
    for(const a of fleet)if(a.mode==='parked'||a.mode==='loose')add(a,a.d,a.lane,a.heading-Math.atan(slope(a.d)),a.half,a.long);
    s.stood=s.v<1.5?(s.stood||0)+dt:0;
    if(s.stood>1.2)add(s,s.d,offset,s.yaw-Math.atan(slope(s.d)),.9,2.2);
    if(fallen?.still&&Math.abs(fallen.lane)<5)add(tree,fallen.d,fallen.lane,fallen.yaw,.5,1.3);
  }
  // Where to drive and how fast: the lane, obstacles, cars ahead, the player.
  function decide(a,s,dt,offset){
    const plan={lane:2.8*a.dir+drift(a,a.d),pace:prudent(a),swerve:1.6};
    const hold=(ahead,room)=>{plan.pace=Math.min(plan.pace,Math.max(0,(ahead-room)*.8))};
    a.passing=false;
    let waiting=false;
    for(const o of obstacles){
      if(o.it===a)continue;
      const ahead=(o.d-a.d)*a.dir,q=o.lane*a.dir,clear=o.wide+a.half+.3;
      if(ahead<-5.5||ahead>42||Math.abs(q-2.8)>clear)continue;
      const right=q+clear,left=q-clear;
      const lane=right<=4.7?right:left;
      let free=lane>-3.9;
      if(free&&lane<1.6&&ahead>4){
        // The other half of the road is needed: let those who have it go first.
        for(const b of fleet)if(b!==a&&b.dir!==a.dir&&b.mode!=='parked'&&b.mode!=='loose'){
          const gap=(b.d-a.d)*a.dir;
          if(gap>-4&&gap<ahead+45&&(a.dir>0||b.passing))free=false;
        }
        const gap=(s.d-a.d)*a.dir,towards=s.v*Math.cos(s.yaw-s.slip)*(s.direction||1)*a.dir<-1;
        if(o.it!==s&&gap>0&&gap<ahead+55&&towards)free=false;
      }
      if(free){
        plan.lane=lane*a.dir;plan.pace=Math.min(plan.pace,Math.max(5,ahead*.5));a.passing=true;
        if(Math.abs(a.lane-plan.lane)>.5)hold(ahead,ahead>5.2?4.6:-9);
      }else{hold(ahead,8.5);waiting=true}
    }
    const other=fleet[fleet.indexOf(a)^2],ahead=(other.d-a.d)*a.dir; // two cars per direction
    if(ahead>0&&Math.abs(other.lane-a.lane)<2.4&&other.mode!=='parked')hold(ahead,7);
    const gap=(s.d-a.d)*a.dir,width=a.half+1.15,drifting=Math.sin(s.yaw-s.slip-Math.atan(slope(s.d)))*s.v*(s.direction||1);
    if(a.dir>0&&gap>0&&!a.passing&&Math.abs(offset-a.lane)<width+.5){
      hold(gap,7);
      if(gap<16&&s.v<2)waiting=true;
    }
    a.stuck=waiting&&a.speed<1?a.stuck+dt:0;
    if(a.stuck>2.5){a.honk=.35;a.stuck=-3-4*Math.random()}

    // The player comes head-on in this lane.
    a.flash=0;
    if(a.dir<0&&gap>0&&gap<95){
      const closing=a.speed+Math.max(0,s.v*Math.cos(s.yaw-s.slip)*(s.direction||1)),left=(gap-4.3)/Math.max(1,closing);
      const meets=offset+drifting*Math.min(.8,Math.max(0,left)*.5);
      // How much the two cars would overlap where they meet, over a narrow margin.
      const miss=Math.min(Math.abs(offset-a.lane),Math.abs(meets-a.lane),Math.abs(meets+2.8))-a.half-.865;
      const danger=left<2.5&&s.v>3&&miss<.2;
      a.alarm=danger?a.alarm+dt:Math.max(0,a.alarm-dt*2);
      if(a.alarm>a.habit.reaction){
        // First a warning with the lights, and only at the last moment aside.
        a.flash=a.alarm;
        if(left<1.7)a.honk=Math.max(a.honk,.25);
        if(left<1.35){
          plan.pace=Math.min(plan.pace,Math.max(3,left*9));
          plan.lane=offset<-3.9?-1.1:-4.75;plan.swerve=3.4;
        }
      }
    }else a.alarm=0;
    return plan;
  }

  function drive(a,s,dt,offset){
    const speed0=a.speed;
    a.px=road(a.d)+a.lane;a.before=a.d;a.pedal=false;
    a.honk=Math.max(0,a.honk-dt);
    if(a.mode==='loose'){
      for(let t=dt;t>0;t-=1/120){
        const h=Math.min(t,1/120);
        a.pull=coast(a,h,a.blow>2.4?.85:.18);
        // Deep snow of the bank stops the car.
        const over=Math.abs(a.x-road(a.d))-5.3,side=Math.sign(a.x-road(a.d));
        if(over>0&&serviceSide(a.d)!==side){
          const drag=Math.exp(-h*(1.5+5*over));
          a.vx*=drag;a.vd*=drag;a.spin*=drag;
          if(over>1.1)a.x=road(a.d)+side*6.4;
        }
        // A railing does not give way.
        if(over>.15&&railed(a.d,side)){
          a.x=road(a.d)+side*5.45;
          if(a.vx*side>0)a.vx*=-.2;
          a.vd*=Math.exp(-h*3);
        }
      }
      a.lane=a.x-road(a.d);a.speed=Math.hypot(a.vx,a.vd);
      a.pedal=a.blow>2.4;
      const sin=Math.sin(a.heading=a.yaw),cos=Math.cos(a.yaw),side=a.vx*cos-a.vd*sin,along=a.vx*sin+a.vd*cos;
      const astray=Math.abs(wrap(a.yaw-route(a)));
      if(a.blow>2.4?a.speed<.25&&Math.abs(a.spin)<.2:Math.abs(side)<.7&&Math.abs(a.spin)<.3){
        a.pull=0;
        if(a.blow>8.5||astray>1.05||a.blow>2.4&&Math.abs(a.lane)>5.4){a.mode='parked';a.speed=0;a.timer=0}
        else{
          a.mode='steer';a.speed=Math.max(0,along);
          a.timer=a.blow>2.4?1.2+1.5*Math.random():0;
          a.goal=a.blow>2.4?4.5*a.dir:0;
          if(!a.goal&&a.blow>.5)a.honk=.5+.5*Math.random();
        }
      }
    }else if(a.mode==='parked'){
      a.speed=0;a.timer+=dt;a.pull=0;
      if(a.timer>.9)a.hazard=true;
      a.pedal=a.timer<.9;
    }else{
      const plan=decide(a,s,dt,offset);
      if(a.mode==='steer'){
        a.timer=Math.max(0,a.timer-dt);
        if(a.goal){plan.lane=a.goal;plan.pace=Math.min(plan.pace,3.2);a.hazard=a.timer<.6}
        if(a.timer)plan.pace=0;
        a.speed=Math.min(a.speed+dt*1.9,Math.max(plan.pace,a.speed-6*dt));
        // Aim at a point ahead in the lane, as a driver would.
        const reach=Math.max(6,a.speed),x=road(a.d)+a.lane;
        const aim=Math.atan2(road(a.d+a.dir*reach)+plan.lane-x,a.dir*reach);
        const bend=clamp(2*Math.sin(wrap(aim-a.heading))/reach,-.2,.2);
        a.heading+=bend*a.speed*dt;a.pull=bend*a.speed**2;
        const nx=x+Math.sin(a.heading)*a.speed*dt;
        a.d+=Math.cos(a.heading)*a.speed*dt;a.lane=nx-road(a.d);
        const off=wrap(a.heading-route(a));
        if(Math.abs(a.lane-plan.lane)<.22&&Math.abs(off)<.12){
          if(a.goal){a.mode='parked';a.timer=1}
          else{a.mode='road';a.skew=off;a.blow=0}
        }
      }else{
        a.speed=Math.max(Math.min(plan.pace,a.speed+dt*1.9),speed0-9*dt);
        a.lane+=clamp(plan.lane-a.lane,-dt*plan.swerve,dt*plan.swerve)*Math.min(1,a.speed/3);
        a.d+=a.dir*a.speed*dt;
        a.pull=a.dir*a.speed**2*(road(a.d+3)-2*road(a.d)+road(a.d-3))/9;
      }
    }
    a.accel+=(clamp((a.speed-speed0)/dt,-9,4)-a.accel)*-Math.expm1(-dt*7);
  }

  // The rigid body behind a car, and the car behind the body again.
  function loosen(a){
    if(a.mode!=='loose'){
      a.x=road(a.d)+a.lane;
      if(a.mode==='road')a.heading=route(a)+a.skew;
      a.yaw=a.heading;a.spin=0;
      const v=a.mode==='road'?a.speed*Math.hypot(1,slope(a.d)):a.speed;
      a.vx=Math.sin(a.yaw)*v;a.vd=Math.cos(a.yaw)*v;
    }
    return a;
  }
  const me={mass:1,half:.865,long:2.15};
  function board(s){
    const dir=s.direction||1,course=s.yaw-s.slip,k=s.knock??={x:0,d:0,spin:0};
    me.x=s.x;me.d=s.d;me.yaw=s.yaw;
    me.vx=dir*Math.sin(course)*s.v+k.x;me.vd=dir*Math.cos(course)*s.v+k.d;
    me.spin=s.v>3?(s.courseRate||0)+(s.slipRate||0):k.spin;
  }
  function alight(s){
    const dir=s.direction||1,sin=Math.sin(me.yaw)*dir,cos=Math.cos(me.yaw)*dir,k=s.knock;
    const along=Math.max(0,me.vx*sin+me.vd*cos),side=me.vx*cos-me.vd*sin;
    // The tires carry a skid of up to 70°. The rest pushes the car bodily.
    const skid=clamp(side,-2.7*along,2.7*along);
    s.x=me.x;s.d=me.d;
    s.v=Math.hypot(along,skid);
    s.slip=-Math.atan2(skid,along||1e-9)*(s.v>.05);
    s.courseRate=0;
    const spin=clamp(me.spin,-2.7,2.7);
    s.slipRate=s.v>3?spin:0;k.spin=s.v>3?0:spin;
    k.x=me.vx-(sin*along+cos*skid);k.d=me.vd-(cos*along-sin*skid);
  }
  // What a push leaves when the wheels cannot roll that way.
  function settle(s,dt){
    const k=s.knock;
    if(!k)return;
    const v=Math.hypot(k.x,k.d);
    if(v){
      s.x+=k.x*dt;s.d+=k.d*dt;
      const left=Math.max(0,1-5*dt/v);k.x*=left;k.d*=left;
    }
    if(k.spin){s.yaw+=k.spin*dt;k.spin-=clamp(k.spin,-6*dt,6*dt)}
  }

  function drop(a,vx,vd){
    if(tree.parent!==a.g.userData.shell)return;
    scene.attach(tree);
    for(const rope of tree.userData.ropes)rope.visible=false;
    fallen={vx,vd,vy:2.2+Math.random(),spin:(Math.random()<.5?-1:1)*(1+1.5*Math.random()),still:false};
    tree.rotation.order='YXZ';
    dust.burst(a,tree.position.x,1.6,-tree.position.z,vx,vd,10,1.5);
  }
  function tumble(s,dt){
    if(tree.parent!==scene||!fallen)return;
    const f=fallen,p=tree.position;
    f.d=-p.z;f.lane=p.x-road(f.d);f.yaw=tree.rotation.y+Math.atan(slope(f.d));
    if(f.d<s.d-90||f.d>s.d+350){tree.removeFromParent();fallen=null;return}
    if(f.still){
      // Driving over it drags it along.
      if(Math.hypot(p.x-s.x,f.d-s.d)<2.3&&s.v>1.5){
        f.vx=Math.sin(s.yaw-s.slip)*s.v*.8;f.vd=Math.cos(s.yaw-s.slip)*s.v*.8*(s.direction||1);
        f.vy=.8;f.spin=2*Math.random()-1;f.still=false;s.v*=.93;
        if(s.ride)s.ride.verticalSpeed+=.35;
        s.impacts.push({force:.06,across:0,own:true});
        dust.burst(fleet[0],p.x,.2,f.d,f.vx,f.vd,8,2);
      }
      return;
    }
    f.vy-=9.8*dt;p.x+=f.vx*dt;p.z-=f.vd*dt;p.y+=f.vy*dt;tree.rotation.y+=f.spin*dt;
    const floor=elevation(-p.z)+ground(f.d,p.x-road(f.d))-.02;
    const down=p.y<=floor;
    if(down){p.y=floor;if(f.vy<-1.5)dust.burst(fleet[0],p.x,.2,f.d,f.vx,f.vd,9,1.6);f.vy=Math.max(0,-f.vy*.22)}
    const level=Math.exp(-dt*(down?14:1.5));
    tree.rotation.x*=level;tree.rotation.z*=level;
    if(down&&f.vy<.5){
      const v=Math.hypot(f.vx,f.vd),left=Math.max(0,1-4.6*dt/Math.max(.01,v));
      f.vx*=left;f.vd*=left;f.spin*=Math.exp(-dt*3);
      if(v<.1){f.still=true;p.y=floor}
    }
  }

  // The visible and audible side of a blow. dv: change of speed of the car.
  function wreck(a,s,hit,blow,dv,own){
    const force=blow.closing,vx=(a.vx+(own?me.vx:0))/(own?2:1),vd=(a.vd+(own?me.vd:0))/(own?2:1);
    if(force>.7){
      const across=clamp(((hit.x-s.x)*Math.cos(s.yaw)-(hit.d-s.d)*Math.sin(s.yaw))/2.5,-.8,.8);
      s.impacts.push({force:Math.min(1,force/15),across,own});
      dust.burst(a,hit.x,.4,hit.d,vx,vd,Math.min(40,Math.round(3+force*2.4)),Math.min(5,.8+force*.3));
      if(force>4)shards.burst(hit.x,hit.d,vx,vd,Math.min(60,Math.round(force*3.4)),Math.min(6,1+force*.28));
    }
    const {coat,cap}=a.g.userData;
    if(dv>2.2){
      // The snow slides off the roof the way the car was going.
      const load=(cap.visible?16:6)*a.snowed;
      dust.burst(a,a.x,a.g.userData.roof,a.d,a.was.vx,a.was.vd,Math.round(load),1.4);
      cap.visible=false;a.snowed*=dv>5?.3:.6;
      drop(a,a.was.vx*.8,a.was.vd*.8);
    }
    const sin=Math.sin(a.yaw),cos=Math.cos(a.yaw),kx=a.vx-a.was.vx,kd=a.vd-a.was.vd;
    a.pose.vr-=clamp(.16*(kx*cos-kd*sin),-1.3,1.3);
    a.pose.vp-=clamp(.11*(kx*sin+kd*cos),-1.1,1.1);
  }
  function collide(a,s,own){
    const b=own?me:s.partner,hit=touch(a,b);
    if(!hit)return null;
    for(const o of own?[a]:[a,b])o.was={vx:o.vx,vd:o.vd};
    const blow=strike(a,b,hit);
    for(const [o,dv] of own?[[a,blow.a]]:[[a,blow.a],[b,blow.b]]){
      o.spin=clamp(o.spin,-3.6,3.6);
      // Repeated scrapes of one accident do not add up, the worst counts.
      o.blow=o.mode==='loose'||o.mode==='steer'||o.mode==='parked'?Math.max(o.blow,dv):dv;
      if(o.mode==='parked'||o.goal)o.blow=Math.max(o.blow,2.5);
      o.mode='loose';o.heading=o.yaw;
      wreck(o,s,hit,blow,dv,own);
    }
    return {hit,blow};
  }
  // Follow both cars along the frame in short steps, or fast ones pass
  // through each other between two pictures.
  function meet(a,s,oldD,oldX){
    if(Math.abs(a.d-s.d)>14+Math.abs(s.d-oldD)+Math.abs(a.d-a.before))return false;
    const ax=road(a.d)+a.lane,x1=s.x,d1=s.d,ad=a.d;
    const steps=clamp(Math.ceil(Math.hypot((x1-oldX)-(ax-a.px),(d1-oldD)-(ad-a.before))/.2),1,60);
    const probe={half:a.half,long:a.long,yaw:a.mode==='road'?route(a)+a.skew:a.mode==='loose'?a.yaw:a.heading};
    board(s);
    for(let i=1;i<=steps;i++){
      const t=i/steps;
      probe.x=a.px+(ax-a.px)*t;probe.d=a.before+(ad-a.before)*t;
      me.x=oldX+(x1-oldX)*t;me.d=oldD+(d1-oldD)*t;
      if(!touch(probe,me))continue;
      loosen(a);a.x=probe.x;a.d=probe.d;
      const vx=me.vx,vd=me.vd,{hit,blow}=collide(a,s,true);
      // Spend the rest of the frame with the new speeds.
      const left=(1-t)*s.frame;
      a.x+=a.vx*left;a.d+=a.vd*left;me.x+=me.vx*left;me.d+=me.vd*left;
      a.lane=a.x-road(a.d);
      alight(s);
      s.scrape=Math.max(s.scrape,blow.slide>1?blow.slide:0);
      const kx=me.vx-vx,kd=me.vd-vd,dv=Math.hypot(kx,kd);
      if(dv>.3){
        const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),ride=s.ride;
        if(ride){
          ride.pitchSpeed+=clamp(.13*(kx*sin+kd*cos),-1.5,1.5);
          ride.rollSpeed+=clamp(.12*(kx*cos-kd*sin),-1.1,1.1);
          ride.verticalSpeed+=Math.min(.35,dv*.03);
        }
        s.jolt=Math.max(s.jolt||0,Math.min(1,dv/9));
        if(dv>2||Math.abs(me.spin)>.5)s.dazed=Math.max(s.dazed||0,.001);
      }
      return blow.closing>.5;
    }
    return false;
  }

  const update = (s,dt,oldD=s.d,oldX=s.x,snow=0)=>{
    s.trafficLights=lights
    s.passing=passing
    s.horn=0;s.impacts=[];s.scrape=0;s.frame=dt
    settle(s,dt);
    if(s.resetTraffic||Math.abs(s.d-prev)>65){
      if(tree.parent===scene){tree.removeFromParent();fallen=null}
      for(const a of fleet)place(a,s.d+a.start)
      s.resetTraffic=false;oldD=s.d;oldX=s.x
    }
    prev=s.d
    let hit=false
    const offset=s.x-road(s.d);
    survey(s,dt,offset);
    for(const [i,a] of fleet.entries()){
      const other=fleet[i^2] // two cars per direction
      if(a.d<s.d-(a.dir>0?155:85))place(a,Math.max(s.d+120,other.d+135))
      if(a.dir>0 && a.d>s.d+350)place(a,Math.min(s.d-100,other.d-130))
      drive(a,s,dt,offset);
    }
    for(const a of fleet)if(meet(a,s,oldD,oldX))hit=true;
    // Cars also run into each other when one of them is out of its lane.
    for(let i=0;i<fleet.length;i++)for(let j=i+1;j<fleet.length;j++){
      const a=fleet[i],b=fleet[j];
      if(a.mode==='road'&&b.mode==='road'||a.mode==='parked'&&b.mode==='parked'||Math.abs(a.d-b.d)>7)continue;
      const bodies=[a,b].map(o=>({half:o.half,long:o.long,x:road(o.d)+o.lane,d:o.d,yaw:o.mode==='road'?route(o)+o.skew:o.heading}));
      if(!touch(...bodies))continue;
      loosen(a);loosen(b);s.partner=b;collide(a,s,false);
      for(const o of [a,b])o.lane=o.x-road(o.d);
    }
    tumble(s,dt);
    for(const [i,a] of fleet.entries()){
      const gap=a.d-s.d;
      if(a.honk)s.horn=Math.max(s.horn,1/(1+(gap/23)**2))
      const wide=road(a.d)+a.lane-s.x,far=Math.hypot(gap,wide),voice=passing[i]
      if(a.far!==null)a.closing+=(clamp((a.far-far)/dt,-70,70)-a.closing)*-Math.expm1(-dt*14)
      a.far=far
      voice.near=1/(1+(far/6.5)**2);voice.pace=a.speed;voice.closing=a.closing
      voice.across=(wide*Math.cos(s.yaw)-gap*Math.sin(s.yaw))/Math.max(4,far)
      const cover=a.g.userData.coat.cover,snowed=clamp(a.snowed*(.85+.3*snow),0,1);
      cover.value+=(snowed-cover.value)*(a.fresh?-Math.expm1(-dt*9):1);a.fresh=true;
      trails[i].advance(Math.abs(a.d-a.before),dt,snow)
      const {blink,blinkers}=a.g.userData.tails;
      a.beat=a.hazard?(a.beat||0)+dt:0;
      blink.opacity=.95*T.MathUtils.smoothstep(Math.sin(a.beat*8.4),-.15,.15);
      for(const lamp of blinkers)lamp.visible=a.hazard;
      a.g.visible=gap<280&&gap> -84
      lights[i].strength=0
      if(!a.g.visible)continue
      const corner=(road(a.d+3)-2*road(a.d)+road(a.d-3))/9;
      let distance=Math.abs(a.before-a.d);
      if(a.mode==='road'){
        // Sideways metres per metre of road: the nose points where the car goes.
        const veer=distance>.001?clamp((a.lane-a.lastLane)/distance*a.dir,-.3,.3):0;
        a.turn+=(veer-a.turn)*-Math.expm1(-dt*6);
        a.skew*=Math.exp(-dt*4);
        a.heading=route(a)+a.skew;
        a.g.userData.roll(distance,clamp(corner*-5*a.dir-a.turn*2.5,-1,1),false);
      }else{
        a.turn=0;
        if(a.mode==='loose')distance=(a.vx*Math.sin(a.yaw)+a.vd*Math.cos(a.yaw))*dt*(a.blow>2.4?.12:1);
        else distance=a.speed*dt;
        a.g.userData.roll(distance,a.mode==='steer'?clamp(-a.pull/Math.max(4,a.speed**2)*6,-1,1):0,false);
      }
      a.lastLane=a.lane;
      const rise=serviceSide(a.d)===Math.sign(a.lane)||bridge(a.d)<24||railed(a.d,Math.sign(a.lane))?0:.3*T.MathUtils.smoothstep(Math.abs(a.lane),5,6.4);
      a.g.position.set(road(a.d)+a.lane,rise+elevation(a.d),-a.d);
      a.g.rotation.x=Math.atan(grade(a.d));
      a.g.rotation.y=Math.PI-a.heading;
      lean(a,dt,a.pull);
      const {track,axle}=a.g.userData,yaw=a.g.rotation.y,sinYaw=Math.sin(yaw),cosYaw=Math.cos(yaw);
      if(Math.abs(gap)<150)for(const [n,side] of [track,-track].entries())
        trails[i].roll(n,a.g.position.x+side*cosYaw-axle*sinYaw,a.g.position.z-side*sinYaw-axle*cosYaw,
          1+2*a.speed*dt,()=>a.mode==='loose'?{slide:.6,half:.2,strength:.8}:{slide:.12,half:.14,strength:.55});
      illuminate(a,lights[i],s,gap,dt)
    }
    shine(s,dt);
    dust(s,dt,snow,fleet);
    shards.update(dt);
    return hit;
  };
  update.shards = shards.mesh
  update.fleet = fleet
  update.tree = tree
  return update
}
