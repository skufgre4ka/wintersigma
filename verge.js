import {bridge,ground,kindAt,lakeAt,road,serviceSide,stopSide} from './route.js'
import {dice} from './kits.js?v=2'
import {spruce} from './forest.js?v=7'
export function verge(T,shop){
  const {paint,merge,kit,solid}=shop
  const p=new T.Vector3(),q=new T.Vector3(),up=new T.Vector3(0,1,0)
  function twig(a,b,r,tip,tint){
    p.set(...a);q.set(...b).sub(p)
    const geo=new T.CylinderGeometry(tip,r,q.length(),5)
    p.addScaledVector(q,.5)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,q.normalize()))
    return paint(geo.translate(p.x,p.y,p.z),tint)
  }
  // Three intersecting sprays stay fixed as the driver turns or passes.
  const needles=new T.CanvasTexture(spruce(0))
  needles.colorSpace=T.SRGBColorSpace
  const crown=merge([0,1,2].map(i=>new T.PlaneGeometry(2.42,4.2-i*.19)
    .translate(0,2.1-.095*i,0).rotateY(i*Math.PI/3)))
  const trees=kit(crown,new T.MeshLambertMaterial({map:needles,alphaTest:.42,side:T.DoubleSide}),100)
  const r=dice(42,13),parts=[]
  for(let i=0;i<17;i++){
    const x=r()-.5,z=r()-.5,h=.35+.7*r(),tip=[x,h,z]
    parts.push(twig([x*.46,-.09,z*.46],tip,.016,.005,0x695746))
    const fork=[x+.21*r(),h+.16*r(),z-.14]
    parts.push(twig([x*.7,h*.52,z*.7],fork,.009,.003,0x554636))
    if(i%3===0)parts.push(twig(tip,[x+.07,h+.08,z],.028,.012,0xc0cddb))
  }
  const stems=kit(merge(parts),solid,120)
  return (from,to)=>{
    for(let i=Math.floor(from/3);i*3<to;i++){
      for(const side of [-1,1]){
        const rng=dice(i,side+911),d=i*3+rng()*3,kind=kindAt(d)
        if(kind==='town'||kind==='village'||bridge(d)<39||lakeAt(d)?.side===side)continue
        if(serviceSide(d)===side||stopSide(d)===side)continue
        const wooded=kind==='forest'||kind==='birch'
        if(wooded&&rng()<.22){
          const x=side*(8.1+3.8*rng()),size=.47+.91*rng()
          trees.put(road(d)+x,ground(d,x)-.16,-d,rng()*6.28,0xd1d8dd,size,size,size)
        }
        if(rng()<.31){
          const x=side*(6.85+rng()*1.7),size=.52+rng()*.78
          stems.put(road(d)+x,ground(d,x)-.14,-d,rng()*6.28,0xd1d8dd,size,size,size)
        }
      }
    }
  }
}
