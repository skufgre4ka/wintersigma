// Reduced single-track dynamics. yaw is the body heading, yaw - slip is
// the direction of travel. Only lateral tire forces change that direction.
const follow=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
export function chassis(s,i,dt,grip,rwd){
  const {gas,brake,hand,steer}=i, v=s.v;
  const drive=Math.max(0,Math.min(1.5,i.drive??1));
  // Cable tension and tire recovery are continuous. Locking the rear axle
  // has no sign: only the steering demand determines the direction of yaw.
  const tension=s.handPressure=follow(s.handPressure??0,+hand,hand?19:5,dt);
  const rack=s.rack=follow(s.rack??0,steer,rwd?17:21,dt);
  const throttle=gas*(1-brake)*(1-tension);
  s.surface=undefined
  const tyreGrip=s.road?.grip??1
  const rearGrip=s.road?.rear??1
  grip*=tyreGrip
  const wheelTorque=drive*throttle*(rwd?1:.76)
  const spin=Math.min(1,Math.max(0,(wheelTorque-rearGrip*.86)*1.32))
  s.wheelSpin=follow(s.wheelSpin??0,spin,8,dt)
  const thrust=rwd?5.7*(.42+.58*grip)/(1+.026*v):6.9*(.68+.32*grip);
  const drag=rwd?.28+.00115*v*v:.56+.0026*v*v;
  const braking=grip*((rwd?8.1:10)*brake+2.9*tension+(i.engineBrake??0));
  const load=s.load=follow(s.load??0,Math.tanh(.19*(braking-throttle*thrust)),6,dt);
  const lift=Math.max(0,(s.gasPrev??gas)-gas);
  s.gasPrev=follow(s.gasPrev??gas,gas,3,dt);

  // Requested lateral acceleration from the steered wheel and 2.42 m wheelbase.
  const delta=rack*.43/(1+.012*v*v);
  const demand=v*v*Math.tan(delta)/2.42;
  const traction=(rwd?9.1:9.7)*(.25+.75*grip);
  const front=traction*(s.road?.front??1)/tyreGrip*(1+.11*load);
  const rear=traction*rearGrip/tyreGrip*(1-.83*tension)*(1-(rwd?.33:.20)*throttle-.19*load-.21*lift);
  const frontForce=front*Math.tanh(demand/front);
  const rearForce=rear*Math.tanh(demand/rear);
  const lateral=.54*frontForce+.46*rearForce;
  const turn=s.courseRate=follow(s.courseRate??0,lateral/Math.max(3,v),rwd?8:11,dt);
  const course=s.yaw-s.slip+turn*dt*Math.min(1,v/3);

  // Unbalanced axle forces produce sideslip. A damped second-order response
  // bounds the rotation when grip changes and keeps steering reversals smooth.
  const mismatch=(frontForce-rearForce)/traction;
  const speed=Math.max(0,Math.min(1,(v-2)/9));
  const target=speed*(rwd?.80:.68)*Math.tanh((rwd?1.7:1.55)*mismatch+.06*rack);
  const omega=v<2?11:(rwd?6.6:8.1);
  const rate=s.slipRate??0;
  const error=s.slip-target;
  const decay=Math.exp(-omega*dt);
  const spring=(rate+omega*error)*dt;
  s.slipRate=(rate-omega*spring)*decay;
  s.slip=target+(error+spring)*decay;
  s.yaw=course+s.slip;
  const scrub=(rwd?3:2)*s.slip*s.slip;
  s.v=Math.max(0,Math.min(50,v+dt*(drive*throttle*thrust*(1-.42*s.wheelSpin)-braking-drag-scrub)));
}

export function step(s,i,dt,grip=1){
  chassis(s,i,dt,grip,false);
}
