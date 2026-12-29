// The paper fir under the mirror. It hangs on a thread as a real pendulum: it
// swings with the forces in the cabin, trails its thread and turns around it.
const g=9.8,thread=.13
const limit=(x,most)=>Math.max(-most,Math.min(most,x))

export function hanging(){
  // Angles across the car, along it, of the fir behind its thread, and around.
  const state={across:0,acrossSpeed:0,along:0,alongSpeed:0,lag:0,lagSpeed:0,turn:.25,turnSpeed:0}
  let side=0,ahead=0,speed=0,rollSpeed=0,pitchSpeed=0,clock=0
  state.step=(s,dt)=>{
    if(!(dt>0))return state
    const ride=s.ride??{roll:0,pitch:0,rollSpeed:0,pitchSpeed:0,verticalSpeed:0}
    const way=s.direction??1,velocity=way*s.v
    // What the mirror feels: cornering, braking, and the body rocking on springs.
    // The arcade car corners harder than a real one, so strong forces are eased.
    const lateral=6*Math.tanh((velocity*((s.courseRate||0)+.25*(s.slipRate||0))-.5*(ride.rollSpeed-rollSpeed)/dt)/8)
    const forward=limit((velocity-speed)/dt+.7*(ride.pitchSpeed-pitchSpeed)/dt,Math.max(14,5/dt))
    speed=velocity;rollSpeed=ride.rollSpeed;pitchSpeed=ride.pitchSpeed
    const quick=1-Math.exp(-dt*22)
    side+=(lateral-side)*quick;ahead+=(forward-ahead)*quick
    for(let t=Math.min(dt,.1);t>1e-6;t-=.004){
      const h=Math.min(t,.004);clock+=h
      const swing=(angle,rate,push,lean)=>
        -(g*Math.sin(angle-lean)-push*Math.cos(angle))/thread-(1.7+.55*Math.abs(rate))*rate
      const pull=swing(state.across,state.acrossSpeed,side,ride.roll*.72)
      state.acrossSpeed+=pull*h;state.across+=state.acrossSpeed*h
      state.alongSpeed+=swing(state.along,state.alongSpeed,ahead,-ride.pitch*.6)*h;state.along+=state.alongSpeed*h
      // The thread cannot go through the glass or the mirror.
      for(const [angle,rate,most] of [['across','acrossSpeed',1.1],['along','alongSpeed',.95]])
        if(Math.abs(state[angle])>most){state[angle]=limit(state[angle],most);state[rate]*=-.25}
      state.lagSpeed+=(-.7*pull-190*state.lag-9*state.lagSpeed)*h;state.lag=limit(state.lag+state.lagSpeed*h,.5)
      // A flat figure catches the air as it swings, and the thread unwinds it.
      const breath=.5*Math.sin(clock*.61)+.35*Math.sin(clock*1.07+2)
      state.turnSpeed+=(2.6*(.25+.45*breath-state.turn)-.75*state.turnSpeed+1.5*state.acrossSpeed*Math.cos(state.turn)+.8*state.alongSpeed*Math.sin(state.turn))*h
      state.turn=limit(state.turn+state.turnSpeed*h,1.25)
    }
    return state
  }
  return state
}

export function pendant(cabin,source){
  // Cut the thread and the fir out of the dashboard picture. Fractions of it.
  const crop=(parent,frame,[x,y,w,h])=>{
    const part=document.createElement('div')
    Object.assign(part.style,{
      position:'absolute',pointerEvents:'none',
      left:(x-frame[0])/frame[2]*100+'%',top:(y-frame[1])/frame[3]*100+'%',width:w/frame[2]*100+'%',height:h/frame[3]*100+'%'
    })
    parent.append(part)
    return part
  }
  const picture=(part,[x,y,w,h])=>Object.assign(part.style,{
    backgroundImage:`url("${source}")`,backgroundSize:`${100/w}% ${100/h}%`,backgroundPosition:`${x/(1-w)*100}% ${y/(1-h)*100}%`
  })
  const all=[.72,.27,.07,.18],line=[.745,.27,.02,.043],tree=[.728,.313,.055,.127],knot=[.7549,.3164]
  const pivot=(box,x,y)=>`${(x-box[0])/box[2]*100}% ${(y-box[1])/box[3]*100}%`
  const charm=crop(cabin,[0,0,1,1],all),cord=crop(charm,all,line),fir=crop(charm,all,tree)
  charm.id='pine'
  picture(cord,line);picture(fir,tree)
  charm.style.transformOrigin=pivot(all,knot[0],.268)
  fir.style.transformOrigin=pivot(tree,...knot)
  charm.style.willChange=fir.style.willChange='transform'
  const state=hanging()
  return (s,dt,shown)=>{
    const {across,along,lag,turn}=state.step(s,dt)
    charm.hidden=!shown
    if(!shown)return
    // Seen from the driver's eyes, about 60 cm away.
    const eye=`perspective(${.86*cabin.clientHeight}px)`
    charm.style.transform=`${eye} rotateX(${along}rad) rotate(${across}rad)`
    fir.style.transform=`${eye} rotate(${lag}rad) rotateY(${turn}rad)`
  }
}
