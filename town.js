// A small town at night: panel blocks, corner shops, a square with a lit fir,
// garlands over the street, flashing traffic lights and a boiler house.
import {ground,kindOf,lean,road,section} from './route.js'
import {dice} from './kits.js'

const goods=['ПРОДУКТЫ','АПТЕКА 24','КАФЕ «ПУРГА»','ХОЗТОВАРЫ','ЦВЕТЫ']

export function town(T,scene,shop,boards,clearOf){
  const {canvas,paint,box,ball,merge,kit,lamps,puffs,solid,glows,wire}=shop
  const snow=0xc9d2df,plain=geo=>{geo.deleteAttribute('color');return geo}
  // Ten by ten flats drawn twice: the wall by day and the light behind windows.
  const cells=10,px=102.4
  function flats(light){
    return canvas(1024,1024,g=>{
      const r=dice(3,40)
      g.fillStyle=light?'#000':'#a5a29d';g.fillRect(0,0,1024,1024)
      for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
        const x=i*px,y=j*px,balcony=(i%5===1||i%5===3),lit=r()<.44,tone=r(),stain=r(),blind=r(),plant=r()
        if(!light){
          g.fillStyle=`rgba(${stain<.5?'70,68,66':'205,203,198'},${.05+.1*r()})`;g.fillRect(x,y,px,px)
          g.fillStyle='#6c6a67';g.fillRect(x,y,px,2);g.fillRect(x,y,2,px)
          g.fillStyle='#5f5d5b22';g.fillRect(x+22,y+76,60,24)
        }else r()
        const wx=x+24,wy=y+24,ww=54,wh=48
        if(!light){g.fillStyle='#c9ccd0';g.fillRect(wx-4,wy-4,ww+8,wh+8);g.fillStyle='#d3dae3';g.fillRect(wx-6,wy+wh+3,ww+12,5)}
        g.fillStyle=lit?(tone<.62?'#ffc877':tone<.82?'#ffe5b4':tone<.93?'#cfe0ff':'#7f9dff'):light?'#040506':'#191d25'
        g.fillRect(wx,wy,ww,wh)
        if(lit){
          g.fillStyle=light?'#7a4e2466':'#8a6a4466'
          if(blind<.5){g.fillRect(wx,wy,12,wh);g.fillRect(wx+ww-12,wy,12,wh)}else if(blind<.7)g.fillRect(wx,wy,ww,18)
          if(plant<.3){g.fillStyle=light?'#1c1408':'#2a2a1a';g.beginPath();g.arc(wx+16,wy+wh-8,8,0,7);g.fill()}
        }
        g.fillStyle=light?'#000':'#c9ccd0';g.fillRect(wx+ww*.6,wy,4,wh)
        if(balcony){
          g.fillStyle=light?'#000':(i+j)%3?'#7f8a92':'#8d7f74';g.fillRect(x+12,y+58,px-24,34)
          if(!light){g.fillStyle='#d3dae3';g.fillRect(x+10,y+54,px-20,6);g.fillStyle='#00000030';for(let q=0;q<9;q++)g.fillRect(x+16+q*8.4,y+61,2,30)}
        }
      }
    })
  }
  const day=flats(false),night=flats(true)
  for(const map of [day,night])map.wrapS=map.wrapT=T.RepeatWrapping
  const flatMaterial=new T.MeshLambertMaterial({map:day,emissiveMap:night,emissive:0xffffff,emissiveIntensity:.8})
  // Both faces share an atlas. Reuse its illuminated panes as a mask for
  // occasional lights going out and the changing blue glow of a TV.
  flatMaterial.onBeforeCompile=shader=>{
    shader.uniforms.nightTime=shop.clock
    shader.vertexShader='varying float building;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      building=fract(dot(instanceMatrix[3].xz,vec2(.3141,.0713))+.23*sign(position.z));
    `)
    shader.fragmentShader='varying float building; uniform float nightTime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(max(totalEmissiveRadiance.r,totalEmissiveRadiance.b)>.04){
        vec2 cell=floor(vEmissiveMapUv*10.);
        float room=fract(building+dot(cell,vec2(.382,.733)));
        float phase=fract(room*17.31);
        if(room<.32){
          float t=fract(phase+nightTime/(44.+80.*room));
          float lamp=smoothstep(.0,.008,t)*(1.-smoothstep(.62,.628,t));
          totalEmissiveRadiance*=mix(.012,1.,lamp);
          diffuseColor.rgb*=mix(.085,1.,lamp);
        }else if(room>.88){
          float t=nightTime+phase*93.;
          float tv=.48+.13*sin(t*2.7)+.09*sin(t*5.1);
          totalEmissiveRadiance=vec3(.39,.66,1.)*tv*max(totalEmissiveRadiance.r,totalEmissiveRadiance.b);
        }
      }
    `)
  }
  function facade(width,height,z,columns,floors,shift){
    const geo=new T.PlaneGeometry(width,height).translate(0,height/2+.7,Math.abs(z)),uv=geo.attributes.uv
    if(z<0)geo.rotateY(Math.PI)
    for(let i=0;i<4;i++)uv.setXY(i,(uv.getX(i)*columns+shift*3+(z<0?4:0))/cells,(uv.getY(i)*floors+shift*4)/cells)
    return geo
  }
  function block(width,depth,columns,floors,doors){
    const height=floors*2.85
    const parts=[box(0,(height+.7)/2,0,width-.02,height+.7,depth-.02,0x8f8c88),box(0,.35,0,width+.1,.7,depth+.1,0x5e5f61),
      box(0,height+.95,0,width+.4,.5,depth+.4,0x77767a),box(0,height+1.26,0,width+.3,.22,depth+.3,snow)]
    for(let i=0;i<doors;i++){
      const x=(i+.5-doors/2)*width/doors
      parts.push(box(x,2.75,depth/2+.7,2.3,.14,1.5,0x6b6c70),box(x,2.9,depth/2+.7,2.3,.2,1.5,snow),box(x,1.55,depth/2+.05,1.2,2.1,.1,0x4c3a30),
        box(x+4,height+1.8,0,.9,1.2,.9,0x8a7f78),box(x+4,height+2.45,0,1,.14,1,snow))
    }
    return {height,body:merge(parts),face:shift=>merge([facade(width,height,depth/2,columns,floors,shift),facade(width,height,-depth/2,columns,floors,shift+1)])}
  }
  const low=block(37.2,11,12,5,3),high=block(18.6,13,6,9,1)
  const kinds=[low,low,high].map((form,i)=>({...form,bodies:kit(form.body,solid,12),faces:kit(form.face(i),flatMaterial,12)}))

  const store=[box(0,1.85,0,11.6,3.7,7,0x8e8680),box(0,3.95,0,12,.5,7.4,0x4f5358),box(0,4.28,0,11.8,.24,7.2,snow),box(0,.2,3.9,11.8,.4,1.2,0x9099a5)]
  for(let i=0;i<6;i++)store.push(box(-4.5+i*1.8,1.65,3.54,.1,2.3,.1,0xb6bbc0))
  const stores=kit(merge(store),solid,12)
  const window_=canvas(512,128,g=>{
    const bright=g.createLinearGradient(0,0,0,128);bright.addColorStop(0,'#fff6dc');bright.addColorStop(1,'#e9b873')
    g.fillStyle=bright;g.fillRect(0,0,512,128)
    const r=dice(8,8)
    for(const y of [48,82,114]){g.fillStyle='#6a4a30';g.fillRect(0,y,512,4);for(let x=4;x<508;x+=11)if(r()<.8){g.fillStyle=['#a33a2c','#3f7a4a','#c98b2e','#466c9c','#d8d0c0'][Math.floor(r()*5)];const h=10+r()*14;g.fillRect(x,y-h,8,h)}}
  })
  const panes=kit(plain(paint(new T.PlaneGeometry(9.6,2.2).translate(0,1.65,3.53),0)),new T.MeshBasicMaterial({map:window_}),12)
  const title=new T.PlaneGeometry(6.4,.95).translate(0,3.98,3.74),titles=goods.map((text,i)=>new T.MeshBasicMaterial({map:canvas(512,76,g=>{
    g.fillStyle='#101317';g.fillRect(0,0,512,76)
    const tone=['#ff5a48','#58f08a','#ffc45a','#7fb8ff','#ff8ad0'][i]
    g.font='700 50px Arial';g.textAlign='center';g.textBaseline='middle';g.shadowColor=tone;g.shadowBlur=16;g.fillStyle=tone
    g.fillText(text,256,41,490);g.shadowBlur=0;g.globalAlpha=.55;g.fillStyle='#fff';g.fillText(text,256,41,490)
  })}))

  // Cars left for the night under a fresh layer of snow.
  const parked=kit(merge([box(0,.55,0,1.62,.55,4.05,0xffffff),box(0,1.02,-.15,1.42,.5,2.1,0x20252c),...[-.72,.72].flatMap(x=>[-1.25,1.25].map(z=>paint(new T.CylinderGeometry(.3,.3,.2,12).rotateZ(Math.PI/2).translate(x,.3,z),0x15161a)))]),solid,30)
  const covers=kit(merge([ball(0,1.27,-.15,.8,snow,.3).scale(1,1,1.4),ball(0,.82,0,.86,snow,.22).scale(1,1,2.35)]),solid,30)
  const mast=kit(merge([box(0,3.4,0,.13,6.8,.13,0x5d6166),box(0,6.85,0,.2,.1,.2,snow)]),solid,24)
  const signals=kit(merge([box(0,1.6,0,.11,3.2,.11,0x7c8084),box(0,3.3,0,.34,1,.26,0x1c1e21),box(0,3.86,0,.38,.1,.32,snow),
    ...[-.3,0,.3].map(y=>paint(new T.CylinderGeometry(.11,.11,.05,14).rotateX(Math.PI/2).translate(0,3.3+y,.14),0x2c2622))]),solid,6)
  const crossing=canvas(128,128,g=>{
    g.fillStyle='#1c57b4';g.fillRect(0,0,128,128);g.fillStyle='#f2f4f6';g.beginPath();g.moveTo(64,14);g.lineTo(114,110);g.lineTo(14,110);g.fill()
    g.strokeStyle='#15171a';g.lineWidth=8;g.lineCap='round';g.beginPath();g.arc(66,42,4,0,7);g.moveTo(66,54);g.lineTo(62,76);g.lineTo(76,98);g.moveTo(62,76);g.lineTo(48,98);g.moveTo(66,58);g.lineTo(80,68);g.moveTo(66,58);g.lineTo(50,68);g.stroke()
  })
  const walks=kit(new T.PlaneGeometry(.85,.85).translate(0,2.3,.08),new T.MeshLambertMaterial({map:crossing,emissiveMap:crossing,emissive:0x777777}),6)
  const cones=[box(0,.5,0,.4,1.2,.4,0x4a382a)]
  for(let i=0;i<6;i++){
    const r=3-i*.45,y=2+i*1.45
    cones.push(paint(new T.ConeGeometry(r,2.6,14).translate(0,y,0),i%2?0x1c4a30:0x173f29),paint(new T.ConeGeometry(r*.62,1.3,14).translate(.05,y+.72,0),0x7f9c92))
  }
  cones.push(ball(0,-.5,0,3.4,snow,.28))
  const firs=kit(merge(cones),solid,3)
  const stacks=[box(9,3.2,0,15,6.4,11,0x6d5147),box(9,6.6,0,15.4,.4,11.4,snow)]
  for(let i=0;i<9;i++)stacks.push(paint(new T.CylinderGeometry(1.55-(i+1)*.085,1.55-i*.085,4.2,16).translate(0,2.1+i*4.2,0),i<5?0x7a5a4e:i%2?0xa8453a:0xa9adb2))
  const boilers=kit(merge(stacks),solid,3)
  const festive=[0xff4a35,0xffc040,0x49d86a,0x4c8dff,0xff6fd0]

  return (from,to)=>{
    for(let k=Math.floor(from/section);k<=Math.floor(to/section);k++){
      if(kindOf(k)!=='town')continue
      const start=k*section,square=start+295,r=dice(k,17)
      const seen=(e,room=0)=>e>from-room&&e<to+room
      for(const side of [-1,1]){
        const face=e=>lean(e)-side*Math.PI/2,spot=(e,a)=>[road(e)+side*a,-e]
        const plaza=e=>side===1&&Math.abs(e-square)<38
        for(let i=0;i<11;i++){
          const e=start+38+i*47+(side>0?0:12),pick=r(),tint=[0xffffff,0xdfe8dc,0xefe0c8,0xd6dde8,0xe8d5cc][Math.floor(r()*5)],variant=r()<.5?0:1,far=r()*5
          const store_=r()<.62,name=Math.floor(r()*goods.length)
          if(e>start+section-24||!seen(e,20))continue
          if(!plaza(e)&&clearOf(e,side,24)){
            const [x,z]=spot(e,29+far),kind=kinds[variant];kind.bodies.put(x,0,z,face(e),tint);kind.faces.put(x,0,z,face(e),tint)
          }
          // Taller blocks behind the first row.
          if(pick<.55){const [x,z]=spot(e+23,58+far*2);kinds[2].bodies.put(x,0,z,face(e),tint);kinds[2].faces.put(x,0,z,face(e),tint)}
          const at=e+22
          if(store_&&!plaza(at)&&clearOf(at,side,13)&&at<start+section-15){
            const [x,z]=spot(at,16.5),yaw=face(at),sign=new T.Mesh(title,titles[name])
            stores.put(x,0,z,yaw,tint);panes.put(x,0,z,yaw)
            sign.position.set(x,0,z);sign.rotation.y=yaw;boards.add(sign)
            const [gx,gz]=spot(at,10.4);glows.put(gx,.16,gz,yaw,[0xffc890,0xc8f0c0,0xffd090,0xffd8a8,0xffc0d0][name],1.25,1,1)
          }
        }
        for(let i=0;i<24;i++){
          const e=start+22+i*22+r()*6,a=20.9+r()*.6,color=[0x7d2a26,0x2f4a66,0x8f9498,0x3c5a42,0xb8ab92,0x24272c][Math.floor(r()*6)],skip=r()<.5,twist=(r()-.5)*.12
          if(skip||!seen(e)||plaza(e)||!clearOf(e,side,5))continue
          const [x,z]=spot(e,a),yaw=lean(e)+twist;parked.put(x,.05,z,yaw,color);covers.put(x,.05,z,yaw)
        }
        for(const e of [square-52]){
          if(!seen(e))continue
          // Flashing amber for the night, one head for each approach.
          const dir=side,x=road(e)+side*6.6,yaw=lean(e)+(dir<0?Math.PI:0),y=ground(e,side*6.6)*.5-.1
          signals.put(x,y,-e,yaw);walks.put(x,y,-e,yaw)
          lamps.put(x+.2*Math.sin(yaw),y+3.3,-e+.2*Math.cos(yaw),0,0xffa020,.85,3)
        }
      }
      if(seen(square)){
        const x=road(square)+19,z=-square
        firs.put(x,.3,z,0)
        for(let i=0;i<130;i++){
          const t=i/130,a=i*2.4,h=1.3+t*8.6,q=3.05*(1-t)+.12
          lamps.put(x+q*Math.cos(a),h+.3,z+q*Math.sin(a),0,festive[i%5],.34,2)
        }
        lamps.put(x,11,z,0,0xffd070,1.5,1)
        glows.put(x,.2,z,0,0xffb878,1.5,1,1.9)
      }
      for(let i=0;i<9;i++){
        // Halfway between two streetlights.
        const e=Math.round((start+26+i*62)/31)*31+25.5,lift=6.7
        if(e>start+section-10||!seen(e)||!clearOf(e,1,3)||!clearOf(e,-1,3))continue
        const [a,b]=[-7.6,7.6].map(o=>[road(e)+o*Math.cos(lean(e)),-e-o*Math.sin(lean(e))])
        for(const [x,z] of [a,b])mast.put(x,0,z,0)
        let last=null
        for(let j=0;j<=24;j++){
          const t=j/24,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=lift-1.15*(1-(2*t-1)**2)
          if(j%4===0){if(last)wire(...last,x,y,z);last=[x,y,z]}
          if(j&&j<24)lamps.put(x,y-.07,z,0,festive[(j+i)%5],.3,2)
        }
      }
      const boiler=start+430
      if(seen(boiler,60)){
        const x=road(boiler)-78,z=-boiler
        boilers.put(x,0,z,Math.PI)
        for(const y of [24,37.4])for(const o of [-1,1])lamps.put(x+o*1.2,y,z+1.2,0,0xff2a18,.9,4)
        for(let i=0;i<9;i++)puffs.put(x,38,z,0,0xffffff,1+i/9,3.2,1)
      }
    }
  }
}
