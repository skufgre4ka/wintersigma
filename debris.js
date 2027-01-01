import {elevation} from './terrain.js'
// Broken glass and bits of lamps. They fly off, bounce once or twice and stay
// on the road until newer ones take their place.
const count=140
const tints=[0xdfe8ee,0xdfe8ee,0xb9c4cc,0xf0a040,0xd02a1c]

export function debris(T,scene){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,-.4, .6,.05,-.2, .1,.02,.6],3))
  geo.computeVertexNormals()
  const mesh=new T.InstancedMesh(geo,new T.MeshPhongMaterial({side:T.DoubleSide,shininess:90,specular:0x99a0a8}),count)
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const nothing=new T.Matrix4().makeScale(0,0,0),bits=[],pose=new T.Object3D(),tint=new T.Color()
  for(let i=0;i<count;i++){mesh.setMatrixAt(i,nothing);mesh.setColorAt(i,tint)}
  mesh.visible=false;scene.add(mesh)
  let next=0
  const rand=(a,b)=>a+(b-a)*Math.random()
  return {
    mesh,
    burst(x,d,vx,vd,amount,force){
      for(let i=0;i<amount;i++){
        const angle=rand(0,Math.PI*2),out=rand(.3,1)*force
        bits[next]={x,y:rand(.4,.8),z:-d,vx:vx*rand(.3,1)+Math.sin(angle)*out,vy:rand(.6,1)*Math.min(4,1+force*.6),
          vz:-vd*rand(.3,1)+Math.cos(angle)*out,a:rand(0,6),b:rand(0,6),spin:rand(-16,16),size:rand(.02,.07)}
        mesh.setColorAt(next,tint.setHex(tints[Math.floor(rand(0,tints.length))]))
        next=(next+1)%count
      }
      mesh.instanceColor.needsUpdate=true;mesh.visible=true
    },
    update(dt){
      let moving=false
      bits.forEach((p,i)=>{
        if(p.still)return
        moving=true
        p.vy-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.a+=p.spin*dt;p.b+=p.spin*.7*dt
        if(p.y<.05){
          p.y=.05;p.vy*=-.3;p.vx*=.45;p.vz*=.45;p.spin*=.4
          if(Math.hypot(p.vx,p.vz)<.2&&p.vy<.4){p.still=true;p.a=p.b=.12}
        }
        pose.position.set(p.x,p.y+elevation(-p.z),p.z);pose.rotation.set(p.a,p.b*3,p.b);pose.scale.setScalar(p.size);pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
      })
      if(moving)mesh.instanceMatrix.needsUpdate=true
    }
  }
}
