import {strip,sample} from './snowpack.js'
import {elevation} from './terrain.js'
import {GLTFLoader} from './GLTFLoader.js'
import {bridge,ground,period,railed,serviceLocation,stations,stopAt,stopSide} from './route.js'
import {scenery as countryside} from './scenery.js?v=3'

function roadside(T,scene,road){
  const loader=new GLTFLoader()
  const shelter=new T.Group()
  function part(group,x,y,z,w,h,b,color){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,b),new T.MeshLambertMaterial({color}))
    mesh.position.set(x,y,z);group.add(mesh)
  }
  for(const z of [-2,2]){
    part(shelter,0,1.25,z,1.9,2.5,.1,0x405b68)
    part(shelter,-.97,1.25,z,.1,2.5,.14,0xbec4c6)
  }
  part(shelter,.94,1.25,0,.1,2.5,4,0x475967)
  part(shelter,0,2.58,0,2.35,.2,4.6,0xe3e9f4)
  part(shelter,.48,.54,0,.64,.12,3.8,0x875836)
  part(shelter,.86,1.6,1,.05,.75,.53,0xe5ddcb)
  part(shelter,0,.07,0,2.35,.14,5,0x818994)
  part(shelter,.88,3.1,-3,.14,6.2,.14,0x535354)
  part(shelter,-.37,6.2,-3,2.6,.12,.15,0x535354)
  const lantern=new T.Mesh(new T.BoxGeometry(.78,.15,.45),new T.MeshBasicMaterial({color:0xffe6bf}))
  lantern.position.set(-1.6,6.08,-3);shelter.add(lantern)
  function marker(type){
    const group=new T.Group(),c=document.createElement('canvas')
    c.width=c.height=128
    const g=c.getContext('2d')
    if(type==='bus'||type==='fuel'){
      g.fillStyle='#1352b0';g.fillRect(15,0,98,128);g.fillStyle='white';g.fillRect(24,9,80,87)
      g.fillStyle='#111'
      if(type==='bus'){
        g.fillRect(30,34,68,31)
        for(let x=34;x<90;x+=15){g.fillStyle='white';g.fillRect(x,38,12,13);g.fillStyle='#111'}
        for(const x of [44,84]){g.beginPath();g.arc(x,66,7,0,7);g.fill()}
      }else{
        g.fillRect(42,25,33,52);g.fillRect(37,76,43,5)
        g.strokeStyle='#111';g.lineWidth=5;g.beginPath();g.moveTo(72,52);g.bezierCurveTo(100,50,82,97,90,42);g.lineTo(82,28);g.stroke()
        g.fillStyle='white';g.fillRect(47,30,23,16)
      }
    }else{
      g.lineJoin='round';g.lineWidth=10;g.strokeStyle='#cb2419';g.fillStyle='white'
      g.beginPath();g.moveTo(64,8);g.lineTo(121,113);g.lineTo(7,113);g.closePath();g.fill();g.stroke()
      g.strokeStyle='#161619';g.beginPath();g.moveTo(64,98);g.quadraticCurveTo(64,62,type==='left'?44:84,59);g.stroke()
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    const face=new T.Mesh(new T.PlaneGeometry(1.12,1.12),new T.MeshLambertMaterial({map:tex,alphaTest:.5,emissiveMap:tex,emissive:0x888888}))
    face.position.set(0,2.37,.05);group.add(face)
    part(group,0,1.1,0,.07,2.2,.07,0x959698)
    return group
  }
  const bus=marker('bus'),fuel=marker('fuel'),left=marker('left'),right=marker('right')
  let station, previous
  const places=countryside(T,scene)
  const nearby=new T.Group()
  scene.add(nearby)
  const load=(name,ready)=>loader.load('./'+name+'.glb',({scene:asset})=>{
    asset.updateMatrixWorld(true)
    ready(asset)
    previous=undefined
  },undefined,()=>{ /* Older servers may not serve the optional scenery. */ })
  load('lowpoly_gas_station',asset=>{
    station=new T.Group()
    const materials=new Map()
    asset.traverse(mesh=>{
      if(!mesh.isMesh||!/^(Store|Gas_Pumps|Sign|Door|Open-Close|Sale-Sign)/.test(mesh.name))return
      const part=mesh.clone()
      part.applyMatrix4(mesh.parent.matrixWorld)
      const source=mesh.material
      if(!materials.has(source))materials.set(source,new T.MeshLambertMaterial({
        map:source.map,emissiveMap:source.map,emissive:0xffe6c6,
        emissiveIntensity:source.name==='Sign' ? .85 : .22,
        transparent:source.transparent,opacity:source.opacity,side:source.side
      }))
      part.material=materials.get(source)
      station.add(part)
    })
    // Snow-covered forecourt and warm light under the canopy.
    const apron=new T.Mesh(new T.BoxGeometry(34,.12,22),new T.MeshLambertMaterial({color:0xbcc0c8}))
    apron.position.set(3.4,-.04,.4)
    station.add(apron)
    const lamp=new T.Mesh(new T.BoxGeometry(9,.08,.28),new T.MeshBasicMaterial({color:0xffd49d}))
    lamp.position.set(8,4,-6.8)
    station.add(lamp)
    for(const z of [-20,20]){
      part(station,3,4,z,.28,8,.28,0x484441)
      part(station,2,8,z,2.4,.15,.25,0x484441)
      const bulb=new T.Mesh(new T.BoxGeometry(1,.24,.55),new T.MeshBasicMaterial({color:0xffe6ad}))
      bulb.position.set(1,7.88,z);station.add(bulb)
    }
    station.scale.setScalar(.65)
  })
  const heading=d=>Math.atan((road(d-3)-road(d+3))/6)
  function put(template,d,offset,yaw){
    if(!template)return
    const object=template.clone()
    object.position.set(road(d)+offset,elevation(d),-d)
    object.rotation.y=yaw
    nearby.add(object);return object
  }
  const signs=scene.userData.roadSigns=[]
  function sign(template,d,side,x){
    if(signs.some(a=>a.side===side&&Math.abs(a.d-d)<(a.template===template?145:48)))return
    const object=put(template,d,side*x,heading(d)+(side<0?Math.PI:0))
    signs.push({template,d,side,object})
    if(d<previous*48-95||d>previous*48+260)nearby.remove(object)
  }
  return (d,s)=>{
    places.tick(s)
    const chunk=Math.floor(d/48)
    if(chunk===previous)return
    previous=chunk
    places.fill(chunk*48+24)
    signs.length=0;nearby.clear();scene.userData.pumps=null;scene.userData.stopLamp=null
    const from=chunk*48-95,to=chunk*48+260
    for(let k=Math.floor(from/period);k<=Math.floor(to/period);k++){
      for(const [at,side] of stations){
        const center=at+k*period
        if(center<from-110||center>to+110)continue
        scene.userData.pumps=put(station,center,side*19,heading(center)+(side===1?Math.PI:0))
        for(const dir of [1,-1])sign(fuel,center-dir*64,dir,5.87)
      }
    }
    for(let k=Math.floor(from/1250)-1;k<=Math.ceil(to/1250);k++){
      const at=stopAt(k),side=stopSide(at)
      if(!side||at<from-55||at>to+55)continue
      const yaw=heading(at)+(side<0?Math.PI:0)
      const stop=put(shelter,at,side*8.15,yaw)
      scene.userData.stopLamp=stop
      sign(bus,at-side*3,side,6.2)
    }
    // Warn of the strongest bend in each sector, from both approaches.
    for(let k=Math.floor((from-250)/210);k<=Math.floor((to+80)/210);k++){
      let bend=0,peak=0
      for(let d=k*210;d<(k+1)*210;d+=5){
        const curve=heading(d-9)-heading(d+9)
        if(Math.abs(curve)>Math.abs(peak)){peak=curve;bend=d}
      }
      if(Math.abs(peak)<.21)continue
      // Only local peaks qualify, including across sector boundaries.
      let strongest=true
      for(let d=bend-100;d<=bend+100;d+=5){
        if(Math.abs(heading(d-9)-heading(d+9))>Math.abs(peak)){strongest=false;break}
      }
      if(!strongest)continue
      for(const dir of [1,-1]){
        const at=bend-dir*72
        if(serviceLocation(at)||stopSide(at)||serviceLocation(at+dir*60)||bridge(at)<38||railed(at,dir))continue
        sign(peak*dir>0?right:left,at,dir,5.94)
      }
    }
  }
}

