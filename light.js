import {elevation,grade} from './terrain.js'
import {lit,serviceSide} from './route.js'
import {moonAt} from './sky.js'

// Project a reflector pattern onto the world. Coordinates are slopes relative
// to the lamp axis. The low beam rises on the verge, away from oncoming cars.
function reflector(T,high){
  const size=256, pixels=new Uint8Array(size*size*4)
  const spread=Math.tan(high?.35:.51)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=((i+.5)*2/size-1)*spread, y=((j+.5)*2/size-1)*spread
    const cutoff=.018+.04*T.MathUtils.smoothstep(x,0,.24)
    const mask=high?1:1-.975*T.MathUtils.smoothstep(y,cutoff-.012,cutoff+.01)
    const core=Math.exp(-x*x*(high?46:17)-y*y*(high?100:156))
    const spill=Math.exp(-y*y*19)
    const value=mask*(.72*core+.28*spill)
    pixels.fill(Math.round(value*255),4*(j*size+i),4*(j*size+i+1))
  }
  const map=new T.DataTexture(pixels,size,size)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Winter sodium lamps and switchable headlights. All light slots are recycled.
export function lighting(T,scene,road) {
  const sky=new T.HemisphereLight(0xb7bdde,0x806454,.23);
  const moon=new T.DirectionalLight(0xbec9eb,.105);
  // From the side of the moon, but steeper, or the road would stay dark.
  moon.position.set(moonAt[0]*20,14,moonAt[2]*20);
  scene.add(sky,moon);
  // Left and right headlight. The right one reaches further along the verge.
  const low=reflector(T,false),high=reflector(T,true)
  const beams=[-1,1].map(side=>{
    const beam=new T.SpotLight(0xfff3e5,32,58,.51,.73,1);
    beam.map=low
    beam.userData.side=side;
    scene.add(beam,beam.target);
    return beam;
  });

  // The lens halo has a tight core and an extended tail in blowing snow.
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d'), grad=g.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.03,.86],[.1,.42],[.25,.17],[.53,.056],[1,0]])
    grad.addColorStop(r,'rgba(255,255,255,'+a+')');
  g.fillStyle=grad;
  g.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(c);
  const count=9, spacing=31;
  const pole=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0x594941}),count*3);
  const bulb=new T.InstancedMesh(new T.BoxGeometry(.78,.13,.35),new T.MeshBasicMaterial(),count);
  pole.frustumCulled=bulb.frustumCulled=false;
  scene.add(pole,bulb);
  const helper=new T.Object3D();
  function box(mesh,id,x,y,z,w,h,b){
    helper.position.set(x,y,z);
    helper.scale.set(w,h,b);
    helper.updateMatrix();
    mesh.setMatrixAt(id,helper.matrix);
  }
  const slots=Array.from({length:count},()=>{
    const halo=new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false}));
    scene.add(halo);
    return {halo,color:new T.Color()};
  });
  const lights=[0,1].map(()=>{
    const light=new T.PointLight(0xffffff,0,24,2);
    scene.add(light);
    return light;
  });
  // Two permanent light slots keep the shader layout stable across chunks.
  const local=[0,1].map(()=>{
    const light=new T.PointLight(0xffcd91,0,22,2)
    scene.add(light)
    return light
  })
  const pools=[...lights,...local]
  const mask=document.createElement('canvas')
  mask.width=128;mask.height=256
  const p=mask.getContext('2d')
  p.filter='blur(9px)';p.fillStyle='#080916'
  p.beginPath();p.roundRect(16,18,96,220,24);p.fill()
  const texture=new T.CanvasTexture(mask)
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const shadows=Array.from({length:10},()=>{
    const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}))
    m.visible=false;scene.add(m);return m
  })
  const point=new T.Vector3(),shade=new T.Color()
  // Between the two headlights, and the point they aim at.
  const nose=new T.Vector3(),aimed=new T.Vector3()
  function project(i,x,z,yaw,w,b,h,ground){
    const m=shadows[i]
    let sx=0,sz=0,total=0
    for(const light of pools){
      const dx=x-light.position.x,dz=z-light.position.z,r2=dx*dx+dz*dz
      const power=light.intensity/(50+r2)*(1-T.MathUtils.smoothstep(r2,90,420))
      const scale=h/Math.max(2,light.position.y-elevation(-z)-h)
      sx+=dx*power*scale;sz+=dz*power*scale;total+=power
    }
    // Headlights also cast a moving shadow behind forecourt posts and pumps.
    if(i<0 || (i>=5 && i<=8)){
      const x0=x-nose.x,z0=z-nose.z
      const ax=aimed.x-nose.x,az=aimed.z-nose.z
      const length=Math.hypot(ax,az)||1
      const ahead=(x0*ax+z0*az)/length
      const side=Math.abs(x0*az-z0*ax)/length
      const power=T.MathUtils.smoothstep(ahead,0,3)*(1-T.MathUtils.smoothstep(ahead,9,24))*
        (1-T.MathUtils.smoothstep(side,.1*ahead,.55*Math.max(1,ahead)))*2
      sx+=x0*.48*power;sz+=z0*.48*power;total+=power
    }
    sx/=total+.45;sz/=total+.45
    if(i<0){
      const scale=Math.min(1,6/Math.max(.001,Math.hypot(sx,sz)))
      scene.userData.signProjections[-1-i].set(x,z,sx*scale,sz*scale)
      return
    }
    m.visible=true
    m.position.set(x+sx*.48,ground+elevation(-z-sz*.48),z+sz*.48)
    m.rotation.x=Math.atan(grade(-m.position.z))
    m.rotation.y=yaw
    const cs=Math.cos(yaw),sn=Math.sin(yaw)
    m.scale.set((w+Math.abs(sx*cs-sz*sn))*1.28,1,(b+Math.abs(sz*cs+sx*sn))*1.15)
    m.material.opacity=.31+.43*total/(1+total)
  }
  let ambient=.23,first=NaN,lastWeather=-1,lastBeam;
  const cabinLight=new T.Color()
  const cabinLamps=[...slots,...local].map(()=>({across:0,ahead:0,strength:0,warm:false}))
  let adaptation
  return (s,weather=1,highBeam=false,fleet=[],dt=0)=>{
    const dx=Math.sin(s.yaw),dz=-Math.cos(s.yaw);
    const baseY=elevation(s.d),slope=grade(s.d)
    const height=baseY+.67+(s.ride?.height??0);
    const bodyPitch=(s.ride?.pitch??0)*.46
    const aim=highBeam?65:22;
    for(const beam of beams){
      const {side}=beam.userData,near=.56*side,far=highBeam?1.1*side:side<0?-1.5:2.6;
      beam.position.set(s.x+2.05*dx-near*dz,height-slope*(2.05*dz+near*dx),-s.d+2.05*dz+near*dx);
      beam.target.position.set(s.x+aim*dx-far*dz,baseY+aim*bodyPitch-slope*(aim*dz+far*dx)+(highBeam?.16:side<0?-.14:-.04),-s.d+aim*dz+far*dx);
    }
    nose.lerpVectors(beams[0].position,beams[1].position,.5)
    aimed.lerpVectors(beams[0].target.position,beams[1].target.position,.5)
    if(highBeam!==lastBeam||weather!==lastWeather){
      const haze=[.65,1,1.42,1.65][weather]??1;
      for(const beam of beams){
        beam.distance=highBeam?146-32*haze:75-15*haze;
        beam.angle=highBeam?.35:.51;
        beam.map=highBeam?high:low;
        beam.penumbra=highBeam?.55:.73;
        beam.userData.glow=highBeam?1:.68;
      }
      lastBeam=highBeam;
    }
    const start=Math.floor((s.d+10)/spacing)-1;
    if(start!==first || weather!==lastWeather){
      const haze=[.65,1,1.42,1.65][weather]??1;
      ambient=.085+.027*haze;
      for(let j=0;j<count;j++){
        const k=start+j,d=k*spacing+10,z=-d;
        const side=-serviceSide(d)||(k%4===3?-1:1);
        const x=road(d)+7.25*side,lx=x-3.15*side;
        const slot=slots[j],warm=k%3!==2,y=elevation(d);
        slot.fault=(k%20+20)%20===7
        slot.on=lit(d)
        slot.power=+slot.on
        slot.halo.visible=slot.on
        const thick=slot.on?1:0
        slot.color.setHex(warm?0xffc383:0xc2d7ff);
        box(pole,j*3,x,y+3.8,z,.18*thick,7.6*thick,.18*thick);
        box(pole,j*3+1,x-1.6*side,y+7.48,z,3.25*thick,.11*thick,.11*thick);
        box(pole,j*3+2,lx,y+7.42,z,.94*thick,.18*thick,.43*thick);
        box(bulb,j,lx,y+7.27,z,thick,thick,thick);
        bulb.setColorAt(j,new T.Color(warm?0xffedb2:0xecf5ff));
        slot.halo.position.set(lx,y+7.22,z+.24);
        slot.halo.material.color.copy(slot.color);
        slot.halo.scale.setScalar(6+10*haze);
        slot.halo.material.opacity=.76;
      }
      pole.instanceMatrix.needsUpdate=bulb.instanceMatrix.needsUpdate=bulb.instanceColor.needsUpdate=true;
      first=start;
      lastWeather=weather;
    }
    // Away from streetlights the eye adapts: headlights and sky look brighter.
    let near=0
    for(const slot of slots)if(slot.on)near=Math.max(near,1-T.MathUtils.smoothstep(Math.abs(slot.halo.position.z+s.d),25,85))
    const dark=s.dark=1-near
    adaptation??=dark
    adaptation+=(dark-adaptation)*(1-Math.exp(-dt*(dark>adaptation?.65:3)))
    moon.intensity=.032+.085*(s.moon??0)*(.5+.5*adaptation)
    sky.intensity=ambient*(1+.42*adaptation)
    for(const beam of beams)beam.intensity=(highBeam?68:38)*(1+.6*adaptation)
    const pumps=scene.userData.pumps,stop=scene.userData.stopLamp
    for(let i=0;i<2;i++){
      const light=local[i],base=pumps||(!i&&stop)
      light.intensity=0
      if(!base)continue
      if(pumps)point.set(1,7.7,i?20:-20)
      else point.set(-1.6,6,-3)
      light.position.copy(point.applyQuaternion(base.quaternion).multiplyScalar(base.scale.x).add(base.position))
      light.intensity=158*(1-T.MathUtils.smoothstep(Math.abs(light.position.z+s.d),45,80))
    }
    for(let j=0;j<count;j++){
      const slot=slots[j]
      if(!slot.fault||!slot.on)continue
      const t=((s.time||0)+(start+j)*1.71+100000)%8.4
      const dip=(center,width)=>Math.exp(-(((t-center)/width)**2))
      slot.power=1-.86*dip(.42,.09)-.66*dip(.73,.065)-.75*dip(1.03,.15)
      slot.halo.material.opacity=.76*slot.power
      bulb.setColorAt(j,shade.copy(slot.color).multiplyScalar(slot.power))
      bulb.instanceColor.needsUpdate=true
    }
    // Swap only at zero intensity so no brightness jump at a boundary.
    cabinLight.setRGB(0,0,0)
    // Sample all nearby bulbs, including the one receding behind the driver.
    for(let j=0;j<count;j++){
      const lamp=cabinLamps[j],slot=slots[j]
      const offset=slot.halo.position.x-s.x
      const along=-slot.halo.position.z-s.d
      lamp.across=offset*Math.cos(s.yaw)-along*dx
      lamp.ahead=offset*dx+along*Math.cos(s.yaw)
      lamp.warm=slot.color.r>slot.color.b
      const height=slot.halo.position.y-baseY-1.26
      const distance2=offset*offset+along*along+height*height
      const fade=1-T.MathUtils.smoothstep(distance2,68,280)
      lamp.strength=slot.power*fade*height*height/distance2
    }
    for(let i=0;i<2;i++){
      const light=local[i],lamp=cabinLamps[count+i]
      const x=light.position.x-s.x,d=-light.position.z-s.d
      lamp.across=x*Math.cos(s.yaw)-d*dx
      lamp.ahead=x*dx+d*Math.cos(s.yaw)
      lamp.warm=true;lamp.strength=light.intensity/(210+14*(x*x+d*d))
    }
    s.cabinLamps=cabinLamps
    for(let n=0;n<2;n++){
      const slot=slots[n+1],light=lights[n];
      light.position.copy(slot.halo.position);
      light.position.y-=.32;
      light.color.copy(slot.color);
      const ahead=(start+1+n)*spacing+10-s.d;
      light.intensity=165*slot.power*T.MathUtils.smoothstep(ahead,-11,-6)*(1-T.MathUtils.smoothstep(ahead,38,51));
      const falloff=light.intensity/(228*(1+ahead*ahead/95))
      cabinLight.r+=light.color.r*falloff
      cabinLight.g+=light.color.g*falloff
      cabinLight.b+=light.color.b*falloff
    }
    const projections=scene.userData.signProjections
    let used=0
    for(const sign of scene.userData.roadSigns){
      if(Math.abs(sign.d-s.d)>38||used===projections.length)continue
      const pos=sign.object.position
      project(-1-used++,pos.x,pos.z,0,0,0,2.25,0)
    }
    while(used<projections.length)projections[used++].set(0,0,0,0)
    for(const m of shadows)m.visible=false
    project(0,s.x,-s.d,-s.yaw,1.87,4.35,1.22,Math.abs(s.x-road(s.d))>3.65?.047:.012)
    for(const [i,a] of fleet.entries()){
      if(a.g.visible&&Math.abs(a.d-s.d)<80)project(i+1,a.g.position.x,-a.d,a.g.rotation.y,1.86,4.45,1.24,.014)
    }
    if(pumps && Math.abs(pumps.position.z+s.d)<75){
      for(const [i,x,z,w,b,h] of [[5,3,20,.3,.3,3],[6,3,-20,.3,.3,3],[7,8,-6.8,5.9,1.6,2.1],[8,0,0,6,6,2.7]]){
        point.set(x,0,z).multiplyScalar(.65).applyQuaternion(pumps.quaternion).add(pumps.position)
        project(i,point.x,point.z,pumps.rotation.y,w,b,h,.025)
      }
    }
    if(stop)project(9,stop.position.x,stop.position.z,stop.rotation.y,2.2,4.5,2,.15)
    s.cabinLight=cabinLight
    s.beams=beams
    s.lamps=lights
    s.streetLamps=slots
  };
}

