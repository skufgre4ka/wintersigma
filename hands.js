import * as T from './three.js'

// The two gloves in grip.png share a 1536 × 1024 atlas. Coordinates below
// refer to the gap between the index finger and thumb on each half.
const scale=.36,contact=.84,radius=314,tilt=.25
const {smoothstep,clamp,lerp}=T.MathUtils

export function handPose(side,angle,shift){
  const release=side>0?shift:0
  const reach=smoothstep(release,.12,1)
  const a=angle+side*contact
  const x=lerp(radius*Math.sin(a),405,reach)
  const y=lerp(radius*Math.cos(a),-209,reach)
  // Pull the fingers towards the seat before dropping to the gear lever.
  const z=88*Math.sin(Math.PI*smoothstep(release,0,1))
  const turn=lerp(-angle-side*tilt,.41,reach)
  const wristX=x+side*60*Math.cos(turn)+72*Math.sin(turn)
  const wristY=y+side*60*Math.sin(turn)-72*Math.cos(turn)
  const elbow=Math.atan2(side*414-wristX,wristY+285)
  const bend=clamp(elbow-turn,-1.05,1.05)
  return {x,y,z,turn,bend}
}

function glove(side,material){
  const left=side<0
  const grip=left?476:280, wrist=left?284:458, cuff=left?205:538
  const geo=new T.PlaneGeometry(1,1,32,76)
  const {position,uv}=geo.attributes
  const indices=[],weights=[]
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const px=u*768,py=(1-v)*1216
    // Reflect the bottom 192 pixels of cloth to extend the coat past
    // the frame even with the outside hand at the top of the wheel.
    const row=1024-Math.abs(1024-py)
    uv.setXY(i,(u+(left?0:1))*.5,1-row/1024)
    const blend=smoothstep(py,390,620)
    const centre=lerp(wrist,cuff,blend)+side*.09*Math.max(0,row-620)
    const x=(px-grip+wrist-centre)*scale
    const y=(203-py)*scale-.87*Math.max(0,py-815)
    const across=(px-centre)*scale
    const round=1-Math.min(1,(across/(49+12*blend))**2)
    // Curl the index finger behind the rim, leaving the thumb on the
    // driver's side. The grip section stays rigid under wrist flexion.
    const r=Math.hypot(radius+side*x*Math.sin(contact-tilt)+y*Math.cos(contact-tilt),
      x*Math.cos(contact-tilt)-side*y*Math.sin(contact-tilt))
    const wrap=(1-smoothstep(py,172,226))*(1-smoothstep(r,326,352))
    const z=lerp(32+11*round,34+32*round,smoothstep(py,270,500))-60*wrap
    position.setXYZ(i,x,y,z)
    const joint=2*clamp((py-374)/216,0,1),bone=Math.min(1,Math.floor(joint))
    const t=smoothstep(joint-bone,0,1)
    indices.push(bone,bone+1,0,0)
    weights.push(1-t,t,0,0)
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.computeVertexNormals()
  const hand=new T.SkinnedMesh(geo,material)
  const palm=new T.Bone(),joint=new T.Bone(),sleeve=new T.Bone()
  joint.position.set((wrist-grip)*scale,-80,52)
  sleeve.position.set(0,-39,0)
  hand.add(palm);palm.add(joint);joint.add(sleeve)
  hand.bind(new T.Skeleton([palm,joint,sleeve]))
  hand.frustumCulled=false
  hand.visible=false
  return {hand,update(angle,shift){
    const {x,y,z,turn,bend}=handPose(side,angle,shift)
    hand.position.set(x,y,z)
    hand.rotation.z=turn
    joint.rotation.set(-.14,0,bend*.5,'ZXY')
    sleeve.rotation.set(-.09,0,bend*.5,'ZXY')
  }}
}

export function driverHands(column){
  const material=new T.MeshLambertMaterial({alphaTest:.42})
  const left=glove(-1,material),right=glove(1,material)
  column.add(left.hand,right.hand)
  const map=new T.TextureLoader().load('./grip.png',()=>{
    left.hand.visible=right.hand.visible=true
  })
  map.colorSpace=T.SRGBColorSpace
  material.map=map
  return (angle,shift)=>{
    left.update(angle,shift)
    right.update(angle,shift)
  }
}
