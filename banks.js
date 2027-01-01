import {road,ground,railed,serviceSide,stopSide} from './route.js'
import {elevation} from './terrain.js'

const clamp=x=>Math.min(1,Math.max(0,x))
function clear(d,side){
  return serviceSide(d)===side||stopSide(d)===side||railed(d,side)
}

// The terrain has one cross section per half metre. Store the fraction of
// each bank that was knocked loose, shared across neighbouring mesh tiles.
export function snowBanks(){
  const rows=new Map(),dirty=new Set()
  const key=(r,side)=>2*r+(side>0?1:0)
  function invalidate(r){
    dirty.add(Math.floor(r/64))
    if(r%64===0)dirty.add(r/64-1)
  }
  function cut(d,side,force){
    const radius=1.15+2.35*force
    let removed=0
    for(let r=Math.ceil(2*(d-radius));r<=2*(d+radius);r++){
      if(clear(r*.5,side))continue
      const k=key(r,side),old=rows.get(k)??0
      const weight=1-((r*.5-d)/radius)**2
      const depth=weight*(.25+.75*force)*(.93+.07*Math.sin(r*12.7))
      if(depth<old+.01)continue
      removed+=depth-old
      rows.set(k,depth)
      invalidate(r)
      if(rows.size>1024){
        const first=rows.keys().next().value
        rows.delete(first)
        invalidate(Math.floor(first/2))
      }
    }
    return removed
  }
  function depth(d,x){
    const side=Math.sign(x),r=Math.floor(2*d),t=2*d-r
    const a=rows.get(key(r,side))??0
    return t?a+((rows.get(key(r+1,side))??0)-a)*t:a
  }
  function deform(x,y,amount){
    // Cut through the near face and crest. A low lip collects the displaced snow.
    const a=Math.abs(x)
    const face=clamp((a-5.45)/.65)*clamp((7.9-a)/.94)
    const lip=Math.max(0,1-Math.abs(a-5.66)/.38)
    return y+amount*(lip*.105-face*Math.max(0,y)*.96)
  }

  // Test all four corners, including the tail when drifting or reversing.
  // Normal speed sets the force. Distance through fresh snow regulates spray.
  function collide(s,h){
    s.bankDelay=Math.max(0,(s.bankDelay??0)-h)
    const dx=s.x-road(s.d)
    if(s.v<.65||Math.abs(dx)<3.15||Math.abs(dx)>7.8||s.bankDelay>0)return
    const side=Math.sign(dx),sin=Math.sin(s.yaw),cos=Math.cos(s.yaw)
    let reach=5.81,d,front
    for(const along of [-1.96,2.01])for(const across of [-.82,.82]){
      const at=s.d+along*cos-across*sin
      const edge=side*(s.x+along*sin+across*cos-road(at))
      if(edge>reach&&!clear(at,side)){reach=edge;d=at;front=along>0}
    }
    if(d===undefined)return
    const angle=s.yaw-s.slip
    const vd=s.v*Math.cos(angle)*s.direction,vx=s.v*Math.sin(angle)*s.direction
    const tangent=road(d+.5)-road(d-.5)
    const normal=side*(vx-tangent*vd)/Math.hypot(1,tangent)
    if(normal<-.5)return
    const force=clamp((Math.max(0,normal)+.105*s.v)/10)*clamp((reach-5.76)*3.2+Math.max(0,normal)*.084)
    if(force<.035)return
    const removed=cut(d,side,force)
    if(removed<.08)return
    const strength=force*Math.min(1,.38+removed*.34)
    s.bankDelay=.1+.135*strength
    s.bankHit={d,x:road(d)+side*6.06,side,front,strength,vx,vd}
    s.v*=1-.23*strength
    s.jolt=Math.max(s.jolt||0,strength*.52)
    return s.bankHit
  }
  return {collide,dirty,depth,deform}
}

// Sweep a falling clump against the sloping glass and the bonnet. Both
// endpoints are relative to the moving car, in metres above the road.
export function catchSnow(x0,z0,y0,x,z,y){
  const top=(z,y)=>z+y-1.72
  const a=top(z0,y0),b=top(z,y)
  if(a>0&&b<=0){
    const t=a/(a-b),across=x0+(x-x0)*t,front=z0+(z-z0)*t
    if(Math.abs(across)<.7&&front>.34&&front<=.89)
      return {across:across/.7,down:(front-.34)/.55}
  }
  if(y0>.83&&y<=.83){
    const t=(y0-.83)/(y0-y),front=z0+(z-z0)*t
    if(front>.89&&front<1.98&&Math.abs(x0+(x-x0)*t)<.76)return {hood:true}
  }
}

