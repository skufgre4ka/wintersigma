import {bridge,kindOf,lakeAt,road,section} from './route.js'
import {elevation} from './terrain.js'

const clamp=x=>Math.max(0,Math.min(x,1))
const smooth=t=>t*t*(3-2*t)

// Blend shelter across 80 m at the tree line. A bridge opens up even
// in the middle of a forest. Sampling by distance works in reverse too.
const exposure={forest:.48,birch:.64,village:.7,town:.55,lake:.96,field:1}
export function openness(d){
  const k=Math.round(d/section)
  const t=smooth(clamp(.5+(d-k*section)/80))
  const cover=exposure[kindOf(k-1)]*(1-t)+exposure[kindOf(k)]*t
  const span=smooth(clamp((bridge(d)-15)/40))
  return 1-(1-cover)*span
}

// Cross a sheet of snow thrown out behind a moving car. Evaluate in road
// coordinates so a vehicle in the next bend cannot splash through the trees.
export function wake(s,vehicles,dt,snow,surface){
  const offset=s.x-road(s.d)
  const slush=surface==='slush'
  const impact=s.spray??={strength:0,side:0,wet:0,cloud:0}
  let total=0,side=0
  for(const a of vehicles){
    if(a.speed<4||a.mode==='parked')continue
    const behind=(a.d-s.d)*a.dir
    if(behind<1||behind>18)continue
    const drift=(s.wind??0)*behind*.095
    const across=a.lane-offset+drift
    const spread=clamp(1-(Math.abs(across)-1.4)/(4.6+.12*behind))
    const distance=clamp((behind-1)/2)*clamp((18-behind)/11)
    const intensity=distance*spread*clamp((a.speed-4)/13)
    total+=intensity
    side+=intensity*clamp(Math.abs(across)/2)*Math.sign(across)
  }
  impact.side=total?side/total:0
  impact.strength=clamp(total)*(slush?1:.19+.81*snow)
  impact.wet=slush?1:.16+.12*snow
  const dust=clamp(total*1.65)*(slush?.26:.27+.73*snow)
  impact.cloud+=(dust-impact.cloud)*-Math.expm1(-dt*(dust>impact.cloud?15:2.6))
  return impact
}

const pocket=d=>.5+.5*Math.sin(.033*d+.6*Math.sin(.071*d))
export function waterMist(d){
  const river=smooth(clamp((46-bridge(d))/34))
  const shore=lakeAt(d)?.depth??0
  return river||shore ? Math.max(river,shore)*(.28+.72*pocket(d)) : 0
}

// Cold air pools in hollows and near open water. Smooth the boundaries
// instead of switching visibility on the frame where a section begins.
export function fogDensity(s,w){
  const basin=clamp((-elevation(s.d)-.3)/3.7)
  return [.010,.013,.019,.027][w]+Math.max(basin*pocket(s.d),.76*waterMist(s.d))*(.006+.002*w)
}
