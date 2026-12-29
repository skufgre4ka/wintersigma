import {strip,sample} from './snowpack.js'
import {elevation} from './terrain.js'
import {ground} from './route.js';

// Fresh tire marks. Every wheel lays a ribbon of quads into a ring buffer.
// The ribbon scales the snow underneath instead of covering it, so it needs
// no lighting of its own and follows every lamp and headlight.
// A ribbon has a number of quads, each of them one step long, and fades out
// before the car has travelled the given distance.
export function ribbons(T,scene,road,{wheels:number,quads,step,reach}){
  const wheels=Array.from({length:number},()=>({slot:0,length:0,last:null,edge:null}));
  const count=quads*number*4;
  const geo=new T.BufferGeometry();
  const position=new T.BufferAttribute(new Float32Array(count*3),3);
  // Across the ribbon, metres along it.
  const place=new T.BufferAttribute(new Float32Array(count*2),2);
  // Sliding, snowfall and odometer at the moment of contact, strength.
  const print=new T.BufferAttribute(new Float32Array(count*4),4);
  const buffers=[position,place,print];
  for(const buffer of buffers)buffer.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',position);
  geo.setAttribute('place',place);
  geo.setAttribute('print',print);
  const index=[];
  for(let v=0;v<count;v+=4)index.push(v,v+1,v+2,v+1,v+3,v+2);
  geo.setIndex(index);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    // Result = 2 * mark * snow: half grey leaves the snow as it is.
    blending:T.CustomBlending,blendEquation:T.AddEquation,
    blendSrc:T.DstColorFactor,blendDst:T.SrcColorFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{fallen:{value:0},travelled:{value:0},reach:{value:reach}},
    vertexShader:`
    attribute vec2 place;
    attribute vec4 print;
    uniform float fallen;
    uniform float travelled;
    uniform float reach;
    varying vec2 at;
    varying float slide;
    varying float visible;
    void main(){
      vec4 view=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*view;
      at=place;slide=print.x;
      // Falling snow fills the mark, and the oldest part of the ring fades out.
      visible=print.w*(1.-smoothstep(.15,1.,fallen-print.y))
        *(1.-smoothstep(reach*.74,reach,travelled-print.z))
        *exp(-dot(view.xyz,view.xyz)*.00025);
    }`,
    fragmentShader:`
    varying vec2 at;
    varying float slide;
    varying float visible;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float across=abs(at.x);
      float crumbs=noise(vec2(at.x*5.,at.y*17.));
      float rut=1.-smoothstep(.54,.68,across+.09*(crumbs-.5));
      // Blocks of a winter tread. They blur into a flat tone when too small.
      float bars=at.y*19.+across*2.2;
      float block=smoothstep(.1,.24,abs(fract(bars)-.5))*smoothstep(.025,.07,abs(across-.2));
      block=mix(block,.62,smoothstep(.25,.7,fwidth(bars)));
      // A sliding tire planes the tread away and leaves streaks.
      float streaks=.7+.45*noise(vec2(at.x*15.,at.y*1.3));
      float pressed=mix(.18+.25*block,.44*streaks,slide);
      float ridge=smoothstep(.55,.72,across)*(1.-smoothstep(.76,1.,across));
      float tone=1.-pressed*rut+ridge*(.1+.22*crumbs)*(.6+.6*slide);
      float mark=mix(1.,tone,clamp(visible,0.,1.));
      // The canvas blends in display space, but the mirrors and the colour
      // presets blend in linear space. Look equally dark in both.
      gl_FragColor=vec4(.5*linearToOutputTexel(vec4(vec3(pow(mark,2.2)),1.)).rgb,1.);
    }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;mesh.renderOrder=-1;
  scene.add(mesh);

  function lay(wheel,n,edge,slide,strength){
    const first=(n*quads+wheel.slot)*4;
    const from=wheel.edge,fallen=material.uniforms.fallen.value,travelled=material.uniforms.travelled.value;
    [[from,0],[from,1],[edge,0],[edge,1]].forEach(([end,side],k)=>{
      const v=first+k,[x,y,z]=end.points[side];
      position.setXYZ(v,x,y,z);
      place.setXY(v,side?1:-1,end.along);
      print.setXYZW(v,end===from?from.slide:slide,fallen,travelled,end===from?from.strength:strength);
    });
    for(const buffer of buffers){
      buffer.addUpdateRange(first*buffer.itemSize,4*buffer.itemSize);
      buffer.needsUpdate=true;
    }
  }
  const {fallen,travelled}=material.uniforms;
  return {
    travelled,
    advance(distance,dt,snow){fallen.value+=dt*snow*.045;travelled.value+=distance},
    // Roll wheel n to a point. touch gets the direction of travel and returns
    // the sliding, half width and strength of the mark. True for a new quad.
    roll(n,x,z,jump,touch){
      const wheel=wheels[n],last=wheel.last;
      const dx=last?x-last.x:0,dz=last?z-last.z:0,moved=Math.hypot(dx,dz);
      // A restart moves the car at once: begin a new ribbon there.
      if(!last||moved>jump){wheel.last={x,z};wheel.edge=null;return false}
      if(moved<.03)return false;
      const ux=dx/moved,uz=dz/moved;
      const {slide,half,strength}=touch(ux,uz);
      const points=[-1,1].map(k=>{
        const px=x-uz*half*k,pz=z+ux*half*k;
        const offset=px-road(-pz);
        const height=ground(-pz,offset);
        const relief=Math.abs(offset)<5.5?sample(strip(-pz),offset).height:0;
        return [px,elevation(-pz)+relief+height+(height?.035:.02),pz];
      });
      const edge={points,along:wheel.length+moved,slide,strength};
      if(!wheel.edge){wheel.edge={...edge,strength:0};wheel.last={x,z};wheel.length+=moved;return false}
      // The newest quad always reaches the wheel, then it is left behind.
      lay(wheel,n,edge,slide,strength);
      if(moved<step)return false;
      wheel.edge=edge;wheel.last={x,z};wheel.length=edge.along;
      wheel.slot=(wheel.slot+1)%quads;
      return true;
    }
  };
}

const halfTrack=.7,axle=1.212,memory=2560;

export function marks(T,scene,road){
  const wheels=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([side,end])=>({side,end}));
  const trail=ribbons(T,scene,road,{wheels:4,quads:640,step:.2,reach:95});

  // Remember which spots are already pressed: rolling over a mark again, with
  // the rear wheel or in reverse, hardly makes it darker.
  const cell=.12,pressed=new Map();
  const spot=(x,z)=>Math.round(x/cell)*1e8+Math.round(z/cell);
  function rolled(x,z,n,now){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const mark=pressed.get(spot(x+i*cell,z+j*cell));
      if(mark&&now-mark.at<90&&(mark.n!==n||now-mark.at>1.5))return true;
    }
    return false;
  }
  function press(x,z,n,now){
    const key=spot(x,z);
    pressed.delete(key);pressed.set(key,{n,at:now});
    if(pressed.size>memory)pressed.delete(pressed.keys().next().value);
  }

  return (s,dt,snow)=>{
    trail.advance(s.v*dt,dt,snow);
    const now=trail.travelled.value;
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw),hand=s.handPressure??0;
    for(const [n,wheel] of wheels.entries()){
      const side=wheel.side*halfTrack,along=wheel.end*axle;
      const x=s.x+side*cos-along*sin,z=-s.d+side*sin+along*cos;
      const laid=trail.roll(n,x,z,1+2*s.v*dt,(ux,uz)=>{
        // The wheel leaves a wider mark when it travels sideways.
        const skew=Math.min(1,Math.abs(ux*cos+uz*sin));
        const locked=wheel.end>0?Math.max(hand,s.wheelSpin??0):0;
        const slide=Math.min(1,Math.max(0,skew*2.6-.15)+locked*.85);
        const half=(.0875*Math.sqrt(1-skew*skew)+.13*skew)/.64;
        return {slide,half,strength:rolled(x,z,n,now)?.15+.6*slide:.9+.1*slide};
      });
      if(laid)press(x,z,n,now);
    }
  };
}
