import {startMenu} from './start.js'
import {gearbox} from './gearbox.js?v=3'
import {gamepad,press,turnWheel} from './controls.js'
import {mobile} from './mobile.js?v=3'
import {sound} from './sound.js?v=7'
import {instruments} from './instruments.js?v=31'
import {dashboardToy} from './toy.js?v=2'
import {shaders} from './shaders.js?v=6'
import {radio} from './radio.js?v=pages6'
import {mirrors} from './mirrors.js?v=13'
import * as T from './three.js'
import {step as a} from './arcade.js'
import {step as b} from './rwd.js'
import {step as drift} from './drift.js'
import {score} from './score.js'
import {wind} from './wind.js?v=4'
import {track} from './track.js?v=5'
import {road,serviceLocation} from './route.js'
import {forest} from './forest.js?v=5'
import {lighting} from './light.js?v=9'
import {traffic} from './traffic.js?v=10'
import {car} from './car.js?v=4'
import {loadVaz} from './vaz.js?v=4'
import {hood} from './hood.js?v=2'
import {marks} from './marks.js?v=4'
import {warm} from './warm.js'
import {filmGrain} from './grain.js'
import {glass,drops,condensation} from './glass.js?v=19'
const $=id=>document.getElementById(id),mode=$('mode'),weather=$('weather'),ctx=$('snow').getContext('2d')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,2,.055,240),renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
scene.background=new T.Color(0x19191f);scene.fog=new T.FogExp2(0x39343a,.018)
// Far away the haze itself sinks into the night sky, so nothing is seen being
// cut off by the limit of the view.
T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace(/fogColor,\s*fogFactor/,
  `mix(fogColor,linearToOutputTexel(vec4(${scene.background.toArray().map(v=>v.toFixed(6))},1.)).rgb,smoothstep(85.,215.,vFogDepth)),fogFactor`)
