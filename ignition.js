// The key and the engine belong to the vehicle, even after a return to the road.
export function ignition(){
  let phase='off',elapsed=0,warm=0,turn=false,previous=false
  return {
    toggle(){turn=true},
    update(s,input,dt,paused=false){
      const pedal=input.gas>.06||input.brake>.06
      const request=!paused&&(turn||(pedal&&!previous&&phase==='off'))
      if(!s.fuel||(turn&&phase!=='off'&&s.v<.25)){
        phase='off';elapsed=0
      }else if(request&&phase==='off'){
        phase='cranking';elapsed=0
      }
      previous=pedal;turn=false
      elapsed+=dt
      if(phase==='cranking'&&elapsed>1.16-.68*warm){
        phase='running';elapsed=0
      }
      const running=phase==='running'
      warm+=((running?1:0)-warm)*-Math.expm1(-dt/(running?37:95))
      s.ignition=phase;s.warmth=warm
      s.starter=phase==='cranking'?elapsed:0
      if(!running){
        input.gas=0;input.drive=0
        s.rpm=s.starter?180+49*Math.sin(elapsed*38):0
      }else{
        const flare=610*Math.exp(-elapsed*3)
        s.rpm=Math.max(s.rpm,890+365*(1-warm)+flare+23*Math.sin(elapsed*13))
      }
    }
  }
}
