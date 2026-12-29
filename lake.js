// A frozen lake beside the road: ice, reeds, ice fishermen, a jetty, and the
// lights of a village on the far shore with their reflections.
import {bridge,ice,lakeAt,lean,road,section} from './route.js'
import {dice} from './kits.js'

export function lake(T,scene,shop,house){
  const {canvas,paint,box,ball,merge,kit,lamps,solid,clock}=shop
  const snow=0xc9d2df
  // Dark ice with wind-swept snow and long cracks. The pattern repeats.
  const map=canvas(1024,1024,g=>{
    g.fillStyle='#33475a';g.fillRect(0,0,1024,1024)
    const r=dice(5,77)
    const wrap=draw=>{for(const x of [-1024,0,1024])for(const y of [-1024,0,1024]){g.save();g.translate(x,y);draw();g.restore()}}
    for(let i=0;i<90;i++){
      const x=r()*1024,y=r()*1024,w=60+r()*200,h=10+r()*34,a=.10+r()*.3,turn=.25+r()*.2
      wrap(()=>{
        g.translate(x,y);g.rotate(turn);g.scale(1,h/w)
        const soft=g.createRadialGradient(0,0,0,0,0,w)
        soft.addColorStop(0,`rgba(196,208,224,${a})`);soft.addColorStop(.6,`rgba(186,199,217,${a*.7})`);soft.addColorStop(1,'rgba(186,199,217,0)')
        g.fillStyle=soft;g.beginPath();g.arc(0,0,w,0,7);g.fill()
      })
    }
    g.lineCap='round'
    for(let i=0;i<16;i++){
      const points=[[r()*1024,r()*1024]];let a=r()*6.3
      for(let j=0;j<14;j++){a+=(r()-.5)*.8;const [x,y]=points.at(-1);points.push([x+Math.cos(a)*34,y+Math.sin(a)*34])}
      wrap(()=>{g.strokeStyle='#b4c6d855';g.lineWidth=1.6;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.stroke()})
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  const across=[7,14,20,28,40,58,80,104,124],rows=60,step=8
  const sheet=new T.BufferGeometry(),count=rows*across.length
  sheet.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
  sheet.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*2),2))
  sheet.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3).map((_,i)=>i%3===1?1:0),3))
  const index=[]
  for(let r=0;r<rows-1;r++)for(let c=0;c<across.length-1;c++){const p=r*across.length+c,q=p+across.length;index.push(p,p+1,q,p+1,q+1,q)}
  sheet.setIndex(index)
  const icy=new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0x101a26})
  // The moon lies on the bare ice as a long path of light, broken by snow.
  icy.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 back=normalize(vSkyRay);back.y=-back.y;
      vec4 moon=skyline[5];
      vec2 way=normalize(back.xz),to=normalize(moon.xz);
      float aside=(way.x*to.y-way.y*to.x)/(.028+.05*back.y),rise=(back.y-moon.y)/(back.y<moon.y?.34:.1);
      float bare=1.-smoothstep(.05,.2,diffuseColor.g);
      if(dot(way,to)>0.)outgoingLight+=vec3(.8,.85,.95)*moon.w*exp(-aside*aside-rise*rise)*(.09+.5*bare);
      #include <opaque_fragment>`)
  }
  const surface=new T.Mesh(sheet,icy)
  surface.frustumCulled=false;surface.visible=false;scene.add(surface)

  // A light smeared across the ice towards the viewer.
  const streaks=kit(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:clock},
    vertexShader:`
    varying vec2 at;varying vec3 tone;
    void main(){
      vec3 base=instanceMatrix[3].xyz;
      float width=length(instanceMatrix[0].xyz),reach=length(instanceMatrix[1].xyz);
      vec2 to=cameraPosition.xz-base.xz;float far=length(to);to/=far;
      float along=position.y+.5;
      base.xz+=to*along*min(far*.75,reach)+vec2(-to.y,to.x)*position.x*width;
      at=vec2(position.x*2.,along);tone=instanceColor*exp(-far*far*.00003)*(1.-smoothstep(140.,225.,far));
      gl_Position=projectionMatrix*viewMatrix*vec4(base,1.);
    }`,
    fragmentShader:`
    varying vec2 at;varying vec3 tone;
    void main(){
      float a=(1.-abs(at.x))*pow(1.-at.y,1.7)*(.75+.25*sin(at.y*60.+at.x*3.));
      gl_FragColor=vec4(tone*a*a*.8,1.);
      #include <colorspace_fragment>
    }`
  }),40)

  const w=[]
  for(let i=0;i<4;i++)w.push(box(0,.56+(i%2?.09:-.09)*(i>1?1:0),i>1?-.03:0,4.04,i>1?.09:.3,.05,i>1?0x7d858c:0x99a2a9))
  w.push(box(0,.72,0,4.04,.05,.09,snow),box(-1.9,.2,-.1,.12,1,.12,0x6d747a),box(.1,.2,-.1,.12,1,.12,0x6d747a))
  const guards=kit(merge(w),solid,150)
  const dots=kit(new T.PlaneGeometry(.1,.12),new T.MeshLambertMaterial({color:0xffffff,emissive:0x2a1408}),80)
  const stems=[]
  for(let i=0;i<22;i++){
    const a=i*2.4,r=.12+.75*Math.sqrt(i/22),h=.9+.7*((i*37%11)/11)
    stems.push(paint(new T.BoxGeometry(.018,h,.018).translate(0,h/2,0).rotateZ(.16*Math.sin(i*5)).rotateX(.16*Math.cos(i*3)).translate(r*Math.cos(a),0,r*Math.sin(a)),i%3?0x7d6c4c:0x94835e))
    if(i%2)stems.push(box(r*Math.cos(a),h*.93,r*Math.sin(a),.05,.2,.05,0x4a3524))
  }
  const reeds=kit(merge(stems),solid,90)
  // A fishing tent lit from within, and a figure on a box beside its hole.
  const tents=kit(paint(new T.ConeGeometry(1.35,1.75,6).translate(0,.87,0),0xffffff),new T.MeshLambertMaterial({vertexColors:true,emissive:0x5a2c0c}),6)
  const anglers=kit(merge([box(0,.2,0,.42,.4,.34,0x3f5470),ball(0,.72,0,.32,0x2c3a2c,1.25),ball(0,1.2,.04,.17,0x3b2c25),ball(0,1.29,0,.18,0x272a30,.8),
    box(0,.42,.32,.36,.17,.5,0x24282e),paint(new T.BoxGeometry(.02,.02,.95).rotateX(.35).translate(.1,.62,.85),0x20201f),
    paint(new T.CylinderGeometry(.13,.13,.03,12).translate(.1,.01,1.3),0x0c1218)]),solid,10)
  const planks=[]
  for(let i=0;i<18;i++)planks.push(box(0,.42,-i*.5,1.7,.07,.44,i%3?0x6e6156:0x7c6e61))
  for(let i=0;i<4;i++)for(const e of [-.8,.8])planks.push(box(e,0,-i*2.8,.16,1.25,.16,0x4b4139))
  planks.push(box(0,.5,-4,1.45,.1,8.8,snow))
  const jetties=kit(merge(planks),solid,3)
  const boats=kit(merge([paint(new T.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI/2).scale(.68,.55,2.1),0x4c6a72),ball(0,.42,0,.6,snow,.35).scale(1,1,2.2)]),solid,6)

  return (from,to)=>{
    surface.visible=false
    for(let k=Math.floor(from/section);k<=Math.floor(to/section);k++){
      const place=lakeAt((k+.5)*section)
      if(!place)continue
      const {side}=place,start=k*section,r=dice(k,31)
      const spot=(e,a)=>[road(e)+side*a,-e]
      const seen=e=>e>from&&e<to
      // Ice ends inside the shore, where the snow rises above it.
      const {position,uv}=sheet.attributes,first=start+40
      for(let i=0;i<rows;i++)for(let j=0;j<across.length;j++){
        const e=first+i*step,p=i*across.length+j,x=road(e)+side*across[j]
        position.setXYZ(p,x,ice,-e);uv.setXY(p,x/46,e/46)
      }
      position.needsUpdate=uv.needsUpdate=true;surface.visible=true
      for(let e=start+44;e<start+section-44;e+=4){
        if(!seen(e)||bridge(e)<30)continue
        const x=road(e)+side*6.15,bend=road(e+2)-road(e-2),middle=(road(e+2)+road(e-2))/2+side*6.15
        guards.put(middle,0,-e,Math.atan2(-bend,4)+Math.PI/2+(side<0?Math.PI:0),0xffffff,Math.hypot(bend,4)/4)
        if(Math.round((e-start)/4)%4===0)for(const dir of [1,-1])dots.put(x-side*.02+dir*.05*Math.sin(lean(e)),.86,-e+dir*.05*Math.cos(lean(e)),lean(e)+(dir<0?Math.PI:0),side===dir?0xffffff:0xff7a20)
      }
      for(let i=0;i<70;i++){
        const e=start+70+r()*(section-140),a=13.6+r()*5+2.2*Math.sin(e/23),turn=r()*6,size=.8+r()*.6
        if(seen(e)){const [x,z]=spot(e,a);reeds.put(x,ice-.05,z,turn,0xffffff,size,size,size)}
      }
      for(let i=0;i<4;i++){
        const e=start+130+i*85+r()*40,a=34+r()*26,turn=r()*6,color=[0xd4552a,0x3f7fc0,0xc9a63a][Math.floor(r()*3)]
        if(!seen(e))continue
        const [x,z]=spot(e,a)
        tents.put(x,ice,z,turn,color)
        lamps.put(x,ice+.9,z,0,0x8a4a1c,1.7);streaks.put(x,ice+.03,z,0,0xb0683a,2.6,11)
        for(const e2 of [0,1])if(r()<.7){const [ax,az]=spot(e+4+e2*5,a-5+e2*3);anglers.put(ax,ice,az,turn+e2*2.2)}
      }
      const pier=start+215+r()*90
      if(seen(pier)){
        const [x,z]=spot(pier,12.4),yaw=lean(pier)-side*Math.PI/2
        jetties.put(x,ice+.35,z,yaw)
        for(const [i,e] of [[0,-6],[1,-9.2]]){const [bx,bz]=spot(pier+e,11.6+i*.5);boats.put(bx,-.35-i*.12,bz,yaw+.3-i*.5,i?0xc99a80:0xffffff)}
      }
      // The far shore.
      for(let i=0;i<13;i++){
        const e=start+70+i*34+r()*16,a=113+r()*7,lampy=r()<.7,turn=lean(e)-side*Math.PI/2+(r()-.5)*.8
        if(!seen(e))continue
        const [x,z]=spot(e,a);house(x,.2,z,turn,r)
        if(lampy){
          const tone=r()<.7?0xffb45c:0xcfe0ff,[lx,lz]=spot(e+7,a-9)
          lamps.put(lx,4.2,lz,0,tone,1.25)
          const [sx,sz]=spot(e+7,95);streaks.put(sx,ice+.03,sz,0,tone,3.2,48)
        }
      }
    }
  }
}
