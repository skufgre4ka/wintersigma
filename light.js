// Winter sodium lamps and switchable headlights. All light slots are recycled.
export function lighting(T,scene,road) {
  const sky=new T.HemisphereLight(0xb7bdde,0x806454,.23);
  const moon=new T.DirectionalLight(0xbec9eb,.105);
  moon.position.set(-15,18,8);
  scene.add(sky,moon);
  // Left and right headlight. The right one reaches further along the verge.
  const beams=[-1,1].map(side=>{
    const beam=new T.SpotLight(0xfff0de,19.5,58,.47,.73,1);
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
    const streak=new T.Sprite(halo.material.clone());
    scene.add(halo,streak);
    return {halo,streak,color:new T.Color()};
  });
  const lights=[0,1].map(()=>{
    const light=new T.PointLight(0xffffff,0,24,2);
    scene.add(light);
    return light;
  });
  let first=NaN,lastWeather=-1,lastBeam;
  const cabinLight=new T.Color()
  return (s,weather=1,highBeam=false)=>{
    const dx=Math.sin(s.yaw),dz=-Math.cos(s.yaw);
    const height=.67+(s.ride?.height??0);
    const aim=highBeam?65:17;
    for(const beam of beams){
      const {side}=beam.userData,near=.56*side,far=highBeam?1.1*side:side<0?-1.5:2.6;
      beam.position.set(s.x+2.05*dx-near*dz,height,-s.d+2.05*dz+near*dx);
      beam.target.position.set(s.x+aim*dx-far*dz,highBeam?.32:side<0?-.62:-.42,-s.d+aim*dz+far*dx);
    }
    if(highBeam!==lastBeam||weather!==lastWeather){
      const haze=[.65,1,1.42,1.65][weather]??1;
      for(const beam of beams){
        beam.distance=highBeam?130-20*haze:68-13*haze;
        beam.intensity=highBeam?52:20;
        beam.angle=highBeam?.31:.47;
        beam.penumbra=highBeam?.55:.73;
        beam.userData.glow=highBeam?1:.68;
      }
      lastBeam=highBeam;
    }
    const start=Math.floor((s.d+10)/spacing)-1;
    if(start!==first || weather!==lastWeather){
      const haze=[.65,1,1.42,1.65][weather]??1;
      sky.intensity=.17+.06*haze;
      for(let j=0;j<count;j++){
        const k=start+j,d=k*spacing+10,z=-d;
        const side=k%4===3?-1:1;
        const x=road(d)+7.25*side,lx=x-3.15*side;
        const slot=slots[j],warm=k%3!==2;
        slot.color.setHex(warm?0xffb051:0xc2d7ff);
        box(pole,j*3,x,3.8,z,.18,7.6,.18);
        box(pole,j*3+1,x-1.6*side,7.48,z,3.25,.11,.11);
        box(pole,j*3+2,lx,7.42,z,.94,.18,.43);
        box(bulb,j,lx,7.27,z,1,1,1);
        bulb.setColorAt(j,new T.Color(warm?0xffedb2:0xecf5ff));
        for(const spr of [slot.halo,slot.streak]){
          spr.position.set(lx,7.22,z+.24);
          spr.material.color.copy(slot.color);
        }
        slot.halo.scale.setScalar(8+9*haze);
        slot.halo.material.opacity=.76;
        slot.streak.scale.set(36,.22,1);
        slot.streak.material.opacity=.52;
      }
      pole.instanceMatrix.needsUpdate=bulb.instanceMatrix.needsUpdate=bulb.instanceColor.needsUpdate=true;
      first=start;
      lastWeather=weather;
    }
    // Swap only at zero intensity so no brightness jump at a boundary.
    cabinLight.setRGB(0,0,0)
    for(let n=0;n<2;n++){
      const slot=slots[n+1],light=lights[n];
      light.position.copy(slot.halo.position);
      light.position.y=6.9;
      light.color.copy(slot.color);
      const ahead=(start+1+n)*spacing+10-s.d;
      light.intensity=228*T.MathUtils.smoothstep(ahead,-11,-6)*(1-T.MathUtils.smoothstep(ahead,38,51));
      const falloff=light.intensity/(228*(1+ahead*ahead/95))
      cabinLight.r+=light.color.r*falloff
      cabinLight.g+=light.color.g*falloff
      cabinLight.b+=light.color.b*falloff
    }
    s.cabinLight=cabinLight
    s.beams=beams
    s.lamps=lights
  };
}

