import {kindOf,period,section,stations} from './route.js'

// Distance and collisions stay in plan view. A height profile in metres is
// shared by the road mesh, lights, vehicles, cameras and roadside scenery.
// Level land along lakes and in settlements. Each forecourt gets a level pad.
const profiles=new Map()
function profile(k){
  if(profiles.has(k))return profiles.get(k)
  const knots=[[0,0]],start=k*section
  const type=kindOf(k)
  if(type!=='lake'&&type!=='town'&&type!=='village'){
    const pad=48
    const lap=Math.floor(start/period)
    const limit=type==='field'?.052:.084
    function hills(end){
      const begin=knots.at(-1)[0],span=end-begin
      if(span<125)return
      const count=span>345?2:1,step=span/(count+1)
      const direction=Math.cos(k*2.35)>0?1:-1
      const shift=step*.18*Math.sin(k*1.73+begin*.01)
      // The derivative of the quintic interpolation peaks at 1.875.
      const rise=limit*(step-Math.abs(shift))/1.875
      knots.push([begin+step+shift,direction*rise*(count===2?.66:1)])
      if(count===2)knots.push([begin+step*2+shift,-direction*rise*.34])
    }
    for(let n=lap-1;n<=lap+1;n++)for(const [at] of stations){
      const d=at+n*period-start
      if(d+pad<=0||d-pad>=section)continue
      if(d>pad){hills(d-pad);knots.push([d-pad,0])}
      knots.push([Math.min(section,d+pad),0])
    }
    hills(section)
  }
  if(knots.at(-1)[0]<section)knots.push([section,0])
  if(profiles.size>=12)profiles.delete(profiles.keys().next().value)
  profiles.set(k,knots)
  return knots
}

export function elevation(d){
  const k=Math.floor(d/section),x=d-k*section,points=profile(k)
  for(let i=1;i<points.length;i++){
    const [end,h]=points[i]
    if(x>end)continue
    const [start,y]=points[i-1]
    if(h===y)return y
    const t=(x-start)/(end-start)
    return y+(h-y)*t*t*t*(10+t*(6*t-15))
  }
  return 0
}

export function grade(d){
  return (elevation(d+1.2)-elevation(d-1.2))/2.4
}