const heading=d=>Math.atan(road(d+.5)-road(d-.5))
const updates=[track,forest,lighting,traffic,car].map(f=>f(T,scene,road))
const draw=shaders(T,renderer,scene,camera)
const dash=$('dash'),pine=dash.cloneNode()
const cabin=document.createElement('div')
cabin.id='cabin'
Object.assign(cabin.style,{
  position:'fixed',inset:'0',pointerEvents:'none',transformOrigin:'50% 50%'
})
$('snow').before(cabin)
cabin.append($('snow'),dash)
pine.id='pine';dash.after(pine)
dash.style.clipPath='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,72% 27%,72% 45%,79% 45%,79% 27%,72% 27%,0 0)'
pine.style.clipPath='inset(27% 21% 55% 72%)'
pine.style.transformOrigin='75.44% 27%'
let heat=1
const gauges=instruments(level=>{heat=level})
const toy=dashboardToy(cabin)
// Sample the packed snow along the route and respond to acceleration.
// Integrate alongside the chassis, even when the render rate changes.
function suspension(s,dt,previousSpeed,direction){
  if(!s.ride){
    s.ride={height:0,pitch:0,roll:0,verticalSpeed:0,pitchSpeed:0,rollSpeed:0}
  }
  const ride=s.ride
  const speed=s.v
  const lateral=speed*(s.courseRate??0)
  const longitudinal=direction*(speed-previousSpeed)/dt
  const offset=s.x-road(s.d)
  const roughness=Math.min(1,speed/12)*(1+.45*Math.max(0,Math.abs(offset)-3.4))
  const ripple=s.d*.42+offset*.24
  const bumps=Math.sin(ripple)+.34*Math.sin(s.d*.78-offset*.52)
  const uneven=Math.sin(s.d*.59+offset*.7)+.25*Math.cos(s.d*.91)
  const height=roughness*(.009*bumps+.0015*Math.sin(s.d*1.15))
  const pitch=.022*Math.tanh(longitudinal/7)+roughness*.004*uneven
  const roll=.049*Math.tanh(lateral/7)+roughness*.004*bumps

  // The springs settle after the driver straightens the wheel or stops.
  ride.verticalSpeed+=(25*25*(height-ride.height)-36*ride.verticalSpeed)*dt
  ride.pitchSpeed+=(19*19*(pitch-ride.pitch)-25*ride.pitchSpeed)*dt
  ride.rollSpeed+=(15*15*(roll-ride.roll)-18*ride.rollSpeed)*dt
  ride.height+=ride.verticalSpeed*dt
  ride.pitch+=ride.pitchSpeed*dt
  ride.roll+=ride.rollSpeed*dt
  toy(ride,dt)
}
// The driver's head follows only part of the movement of the car.
// The cabin and the bonnet share this motion. Shifts are in window heights.
function sway({height,pitch,roll}){
  return {x:roll*.24,y:-(height*.55+pitch*.68),tilt:-roll*.72}
}
let swing=0,omega=0,depth=0,oldV=0
function animateCabin(dt,input){
  pine.hidden=third
  cabin.hidden=third
  if(!third){
    toy.draw()
    const {x,y,tilt}=sway(s.ride)
    cabin.style.transform=`translate3d(${x*innerHeight}px,${y*innerHeight}px,0) rotate(${tilt}rad) scale(1.075)`
  }
  const side=Math.min(1,s.v/17)*steer*.36+s.slip*.41+Math.sin(s.d*2)*.012*Math.min(s.v/7,1)
  depth+=(Math.max(-.13,Math.min(.1,(s.v-oldV)*.012/dt))-depth)*(1-Math.exp(-dt*6))
  oldV=s.v
  for(let t=dt;t>0;t-=.01){
    const h=Math.min(t,.01)
    omega+=((side-swing)*42-omega*3.4)*h
    swing+=omega*h
  }
  pine.style.transform='rotate('+swing+'rad) scale('+(1+depth)+')'
  gauges(s,steer,input,dt,third)
}
const updateAudio=sound(radio())
for(const id of ['fm','deck','dial']){
  const control=$(id)
  control.style.pointerEvents='auto'
  cabin.append(control)
}
const reflect=mirrors(T,scene,renderer)
const bonnet=hood(T,scene)
const vaz=loadVaz(T,updates[4],bonnet,model=>warm(renderer,model,camera,scene))
// Scenery further down the road is prepared too, one kind of object at a time.
;(async()=>{
  for(const model of [updates[3].tree,updates[3].shards,...scene.children.filter(o=>o.isMesh)])await warm(renderer,model,camera,scene)
})().catch(console.error)
const blow=wind(T,scene)
const imprint=marks(T,scene,road)
let handTap=0,orbit=0
let s,keys={},third=false,wipe=false,last=performance.now(),steer=0
function reset(d=0){s={resetTraffic:true,d,x:road(d)+2.5,v:0,yaw:heading(d),slip:0,fuel:42};steer=0}
// ?km=2.3 starts the drive further down the road.
reset(1000*Math.max(0,+new URLSearchParams(location.search).get('km')||0));s.fuel=42
const view={width:1,height:1,top:0}
function size(){
  const w=innerWidth,h=innerHeight
  const portrait=matchMedia('(any-pointer:coarse)').matches&&w<h
  view.height=portrait?.74:1
  view.width=portrait?Math.min(2.6,1.84*h*view.height/w):1
  view.top=portrait?.045:0
  Object.assign(cabin.style,{width:view.width*100+'%',height:view.height*100+'%',left:(1-view.width)*50+'%',top:view.top*100+'%'})
  camera.aspect=w/h
  camera.fov=portrait?77:63
  camera.updateProjectionMatrix()
  renderer.setSize(w,h)
  $('snow').width=Math.round(w*view.width);$('snow').height=Math.round(h*view.height)
}
onresize=size;size()
const grain=filmGrain($('grain'))
function change(){s.yaw-=s.slip;s.slip=0;s.slipRate=0;mode.blur()}
mode.onchange=change;weather.onchange=()=>{weather.blur();untilWeather=0}
let automatic=1,untilWeather=0
function sky(dt){
  if(weather.selectedIndex<4)return weather.selectedIndex
  if(untilWeather<=0){
    if(untilWeather<0)automatic+=automatic===0?1:automatic===3?-1:Math.random()<.5?-1:1
    untilWeather=90+Math.random()*90
    weather.options[4].textContent='Авто · '+weather.options[automatic].textContent
  }
  untilWeather=untilWeather<=dt?-1:untilWeather-dt
  return automatic
}
$('cam').onclick=()=>third=!third;$('wipe').onclick=()=>wipe=true
let highBeam=false
const beamButton=document.createElement('button')
beamButton.id='beam'
beamButton.title='L · Переключить ближний и дальний свет'
beamButton.textContent='L · Ближний'
beamButton.setAttribute('aria-pressed','false')
beamButton.onclick=()=>{
  highBeam=!highBeam
  beamButton.textContent=highBeam?'L · Дальний':'L · Ближний'
  beamButton.setAttribute('aria-pressed',String(highBeam))
  beamButton.style.color=highBeam?'#92bcff':''
  beamButton.blur()
}
$('cam').after(beamButton)
onkeydown=e=>{if(e.target.tagName==='INPUT')return
if(e.code==='Space'){e.preventDefault();e.target.blur?.()}
if(e.metaKey||e.ctrlKey)return
keys[e.code]=1;if(e.repeat)return
if(e.code==='Space')handTap=1
if(e.code==='KeyC')third=!third
if(e.code==='KeyL')beamButton.click()
if(e.code==='KeyF'){if(e.shiftKey)toggleWipers();else wipe=true}
if(e.code==='KeyR')reset(s.d)
if(e.code==='KeyX')transmit.sequential(1)
if(e.code==='KeyZ')transmit.sequential(-1)
if(e.code==='KeyH')touch.toggleUI()
if(/^Digit[123]$/.test(e.code)){mode.selectedIndex=+e.code.at(-1)-1;change()}}
// macOS sends no keyup for keys released while Command is down.
onkeyup=e=>{if(e.key==='Meta')keys={};keys[e.code]=0};onblur=()=>{keys={};handTap=0}
const touch=mobile()
$('recover').onclick=()=>reset(s.d)
const physics=[a,b,drift],transmit=gearbox()
// After a blow the car really slides, whatever the driving mode. The usual
// handling comes back once it runs straight again.
function recover(dt){
  if(!s.dazed)return
  s.dazed+=dt
  if(s.dazed>4||s.dazed>.5&&Math.abs(s.slip)<.07&&Math.abs(s.slipRate||0)<.25){
    s.dazed=0
    if(mode.selectedIndex!==2)s.surface=undefined
  }
}
const surface=$('surface')
const refuelButton=document.createElement('button')
refuelButton.id='refuel';refuelButton.hidden=true
refuelButton.style.cssText='position:fixed;left:50%;bottom:13%;transform:translateX(-50%);z-index:8;min-width:255px;background:#17130fef;border-color:#e6a45f;color:#ffd2a0'
document.body.append(refuelButton)
let refueling=false
refuelButton.onpointerdown=e=>{refueling=true;refuelButton.setPointerCapture(e.pointerId);e.preventDefault()}
refuelButton.onpointerup=refuelButton.onpointercancel=()=>{refueling=false}
surface.onchange=()=>surface.blur()
let autoWipe=true
function toggleWipers(){
  autoWipe=!autoWipe
  $('autoWipe').textContent=autoWipe?'Авто ✓':'Авто выкл.'
  $('autoWipe').setAttribute('aria-pressed',String(autoWipe))
  $('autoWipe').blur()
}
$('autoWipe').onclick=toggleWipers

