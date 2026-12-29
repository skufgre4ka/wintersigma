// The night sky: a gradient, the glow of settlements over the horizon, clouds,
// stars and the moon. Distant things dissolve into this very sky, so nobody
// sees them being cut off by the limit of the view.
import {kindOf,road,section} from './route.js'

// Shared by every material. A typed array is passed on by reference.
// 0: horizon, overcast. 1: zenith, how low the haze lies. 2, 3: glow of the
// settlement ahead and behind: direction, strength, narrowness.
// 4: colour of the glow, frost. 5: direction and strength of the moon.
const line=new Float32Array(24)
const tone=`
uniform vec4 skyline[6];
vec3 skyTone(vec3 ray){
  float h=max(0.,ray.y);
  vec2 way=ray.xz/max(.001,length(ray.xz));
  vec3 c=mix(skyline[1].rgb,skyline[0].rgb,exp(-h*skyline[1].w));
  float a=pow(max(.001,.5+.5*dot(way,skyline[2].xy)),skyline[2].w)*exp(-h*(2.+.24*skyline[2].w)*(1.-.7*skyline[0].w));
  float b=pow(max(.001,.5+.5*dot(way,skyline[3].xy)),skyline[3].w)*exp(-h*(2.+.24*skyline[3].w)*(1.-.7*skyline[0].w));
  return c+skyline[4].rgb*(skyline[2].z*a+skyline[3].z*b);
}`

// Call before any material is made.
export function horizon(T){
  for(const {uniforms} of Object.values(T.ShaderLib))if(uniforms.fogColor)uniforms.skyline={value:line}
  const chunk=T.ShaderChunk
  chunk.fog_pars_vertex=chunk.fog_pars_vertex.replace('varying float vFogDepth;','varying float vFogDepth;\nvarying vec3 vSkyRay;')
  chunk.fog_vertex=chunk.fog_vertex.replace('vFogDepth = - mvPosition.z;','vFogDepth = - mvPosition.z;\nvSkyRay = mvPosition.xyz * mat3( viewMatrix );')
  chunk.fog_pars_fragment=chunk.fog_pars_fragment.replace('varying float vFogDepth;','varying float vFogDepth;\nvarying vec3 vSkyRay;'+tone)
  chunk.fog_fragment=chunk.fog_fragment.replace(/gl_FragColor\.rgb = mix\(.*?\);/,`
    vec3 haze=fogColor;
    if(vFogDepth>85.)haze=mix(haze,linearToOutputTexel(vec4(skyTone(normalize(vSkyRay)),1.)).rgb,smoothstep(85.,215.,vFogDepth));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,fogFactor);`)
}

