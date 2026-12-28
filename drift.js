// The chassis stores heading and sideslip separately. Only tire forces steer
// the velocity vector. All distances are metres, angles radians and time seconds.
const roads = {
  snow:  { friction: .58, resistance: .24 },
  ice:   { friction: .27, resistance: .11 },
  slush: { friction: .43, resistance: .76 }
}
const clamp = (x, low, high) => Math.min(high, Math.max(low, x))
const relax = (x, target, rate, dt) => x + (target-x) * -Math.expm1(-rate*dt)

// Saturate each axle independently. A sliding tire still produces lateral force.
function lateral(angle, capacity) {
  return capacity * Math.tanh(angle * 5.2)
}

export function step(s, i, dt, grip=1, surface='snow') {
  const road = roads[surface] ?? roads.snow
  const v = s.v
  const mu = road.friction * clamp(grip, .45, 1.15)
  const traction = 9.81 * mu
  const gas = clamp((i.gas ?? 0) * (i.drive ?? 1), 0, 1.4)
  const brake = i.brake ?? 0
  const hand = s.handPressure = relax(s.handPressure ?? 0, Number(!!i.hand), i.hand ? 14 : 5, dt)
  const rack = s.rack = relax(s.rack ?? 0, i.steer ?? 0, 11, dt)
  const speedFactor = Math.min(1, v/4)
  const steer = rack * .47 / (1 + .004*v*v)

  // Longitudinal load transfer follows the acceleration, even after lift-off.
  const drive = gas * (1-brake) * (1-hand) * 5.4 / (1+.025*v)
  const slowing = traction * (.91*brake + .26*hand) + (i.engineBrake ?? 0)
  const load = s.load = relax(s.load ?? 0, clamp((slowing-drive)/6,-1,1), 6, dt)
  const front = traction * (.53 + .11*load + .05*hand)
  const rear = traction - front
  const spin = s.wheelSpin = relax(s.wheelSpin ?? 0,
    clamp((drive / rear - .55) * .85 + hand, 0, 1), 8, dt)
  const rearGrip = rear * (1-.69*spin) * (1-.61*hand)
  const frontGrip = front * (1-.46*brake)
  const push = Math.min(drive, rear) * (1-.35*spin)
  s.v = clamp(v + dt*(push - slowing - road.resistance - .0015*v*v - traction*.45*s.slip*s.slip), 0, 50)

  // Contact patches move sideways as the chassis rotates around its centre.
  const yawRate = (s.courseRate ?? 0) + (s.slipRate ?? 0)
  const axleSpeed = Math.max(v, 4)
  const frontAngle = s.slip + steer - 1.14*yawRate/axleSpeed
  const rearAngle = s.slip + 1.28*yawRate/axleSpeed
  const fyFront = lateral(frontAngle, frontGrip)
  const fyRear = lateral(rearAngle, rearGrip)
  const courseRate = (fyFront + fyRear) * speedFactor / axleSpeed
  const moment = 1.14*fyFront - 1.28*fyRear
  // Tire alignment weakens on ice, so the body takes longer to settle.
  const aligning = 3.8*mu*s.slip
  const angular = (moment/1.53 - 1.55*yawRate - aligning) * speedFactor
  const nextRate = (yawRate + angular*dt) * Math.exp(-7*(1-speedFactor)*dt)
  const course = s.yaw - s.slip + courseRate*dt
  s.slip += (nextRate - courseRate - 5*(1-speedFactor)*s.slip)*dt
  s.yaw = course + s.slip
  s.courseRate = courseRate
  s.slipRate = nextRate - courseRate
  s.surface = surface
}

