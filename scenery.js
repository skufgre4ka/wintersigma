import {verge} from './verge.js'
import {elevation} from './terrain.js'
// What stands along the road besides the forest: villages, fields, bridges,
// lakes and towns. Everything is laid out anew as the road goes by.
import {bridge,crossing,ground,kindAt,kindOf,lakeAt,lean,lit,road,section,serviceLocation,stopSide} from './route.js'
import {dice,workshop} from './kits.js?v=2'
import {lake} from './lake.js'
import {town} from './town.js?v=2'

const names=['Сугробово','Ёлкино','Нижний Занос','Морозовка','Печкино','Большие Валенки']
const cities=['Зимогорск','Метельск']
const behind=110,ahead=330

export function scenery(T,scene){
  const shop=workshop(T,scene),{canvas,paint,box,ball,merge,kit,puffs,solid,glows,wire}=shop

  // A log house with its gable towards the road (+Z).
  const logs=canvas(256,256,g=>{
    g.fillStyle='#8d8378';g.fillRect(0,0,256,256)
    for(let y=0;y<256;y+=23){
      const round=g.createLinearGradient(0,y,0,y+23)
      round.addColorStop(0,'#51483f');round.addColorStop(.35,'#b5a797');round.addColorStop(.8,'#7d7063');round.addColorStop(1,'#2b2520')
      g.fillStyle=round;g.fillRect(0,y,256,23)
      for(let i=0;i<26;i++){g.fillStyle=Math.random()<.5?'#2c241d44':'#d8cbb833';g.fillRect(Math.random()*256,y+4+Math.random()*14,10+Math.random()*50,1.4)}
    }
  })
  logs.wrapS=logs.wrapT=T.RepeatWrapping
  const W=6.4,L=7.6,H=2.9,R=5.1
  const plain=geo=>{for(const key of Object.keys(geo.attributes))if(!/^(position|normal|uv)$/.test(key))geo.deleteAttribute(key);return geo}
  const gable=z=>{
    const geo=new T.BufferGeometry(),s=Math.sign(z)
    geo.setAttribute('position',new T.Float32BufferAttribute([-W/2*s,H,z,W/2*s,H,z,0,R,z],3))
    geo.setAttribute('normal',new T.Float32BufferAttribute([0,0,s,0,0,s,0,0,s],3))
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,1,.9],2))
    return geo
  }
  const hull=new T.BoxGeometry(W,H,L).translate(0,H/2,0),huv=hull.attributes.uv
  for(let i=0;i<huv.count;i++)huv.setXY(i,huv.getX(i)*2,huv.getY(i)*1.3)
  const walls=kit(merge([plain(hull),gable(L/2),gable(-L/2)]),new T.MeshLambertMaterial({map:logs}),40)
  const slope=Math.atan2(R-H,W/2),side=Math.hypot(R-H,W/2)
  const slab=(dir,lift,thick,over,color)=>paint(new T.BoxGeometry(side+over,thick,L+.7+over).translate(0,lift,0)
    .rotateZ(-dir*slope).translate(dir*W/4*1.04,(H+R)/2-.02,0),color)
  const snow=0xc9d2df,frame=0xb9c4cc
  const trims=[slab(1,.03,.09,.55,0x35302d),slab(-1,.03,.09,.55,0x35302d),slab(1,.2,.27,.4,snow),slab(-1,.2,.27,.4,snow),
    ball(0,R+.17,0,.3,snow,.5).scale(1,1,1),box(0,R+.17,0,.42,.16,L+.95,snow),
    box(1.1,R-.13,-1.2,.62,2.06,.62,0x7c4a3c),box(1.1,R+.95,-1.2,.74,.16,.74,snow),
    box(0,.14,0,W+.24,.3,L+.24,0x8f98a5),box(0,.32,L/2+.45,W*.9,.34,.9,snow)]
  for(const x of [-2.05,0,2.05])for(const [w,h,y,color] of [[1.12,.12,2.2,frame],[1.12,.12,1.02,frame],[1.24,.1,.95,snow]])trims.push(box(x,y,L/2+.05,w,h,.12,color))
  for(const x of [-2.05,0,2.05])for(const e of [-.53,.53])trims.push(box(x+e,1.6,L/2+.05,.13,1.24,.12,frame))
  for(const x of [-W/2,W/2])for(const z of [-L/2,L/2])trims.push(box(x,H/2,z,.24,H,.24,0x5d5148))
  const roofs=kit(merge(trims),solid,40)
  const glassMap=canvas(128,128,g=>{
    const warm=g.createRadialGradient(64,60,5,64,64,86)
    warm.addColorStop(0,'#fff0c4');warm.addColorStop(.5,'#ffc56d');warm.addColorStop(1,'#a65f25')
    g.fillStyle=warm;g.fillRect(0,0,128,128)
    g.fillStyle='#f6e6cc55';g.fillRect(0,0,30,128);g.fillRect(98,0,30,128);g.fillRect(0,0,128,16)
    g.fillStyle='#4a3826';g.fillRect(60,0,8,128);g.fillRect(0,44,128,7);g.fillRect(28,100,20,28)
    g.beginPath();g.arc(38,94,15,0,7);g.fill()
  })
  // Keep the kitchen lit over the pool of light on the snow. The side
  // rooms follow the house's position, not its slot in the recycled kit.
  const windows=new T.MeshBasicMaterial({map:glassMap})
  windows.onBeforeCompile=shader=>{
    shader.uniforms.nightTime=shop.clock
    shader.vertexShader='uniform float nightTime;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(abs(position.x)>1. && instanceColor.r>.1){
        float room=fract(dot(instanceMatrix[3].xz,vec2(.3141,.0713))+.29*sign(position.x));
        float t=fract(room+nightTime/(38.+31.*room));
        float lamp=smoothstep(.0,.012,t)*(1.-smoothstep(.68,.692,t));
        vColor.rgb*=mix(vec3(.015,.028,.065),vec3(1.),lamp);
      }
    `)
  }
  const panes=kit(merge([-2.05,0,2.05].map(x=>plain(new T.PlaneGeometry(.95,1.1).translate(x,1.6,L/2+.04)))),windows,40)

  // A weathered double door under a low corrugated roof.
  const shed=[box(0,1.18,0,3.8,2.36,5.5,0x776a5d),box(0,2.44,0,4,.2,5.84,0x444849),
    box(0,2.64,0,4.08,.24,5.89,snow),box(0,1.1,2.77,3.31,2.2,.09,0x24252a)]
  for(const s of [-1,1]){
    shed.push(box(s*.815,1.1,2.84,1.6,2.14,.08,0x596861),box(s*.12,1.13,2.92,.1,.22,.07,0x2d2926))
    for(const y of [.37,1.87])shed.push(box(s*1.52,y,2.91,.37,.09,.04,0x292a2b))
    for(let i=0;i<6;i++)shed.push(box(s*(.19+.23*i),1.1,2.89,.035,2.1,.035,0x45534b))
  }
  const garages=kit(merge(shed),solid,24)
  const pickets=[box(0,.45,0,2.5,.07,.05,0x5f564e),box(0,.95,0,2.5,.07,.05,0x5f564e),box(-1.22,.6,-.05,.11,1.3,.11,0x4a423c)]
  for(let i=0;i<9;i++)pickets.push(box(-1.1+i*.275,.62+.03*Math.sin(i*5),.04,.13,1.08+.06*Math.sin(i*7),.025,i%4?0x7d7268:0x6a6058),box(-1.1+i*.275,1.2,.03,.14,.07,.09,snow))
  const fences=kit(merge(pickets),solid,150)
  const snowmen=kit(merge([ball(0,.42,0,.55,0xd3dae4,.92),ball(0,1.13,0,.4,0xd3dae4,.95),ball(0,1.66,0,.27,0xdbe1ea),
    paint(new T.ConeGeometry(.045,.3,8).rotateX(Math.PI/2).translate(0,1.65,.36),0xd8691c),
    paint(new T.CylinderGeometry(.17,.22,.27,12).translate(0,1.97,0),0x3e4650),
    ball(-.1,1.74,.23,.035,0x111111),ball(.1,1.74,.23,.035,0x111111),box(-.55,1.3,0,.6,.04,.04,0x3a2c20),box(.55,1.36,0,.6,.04,.04,0x3a2c20)]),solid,10)
  const piles=kit(merge([...Array.from({length:21},(_,i)=>paint(new T.CylinderGeometry(.12,.12,.9,8).rotateX(Math.PI/2).translate(-.84+(i%7)*.28,.13+Math.floor(i/7)*.25,0),i%3?0x8b6a48:0xa98560)),box(0,.88,0,2.1,.16,1,snow)]),solid,16)

  // Fields: snow fences, bales, a power line, and marker posts on dark roads.
  const slats=[box(-1.4,.8,-.25,.08,1.9,.08,0x4d443c),box(1.4,.8,-.25,.08,1.9,.08,0x4d443c)]
  for(let i=0;i<7;i++)slats.push(box(0,.25+i*.24,0,3.1,.13,.03,i%2?0x7f7469:0x6b6158))
  slats.push(box(0,.12,.2,3.2,.3,1,0xb9c2cf))
  const shields=kit(merge(slats),solid,90)
  const bales=kit(merge([paint(new T.CylinderGeometry(.75,.75,1.25,18).rotateZ(Math.PI/2).translate(0,.7,0),0x8d7a50),ball(0,1.3,0,.62,snow,.34)]),solid,40)
  const poles=kit(merge([paint(new T.CylinderGeometry(.1,.15,8.6,8).translate(0,4.3,0),0x4a3f36),box(0,7.9,0,2.2,.13,.13,0x4a3f36),
    ...[-1,0,1].map(x=>paint(new T.CylinderGeometry(.05,.06,.2,6).translate(x,8.06,0),0xb8c2c4)),box(0,8,0,2.2,.05,.15,snow)]),solid,16)
  const posts=kit(merge([box(0,.55,0,.11,1.1,.09,0xd4d6da),box(0,.86,0,.115,.19,.095,0x18181b),box(0,1.13,0,.14,.07,.12,snow)]),solid,60)
  // Reflectors answer the headlights, so they shine only when lit by them.
  const eyes=kit(new T.PlaneGeometry(.075,.14),new T.MeshLambertMaterial({color:0xffffff,emissive:0x2a1408}),120)

  // The bridge: railings, kerbs, the concrete of the deck and its piers.
  const rail=[box(0,1.12,0,.09,.09,2.04,0x8e979f),box(0,.72,0,.05,.05,2.04,0x7b848c),box(0,1.2,0,.1,.07,2.04,snow),box(0,.6,-.98,.09,1.1,.09,0x7b848c)]
  for(let i=0;i<8;i++)rail.push(box(0,.68,-.8+i*.24,.025,.8,.025,0x7b848c))
  const rails=kit(merge(rail),solid,90)
  const beams=kit(merge([box(0,-.42,0,.5,1.15,2.06,0x60646a),box(-.12,.15,0,.42,.13,2.06,0xaab3bf)]),solid,90)
  const piers=kit(merge([box(0,-2.9,0,12.6,4.6,1.1,0x565a60),box(0,-4.5,0,13.2,.5,1.7,snow)]),solid,6)

  // Name plates of villages and rivers.
  const boards=new T.Group();scene.add(boards)
  const plates=new Map(),stake=new T.MeshLambertMaterial({color:0x8d9093}),leg=new T.BoxGeometry(.07,2.3,.07)
  const sheet=new T.PlaneGeometry(2.3,.575),backing=new T.BoxGeometry(2.3,.575,.03)
  function board(text,style,x,z,yaw){
    const key=text+style
    if(!plates.has(key)){
      const blue=style==='river'
      const map=canvas(512,128,g=>{
        g.fillStyle=blue?'#1a4f9c':'#e9ebee';g.fillRect(0,0,512,128)
        g.strokeStyle=blue?'#e9ebee':'#17181a';g.lineWidth=7;g.strokeRect(8,8,496,112)
        g.fillStyle=blue?'#f2f4f6':'#17181a';g.textAlign='center';g.textBaseline='middle'
        g.font='600 62px Arial';g.fillText(text,256,68,460)
        if(style==='end'){g.strokeStyle='#c42a20';g.lineWidth=15;g.beginPath();g.moveTo(16,116);g.lineTo(496,12);g.stroke()}
        g.fillStyle='#dfe5ec';for(let i=0;i<60;i++)g.fillRect(Math.random()*512,Math.random()**3*22,12,5)
      })
      plates.set(key,new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x555555}))
    }
    const group=new T.Group(),face=new T.Mesh(sheet,plates.get(key))
    face.position.set(0,2.15,.05);group.add(face)
    const back=new T.Mesh(backing,stake);back.position.set(0,2.15,.02);group.add(back)
    for(const e of [-.8,.8]){const m=new T.Mesh(leg,stake);m.position.set(e,1.15,0);group.add(m)}
    group.position.set(x,elevation(-z),z);group.rotation.y=yaw;boards.add(group)
  }

  const clearOf=(d,side,room)=>{
    const station=serviceLocation(d)||serviceLocation(d-room)||serviceLocation(d+room)
    if(station&&station.side===side)return false
    for(let e=-room;e<=room;e+=5)if(stopSide(d+e)===side)return false
    return bridge(d)>36+room
  }

  function cottage(x,y,z,yaw,r,size=1){
    walls.put(x,y,z,yaw,[0xffffff,0xd9c3a4,0x9fb4a2,0xa9b7c6,0xc9a48e,0xb8ab9c][Math.floor(r()*6)],size,size,size)
    roofs.put(x,y,z,yaw,0xffffff,size,size,size)
    const awake=r()<.78
    panes.put(x,y,z,yaw,awake?[0xffffff,0xffe2b8,0xdfe8ff][Math.floor(r()*3)]:0x141519,size,size,size)
    return awake
  }
  const lakes=lake(T,scene,shop,cottage),towns=town(T,scene,shop,boards,clearOf),verges=verge(T,shop)

  function house(k,side){
    const r=dice(k,side+5),d=k*21+r()*7,x=17+r()*7,yaw=lean(d)-side*Math.PI/2+(r()-.5)*.24
    if(kindAt(d-9)!=='village'||kindAt(d+9)!=='village'||r()<.2||!clearOf(d,side,18))return
    const at=(across,along)=>{ // a point beside the house in the axes of the road
      const e=d+along;return [road(e)+side*across,-e]
    }
    const [hx,hz]=at(x,0),size=.92+.2*r()
    const awake=cottage(hx,0,hz,yaw,r,size)
    if(dice(k,side+911)()<.48){
      const [xg,zg]=at(x-.5,-7.2)
      garages.put(xg,0,zg,yaw,k%2?0xa9bbc0:0xe9d4bb)
    }
    if(awake){
      const [gx,gz]=at(x-L/2*size-2.6,0);glows.put(gx,.13,gz,yaw,0xffa850)
      const c=Math.cos(yaw)*size,s=Math.sin(yaw)*size
      for(let i=0;i<7;i++)puffs.put(hx+1.1*c-1.2*s,(R+1)*size,hz-1.1*s-1.2*c,0,0xffffff,1+i/7+.13*r(),1,1)
    }
    if(r()<.22){const [mx,mz]=at(x-6.6,3.4);snowmen.put(mx,.02,mz,yaw+(r()-.5))}
    if(r()<.5){const [px,pz]=at(x-1,5.6);piles.put(px,0,pz,yaw+Math.PI/2)}
  }

  function fill(d){
    const from=d-behind,to=d+ahead
    shop.begin()
    boards.clear()
    lakes(from,to);towns(from,to);verges(from,to)
    const each=(step,run)=>{for(let k=Math.ceil(from/step);k*step<to;k++)run(k,k*step)}
    each(21,k=>{house(k,1);house(k,-1)})
    each(2.5,(k,e)=>{
      if(kindAt(e)!=='village')return
      for(const side of [-1,1]){
        // Gaps for the gates.
        if(dice(Math.floor(k/9),side)()<.25||k%9===4||!clearOf(e,side,3))continue
        fences.put(road(e)+side*11.2,0,-e,lean(e)+Math.PI/2+(side>0?Math.PI:0),0xffffff,1.02)
      }
    })
    for(let k=Math.floor(from/section);k<=Math.floor(to/section);k++){
      const kind=kindOf(k),start=k*section,end=start+section
      if(kind==='village'||kind==='town'){
        const list=kind==='town'?cities:names,name=list[(k%list.length+list.length)%list.length]
        // Keep clear of the lamp posts, which stand every 31 m.
        const free=e=>{const gap=((e-10)%31+31)%31;return gap<7?e+7-gap:gap>24?e-gap+24:e}
        const enter=free(start+8),leave=free(end-8)
        for(const [e,dir,style] of [[enter,1,'name'],[leave,1,'end'],[leave,-1,'name'],[enter,-1,'end']])
          if(e>from&&e<to&&clearOf(e,dir,2))board(name,style,road(e)+dir*7.4,-e-(style==='end'?.4:0)*dir,lean(e)+(dir<0?Math.PI:0))
      }
      if(kind!=='field')continue
      const r=dice(k,9),line=r()<.5?-1:1
      for(let i=0;i*37<section;i++){
        const e=start+i*37,next=e+37
        if(e<from-37||e>to||bridge(e)<30)continue
        const px=road(e)+line*15,nx=road(next)+line*15,yaw=Math.atan2(nx-px,-37)
        poles.put(px,0,-e,yaw)
        if(next>=end||bridge(next)<30)continue
        for(const w of [-1,0,1]){
          const ax=px+w*Math.cos(yaw),az=-e-w*Math.sin(yaw)
          let last=[ax,8.05,az]
          for(let j=1;j<=6;j++){
            const t=j/6,z=az-37*t
            // The wire sags between the two insulators, independent of the hill.
            const y=8.05-3.6*t*(1-t)+elevation(-az)*(1-t)+elevation(37-az)*t-elevation(-z)
            const point=[ax+(nx-px)*t,y,z]
            wire(...last,...point);last=point
          }
        }
      }
      for(let i=0;i<4;i++){
        const at=start+40+r()*(section-110),away=17+r()*9
        for(let j=0;j<10;j++){
          const e=at+j*3.15
          if(e<from||e>to||bridge(e)<45||!clearOf(e,-line,6))continue
          shields.put(road(at)+(road(at+30)-road(at))*j/10-line*away,0,-e,lean(at+15)+Math.PI/2+(line<0?Math.PI:0),0xffffff,1,1,1,-.12)
        }
      }
      for(let i=0;i<14;i++){
        const e=start+r()*section,x=(r()<.5?-1:1)*(24+r()*34),yaw=r()*3
        if(e>from&&e<to&&bridge(e)>45)bales.put(road(e)+x,0,-e,yaw)
      }
    }
    each(25,(k,e)=>{
      if(lit(e)||lakeAt(e)||bridge(e)<19||!clearOf(e,1,1)||!clearOf(e,-1,1))return
      for(const side of [-1,1]){
        const x=road(e)+side*5.95,y=ground(e,side*5.95)-.1,yaw=lean(e)
        posts.put(x,y,-e,yaw)
        // White on the right of each driver, orange on the left.
        for(const dir of [1,-1])eyes.put(x+dir*.06*Math.sin(yaw),y+.86,-e+dir*.06*Math.cos(yaw),yaw+(dir<0?Math.PI:0),side===dir?0xffffff:0xff7a20)
      }
    })
    for(let k=Math.floor(from/1650)-1;k<=Math.floor(to/1650);k++){
      const at=crossing(k)
      if(at===null||at<from-20||at>to+20)continue
      for(let e=at-18;e<=at+18.01;e+=2)for(const side of [-1,1]){
        const yaw=lean(e)
        rails.put(road(e)+side*6.42,.1,-e,yaw);beams.put(road(e)+side*6.42,.02,-e,yaw,0xffffff,side)
      }
      for(const e of [at-8,at+8])piers.put(road(e),0,-e,lean(e))
      for(const dir of [1,-1]){const e=at-dir*30;board('р. '+['Ледянка','Снежинка','Студёная','Тихая'][((k%4)+4)%4],'river',road(e)+dir*6.9,-e,lean(e)+(dir<0?Math.PI:0))}
    }
    shop.finish()
  }
  return {fill,tick:shop.tick}
}