// A seamless strip of packed snow. Horizontal units are metres across the road.
function winterMap(T){
  const n=1024, data=new Uint8Array(4*n*n);
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5);
  const field=new Float32Array(n*n);
  // Grain, slush and elongated patches polished by wheels.
  for(const [w,h,gain] of [[16,12,30],[64,32,28],[128,64,17],[512,256,17]]){
    const grid=Float32Array.from({length:w*h},rand);
    for(let j=0;j<n;j++){
      const y=j*h/n,y0=Math.floor(y),y1=(y0+1)%h,v=y-y0;
      for(let i=0;i<n;i++){
        const x=i*w/n,x0=Math.floor(x),x1=(x0+1)%w,u=x-x0;
        field[j*n+i]+=gain*((1-v)*((1-u)*grid[y0*w+x0]+u*grid[y0*w+x1])
          +v*((1-u)*grid[y1*w+x0]+u*grid[y1*w+x1]));
      }
    }
  }
  for(let j=0;j<n;j++){
    const a=2*Math.PI*j/n;
    const tracks=[];
    for(const side of [-1,1])for(const offset of [-.77,.77]){
      const x=side*2.8+offset+.17*Math.sin(a+side)+.055*Math.sin(a*3+side);
      tracks.push([x,1],[x-.38+.19*Math.sin(2*a+side),.51],[x+.48+.21*Math.cos(a*2),.36]);
    }
    for(let i=0;i<n;i++){
      const x=i/64-8,k=j*n+i,noise=field[k],grain=rand();
      let v=237+noise*.62+grain*21,polish=0;
      if(Math.abs(x)<6){
        const edge=Math.min(1,(6-Math.abs(x))*1.45);
        v+=edge*(noise*.46-15+grain*15);
        for(const [axis,weight] of tracks){
          const dx=Math.abs(x-axis+noise*.002+grain*.021);
          if(dx>.55)continue;
          const rut=Math.max(0,1-dx/.49),tire=Math.max(0,1-Math.max(0,dx-.074)/.068);
          polish=Math.max(polish,weight*(.58*rut+.42*tire));
          v+=weight*((-33+noise*.63)*rut+(-28+grain*24+noise*.57)*tire+
            17*Math.max(0,1-Math.abs(dx-.166)/.047));
        }
      }
      v=Math.max(77,Math.min(251,v));
      // One filtered lookup for linear albedo, surface slopes and wheel polish.
      // The height field excludes grain so individual crystals don't shimmer.
      data[k*4]=255*((v/255+.055)/1.055)**2.4;
      data[k*4+3]=255*Math.min(1,polish*(1.12+noise*.018));
    }
  }
  for(let j=0;j<n;j++){
    const prev=((j+n-1)%n)*n,next=((j+1)%n)*n;
    for(let i=0;i<n;i++){
      const k=j*n+i,l=Math.max(k-1,j*n),r=Math.min(k+1,j*n+n-1);
      const across=field[l]-field[r]+.19*(data[r*4+3]-data[l*4+3]);
      const along=field[next+i]-field[prev+i];
      data[k*4+1]=Math.min(255,Math.max(0,128+across*4));
      data[k*4+2]=Math.min(255,Math.max(0,128+along*4));
    }
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function track(T,scene,road){
  const scenery=roadside(T,scene,road)
  const mat=new T.MeshPhongMaterial({color:0xe6e9f1,map:winterMap(T),vertexColors:true,
    specular:0x444955,shininess:54});
  const surface={value:new T.Vector2()}
  const spindrift={value:new T.Vector2()}
  const headlights={value:new T.Vector3()}
  // Evaluate the silhouette on the snow mesh itself, including sloping banks.
  const posts=scene.userData.signProjections=Array.from({length:3},()=>new T.Vector4(0,0,0,0))
  mat.onBeforeCompile=shader=>{
    shader.uniforms.signPosts={value:posts}
    shader.uniforms.roadSurface=surface
    shader.uniforms.spindrift=spindrift
    shader.uniforms.meeting=headlights
    shader.vertexShader='attribute vec3 snowPack;varying vec3 deposit;varying vec2 snowXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n snowXZ=position.xz;deposit=snowPack;')
    shader.fragmentShader='varying vec3 deposit;uniform vec2 spindrift;uniform vec3 meeting;varying vec2 snowXZ;uniform vec4 signPosts[3];uniform vec2 roadSurface;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        // Move wheel tracks slightly between repetitions of the 24 m strip.
        float offset=abs(vMapUv.x-.5)*16.;
        float lane=1.-smoothstep(3.65,5.25,offset);
        vec2 st=vMapUv;
        st.x+=lane*(.011*sin(snowXZ.y*.15)+.007*sin(snowXZ.y*.39));
        vec4 packSnow=texture2D(map,st);
        float slush=roadSurface.y*lane;
        float glaze=smoothstep(.04,.95,deposit.x+.19*(packSnow.r-.61));
        float ice=max(roadSurface.x*lane,glaze*(1.-roadSurface.y));
        float drift=deposit.y*(.72+.35*packSnow.r);
        float salt=deposit.z*(.6+.4*packSnow.a);
        // Low streamers track the integral of the same wind that pushes the car.
        float veil=0.;
        if(spindrift.y>.01 && lane>0.){
          vec2 pos=vec2((snowXZ.x-spindrift.x)*.052,snowXZ.y*.15);
          float strands=texture2D(map,vec2(fract(pos.x),pos.y+.09*sin(pos.x*8.))).r;
          veil=spindrift.y*lane*smoothstep(.75,1.,strands)*(.18+.82*drift);
        }
        float ruts=packSnow.a;
        float pools=slush*(1.-smoothstep(.28,.8,packSnow.r));
        float wet=clamp(.035+.48*ruts+.84*ice+.46*pools,0.,1.)*(1.-.7*drift);
        diffuseColor.rgb*=packSnow.r*mix(vec3(1.),vec3(.35,.47,.61),ice);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.46,.39),slush*.38+pools*.62);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.7,.57,.46),salt);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.95),min(.96,drift*.86+veil*.7));
      `)
      .replace('#include <specularmap_fragment>','float specularStrength=wet;')
      .replace('#include <normal_fragment_maps>',`
        vec2 slope=(packSnow.gb-128./255.)*(.19+.13*slush-.14*ice);
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      `)
      .replace('#include <opaque_fragment>',`
      // Grazing reflections of the sky on ice and meltwater between ridges.
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=vec3(.031,.048,.083)*grazing*grazing*wet*(ice+.36*pools+.13*ruts);
      // One candidate crystal per patch, fixed in world space. A facet
      // glints only when the eye passes through its narrow reflection.
      vec2 patchUV=snowXZ*11.;
      vec2 du=dFdx(patchUV),dv=dFdy(patchUV);
      float light=max(outgoingLight.r,outgoingLight.b);
      float powder=(1.-.91*wet)*(1.-.75*ruts*lane)*(1.-.8*slush);
      float sparkle=powder*smoothstep(.018,.19,light)*(1.-smoothstep(8.,23.,vViewPosition.z));
      if(sparkle>.025){
        vec3 seed=fract(floor(patchUV).xyx*vec3(.1031,.1030,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        seed=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 delta=fract(patchUV)-(.19+.62*seed.xy);
        vec2 viewRay=normalize(vec3(cameraPosition.xz-snowXZ,1.35)).xy;
        float alignment=abs(fract(seed.z+dot(viewRay,seed.xy-.5)*3.)-.5);
        float flash=1.-smoothstep(.002,.049,alignment);
        // Invert the projected footprint. Grazing angles should still
        // give a pinprick, even on a steep face of a snowbank.
        float area=abs(du.x*dv.y-du.y*dv.x);
        vec2 pixel=vec2(dot(delta,vec2(dv.y,-dv.x)),dot(delta,vec2(-du.y,du.x)))/max(.00001,area);
        float point=(1.-smoothstep(.06,1.1,dot(pixel,pixel)))*(1.-smoothstep(.055,.34,area));
        outgoingLight+=vec3(.64,.79,1.)*min(.75,light*2.5)*point*flash*sparkle;
      }
      // Two broken streaks in the polished wheel paths. Position them on
      // the line between the actual viewer and the approaching headlamps.
      if(meeting.z>.001 && lane>.01){
        vec2 ray=meeting.xy-cameraPosition.xz;
        float range=max(1.,length(ray));
        vec2 direction=ray/range;
        vec2 point=snowXZ-cameraPosition.xz;
        float t=dot(point,direction)/range;
        float across=dot(point,vec2(-direction.y,direction.x));
        float dx=abs(across+.18*(packSnow.g-.5))-.62*t;
        float gleam=exp(-dx*dx/(.018+.12*t*t));
        float span=smoothstep(.15,.55,t)*(1.-smoothstep(.72,1.,t));
        outgoingLight+=vec3(.62,.67,.76)*wet*wet*gleam*span*meeting.z
          *(.22+.78*packSnow.r)*(.24+.76*ice+.45*pools);
      }
      for(int i=0;i<3;i++){
        vec4 post=signPosts[i];
        vec2 delta=snowXZ-post.xy;
        if(abs(delta.x)>8. || abs(delta.y)>8.)continue;
        float len=length(post.zw);
        if(len<.02)continue;
        vec2 axis=post.zw/len;
        float along=dot(delta,axis);
        float across=abs(dot(delta,vec2(axis.y,-axis.x)));
        float shaft=(1.-smoothstep(.025,.12,across))*smoothstep(-.05,.03,along)*(1.-smoothstep(.8*len,len,along));
        float plate=1.-smoothstep(.27,.58,length(vec2(across,(along-len)*.84)));
        outgoingLight*=1.-.45*max(shaft,plate)*smoothstep(0.,1.4,len);
      }
      #include <opaque_fragment>`)
  }
  const half=[.5,1,1.25,1.5,1.7,1.9,2.1,2.3,2.5,2.75,3,3.2,3.4,3.6,3.8,4,4.2,4.5,5,5.5,5.8,6,6.21,6.44,6.72,7.07,7.45,7.9,8.5,9.3,11,14,19,29,60,95,130];
  const xs=[...half.map(x=>-x).reverse(),0,...half];
  const cols=xs.length,rows=65,length=32;
  const index=[];
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
    const p=r*cols+c;
    index.push(p,p+1,p+cols,p+1,p+1+cols,p+cols);
  }
  const slots=Array.from({length:11},()=>{
    const geo=new T.BufferGeometry();
    for(const key of ['position','color','uv','snowPack']){
      const stride=key==='uv'?2:3;
      geo.setAttribute(key,new T.BufferAttribute(new Float32Array(rows*cols*stride),stride));
    }
    geo.setIndex(index);
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);
    return {geo};
  });
  function fill(slot,k,banks){
    const geo=slot.geo,{position,color,uv,snowPack}=geo.attributes;
    const point={};
    for(let r=0;r<rows;r++){
      const d=k*length+r*.5,center=road(d);
      const row=strip(d),service=row.side,height=elevation(d)
      for(let c=0;c<cols;c++){
        const x=xs[c],a=Math.abs(x),p=r*cols+c;
        const shape=a<5.5?sample(row,x,point):null;
        let y=ground(d,x,service)+(shape?.height??0);
        const cut=a>=5.5&&a<7.9?banks.depth(d,x):0
        if(cut)y=banks.deform(x,y,cut)
        snowPack.setXYZ(p,shape?.ice??0,shape?.ridge??0,shape?.dirt??0);
        let shade=1;
        if(!service&&a>3.65&&a<=5.5)shade+=(a-3.65)/1.85*.14
        if(a>5.5&&Math.sign(x)!==service){
          const t=d+Math.sign(x)*17;
          const edge=Math.min(1,(a-5.5)/.83);
          shade=1-edge*(.025+.085*Math.sin(t*.72+x*2)+.05*Math.cos(t*2.5-x*4)+.27*Math.min(1,Math.max(0,(a-7)/3)));
        }
        if(y<-.2)shade*=Math.max(.5,1+y*.11)
        position.setXYZ(p,center+x,height+y,-d);
        color.setXYZ(p,shade*(1-.15*cut),shade*(1-.09*cut),shade);
        uv.setXY(p,.5+Math.sign(x)*Math.min(a,7.98)/16,d/24);
      }
    }
    position.needsUpdate=color.needsUpdate=uv.needsUpdate=snowPack.needsUpdate=true;
    geo.computeVertexNormals();
    slot.k=k;
  }
  let prev;
  return (s,cover,banks)=>{
    const lamp=s.oncoming
    const facing=lamp&&lamp.position.z < -s.d ? lamp.intensity/48 : 0
    if(facing)headlights.value.set(lamp.position.x,lamp.position.z,facing)
    else headlights.value.z=0
    spindrift.value.set(s.windTravel??0,s.spindrift??0)
    surface.value.set(cover==='ice'?1:0,cover==='slush'?1:0)
    scenery(s.d,s)
    const start=Math.floor((s.d-42)/length);
    if(start===prev&&!banks.dirty.size)return;
    for(let k=start;k<start+slots.length;k++){
      const slot=slots[(k%slots.length+slots.length)%slots.length];
      if(slot.k!==k||banks.dirty.has(k))fill(slot,k,banks);
    }
    banks.dirty.clear()
    prev=start;
  };
}