// One instanced draw for chunks and smaller grains. World-space velocities
// include the car's momentum. Chunks bounce once, settle, then sink away.
export function snowChunks(T,scene,banks){
  const limit=230
  const crystals=new T.IcosahedronGeometry(1,2)
  const pos=crystals.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const r=1+.22*Math.sin(12*x+5*y)*Math.cos(14*z-3*y)+.12*Math.cos(8*y+x)
    pos.setXYZ(i,x*r,y*r,z*r)
  }
  crystals.computeVertexNormals()
  const finish=new T.MeshLambertMaterial({color:0xbac7d7,emissive:0x747e8f})
  // Fine snow breaks up at the glass instead of crossing the near plane.
  finish.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed*=smoothstep(.85,2.4,length((modelViewMatrix*instanceMatrix[3]).xyz));')
  }
  const mesh=new T.InstancedMesh(crystals,finish,limit)
  mesh.count=0;mesh.visible=false;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const part=new T.Object3D(),pieces=[]
  function scatter({d,x,side,strength:f,vx,vd}){
    for(let i=0;i<10+102*f;i++){
      if(pieces.length===limit)pieces.shift()
      const a=Math.random()*6.283,k=.5+Math.random()
      const size=(.009+Math.random()**4*.066)*(.54+.68*f)
      const spread=(1.1+f*4)*Math.random()
      pieces.push({x:x+.27*Math.cos(a),d:d+.75*Math.sin(a),y:elevation(d)+.35+.47*Math.random(),
        vx:.19*vx+spread*Math.cos(a)-side*(.35+1.6*f),vd:vd*(.12+.48*Math.random())+spread*Math.sin(a),
        vy:k*(1+3.45*f),spin:8*Math.cos(a),a,k,size,age:0,life:1.55+1.5*Math.random(),settled:false})
    }
  }
  return (s,dt,oldX=s.x,oldD=s.d)=>{
    s.firGlass=null
    if(s.bankHit)scatter(s.bankHit)
    if(s.shed){
      const {x,y,d,side}=s.shed
      for(let i=0;i<24&&pieces.length<limit;i++){
        const k=.65+Math.random()*.7
        pieces.push({x:x+.6*(Math.random()-.5),y:y+.42*Math.random(),d:d+.55*(Math.random()-.5),
          vx:-side*(.4+Math.random()*1.5),vy:-Math.random(),vd:Math.random()-.5,
          size:.024+.074*Math.random()**2,spin:Math.random()*11,a:i,k,age:0,life:2.4,
          fir:true,raiseDust:i===0})
      }
    }
    if(!pieces.length)return
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw)
    const oldHeight=elevation(oldD),height=elevation(s.d)
    let count=0
    for(const p of pieces){
      p.age+=dt
      if(p.age>p.life||Math.abs(p.d-s.d)>65)continue
      if(!p.settled){
        const dx=p.x-oldX,dd=p.d-oldD,dy=p.y-oldHeight
        p.vx+=((s.wind||0)*.62-p.vx)*dt*.85
        p.vd*=Math.exp(-dt*.75)
        p.x+=dt*p.vx;p.d+=dt*p.vd
        p.y+=dt*(p.vy-4.905*dt);p.vy-=9.81*dt
        if(p.fir&&p.vy<0&&p.y-height<1.4){
          const x=p.x-s.x,d=p.d-s.d
          const hit=catchSnow(dx*cos-dd*sin,dx*sin+dd*cos,dy,x*cos-d*sin,x*sin+d*cos,p.y-height)
          if(hit){
            if(!hit.hood){s.firGlass=hit;continue}
            p.y=height+.83;p.vy*=-.23;p.fir=false;p.raiseDust=false
          }
        }
        p.a+=dt*p.spin
        const x=p.x-road(p.d)
        const floor=elevation(p.d)+banks.deform(x,ground(p.d,x),banks.depth(p.d,x))+p.size*.4
        if(p.y<floor&&p.vy<0){
          p.y=floor
          if(p.raiseDust){
            s.branchDust={x:p.x,d:p.d,height:floor-elevation(p.d)}
            p.raiseDust=false
          }
          p.fir=false
          if(p.vy< -2.6&&!p.bounced){
            p.vy*=-.23;p.vx*=.43;p.vd*=.43;p.spin*=.35;p.bounced=true
          }else p.settled=true
        }
      }
      const r=p.size*clamp((p.life-p.age)*2.4)
      part.position.set(p.x,p.y,-p.d)
      part.rotation.set(p.a,p.k*p.a,p.a*.7)
      part.scale.set(r*p.k,.71*r,r*1.18)
      part.updateMatrix()
      mesh.setMatrixAt(count,part.matrix)
      pieces[count++]=p
    }
    pieces.length=count
    mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true
  }
}