// Two layers of soft noise that repeat without a seam.
function noise(T){
  const size=256,data=new Uint8Array(size*size*4)
  const layer=(cells,seed)=>{
    const grid=Float32Array.from({length:cells*cells},(_,i)=>{const x=Math.sin(i*127.1+seed*311.7)*43758.5453;return x-Math.floor(x)})
    const ease=t=>t*t*(3-2*t)
    return (x,y)=>{
      const u=x*cells/size,v=y*cells/size,i=Math.floor(u),j=Math.floor(v),a=ease(u-i),b=ease(v-j)
      const at=(p,q)=>grid[(q%cells)*cells+p%cells]
      return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
    }
  }
  const sum=(from,seed)=>{
    const parts=[0,1,2,3,4].map(n=>[layer(from<<n,seed+n),.52**n]),whole=parts.reduce((s,p)=>s+p[1],0)
    return (x,y)=>parts.reduce((s,[f,w])=>s+f(x,y)*w,0)/whole
  }
  const large=sum(4,1),small=sum(8,9)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4
    data[i]=255*large(x,y);data[i+1]=255*small(x,y);data[i+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

const degree=Math.PI/180
const aim=(across,up)=>[Math.sin(across*degree)*Math.cos(up*degree),Math.sin(up*degree),-Math.cos(across*degree)*Math.cos(up*degree)]
export const moonAt=aim(12,15.5)

export function sky(T,scene){
  const uniforms={
    skyline:{value:line},clouds:{value:noise(T)},drift:{value:new T.Vector2()},
    // Where a cloud begins and where it is dense, by the noise.
    cover:{value:new T.Vector2(.6,.8)},stars:{value:1},time:{value:0},grain:{value:1}
  }
  const veil=`
  uniform sampler2D clouds;uniform vec2 drift,cover;
  float cloud(vec3 ray){
    vec2 p=ray.xz/(max(0.,ray.y)+.1);
    float n=texture2D(clouds,p*.034+drift).r*.66+texture2D(clouds,p*.097+drift*2.1+.37).g*.34;
    return n;
  }
  float dense(float n,float h){return smoothstep(cover.x,cover.y,n)*smoothstep(.0,.09,h);}`
  const dome=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
    uniforms,depthWrite:false,
    vertexShader:`
    varying vec3 ray;
    void main(){
      // As far away as possible: everything already drawn hides it.
      gl_Position=vec4(position.xy,1.,1.);
      vec3 view=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);
      ray=view*mat3(viewMatrix);
    }`,
    fragmentShader:`
    varying vec3 ray;
    ${tone}${veil}
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 r=normalize(ray),c=skyTone(r),base=c;
      vec4 moon=skyline[5];
      float overcast=skyline[0].w;
      // Lamps of a settlement in the frost: thin columns of light above it.
      float frost=skyline[4].w*skyline[2].z*smoothstep(2.,12.,skyline[2].w);
      if(frost>.004&&r.y>0.&&r.y<.3){
        vec2 way=normalize(r.xz);
        float side=way.x*skyline[2].y-way.y*skyline[2].x,front=dot(way,skyline[2].xy);
        if(front>.8){
          float wide=.11+.5*smoothstep(12.,0.,skyline[2].w),beams=0.;
          for(int i=0;i<13;i++){
            float k=float(i),at=(hash(vec2(k,3.))-.5)*2.*wide,off=(side-at)/.0017;
            beams+=(.45+.55*hash(vec2(k,7.)))*exp(-off*off)*exp(-r.y*(13.+16.*hash(vec2(k,5.))));
          }
          c+=vec3(.2,.125,.06)*min(1.,frost*2.2)*beams*smoothstep(0.,.02,r.y);
        }
      }
      float n=cloud(r),thick=dense(n,r.y);
      if(moon.w>.004){
        vec3 to=r-moon.xyz;float away=length(to);
        const float size=.0104;
        float clear=1.-thick*.95;
        c+=vec3(.62,.72,1.)*moon.w*(.05*exp(-away*24.)+.014*exp(-away*5.));
        // Thin edges of a cloud light up near the moon.
        c+=vec3(.7,.76,.95)*moon.w*thick*(1.-thick)*.16*exp(-away*7.);
        if(away<size*1.15){
          vec3 across=normalize(cross(vec3(0.,1.,0.),moon.xyz)),up=cross(moon.xyz,across);
          vec2 p=vec2(dot(to,across),dot(to,up))/size;
          float bulge=sqrt(max(0.,1.-dot(p,p)));
          float lit=smoothstep(-.05,.2,dot(vec3(p,bulge),normalize(vec3(.62,.2,.95))));
          float seas=smoothstep(.42,.62,texture2D(clouds,p*.11+.23).r);
          float disc=1.-smoothstep(.93,1.07,length(p));
          c=mix(c,vec3(1.,.95,.84)*(.92-.42*seas)*(.012+lit)*(.35+.65*moon.w),disc*clear*min(1.,moon.w*1.6));
        }
      }
      // Lit from below by the settlements, dark elsewhere.
      vec3 body=base*mix(.7+.9*n,.7+.6*n,overcast)+vec3(.55,.62,.8)*moon.w*(.004+.03*n*exp(-length(r-moon.xyz)*2.2));
      c=mix(c,body,thick*mix(.86,1.,overcast));
      // Fine noise hides the steps between dark shades.
      gl_FragColor=vec4(c*(1.+.09*(hash(gl_FragCoord.xy+fract(grain)*91.)-.5)),1.);
      #include <colorspace_fragment>
    }`.replace('void main(){','uniform float grain;\n    void main(){')
  }))
  dome.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
  // After everything solid, so only the open sky is painted.
  dome.frustumCulled=false;dome.renderOrder=50;scene.add(dome)

  // Real stars differ a lot in brightness: a few bright ones among the faint.
  const places=[],looks=[],put=(place,bright,warm)=>{places.push(...place);looks.push(bright,warm,Math.random())}
  for(let i=0;i<2600;i++){
    const up=.02+.98*Math.random(),flat=Math.sqrt(1-up*up),turn=Math.random()*Math.PI*2
    put([flat*Math.sin(turn),up,flat*Math.cos(turn)],.32+.95*Math.random()**5,Math.random())
  }
  // The Plough hangs ahead on the left, Orion stands behind.
  for(const [x,y,b] of [[10,6,.95],[10,.6,.8],[2.5,-1,.8],[0,3.5,.6],[-5,5,.95],[-9,6.5,.9],[-15,3,.95]])put(aim(-27+x,15+y),b,.35)
  for(const [x,y,b,w] of [[-4,9,1,1],[4,8,.8,0],[-1.4,.7,.85,0],[0,0,.85,0],[1.4,-.8,.85,0],[-3.5,-9,.75,0],[4.5,-8,1,0]])put(aim(168+x,24+y),b,w)
  const cloudOfStars=new T.BufferGeometry()
  cloudOfStars.setAttribute('position',new T.Float32BufferAttribute(places,3))
  cloudOfStars.setAttribute('look',new T.Float32BufferAttribute(looks,3))
  const stars=new T.Points(cloudOfStars,new T.ShaderMaterial({
    uniforms:{...uniforms,pixel:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float stars,time,pixel;
    attribute vec3 look;varying vec3 shine;
    ${veil}
    void main(){
      vec4 place=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=vec4(place.xy,place.w*.99999,place.w);
      float h=position.y,low=1.-smoothstep(.05,.5,h);
      float power=look.x*stars*smoothstep(.0,.2,h)*(1.-dense(cloud(position),h));
      power*=1.-(.12+.3*low)*(.5+.5*sin(time*(3.+5.*look.z)+look.z*90.));
      float size=(1.7+1.6*look.x)*pixel;
      gl_PointSize=max(1.,size);
      shine=mix(vec3(.78,.87,1.),vec3(1.,.84,.66),look.y*look.y)*power*min(1.,size*size);
      if(power<.012)gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader:`
    varying vec3 shine;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(shine*(1.-smoothstep(.22,.5,r)),1.);
      #include <colorspace_fragment>
    }`
  }))
  stars.frustumCulled=false;stars.renderOrder=-10;scene.add(stars)
  stars.onBeforeRender=(renderer,_,camera)=>{
    const target=renderer.getRenderTarget(),height=target?target.height:renderer.domElement.height
    stars.material.uniforms.pixel.value=height*camera.projectionMatrix.elements[5]/(900/Math.tan(63*Math.PI/360))
    stars.material.uniformsNeedUpdate=true
  }

  const set=(row,color,last)=>{line[row*4]=color.r;line[row*4+1]=color.g;line[row*4+2]=color.b;line[row*4+3]=last}
  const colors=([low,high,haze])=>({low:new T.Color(low),high:new T.Color(high),haze:new T.Color(haze)})
  // By weather: clear, light snow, snow, blizzard.
  const looksOf=[
    {...colors([0x1c2029,0x080b16,0x33323a]),over:0,cloud:[.45,.6],moon:1,frost:1},
    {...colors([0x1f2027,0x14161e,0x39343a]),over:.8,cloud:[.3,.52],moon:.3,frost:0},
    {...colors([0x212127,0x1a1b21,0x39343a]),over:1,cloud:[.1,.34],moon:.07,frost:0},
    {...colors([0x24242a,0x212126,0x3a363b]),over:1,cloud:[0,.2],moon:0,frost:0}]
  const now={low:new T.Color(),high:new T.Color(),haze:new T.Color(),over:0,from:.5,to:.7,moon:1,frost:1}
  const glow=new T.Color(),warm=new T.Color(.075,.038,.016),rusty=new T.Color(.075,.04,.02),night=new T.Color(0x191b23),haze=new T.Color()
  let started=false,dark=0
  // The settlement nearest to d, looking one way along the road.
  function settlement(row,d,x,dir){
    let strength=0,narrow=0,way=[0,-dir]
    for(let i=0;i<9;i++){
      const k=Math.floor((dir>0?Math.ceil(d/section-.5):Math.ceil(d/section-.5)-1)+dir*i),kind=kindOf(k)
      if(kind!=='town'&&kind!=='village')continue
      const middle=(k+.5)*section,gap=Math.max(0,Math.abs(middle-d)-section/2)
      const near=1-Math.min(1,gap/700)
      strength=(kind==='town'?1:.42)*Math.exp(-gap/1500)*(1-.45*near*near)
      narrow=26*(1-near*near*(3-2*near))
      const dx=road(middle)-x,dz=d-middle,far=Math.hypot(dx,dz)||1
      way=[dx/far,dz/far]
      break
    }
    line.set([way[0],way[1],strength*(1+.5*now.over),narrow],row*4)
  }
  return (s,dt,weather)=>{
    const want=looksOf[weather],k=started?1-Math.exp(-dt*.9):1
    started=true
    now.low.lerp(want.low,k);now.high.lerp(want.high,k);now.haze.lerp(want.haze,k)
    now.over+=(want.over-now.over)*k;now.moon+=(want.moon-now.moon)*k;now.frost+=(want.frost-now.frost)*k
    now.from+=(want.cloud[0]-now.from)*k;now.to+=(want.cloud[1]-now.to)*k
    dark+=((s.dark??0)-dark)*(1-Math.exp(-dt*1.6))
    set(0,now.low,now.over);set(1,now.high,6-3*now.over)
    settlement(2,s.d,s.x,1);settlement(3,s.d,s.x,-1)
    set(4,glow.copy(warm).lerp(rusty,now.over),now.frost)
    line.set([...moonAt,now.moon],20)
    uniforms.cover.value.set(now.from,now.to)
    const time=s.time||0
    uniforms.time.value=time
    uniforms.grain.value=(time*7)%1
    uniforms.drift.value.set((time*.00042)%1,(time*.00026)%1)
    // Street lamps blind the eye to faint stars.
    uniforms.stars.value=now.frost*(.34+.66*dark)*(1-.45*Math.min(1,line[10]+line[14]))
    stars.visible=uniforms.stars.value>.02
    scene.fog.color.copy(haze.copy(now.haze).lerp(night,.85*dark*(1-.6*now.over)))
    s.moon=now.moon;s.frost=now.frost
  }
}
