import {GLTFLoader} from './GLTFLoader.js'

// The road streams indefinitely. Only the nearby stretch has live scenery.
const period=12000
const stations=[[84,-1],[4150,1],[8750,-1]]
export function serviceSide(d){
  const local=(d%period+period)%period
  for(const [at,side] of stations)if(Math.abs(at-local)<31)return side
  return 0
}

// Height of the snowbank at an offset from the centre of the road.
export function ground(d,x){
  const a=Math.abs(x)
  if(a<=5.5||Math.sign(x)===serviceSide(d))return 0
  const t=d+Math.sign(x)*17;
  const crest=6.9+.18*Math.sin(t*.73)+.11*Math.sin(t*1.55);
  const height=.78+.23*Math.sin(t*.32)+.14*Math.sin(t*1.07)+.08*Math.sin(t*2.7+x*3);
  const edge=Math.min(1,(a-5.5)/.83);
  const flank=(a-crest)/(a<crest?.72:1.04);
  const ridge=Math.exp(-flank*flank);
  return edge*(ridge*height+.055*Math.sin(t*1.3+x*2)+.04*Math.sin(t*2.7-x*4)+.04);
}

function roadside(T,scene,road){
  const loader=new GLTFLoader()
  const signs=[]
  let station, previous
  const nearby=new T.Group()
  scene.add(nearby)
  const load=(name,ready)=>loader.load('./'+name+'.glb',({scene:asset})=>{
    asset.updateMatrixWorld(true)
    ready(asset)
    previous=undefined
  },undefined,()=>{ /* Older servers may not serve the optional scenery. */ })
  load('psx_road_signs',asset=>{
    const groups=asset.getObjectByName('RootNode').children
    for(const group of groups){
      const sign=new T.Group()
      const origin=new T.Box3().setFromObject(group).getCenter(new T.Vector3())
      group.traverse(mesh=>{
        if(!mesh.isMesh)return
        const part=mesh.clone()
        part.applyMatrix4(mesh.parent.matrixWorld)
        part.position.x-=origin.x
        part.material=new T.MeshLambertMaterial({map:mesh.material.map,side:T.DoubleSide,
          emissiveMap:mesh.material.map,emissive:0xffffff,
          emissiveIntensity:mesh.material.name==='Material'||mesh.material.name==='Material.002' ? .08 : .6})
        sign.add(part)
      })
      sign.scale.setScalar(.78)
      signs.push(sign)
    }
  })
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
    station.scale.setScalar(.65)
  })
  const heading=d=>Math.atan((road(d-3)-road(d+3))/6)
  function put(template,d,offset,yaw){
    if(!template)return
    const object=template.clone()
    object.position.set(road(d)+offset,0,-d)
    object.rotation.y=yaw
    nearby.add(object)
  }
  return d=>{
    const chunk=Math.floor(d/48)
    if(chunk===previous)return
    previous=chunk
    nearby.clear()
    const from=chunk*48-95,to=chunk*48+260
    for(let k=Math.floor(from/period);k<=Math.floor(to/period);k++){
      for(const [at,side] of stations){
        const center=at+k*period
        if(center<from||center>to)continue
        put(station,center,side*19,heading(center)+(side===1?Math.PI:0))
        put(signs[1],center-32,side*6.35,heading(center-32)+(side===1?0:Math.PI))
        put(signs[0],center+11,side*8.15,heading(center)+side*Math.PI/2)
      }
    }
    for(let k=Math.ceil((from-35)/180);k<=(to-35)/180;k++){
      const at=k*180+35
      if(serviceSide(at))continue
      const side=k%2===0?1:-1
      put(signs[k%3===0?2:1],at,side*6.2,heading(at)+(side===1?0:Math.PI))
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
      let v=237+noise*.62+grain*21;
      if(Math.abs(x)<6){
        const edge=Math.min(1,(6-Math.abs(x))*1.45);
        v+=edge*(noise*.46-15+grain*15);
        for(const [axis,weight] of tracks){
          const dx=Math.abs(x-axis+noise*.002+grain*.021);
          if(dx>.55)continue;
          const rut=Math.max(0,1-dx/.49),tire=Math.max(0,1-Math.max(0,dx-.074)/.068);
          v+=weight*((-33+noise*.63)*rut+(-28+grain*24+noise*.57)*tire+
            17*Math.max(0,1-Math.abs(dx-.166)/.047));
        }
      }
      v=Math.max(77,Math.min(251,v));
      data[k*4]=v;data[k*4+1]=v+1;data[k*4+2]=v+4;data[k*4+3]=255;
    }
  }
  const map=new T.DataTexture(data,n,n);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function track(T,scene,road){
  const scenery=roadside(T,scene,road)
  const mat=new T.MeshLambertMaterial({color:0xdedbeb,map:winterMap(T),vertexColors:true});
  const half=[.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,5.8,6,6.21,6.44,6.72,7.07,7.45,7.9,8.5,9.3,11,14,19,29,60,130];
  const xs=[...half.map(x=>-x).reverse(),0,...half];
  const cols=xs.length,rows=65,length=32;
  const index=[];
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
    const p=r*cols+c;
    index.push(p,p+1,p+cols,p+1,p+1+cols,p+cols);
  }
  const slots=Array.from({length:11},()=>{
    const geo=new T.BufferGeometry();
    for(const key of ['position','color','uv']){
      const stride=key==='uv'?2:3;
      geo.setAttribute(key,new T.BufferAttribute(new Float32Array(rows*cols*stride),stride));
    }
    geo.setIndex(index);
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh);
    return {geo};
  });
  function fill(slot,k){
    const geo=slot.geo,{position,color,uv}=geo.attributes;
    for(let r=0;r<rows;r++){
      const d=k*length+r*.5,center=road(d);
      const service=serviceSide(d)
      for(let c=0;c<cols;c++){
        const x=xs[c],a=Math.abs(x),p=r*cols+c;
        const y=ground(d,x);
        let shade=1;
        if(a>5.5&&Math.sign(x)!==service){
          const t=d+Math.sign(x)*17;
          const edge=Math.min(1,(a-5.5)/.83);
          shade=1-edge*(.025+.085*Math.sin(t*.72+x*2)+.05*Math.cos(t*2.5-x*4)+.27*Math.min(1,Math.max(0,(a-7)/3)));
        }
        position.setXYZ(p,center+x,y,-d);
        color.setXYZ(p,shade,shade,shade);
        uv.setXY(p,.5+Math.sign(x)*Math.min(a,7.98)/16,d/24);
      }
    }
    position.needsUpdate=color.needsUpdate=uv.needsUpdate=true;
    geo.computeVertexNormals();
    slot.k=k;
  }
  let prev;
  return s=>{
    scenery(s.d)
    const start=Math.floor((s.d-42)/length);
    if(start===prev)return;
    for(let k=start;k<start+slots.length;k++){
      const slot=slots[(k%slots.length+slots.length)%slots.length];
      if(slot.k!==k)fill(slot,k);
    }
    prev=start;
  };
}
