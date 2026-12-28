import {GLTFLoader} from './GLTFLoader.js'
import {createSteering} from './steering.js?v=3'
// Keep the amber and reversing sections dark when the red brake lamps light up.
function installLamps(T,model){
  const rear=model.getObjectByName('Object_4').material
  const front=model.getObjectByName('Object_144').material
  const mask=rear.map.clone()
  const canvas=document.createElement('canvas')
  const image=rear.map.image
  canvas.width=image.width
  canvas.height=image.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  const data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const red=data[i]>data[i+1]*2.5 && data[i]>data[i+2]*2.5
    data[i]=red?255:0
    data[i+1]=data[i+2]=0
  }
  ctx.putImageData(pixels,0,0)
  mask.source=new T.Source(canvas)
  mask.needsUpdate=true
  rear.emissiveMap=mask
  rear.emissive.setHex(0xff0000)
  front.emissive.setHex(0xfff3dc)
  return (braking,highBeam)=>{
    rear.emissiveIntensity=braking?4.5:.38
    front.emissiveIntensity=highBeam?3.2:1.45
  }
}

// The vehicle model is rendered by car.js only in the exterior camera.
export function loadVaz(T,car,hood,prepare){
  let steerWheels, lamps, wheel, rest
  const axis=new T.Vector3(0,-.449,.894).normalize()
  const rotation=new T.Quaternion()
  new GLTFLoader().load('./vaz-2105.glb',({scene:model})=>{
    const scale=2.424/4.098
    model.scale.setScalar(scale)
    model.rotation.y=Math.PI
    model.position.z=.219*scale
    hood.attach(model)
    car.replace(model)
    wheel=model.getObjectByName('Object_264').parent
    wheel.attach(model.getObjectByName('Object_312'))
    rest=wheel.quaternion.clone()
    steerWheels=createSteering(T,model)
    lamps=installLamps(T,model)
    model.traverse(obj=>{
      if(obj.isMesh && obj.material.name==='glass1')obj.material.depthWrite=false
    })
    prepare(model).catch(err=>console.error('VAZ-2105',err))
  },undefined,err=>console.error('VAZ-2105',err))
  return {update(s,dt,braking,highBeam){
    if(!steerWheels)return
    lamps(braking,highBeam)
    const steering=steerWheels(s,dt)
    wheel.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis,Math.PI+steering))
  }}
}
