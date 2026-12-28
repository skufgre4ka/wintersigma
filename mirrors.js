// Both mirrors share one rear camera. The outer mirror samples its left shoulder.
import {mirrorIce,condensation} from './glass.js?v=18';
export function mirrors(T,scene,renderer){
  const outer=new Path2D('M81 341 Q81 306 95 305 Q141 298 189 301 Q203 302 202 322 L202 359 Q202 371 189 372 L95 375 Q80 375 81 358Z');
  const dash=document.getElementById('dash'),layer=document.createElement('canvas');
  layer.id='mirrors';layer.width=1200;layer.height=600;document.getElementById('instruments').after(layer);
  const ctx=layer.getContext('2d'),buf=document.createElement('canvas');
  const w=224,h=84;buf.width=w;buf.height=h;
  const src=buf.getContext('2d'),img=src.createImageData(w,h),bytes=new Uint8Array(img.data.buffer);
  const cam=new T.PerspectiveCamera(36,w/h,.18,60);
  const target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace});
  function reflect(path,sx,sy,sw,sh,x,y,width,height){
    ctx.save();ctx.clip(new Path2D(path));
    // readPixels is bottom-up. Reverse both axes for a physical reflection.
    ctx.translate(x+width,y+height);ctx.scale(-1,-1);
    ctx.drawImage(buf,sx*w/384,sy*h/144,sw*w/384,sh*h/144,0,0,width,height);
    const tint=ctx.createLinearGradient(0,0,0,height);
    tint.addColorStop(0,'rgba(249,183,92,.18)');tint.addColorStop(1,'rgba(29,17,10,.23)');
    ctx.fillStyle=tint;ctx.fillRect(0,0,width,height);ctx.restore();
  }
  function draw(){
    src.putImageData(img,0,0);
    ctx.clearRect(0,0,layer.width,layer.height);
    reflect('M786 128 Q787 96 800 96 L1000 92 Q1013 92 1014 126 Q1015 139 1004 140 L797 144 Q785 144 786 128Z',48,42,288,68,784,91,232,54);
    reflect(outer,202,10,180,111,80,298,124,78);
    mirrorIce(ctx,outer);
    // The exterior mirror is viewed through the misted door glass.
    ctx.save();ctx.clip(outer);ctx.globalAlpha=.47*condensation.strength
    ctx.fillStyle='#bdcad4';ctx.fillRect(78,296,128,82);ctx.restore()
  }
  let elapsed=.1,busy=false;
  return (s,dt)=>{
    layer.hidden=dash.hidden;
    if(layer.hidden){elapsed=.1;return}
    elapsed+=dt;
    const interval=1/24;
    if(elapsed<interval||busy)return;
    elapsed%=interval;
    const rear=2.36;
    cam.position.set(s.x-rear*Math.sin(s.yaw),1.32+s.ride.height,-s.d+rear*Math.cos(s.yaw));
    cam.rotation.set(-.10,Math.PI-s.yaw,0,'YXZ');
    const prev=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.render(scene,cam);
    }finally{renderer.setRenderTarget(prev);}
    busy=true;
    renderer.readRenderTargetPixelsAsync(target,0,0,w,h,bytes)
      .then(draw).catch(()=>{elapsed=-1}).finally(()=>{busy=false});
    const gl=renderer.getContext();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  };
}
