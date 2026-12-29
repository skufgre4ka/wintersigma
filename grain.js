// Film grain: one noise pixel per screen pixel, shuffled like frames of film.
// The tile is painted once. Moving it costs no repaint, only compositing.
const tile=512,rate=20;

export function filmGrain(root){
  const layer=document.createElement('div');
  layer.style.cssText='position:absolute;left:0;top:0;will-change:transform';
  root.append(layer);
  const c=document.createElement('canvas');
  c.width=c.height=tile;
  const g=c.getContext('2d'),image=g.createImageData(tile,tile),data=image.data;
  // Darker and lighter specks in equal parts, so the picture keeps its contrast.
  for(let i=0;i<data.length;i+=4){
    const v=Math.random()+Math.random()-1;
    data[i]=data[i+1]=data[i+2]=v>0?255:0;
    data[i+3]=Math.abs(v)*255;
  }
  g.putImageData(image,0,0);
  c.toBlob(blob=>{layer.style.backgroundImage=`url(${URL.createObjectURL(blob)})`});
  let ratio=1;
  function fit(){
    ratio=devicePixelRatio||1;
    const size=tile/ratio;
    layer.style.backgroundSize=size+'px '+size+'px';
    // One spare tile hides the edge while the layer moves.
    layer.style.width=layer.style.height=`calc(100% + ${size}px)`;
    // Finer pixels blend together for the eye and need more strength.
    layer.style.opacity=ratio>1.4?.048:.032;
  }
  fit();addEventListener('resize',fit);
  const still=matchMedia('(prefers-reduced-motion:reduce)');
  let elapsed=0;
  return dt=>{
    elapsed+=dt;
    if(elapsed<1/rate||still.matches)return;
    elapsed%=1/rate;
    const shift=()=>-Math.floor(Math.random()*tile)/ratio;
    layer.style.transform=`translate3d(${shift()}px,${shift()}px,0)`;
  };
}
