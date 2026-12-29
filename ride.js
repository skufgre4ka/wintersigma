import {grade} from './terrain.js'
import {road} from './route.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const follow=(current,target,rate,h)=>current+(target-current)*-Math.expm1(-rate*h)

// Additional forces in the direction of travel. Speed is unsigned, including
// reverse. The automatic brake holds a stationary car on a grade.
export function roadForces(s,i,h,previousSpeed){
  const {drag,split,guide,ridge,depth}=s.road
  const course=s.yaw-s.slip,dir=s.direction,cos=Math.cos(course)
  const slope=grade(s.d)
  const gravity=-9.81*dir*cos*slope/Math.hypot(1,slope)
  if(previousSpeed>.01||s.v>0){
    s.v=clamp(s.v+h*(gravity-ridge*(.68+.043*s.v)),0,50)
    if(s.v<.01&&!i.gas)s.v=0
  }
  const moving=clamp(s.v/7,0,1)
  // Braking pulls toward the more adhesive tyres, soft snow toward the
  // deeper side. The grooves exert a small centring force at cruising speed.
  const pull=dir*(drag*.085+split*(.106*i.brake-.022*i.gas)+guide*.25)
  s.pull=follow(s.pull??0,moving*pull,6,h)
  s.yaw+=h*s.pull*moving
  const wind=s.wind??0
  const cross=wind*Math.abs(wind)*cos*Math.min(1,s.v/21)
  s.driftWind=follow(s.driftWind??0,.14*cross*(1.55-.55*s.road.grip),2.8,h)
  const drift=s.driftWind*moving
  s.x+=(dir*Math.sin(course)*s.v+cos*drift)*h
  s.d+=(dir*cos*s.v-Math.sin(course)*drift)*h
  // Keep the rear wheels turning faster than the body under power on ice.
  const spin=(s.wheelSpin||0)*i.gas*(1-i.brake)*(1-s.handPressure)
  s.freeSpin=follow(s.freeSpin??0,spin*(1-depth)*(i.drive||0)*Math.min(9,(s.rpm||900)/420),10,h)
}

export function suspension(s,dt,previousSpeed){
  const ride=s.ride??={height:0,pitch:0,roll:0,verticalSpeed:0,pitchSpeed:0,rollSpeed:0}
  const [fl,fr,rl,rr]=s.wheels
  const lateral=s.direction*s.v*(s.courseRate??0)
  const longitudinal=s.direction*(s.v-previousSpeed)/dt
  const height=(fl.height+fr.height+rl.height+rr.height)*.25
  const pitch=(fl.height+fr.height-rl.height-rr.height)/4.84+.031*Math.tanh(longitudinal/6)
  const roll=(fr.height+rr.height-fl.height-rl.height)/2.8+.052*Math.tanh(lateral/7)
  ride.verticalSpeed+=(25*25*(height-ride.height)-36*ride.verticalSpeed)*dt
  ride.pitchSpeed+=(19*19*(pitch-ride.pitch)-25*ride.pitchSpeed)*dt
  ride.rollSpeed+=(15*15*(roll-ride.roll)-18*ride.rollSpeed)*dt
  ride.height+=ride.verticalSpeed*dt
  ride.pitch+=ride.pitchSpeed*dt
  ride.roll+=ride.rollSpeed*dt

  // Look only a little way into an approaching bend. Fade out when reversing,
  // stopped, sideways or facing away from the road.
  const head=s.head??={look:0,lean:0,nod:0,phase:0}
  const range=clamp(s.v*.95,9,29)
  const ahead=Math.atan((road(s.d+range)-road(s.d))/range)
  const turn=Math.atan2(Math.sin(ahead-s.yaw),Math.cos(ahead-s.yaw))
  const focus=s.direction>0?clamp((s.v-3)/12,0,1)*clamp(1.25-Math.abs(turn)*1.6,0,1):0
  head.look=follow(head.look,.054*Math.tanh(3*turn)*focus,4,dt)
  head.lean=follow(head.lean,.027*Math.tanh(lateral/6),5,dt)
  head.nod=follow(head.nod,.014*Math.tanh(longitudinal/5),6,dt)
  head.phase=(head.phase+dt*(s.rpm||890)*Math.PI/30)%(2*Math.PI)
  head.idle=s.ignition==='off'?0:(s.starter ? .00165 : .00042)*Math.sin(head.phase)/(1+s.v)
}