let gasPedal=0,brakePedal=0
const pad=gamepad({
  1:()=>beamButton.click(),2:()=>{wipe=true},3:()=>{third=!third},
  4:()=>transmit.sequential(-1),5:()=>transmit.sequential(1),
  8:()=>{if(!launch.open)reset(s.d)},9:()=>$(launch.open?'go':'settings').click()
})
const launch=startMenu(touch,()=>{keys={};handTap=0;refueling=false},()=>third)
function frame(now){
const stick=pad()
if(launch.paused()){last=now;requestAnimationFrame(frame);return}
const dt=Math.min(.09,Math.max(.001,(now-last)/1000));last=now
const w=sky(dt),snow=[0,.38,.72,1][w],grip=[1,.83,.57,.72][w]

const input={gas:keys.KeyW||keys.ArrowUp||0,brake:keys.KeyS||keys.ArrowDown||0,hand:keys.Space||handTap,steer:(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)}
handTap=0
if(stick){
  if(stick.keys)input.steer=stick.keys
  else if(stick.steer&&!input.steer){input.steer=stick.steer;input.analog=true}
  input.hand=input.hand||stick.hand
}
touch.apply(input)
if(launch.open)input.gas=input.brake=input.steer=input.hand=0
gasPedal=press(gasPedal,input.gas,dt,5.5,10)
brakePedal=press(brakePedal,input.brake,dt,7,14)
input.gas=gasPedal;input.brake=brakePedal
if(stick&&!launch.open){input.gas=Math.max(input.gas,stick.gas);input.brake=Math.max(input.brake,stick.brake)}
transmit(s,input,dt,third)
const station=serviceLocation(s.d),stationOffset=station?s.x-road(s.d):0
if(s.fuel<=0)input.gas=0
const direction=s.direction
const oldD=s.d,oldX=s.x
let hit=false
for(let t=dt;t>0;t-=1/120){
let h=Math.min(t,1/120)
const drifting=s.dazed>0||mode.selectedIndex===2
steer=turnWheel(steer,input.steer,s,h,drifting,input.analog)
const previousSpeed=s.v
const lateral=s.x-road(s.d)
const access=station&&Math.abs(station.d-s.d)<32&&lateral*station.side>0
const depth=access?0:Math.min(1,Math.max(0,(Math.abs(lateral)-3.65)/1.65))
const ground=depth>.1?'slush':surface.value
physics[drifting?2:mode.selectedIndex](s,{...input,steer:direction*steer},h,drifting?1:grip,ground)
// A spinning rear tyre packs a path. Keep its tread speed separate from body speed.
const throttle=Math.min(1,input.gas*(input.drive||0))*(1-input.brake)*(1-s.handPressure)
const spin=depth*throttle*Math.max(0,1-s.v/6)
const packing=spin>.16?spin*.86:-.22
s.rut=depth?Math.max(0,Math.min(1,(s.rut||0)+h*packing)):0
s.snowSpin=((s.snowSpin||0)+(spin*8.6-(s.snowSpin||0))*(1-Math.exp(-h*12)))
if(depth){
  const packed=Math.min(1,Math.max(0,(s.rut-.25)/.65))
  const drag=depth*depth*((1.15+spin*2.7)*(1-.94*packed)+.38*s.v)
  const dragLimit=Math.max(0,(s.v-previousSpeed)/h)*(.97-.57*packed)
  const resistance=spin>.16&&packed>.05?Math.min(drag,dragLimit+.28*s.v):drag
  s.v=Math.max(0,s.v-h*resistance)
  s.wheelSpin=Math.max(s.wheelSpin||0,spin)
  s.rpm=Math.max(s.rpm||0,900+spin*3350)
}
s.x+=direction*Math.sin(s.yaw-s.slip)*s.v*h;s.d+=direction*Math.cos(s.yaw-s.slip)*s.v*h
let dx=s.x-road(s.d)
const forecourt=station&&Math.abs(station.d-s.d)<32&&dx*station.side>5
const edge=forecourt?29:5.45
if(Math.abs(dx)>edge){hit=true;s.x=road(s.d)+Math.sign(dx)*edge;s.v*=Math.exp(-2*h);s.yaw+=(heading(s.d)-s.yaw)*h*8;s.slip*=1-h*9}
suspension(s,h,previousSpeed,direction)
}
recover(dt)
scene.fog.density=.012
hit=updates[3](s,dt,oldD,oldX,snow)||hit
score(s,dt,hit)
s.fuel=Math.max(0,s.fuel-Math.abs(s.v)*dt*(.000035+(input.gas ? .000065 : 0)))
const atPump=station&&Math.abs(station.d-s.d)<15&&Math.abs(stationOffset-station.side*19)<8&&s.v<1.2
refuelButton.hidden=!atPump
if(!atPump)refueling=false
if(atPump&&refueling)s.fuel=Math.min(42,s.fuel+4.2*dt)
refuelButton.textContent=s.fuel>=41.99?'БАК ПОЛНЫЙ · 42 л':`УДЕРЖИВАЙ · ЗАПРАВКА ${s.fuel.toFixed(1)} / 42 л`
blow(s,dt,w,$('air').selectedIndex)
s.steer=steer;s.hand=input.hand
updates[0](s);updates[1](s);updates[2](s,0,highBeam,updates[3].fleet);updates[4](s,dt,third,input.brake||input.hand)
orbit+=((third?((keys.KeyE||0)-(keys.KeyQ||0)||stick?.look||0)*1.28:0)-orbit)*(1-Math.exp(-dt*6))
let dir=s.yaw-s.slip*(third?.92:.16)+(third?orbit:0)
const ride=s.ride
const cameraMotion=third ? .32 : .28
camera.position.set(s.x,(third?2.65-.85*Math.abs(Math.sin(orbit)):1.26)+ride.height*cameraMotion,-s.d)
if(third){camera.position.x-=Math.sin(dir)*6.3;camera.position.z+=Math.cos(dir)*6.3}
const pitch=third?-.215+.065*Math.abs(Math.sin(orbit)):-.115
camera.rotation.set(pitch+ride.pitch*cameraMotion,-dir,ride.roll*cameraMotion,'YXZ')
// The jolt of a crash shakes the head, and the car around it moves along.
s.jolt=s.jolt>.004?s.jolt*Math.exp(-dt*6.5):0
if(s.jolt){
  const beat=now*.001
  camera.rotation.x+=.016*s.jolt*Math.sin(beat*71)
  camera.rotation.y+=.014*s.jolt*Math.sin(beat*57+1)
  camera.rotation.z+=.02*s.jolt*Math.sin(beat*63+2)
}
bonnet.update(s,camera,sway(ride),view.top+view.height*.5-.5,!third,dt,snow)
imprint(s,dt,snow)
vaz.update(s,dt,!!(input.brake||input.hand),highBeam)
const look=$('look').selectedIndex
ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);$('dash').hidden=third
const phase=glass(third?null:ctx,ctx.canvas.width,ctx.canvas.height,dt,snow,s.v,wipe,s.wind,autoWipe,look,heat)
// The mirrors go first: they borrow a corner of the canvas that is drawn next.
// Nothing moves in between, so the world matrices are still valid.
scene.matrixWorldAutoUpdate=!reflect(s,dt)
draw(look,third?null:drops,s.ride,condensation,view)
scene.matrixWorldAutoUpdate=true
if(!launch.open)updateAudio(s,input,dt,third,phase,snow,dir-s.yaw)
document.getElementById('gear').textContent=s.gear===-1?'R':s.gear===0?'N':s.gear??1
animateCabin(dt,input);grain(dt)
wipe=false
$('speed').textContent=Math.round(s.v*3.6);$('dist').textContent=Math.round(s.d)+' м'
$('angle').textContent=Math.abs(s.slip)>.04?Math.round(Math.abs(s.slip)*57.296)+'°':''
requestAnimationFrame(frame)}
requestAnimationFrame(frame)





