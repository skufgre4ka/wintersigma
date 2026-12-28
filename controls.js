// Between the driver's fingers and the car. The physics gets the same inputs
// as before, only turned into the movements of real hands and feet.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Position of the steering wheel, 1 is full lock. A key turns it gradually,
// so a tap is a small correction and holding it still reaches full lock.
// free: the front wheels of a sliding car turn into the slide by themselves.
export function turnWheel(wheel,want,s,h,free,analog){
  const v=s.v,slip=(s.slip||0)*(s.direction||1)
  const sliding=free?smooth(Math.abs(slip),.06,.2)*smooth(v,3,7):0
  // The wheel position that points the front tires along the travel.
  const along=clamp(-slip*(1+.004*v*v)/.47,-1.7,1.7)
  const target=!want?along*sliding*.6
    :want*along>0?want*(1+sliding*Math.max(0,Math.abs(along)-1)):want
  if(analog)return wheel+(target-wheel)*-Math.expm1(-h*14)
  const outward=target*wheel>=0&&Math.abs(target)>Math.abs(wheel)
  const rate=outward&&!sliding?4.5+3*Math.abs(wheel):15
  return wheel+clamp(target-wheel,-rate*h,rate*h)
}

// A key moves the pedal through its travel instead of switching it.
export function press(pedal,want,dt,rise,fall){
  return want>pedal?Math.min(want,pedal+rise*dt):Math.max(want,pedal-fall*dt)
}

// Gamepads with the standard layout. actions: button number -> function.
export function gamepad(actions){
  let held=[]
  return ()=>{
    const pad=[...navigator.getGamepads?.()??[]].find(p=>p?.connected&&p.mapping==='standard')
    if(!pad){held=[];return null}
    const value=n=>pad.buttons[n]?.value??0
    const axis=n=>{
      const x=pad.axes[n]??0,t=clamp((Math.abs(x)-.1)/.88,0,1)
      return Math.sign(x)*t**1.6
    }
    const now=pad.buttons.map(b=>b.pressed),before=held
    held=now
    for(const [n,run] of Object.entries(actions))if(now[n]&&!before[n])run()
    const pedal=n=>value(n)>.04?value(n):0
    return {steer:axis(0),keys:value(15)-value(14),gas:pedal(7),brake:pedal(6),hand:+!!now[0],look:axis(2)}
  }
}
