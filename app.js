import {gearbox} from './gearbox.js'
import {sound} from './sound.js'
import {instruments} from './instruments.js?v=3'
import {dashboardToy} from './toy.js'
import {shaders} from './shaders.js'
import {radio} from './radio.js?v=2'
import {mirrors} from './mirrors.js'
import * as T from './three.js'
import {step as a} from './arcade.js'
import {step as b} from './rwd.js'
import {step as drift} from './drift.js'
import {score} from './score.js'
import {wind} from './wind.js'
import {track} from './track.js'
import {forest} from './forest.js'
import {lighting} from './light.js'
import {traffic} from './traffic.js'
import {car} from './car.js'
import {loadVaz} from './vaz.js'
import {hood} from './hood.js'
import {glass} from './glass.js'
import {marks} from './marks.js'
import {warm} from './warm.js'
const $=id=>document.getElementById(id),mode=$('mode'),weather=$('weather'),ctx=$('snow').getContext('2d')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,2,.055,240),renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
scene.background=new T.Color(0x19191f);scene.fog=new T.FogExp2(0x39343a,.018)
const road=d=>13*Math.sin(d/59)+6*Math.sin(d/32)-3*Math.sin(d/17),heading=d=>Math.atan(road(d+.5)-road(d-.5))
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
const gauges=instruments()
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
let swing=0,omega=0,depth=0,oldV=0
function animateCabin(dt,input){
  pine.hidden=third
  cabin.hidden=third
  if(!third){
    toy.draw()
    // The driver's head follows only part of the movement of the car.
    const {height,pitch,roll}=s.ride
    const horizontal=roll*innerHeight*.24
    const vertical=-(height*.55+pitch*.68)*innerHeight
    const tilt=-roll*.72
    cabin.style.transform=`translate3d(${horizontal}px,${vertical}px,0) rotate(${tilt}rad) scale(1.075)`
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
const updateAudio=sound()
radio()
for(const id of ['fm','deck','dial']){
  const control=$(id)
  control.style.pointerEvents='auto'
  cabin.append(control)
}
const reflect=mirrors(T,scene,renderer)
const bonnet=hood(T,scene)
const vaz=loadVaz(T,updates[4],bonnet,model=>warm(renderer,model,camera,scene))
const blow=wind(T,scene)
const imprint=marks(T,scene,road)
let handTap=0,orbit=0
let s,keys={},third=false,wipe=false,last=performance.now(),steer=0
function reset(d=0){s={d,x:road(d)+2.5,v:0,yaw:heading(d),slip:0};steer=0}
reset()
function size(){let w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);$('snow').width=w;$('snow').height=h}
onresize=size;size()
const grain=$('grain');grain.width=900;grain.height=500
let g=grain.getContext('2d'),im=g.createImageData(900,500)
for(let j=0;j<im.data.length;j+=4){im.data[j]=im.data[j+1]=im.data[j+2]=Math.random()*255;im.data[j+3]=255}g.putImageData(im,0,0)
function change(){s={x:s.x,d:s.d,v:s.v,yaw:s.yaw-s.slip,slip:0};mode.blur()}
mode.onchange=change;weather.onchange=()=>weather.blur()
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
keys[e.code]=1;if(e.repeat)return
if(e.code==='Space')handTap=1
if(e.code==='KeyC')third=!third
if(e.code==='KeyL')beamButton.click()
if(e.code==='KeyF'){if(e.shiftKey)toggleWipers();else wipe=true}
if(e.code==='KeyR')reset(s.d)
if(e.code==='KeyH')for(let el of document.querySelectorAll('header,footer'))el.style.visibility=el.style.visibility==='hidden'?'':'hidden'
if(/^Digit[123]$/.test(e.code)){mode.selectedIndex=+e.code.at(-1)-1;change()}}
onkeyup=e=>keys[e.code]=0;onblur=()=>{keys={};handTap=0}
for(let el of document.querySelectorAll('[data-k]')){el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys[el.dataset.k]=1;if(el.dataset.k==="Space")handTap=1};el.onlostpointercapture=()=>keys[el.dataset.k]=0}
const physics=[a,b,drift],transmit=gearbox()
const surface=$('surface')
surface.onchange=()=>surface.blur()
let autoWipe=true
function toggleWipers(){
  autoWipe=!autoWipe
  $('autoWipe').textContent=autoWipe?'Авто ✓':'Авто выкл.'
  $('autoWipe').setAttribute('aria-pressed',String(autoWipe))
  $('autoWipe').blur()
}
$('autoWipe').onclick=toggleWipers
function frame(now){
const dt=Math.min(.09,Math.max(.001,(now-last)/1000));last=now
const w=weather.selectedIndex,snow=[0,.38,.72,1][w],grip=[1,.83,.57,.72][w]

const input={gas:keys.KeyW||keys.ArrowUp||0,brake:keys.KeyS||keys.ArrowDown||0,hand:keys.Space||handTap,steer:(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)}
handTap=0
transmit(s,input,dt,third)
const direction=s.gear===-1?-1:1
let hit=false
for(let t=dt;t>0;t-=1/120){
let h=Math.min(t,1/120)
steer+=(input.steer-steer)*h*12
const previousSpeed=s.v
const test=mode.selectedIndex===2
if(surface.hidden===test)surface.hidden=!test
const ground=Math.abs(s.x-road(s.d))>3.5?'slush':surface.value
physics[mode.selectedIndex](s,{...input,steer:direction*steer},h,test?1:grip,ground)
s.x+=direction*Math.sin(s.yaw-s.slip)*s.v*h;s.d+=direction*Math.cos(s.yaw-s.slip)*s.v*h
let dx=s.x-road(s.d)
if(Math.abs(dx)>5.45){hit=true;s.x=road(s.d)+Math.sign(dx)*5.45;s.v*=Math.exp(-2*h);s.yaw+=(heading(s.d)-s.yaw)*h*8;s.slip*=1-h*9}
suspension(s,h,previousSpeed,direction)
}
scene.fog.density=.012
hit=updates[3](s,dt)||hit
if(hit){s.slipRate=0;s.chain=0}
score(s,dt,hit)
blow(s,dt,w,$('air').selectedIndex)
s.steer=steer;s.hand=input.hand
updates[0](s);updates[1](s);updates[2](s,0,highBeam);updates[4](s,dt,third,input.brake||input.hand)
orbit+=((third?((keys.KeyE||0)-(keys.KeyQ||0))*1.28:0)-orbit)*(1-Math.exp(-dt*6))
let dir=s.yaw-s.slip*(third?.92:.16)+(third?orbit:0)
const ride=s.ride
const cameraMotion=third ? .32 : .28
camera.position.set(s.x,(third?2.65-.85*Math.abs(Math.sin(orbit)):1.26)+ride.height*cameraMotion,-s.d)
if(third){camera.position.x-=Math.sin(dir)*6.3;camera.position.z+=Math.cos(dir)*6.3}
const pitch=third?-.215+.065*Math.abs(Math.sin(orbit)):-.115
camera.rotation.set(pitch+ride.pitch*cameraMotion,-dir,ride.roll*cameraMotion,'YXZ')
bonnet.update(s,dir,!third,dt,snow)
imprint(s,dt,snow)
vaz.update(s,dt,!!(input.brake||input.hand),highBeam)
$('dash').hidden=third
// The mirrors go first: they borrow a corner of the canvas that is drawn next.
// Nothing moves in between, so the world matrices are still valid.
scene.matrixWorldAutoUpdate=!reflect(s,dt)
draw($('look').selectedIndex)
scene.matrixWorldAutoUpdate=true
ctx.clearRect(0,0,innerWidth,innerHeight)
const phase=glass(third?null:ctx,innerWidth,innerHeight,dt,snow,s.v,wipe,s.wind,autoWipe)
updateAudio(s,input,dt,third,phase,snow)
document.getElementById('gear').textContent=s.gear===-1?'R':s.gear===0?'N':s.gear??1
animateCabin(dt,input)
wipe=false
$('speed').textContent=Math.round(s.v*3.6);$('dist').textContent=Math.round(s.d)+' м'
$('angle').textContent=Math.abs(s.slip)>.04?Math.round(Math.abs(s.slip)*57.296)+'°':''
requestAnimationFrame(frame)}
requestAnimationFrame(frame)







