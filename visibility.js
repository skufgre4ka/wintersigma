import {kindAt,road} from './route.js'
import {elevation} from './terrain.js'

const clamp=x=>Math.max(0,Math.min(x,1))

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

// Cold air pools in hollows and near open water. Smooth the boundaries
// instead of switching visibility on the frame where a section begins.
export function fogDensity(s,w){
  const basin=clamp((-elevation(s.d)-.3)/3.7)
  const shore=kindAt(s.d)==='lake'?.76:0
  const pocket=.5+.5*Math.sin(.033*s.d+.6*Math.sin(.071*s.d))
  return [.010,.013,.019,.027][w]+Math.max(basin,shore)*pocket*(.006+.002*w)
}
