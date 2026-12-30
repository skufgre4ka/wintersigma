import * as T from './three.js'
import {driverHands} from './hands.js'
import {rounded} from './car.js?v=6'
import {mergeGeometries} from './BufferGeometryUtils.js'

// Coordinates on the original dashboard are the calibration plate at z=0.
// The wheel is closer to the driver, so it moves relative to the dials as
// the driver's head moves. The radio, vent and mirrors keep their hit areas.
const W=1774,H=887,eye=1350,cx=860,cy=835
export function cockpit(layer,trim,cluster){
  const renderer=new T.WebGLRenderer({canvas:layer,alpha:true,antialias:true})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(2*Math.atan(H/(2*eye))*180/Math.PI,W/H,1,1600)
  function resize(){
    const w=Math.min(W,Math.round(Math.max(innerWidth,innerHeight*1.6)*Math.min(devicePixelRatio*1.25,1.5)))
    renderer.setSize(w,Math.round(w*.5),false)
  }
  resize();addEventListener('resize',resize)
  function mesh(parent,geo,material,x,y,z){
    const part=new T.Mesh(geo,material)
    part.position.set(x,y,z);parent.add(part)
    return part
  }
  function place(parent,x,y,z){
    const group=new T.Group(),scale=1-z/eye
    group.scale.setScalar(scale)
    group.position.set(cx+(x-cx)*scale,-cy+(cy-y)*scale,z)
    parent.add(group)
    return group
  }
  function texture(canvas){
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  // Keep the stitching, fingers and trim in the local frame of each moving
  // part. One draw per finish, regardless of how many seams or fingers.
  function batch(group){
    const finishes=new Map()
    for(const part of group.children){
      if(part.material.transparent)continue
      if(!finishes.has(part.material))finishes.set(part.material,[])
      finishes.get(part.material).push(part)
    }
    for(const [material,parts] of finishes){
      if(parts.length<2)continue
      const geometries=parts.map(part=>{
        part.updateMatrix()
        return part.geometry.clone().applyMatrix4(part.matrix)
      })
      const merged=mergeGeometries(geometries)
      group.remove(...parts)
      mesh(group,merged,material,0,0,0)
    }
  }
  // Fine embossed vinyl on the binnacle, wheel and trim.
  const n=128,grain=new Uint8Array(n*n)
  let seed=147
  for(let i=0;i<grain.length;i++)grain[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24
  function emboss(u,v){
    const map=new T.DataTexture(grain,n,n,T.RedFormat)
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(u,v)
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
    map.needsUpdate=true
    return map
  }
  const leather=emboss(5,2)
  function finish(color,shine,gloss,bumpMap=leather){
    return new T.MeshPhongMaterial({color,specular:shine,shininess:gloss,bumpMap,bumpScale:.38})
  }
  const plastic=finish(0x28272a,0x434043,34)
  const metal=finish(0x484749,0x8c8987,65)
  const rubber=finish(0x19181a,0x2d2925,24)
  const rim=finish(0x272326,0x544d46,39,emboss(12,1))
  const back=texture(trim)
  const panel=new T.MeshLambertMaterial({map:back,alphaTest:.32})
  // Project the existing trim onto the sloping dashboard, passenger side,
  // door and pillars. At rest the texture lines up with the mirror cutouts.
  const shell=new T.PlaneGeometry(W,H,96,60)
  const positions=shell.attributes.position
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i)+W/2,y=H/2-positions.getY(i)
    const door=T.MathUtils.smoothstep(416-x,0,410)
    const dashTop=T.MathUtils.smoothstep(y,536,612)
    const consolePart=T.MathUtils.smoothstep(y,737,807)
    const roof=1-T.MathUtils.smoothstep(y,12,120)
    const z=door*153+dashTop*28+consolePart*22+roof*86
    positions.setXYZ(i,cx+(x-cx)*(1-z/eye),-cy+(cy-y)*(1-z/eye),z)
  }
  shell.computeVertexNormals()
  mesh(scene,shell,panel,0,0,0)
  const box=(parent,x,y,z,w,h,d,r,mat)=>mesh(parent,rounded(T,w,h,d,r),mat,x,y,z)
  const ring=(parent,x,y,z,r,b,mat)=>mesh(parent,new T.TorusGeometry(r,b,12,80),mat,x,y,z)
  const pod=place(scene,870,677,55)
  box(pod,0,0,-12,610,231,56,28,plastic)
  box(pod,0,0,10,561,185,24,12,rubber)
  box(pod,0,106,5,583,28,40,13,plastic)
  // Recessed gauges. Only their small luminous texture is uploaded each frame.
  const faces=texture(cluster)
  faces.generateMipmaps=false
  faces.minFilter=T.LinearFilter
  const dials=place(scene,880,685.5,86)
  mesh(dials,new T.PlaneGeometry(490,155),new T.MeshBasicMaterial({map:faces,alphaTest:.4}),0,0,0)
  const glass=new T.MeshPhongMaterial({color:0x11151c,specular:0x969da4,shininess:57,
    transparent:true,opacity:.26,blending:T.AdditiveBlending,depthWrite:false})
  for(const [x,y,r] of [[683,712,39],[803,684,71],[960,684,71],[1078,712,39]]){
    const a=x-880,b=685.5-y
    ring(dials,a,b,1,r+2,3.8,plastic)
    ring(dials,a,b,2,r,1.1,metal)
    const cover=mesh(dials,new T.SphereGeometry(r,36,16),glass,a,b,2)
    cover.scale.z=.12
  }
  // The heater flap is pivoted by the same lever that controls defrosting.
  const vent=place(scene,475,676,39)
  box(vent,0,0,-4,151,117,25,11,plastic)
  box(vent,0,0,8,131,94,12,5,rubber)
  const blades=[]
  for(let j=0;j<5;j++)blades.push(box(vent,0,34-17*j,17,118,5,14,2,plastic))
  const lever=box(vent,0,0,25,36,11,9,3,metal)
  const deck=place(scene,1383,831,68)
  for(const x of [-96,98]){
    ring(deck,x,0,0,22,3,metal)
    mesh(deck,new T.CylinderGeometry(21,22,16,36),rubber,x,0,6).rotation.x=Math.PI/2
    ring(deck,x,0,14,18,1,plastic)
  }
  const label=document.createElement('canvas')
  label.width=80;label.height=48
  const ink=label.getContext('2d')
  ink.fillStyle='#ffb254';ink.font='bold 34px monospace';ink.textAlign='center'
  ink.fillText('FM',40,36)
  mesh(deck,new T.PlaneGeometry(34,21),new T.MeshBasicMaterial({map:texture(label),transparent:true}),-96,0,16)

  // Two-spoke wheel. Its rim, badge, thumb rests and seams all rotate together.
  const column=place(scene,880,cy,425),wheel=new T.Group()
  column.scale.y*=.922
  column.add(wheel)
  ring(wheel,0,0,0,324,20,rim)
  ring(wheel,0,0,12,309,1.7,rubber)
  box(wheel,0,324,1,3,41,38,1,metal)
  box(wheel,0,0,-23,633,56,46,19,plastic)
  box(wheel,0,0,8,224,109,66,23,rim)
  box(wheel,0,0,39,204,86,13,6,plastic)
  const badge=ring(wheel,0,0,47,32,2.4,metal)
  badge.scale.y=.61
  const stamp=box(wheel,0,1,48,6,27,3,1,metal)
  stamp.rotation.z=-.49
  box(wheel,0,-10,48,31,3,3,1,metal)
  const hands=driverHands(column)
  for(const group of [wheel,pod,deck,dials])batch(group)
  const ambient=new T.HemisphereLight(0xb7c7df,0x665956,.64)
  const fill=new T.DirectionalLight(0xffcd91,.53)
  fill.position.set(-.6,.7,.5)
  const passing=new T.DirectionalLight(0xffffff,2.8)
  scene.add(ambient,fill,passing)
  return (s,angle,shift,ventPosition)=>{
    const ride=s.ride
    camera.position.set(cx+ride.roll*420,-cy+ride.pitch*250+ride.height*230,eye)
    // Keep the zero-depth plane fixed against the wipers and mirrors.
    camera.setViewOffset(W,H,W/2-camera.position.x,H/2+camera.position.y,W,H)
    wheel.rotation.z=-angle
    hands(angle,shift)
    for(const blade of blades)blade.rotation.x=ventPosition*.71
    lever.position.y=-13*Math.sin(ventPosition*.85)
    faces.needsUpdate=true
    let x=0,y=0,z=0
    passing.color.setRGB(0,0,0)
    for(const lamps of [s.cabinLamps,s.trafficLights])for(const lamp of lamps){
      const power=lamp.strength
      if(!power)continue
      const warm=lamp.headlight?.6:lamp.warm?1:0
      passing.color.r+=power*(.52+.48*warm)
      passing.color.g+=power*.72
      passing.color.b+=power*(1-.66*warm)
      x+=power*lamp.across;y+=power*(lamp.headlight?1.4:5);z+=power*(3-lamp.ahead)
    }
    passing.position.set(x,y+.01,z)
    renderer.render(scene,camera)
  }
}
