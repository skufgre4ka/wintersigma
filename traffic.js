import {rounded,winterSky,coachwork,wheels,fenders} from './car.js?v=4';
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
    const g=new T.Group(),van=type===2,wagon=type===1,suv=type===3;
    const headlights=g.userData.headlights={lens:lensMat.clone(),glow:glow.clone(),pool:pool.clone()}
    const dark=0x141519,glass=0x22303a,trim=0x969da4,snow=0xd4dce4;
    const w=van?1.98:suv?1.835:wagon?1.79:1.705,h=van?1.15:suv?1.044:wagon?.954:.865,roof=van?2.13:suv?1.796:wagon?1.565:1.428;
    const f=van?1.71:suv?1.064:wagon?1.23:1.067,b=van||wagon||suv?-2.02:-1.48;
    const axle=van?1.411:suv?1.277:wagon?1.336:1.292,radius=van?.352:suv?.369:wagon?.326:.312;
    g.userData.roll=wheels(T,g,w/2,axle,radius,type+1,1);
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
    g.add(cab);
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
      panel.setIndex([0,2,1,1,2,3]);panel.computeVertexNormals();g.add(new T.Mesh(panel,paneMat));
    }
    const top=half-.138;
    part(coachwork(T,[
      [roof-.045,top,back-.054,front+.062,.134],[roof-.012,top+.011,back-.048,front+.045,.144],
      [roof+.032,top-.031,back+.026,front-.021,.16],[roof+.071,top-.15,back+.14,front-.126,.193],
      [roof+.078,top-.258,back+.27,front-.227,.204]
    ]),body,0,0,0);
    const wind=new T.PlaneGeometry(w-.236,Math.hypot(f-front,roof-h)*.926),a=wind.attributes.position;
    for(let i=0;i<4;i++)if(a.getY(i)>0)a.setX(i,a.getX(i)*.866);
    const ws=new T.Mesh(wind,windowFace);ws.rotation.x=-Math.atan2(f-front,roof-h);
    ws.position.set(0,(roof+h)/2,(f+front)/2+.049);g.add(ws);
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
      plate.position.set(0,.398,dir*2.191);plate.rotation.y=dir>0?0:Math.PI;g.add(plate);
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
      box(sign*.6,h-.19,-2.116,.37,.16,.036,0xe52310,true);
      const x=sign*(half-.259),y=h-.222;
      const angle=sign*(wagon?.164:van?.032:.087);
      const surround=rounded(T,.435,.194,.095,.044);surround.rotateZ(angle);part(surround,dark,x,y,2.079);
      const lamp=new T.Mesh(suv?new T.CircleGeometry(.098,24):new T.PlaneGeometry(van?.39:.346,van?.178:.139),headlights.lens);
      lamp.position.set(x,y,2.132);lamp.rotation.z=angle;g.add(lamp);
      box(x+sign*.19,y+.016,2.13,.052,.129,.025,0xf29a39,true);
      const halo=new T.Sprite(headlights.glow);halo.scale.set(2.45,1.79,1);halo.position.set(x,y,2.196);g.add(halo);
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
      if(pos.length)g.add(new T.Mesh(result,j?light:fenders(T,paint,axle,radius)));
    });
    const shade=new T.Mesh(poolGeo,new T.MeshBasicMaterial({map:tex,color:0x08090a,transparent:true,opacity:.91,depthWrite:false}));shade.position.y=.045;shade.scale.set(.74,.58,1);g.add(shade);
    const beam=new T.Mesh(poolGeo,headlights.pool);beam.position.set(0,.036,6.6);g.add(beam);
    headlights.beam=beam;
    scene.add(g);return g;
  }
  const fleet=[0x963c2b,0x426576,0xaaa79a,0x375541].map((c,k)=>({
    g:build(k,c),v:[14,17,12,16][k],dir:k%2?1:-1, start:[93,65,231,211][k], wait:0, speed:0
  }));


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
    if(lit){
      const yaw=lit.g.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw),{x,z}=lit.g.position;
      const reach=17+16*high;
      headlight.position.set(x+2.3*sin,.72,z+2.3*cos);
      headlight.target.position.set(x+reach*sin,-.35,z+reach*cos);
      // The painted pool of light gives way to the real one.
      lit.g.userData.headlights.pool.opacity*=1-.75*level;
    }
    headlight.intensity=(34+14*high)*level;
    headlight.userData.glow=.95*level;
    s.oncoming=headlight;
  }

  let prev=0;
  const clamp=T.MathUtils.clamp;
  const lights=fleet.map(()=>({headlight:true,across:0,ahead:0,strength:0}))
  function illuminate(car,light,s,gap,dt){
    const {headlights}=car.g.userData
    const target=car.dir<0&&(gap>50||gap< -12)?1:0
    car.high=(car.high??target)
    car.high+=(target-car.high)*(-Math.expm1(-dt*11))
    const power=car.high
    headlights.pool.opacity=.46+.44*power
    headlights.glow.opacity=.48+.50*power
    headlights.lens.color.setScalar(.68+.32*power)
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
  function place(a,d){
    a.d=d;a.lane=2.8*a.dir;a.lastLane=a.lane;a.wait=0;a.pass=0;a.speed=a.v;a.contact=false
  }
  for(const a of fleet)place(a,a.start)
  const update = (s,dt,oldD=s.d,oldX=s.x)=>{
    s.trafficLights=lights
    s.horn=0
    if(s.resetTraffic||Math.abs(s.d-prev)>65){
      for(const a of fleet)place(a,s.d+a.start)
      s.resetTraffic=false
    }
    prev=s.d
    let hit=false
    const oldOffset=oldX-road(oldD);
    let offset=s.x-road(s.d);
    const heading=Math.atan((road(s.d+1)-road(s.d-1))*.5);
    const sin=Math.abs(Math.sin(s.yaw-heading)),cos=Math.abs(Math.cos(s.yaw-heading));
    // Bounds in road coordinates account for the car rotating during a slide.
    const clearance=(1.03+.865*cos+2.15*sin)/Math.cos(heading);
    const depth=2.24+2.15*cos+.865*sin;
    for(const [i,a] of fleet.entries()){
      const other=fleet[i^2] // two cars per direction
      a.wait=a.wait<=dt+1e-8?0:a.wait-dt
      if(!a.wait && a.d<s.d-(a.dir>0?155:85))place(a,Math.max(s.d+120,other.d+135))
      if(!a.wait && a.dir>0 && a.d>s.d+350)place(a,Math.min(s.d-100,other.d-130))
      a.before=a.d
      const ahead=(other.d-a.d)*a.dir
      let limit=ahead>0?Math.max(0,(ahead-7)*.8):a.v
      if(a.dir>0 && a.d<s.d && Math.abs(offset-a.lane)<clearance+.5)
        limit=Math.min(limit,Math.max(0,(s.d-a.d-7)*.8))
      a.speed=a.wait?0:Math.min(a.v,a.speed+dt*2.6,limit)
      const gap0=a.d-s.d
      // A stopped car can pass a stationary obstacle on the inner side.
      const blocked=gap0*a.dir<=0 && !a.wait && a.contact && Math.abs(gap0)<depth+1 && Math.abs(offset-a.lane)<clearance+.25
      if(blocked&&!a.pass)a.pass=clamp(offset+(offset>=a.lane?-1:1)*(clearance+.45),-5,5)
      if(a.pass && (gap0*a.dir>depth+2 || Math.abs(gap0)>12))a.pass=0
      const target=a.pass||2.8*a.dir
      if(!a.wait)a.lane+=clamp(target-a.lane,-dt*1.6,dt*1.6)
      if(!blocked)a.d+=a.dir*a.speed*dt
      let gap=a.d-s.d
      // After a glancing hit or a change of yaw, allow motion out of overlap.
      const wasLong=Math.abs(a.before-oldD)/depth, wasSide=Math.abs(oldOffset-a.lane)/clearance
      const separating=a.contact && (wasLong>=wasSide
        ? (oldD-s.d)*(a.before-oldD)>0
        : (offset-oldOffset)*(oldOffset-a.lane)>0)
      if(!separating && Math.abs(gap)<depth && Math.abs(offset-a.lane)<clearance){
        if(!a.contact){
          a.wait=30;a.contact=true;hit=true
        }
        a.speed=0
        a.d=a.before
        // Discard only the attempted movement into the obstacle.
        s.d=oldD;s.x=oldX;offset=oldOffset
        s.v=s.slip=s.courseRate=s.slipRate=s.wheelSpin=0
        gap=a.d-s.d
      }else if(Math.abs(gap)>depth+1 || Math.abs(offset-a.lane)>clearance+.4)a.contact=false
      if(a.wait>20.00000001)s.horn=Math.max(s.horn,1/(1+(gap/23)**2))
      a.g.visible=gap<280&&gap> -84
      lights[i].strength=0
      if(!a.g.visible)continue
      const corner=(road(a.d+3)-2*road(a.d)+road(a.d-3))/9;
      const dodge=(a.lane-(a.lastLane??a.lane))/Math.max(.001,dt*a.v);
      const distance=Math.abs(a.before-a.d);
      a.g.userData.roll(distance,clamp(corner*5+dodge,-1,1),false);
      a.lastLane=a.lane;
      a.g.position.set(road(a.d)+a.lane,0,-a.d);
      a.g.rotation.y=(a.dir>0?Math.PI:0)+Math.atan((road(a.d-2)-road(a.d+2))*.25);
      illuminate(a,lights[fleet.indexOf(a)],s,gap,dt)
    }
    shine(s,dt);
    return hit;
  };
  update.fleet = fleet
  return update
}
