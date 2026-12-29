import {elevation,grade} from './terrain.js'
// Both mirrors share one rear camera. The outer mirror samples its left shoulder.
import {mirrorIce,condensation} from './glass.js?v=22';
export function mirrors(T,scene,renderer){
  const outer=new Path2D('M81 341 Q81 306 95 305 Q141 298 189 301 Q203 302 202 322 L202 359 Q202 371 189 372 L95 375 Q80 375 81 358Z');
  const dash=document.getElementById('dash'),layer=document.createElement('canvas');
  layer.id='mirrors';layer.width=1200;layer.height=600;document.getElementById('instruments').after(layer);
  const ctx=layer.getContext('2d'),buf=document.createElement('canvas');
  const w=224,h=84;buf.width=w;buf.height=h;
  const src=buf.getContext('2d');
  const cam=new T.PerspectiveCamera(36,w/h,.18,60);
  const target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace});
  // The picture leaves the GPU's memory only as a canvas copy. Reading its
  // pixels back would make the page wait for the GPU. It is stored bottom-up.
  const copy=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1),viewport=new T.Vector4();
  const triangle=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms:{picture:{value:target.texture}},depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
    varying vec2 coord;
    void main(){
      coord=vec2(position.x*.5+.5,.5-position.y*.5);
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:`
    varying vec2 coord;
    uniform sampler2D picture;
    void main(){
      gl_FragColor=vec4(texture2D(picture,coord).rgb,1.);
      #include <colorspace_fragment>
    }`
  }));
  triangle.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  triangle.frustumCulled=false;copy.add(triangle);
  function reflect(path,sx,sy,sw,sh,x,y,width,height){
    ctx.save();ctx.clip(new Path2D(path));
    // The buffer is bottom-up. Reverse both axes for a physical reflection.
    ctx.translate(x+width,y+height);ctx.scale(-1,-1);
    ctx.drawImage(buf,sx*w/384,sy*h/144,sw*w/384,sh*h/144,0,0,width,height);
    const tint=ctx.createLinearGradient(0,0,0,height);
    tint.addColorStop(0,'rgba(198,216,240,.065)');tint.addColorStop(1,'rgba(29,17,10,.23)');
    ctx.fillStyle=tint;ctx.fillRect(0,0,width,height);ctx.restore();
  }
  function draw(open){
    ctx.clearRect(0,0,layer.width,layer.height);
    reflect('M786 128 Q787 96 800 96 L1000 92 Q1013 92 1014 126 Q1015 139 1004 140 L797 144 Q785 144 786 128Z',48,42,288,68,784,91,232,54);
    reflect(outer,202,10,180,111,80,298,124,78);
    mirrorIce(ctx,outer);
    // The exterior mirror is viewed through the misted door glass.
    ctx.save();ctx.clip(outer);ctx.globalAlpha=.19*condensation.strength*(1-open)
    ctx.fillStyle='#bdcad4';ctx.fillRect(78,296,128,82);ctx.restore()
  }
  let elapsed=.1;
  // Returns true when the scene was rendered for the mirrors in this frame.
  return (s,dt)=>{
    layer.hidden=dash.hidden;
    if(layer.hidden){elapsed=.1;return false}
    elapsed+=dt;
    const interval=1/24;
    if(elapsed<interval)return false;
    elapsed%=interval;
    const rear=2.36;
    cam.position.set(s.x-rear*Math.sin(s.yaw),1.32+s.ride.height+elevation(s.d-rear*Math.cos(s.yaw)),-s.d+rear*Math.cos(s.yaw));
    cam.rotation.set(-.10-grade(s.d)*Math.cos(s.yaw),Math.PI-s.yaw,0,'YXZ');
    const prev=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.render(scene,cam);
    }finally{renderer.setRenderTarget(prev);}
    renderer.getViewport(viewport);
    renderer.setViewport(0,0,w,h);
    renderer.render(copy,flat);
    renderer.setViewport(viewport);
    const canvas=renderer.domElement;
    src.drawImage(canvas,0,canvas.height-h,w,h,0,0,w,h);
    draw(s.windowOpen??0);
    return true;
  };
}
