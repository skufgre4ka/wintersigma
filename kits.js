import {elevation} from './terrain.js'
// Helpers for scenery built out of simple coloured shapes. A kit is one kind
// of object drawn many times in a single call.
import * as utils from './BufferGeometryUtils.js'

export function workshop(T,scene){
  const canvas=(w,h,draw)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'))
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    return map
  }
  const paint=(geo,color)=>{
    const rgb=new T.Color(color),n=geo.attributes.position.count,data=new Float32Array(n*3)
    for(let i=0;i<n;i++)rgb.toArray(data,i*3)
    geo.setAttribute('color',new T.BufferAttribute(data,3))
    return geo
  }
  const box=(x,y,z,w,h,b,color)=>paint(new T.BoxGeometry(w,h,b).translate(x,y,z),color)
  const ball=(x,y,z,r,color,flat=1)=>paint(new T.SphereGeometry(r,14,10).scale(1,flat,1).translate(x,y,z),color)
  const merge=parts=>utils.mergeGeometries(parts.map(p=>p.index?p.toNonIndexed():p))

  const sets=[],pose=new T.Object3D(),tint=new T.Color()
  function kit(geo,material,room){
    const mesh=new T.InstancedMesh(geo,material,room)
    mesh.frustumCulled=false;mesh.count=0
    mesh.setColorAt(0,tint.set(0xffffff))
    scene.add(mesh)
    const set={mesh,put(x,y,z,yaw=0,color=0xffffff,sx=1,sy=1,sz=1,tilt=0){
      if(mesh.count>=room)return
      pose.position.set(x,y+elevation(-z),z);pose.rotation.set(tilt,yaw,0,'YXZ');pose.scale.set(sx,sy,sz);pose.updateMatrix()
      mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,tint.set(color))
    }}
    sets.push(set)
    return set
  }

  const clock={value:0},breeze={value:0}
  // Small lamps seen from afar: a bright core in a soft halo. The height scale
  // carries the mode: 1 steady, 2 twinkling, 3 flashing, 4 slowly pulsing.
  const lamps=kit(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:clock},
    vertexShader:`
    uniform float time;varying vec2 at;varying vec3 tone;
    void main(){
      vec3 base=instanceMatrix[3].xyz;
      float size=length(instanceMatrix[0].xyz),mode=length(instanceMatrix[1].xyz);
      float own=fract(sin(dot(base.xz+base.y,vec2(12.9898,78.233)))*43758.5);
      float power=1.;
      if(mode>3.5)power=.55+.45*sin(time*2.4);
      else if(mode>2.5)power=step(fract(time*.85),.5);
      else if(mode>1.5)power=.3+.7*smoothstep(.3,.45,abs(fract(time*.55+own)-.5)*2.);
      vec4 view=viewMatrix*vec4(base,1.);
      float far=-view.z;
      view.xy+=position.xy*size*max(1.,far/70.);
      view.z+=.25;
      at=position.xy;tone=instanceColor*power*exp(-far*far*.00003)*(1.-smoothstep(140.,225.,far));
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`
    varying vec2 at;varying vec3 tone;
    void main(){
      float r=length(at),halo=max(0.,1.-r);
      float core=1.-smoothstep(.1,.24,r);
      gl_FragColor=vec4(tone*(core+.45*halo*halo*halo)+core*.3*dot(tone,vec3(.33)),1.);
      #include <colorspace_fragment>
    }`
  }),620)

  // Smoke: soft puffs that rise and drift, moved by the shader alone.
  const puffs=kit(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:clock,wind:breeze},
    vertexShader:`
    uniform float time;uniform float wind;varying vec2 at;varying float fade;
    void main(){
      vec3 base=instanceMatrix[3].xyz;
      float phase=length(instanceMatrix[0].xyz)-1.,size=length(instanceMatrix[1].xyz);
      float t=fract(time*.085+phase);
      base+=size*vec3(t*(1.1+wind*3.)+.3*sin(t*7.+phase*40.),t*6.5,.4*sin(t*5.+phase*23.));
      vec4 view=viewMatrix*vec4(base,1.);
      view.xy+=position.xy*(.5+t*3.)*size;
      at=uv*2.-1.;fade=smoothstep(0.,.08,t)*(1.-t)*exp(-view.z*view.z*.00012)*(1.-smoothstep(140.,225.,-view.z));
      gl_Position=projectionMatrix*view;
    }`,
    fragmentShader:`
    varying vec2 at;varying float fade;
    void main(){
      float a=(1.-smoothstep(.1,1.,length(at)))*fade*.3;
      if(a<.004)discard;
      gl_FragColor=vec4(vec3(.105,.105,.125),a);
      #include <colorspace_fragment>
    }`
  }),200)

  const solid=new T.MeshLambertMaterial({vertexColors:true})
  const pool=canvas(64,64,g=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.4,'#777');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,64,64)})
  // Light that windows throw on the snow.
  const glows=kit(new T.PlaneGeometry(11,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:pool,transparent:true,opacity:.3,depthWrite:false,fog:false,blending:T.AdditiveBlending}),48)
  const wires=kit(new T.BoxGeometry(.022,.022,1),new T.MeshBasicMaterial({color:0x17171b}),360)
  function wire(ax,ay,az,bx,by,bz){
    const x=bx-ax,y=by-ay+elevation(-bz)-elevation(-az),z=bz-az,flat=Math.hypot(x,z)
    const sag=(elevation(-az)+elevation(-bz))*.5-elevation(-(az+bz)*.5)
    wires.put((ax+bx)/2,(ay+by)/2+sag,(az+bz)/2,Math.atan2(x,z),0xffffff,1,1,Math.hypot(flat,y),-Math.atan2(y,flat))
  }
  return {canvas,paint,box,ball,merge,kit,lamps,puffs,solid,glows,wire,clock,
    begin(){for(const {mesh} of sets)mesh.count=0},
    finish(){for(const {mesh} of sets){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
    }},
    tick(s){clock.value=s.time||0;breeze.value=s.wind||0}
  }
}

// Repeatable random numbers for one spot of the road.
export function dice(a,b=0){
  let seed=Math.imul(a+1013,203573179)^Math.imul(b+71,374761393)
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
