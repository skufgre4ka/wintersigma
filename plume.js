import {elevation} from './terrain.js'
// Snow dust whirled up behind moving traffic. Puffs are lit one by one by the
// headlights and streetlights around them, and glow red next to the tail lamps.
const count=360;

export function plume(T,scene){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  const place=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  const tint=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  for(const a of [place,tint])a.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('place',place);
  geo.setAttribute('tint',tint);
  geo.instanceCount=0;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
    attribute vec4 place;
    attribute vec4 tint;
    attribute float height;
    varying vec4 shade;
    varying vec2 at;
    varying vec2 swirl;
    varying float above;
    void main(){
      vec4 view=viewMatrix*vec4(place.xyz,1.);
      view.xy+=position.xy*place.w;
      gl_Position=projectionMatrix*view;
      at=position.xy;
      swirl=place.xz*.13+place.w;
      // Fade out at the ground and right in front of the eyes.
      above=position.y*place.w+height;
      float away=-view.z;
      shade=tint;
      shade.a*=smoothstep(.7,3.2,away)*exp(-away*away*.00016);
    }`,
    fragmentShader:`
    varying vec4 shade;
    varying vec2 at;
    varying vec2 swirl;
    varying float above;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float r=length(at);
      float wisps=noise(at*2.1+swirl*7.)*.65+noise(at*5.3-swirl*5.)*.35;
      float body=(1.-smoothstep(.15,1.,r+.35*(wisps-.5)))*(.35+wisps);
      float alpha=shade.a*body*smoothstep(0.,.3,above);
      if(alpha<.003)discard;
      gl_FragColor=vec4(shade.rgb,alpha);
      #include <colorspace_fragment>
    }`
  });
  const height=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('height',height);
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;mesh.renderOrder=1;
  scene.add(mesh);

  const puffs=[],ray=new T.Vector3(),axis=new T.Vector3();
  function spawn(a,snow){
    const {g}=a,yaw=g.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const side=Math.random()<.5?-1:1;
    const across=side*(.45+.4*Math.random()),along=-1.5-.8*Math.random();
    const out=side*(.2+.9*Math.random()),drag=a.speed*(.3+.3*Math.random());
    const sheet=snow*Math.min(1,a.speed/18);
    puffs.push({
      car:a,age:0,life:1+1.1*Math.random(),
      x:g.position.x+across*cos+along*sin,y:.1+.25*Math.random(),z:g.position.z-across*sin+along*cos,
      u:out*cos*(1+sheet)+drag*sin,v:.5+(1.1+sheet)*Math.random(),w:-out*sin*(1+sheet)+drag*cos,
      size:.3+.25*Math.random(),grow:.75+.6*Math.random()+sheet,alpha:.32+.22*Math.random()
    });
  }
  // Snow thrown up by a crash or knocked off a roof.
  function burst(car,x,y,d,vx,vd,amount,force){
    for(let i=0;i<amount;i++){
      if(puffs.length>=count)puffs.shift();
      const angle=Math.random()*Math.PI*2,out=force*(.3+.7*Math.random()),carry=.2+.6*Math.random();
      puffs.push({
        car,age:0,life:.8+1.2*Math.random(),
        x:x+Math.sin(angle)*.4,y:y+.3*Math.random(),z:-d+Math.cos(angle)*.4,
        u:vx*carry+Math.sin(angle)*out,v:.5+force*.45*Math.random(),w:-vd*carry+Math.cos(angle)*out,
        size:.25+.3*Math.random(),grow:.9+.9*Math.random(),alpha:.45+.3*Math.random()
      });
    }
  }
  // Light reaching a point, in the linear colours of the scene.
  function light(p,s,out,yWorld){
    out[0]=.05;out[1]=.052;out[2]=.065;
    for(const lamp of s.lamps??[]){
      const {x,y,z}=lamp.position,far=(x-p.x)**2+(y-yWorld)**2+(z-p.z)**2;
      const power=.085*lamp.intensity/(far+14)*Math.max(0,1-far/576);
      out[0]+=power*lamp.color.r;out[1]+=power*lamp.color.g;out[2]+=power*lamp.color.b;
    }
    for(const beam of [...s.beams??[],s.oncoming]){
      if(!beam?.intensity)continue;
      ray.set(p.x,yWorld,p.z).sub(beam.position);
      const far=ray.length();
      if(far>beam.distance)continue;
      axis.copy(beam.target.position).sub(beam.position).normalize();
      const edge=Math.cos(beam.angle),core=Math.cos(beam.angle*(1-beam.penumbra));
      const power=.13*beam.intensity/(far+5)*T.MathUtils.smoothstep(ray.dot(axis)/Math.max(.01,far),edge,core);
      out[0]+=power*beam.color.r;out[1]+=power*beam.color.g;out[2]+=power*beam.color.b;
    }
    if(!p.car){
      out[0]+=.095;out[1]+=.11;out[2]+=.14
      return
    }
    const {car}=p,{position,rotation}=car.g;
    const dx=p.x-position.x+2.2*Math.sin(rotation.y),dz=p.z-position.z+2.2*Math.cos(rotation.y);
    const red=(.16+.6*car.brake)*Math.exp(-Math.hypot(dx,dz)*.6);
    out[0]+=red;out[1]+=red*.06;out[2]+=red*.04;
  }
  const colour=[0,0,0];
  const update=(s,dt,snow,fleet)=>{
    if(s.bankHit){
      const {x,d,vx,vd,side,strength:f}=s.bankHit
      burst(null,x,.32,d,vx*.26-side*2*f,vd*.76,Math.ceil(2+48*f),1.6+5.4*f)
    }
    for(const a of fleet){
      // Fresh snow is loose. In clear weather only the packed dust is left.
      const rate=a.g.visible&&Math.abs(a.d-s.d)<130?52*Math.min(1.3,(a.speed/14)**2)*(.6+.6*snow):0;
      a.dust=Math.min(6,(a.dust??0)+rate*dt);
      for(;a.dust>=1;a.dust--)if(puffs.length<count)spawn(a,snow);
    }
    const slow=Math.exp(-dt*1.5);
    let n=0;
    for(const p of puffs){
      p.age+=dt;
      if(p.age>=p.life)continue;
      p.u=p.u*slow+(s.wind??0)*1.8*(1-slow);p.w*=slow;p.v=(p.v+.25)*slow-.25;
      p.x+=p.u*dt;p.y=Math.max(.08,p.y+p.v*dt);p.z+=p.w*dt;p.size+=p.grow*dt;
      const t=p.age/p.life;
      const yWorld=p.y+elevation(-p.z);
      light(p,s,colour,yWorld);
      height.setX(n,p.y);
      place.setXYZW(n,p.x,yWorld,p.z,p.size);
      tint.setXYZW(n,...colour,p.alpha*Math.min(1,t*9)*(1-t)**1.4);
      puffs[n++]=p;
    }
    puffs.length=n;
    geo.instanceCount=n;mesh.visible=n>0;
    height.needsUpdate=place.needsUpdate=tint.needsUpdate=true;
  };
  update.burst=burst;
  return update;
}
