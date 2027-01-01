// Road coordinates: d is distance along the route, x is the offset from its centre.
// Both the mesh and the four contact patches query this same stationary surface.
import {road,kindAt,section,serviceSide,stopSide} from './route.js'
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const town=d=>{const type=kindAt(d);return type==='town'||type==='village'?1:0}

// Precompute the parts shared by a whole cross-section of the mesh.
export function strip(d){
  const k=Math.floor(d/section),boundary=(d-k*section<section/2?k:k+1)*section
  const side=serviceSide(d)||stopSide(d)
  const cell=Math.floor(d/172),sign=Math.sin(cell*37+1)>0?1:-1
  const local=d-172*cell
  const before=town(boundary-1),after=town(boundary+1)
  return {d,side,sign,
    grime:before+(after-before)*smooth((d-boundary+25)/50),
    axis:2*Math.PI*d/24,shift:.176*Math.sin(d*.15)+.112*Math.sin(d*.39),
    glaze:local-46-15*Math.sin(cell*19.7),
    drift:local-120-18*Math.sin(cell*8.15),
    cross:sign*(2.18+.56*Math.sin(.28*d)+.19*Math.sin(1.43*d)),
    width:1.55+.67*Math.cos(3.41*cell)}
}
export function sample(row,x,out={}){
  const {d,side,sign,axis,shift,glaze,drift,cross,width}=row
  const a=Math.abs(x),lane=Math.sign(x),edge=1-smooth((a-4.6)/.9)
  const cleared=lane===side
  const powder=cleared?0:smooth((a-3.68)/1.52)
  const path=lane*2.8+.17*Math.sin(axis+lane)+.055*Math.sin(3*axis+lane)+shift
  const delta=x-path-(x<path?-.77:.77)
  const rut=1-smooth((Math.abs(delta)-.07)/.32)
  const shelf=1-smooth(Math.abs(glaze+x*1.35)/15)
  const ice=edge*shelf*(1-smooth((Math.abs(x-cross)-.38)/width))
  const lip=drift+sign*x*1.65+.65*Math.sin(x*2.1+d*.3)
  const ridge=edge*(1-smooth(Math.abs(lip)/5))*(.36+.64*smooth((sign*x+3.3)/6.6))
  const rough=.006*Math.sin(d*.76+x*.77)+.004*Math.cos(d*1.48-x*1.36)+.002*Math.sin(d*3.1+x*2)
  out.ice=ice
  out.ridge=ridge
  out.powder=powder
  out.guide=-delta*rut*edge
  out.height=edge*(rough*(1-.75*ice)-.014*rut+.044*ridge*(1-.45*rut))
  out.dirt=row.grime*edge*(.23+.6*rut+.15*powder)
  return out
}

export function contact(s,cover){
  const wheels=s.wheels??=Array.from({length:4},()=>({}))
  const cos=Math.cos(s.yaw),sin=Math.sin(s.yaw)
  const state=s.road??={}
  let ice=0,depth=0,guide=0,ridge=0
  for(let n=0;n<4;n++){
    const along=n<2?1.14:-1.28,side=n%2?.7:-.7
    const d=s.d+along*cos-side*sin
    const x=s.x+along*sin+side*cos-road(d)
    const p=sample(strip(d),x,wheels[n])
    const glaze=cover==='ice'?1:cover==='slush'?0:p.ice
    const slush=cover==='slush'?1:0
    p.grip=(1-.535*glaze-.26*slush)*(1-.32*p.powder-.21*p.ridge)
    p.drag=p.powder+.42*p.ridge
    ice+=glaze;depth+=p.powder;guide+=p.guide;ridge+=p.ridge
  }
  const [fl,fr,rl,rr]=wheels
  state.front=(fl.grip+fr.grip)/2
  state.rear=(rl.grip+rr.grip)/2
  state.grip=(state.front+state.rear)/2
  state.split=(fr.grip+rr.grip-fl.grip-rl.grip)/2
  state.drag=(fr.drag+rr.drag-fl.drag-rl.drag)/2
  state.ice=ice*.25
  state.depth=depth*.25
  state.guide=guide*.25
  state.ridge=ridge*.25
  state.cover=depth>.6?'slush':ice>1.8?'ice':cover
  return state
}
