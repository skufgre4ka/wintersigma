import {elevation,grade} from './terrain.js'
// Fillet the edge loops of a box while preserving planar panels.
export function rounded(T,w,h,d,r){
  const geo=new T.BoxGeometry(w,h,d,5,5,5),p=geo.attributes.position,n=geo.attributes.normal;
  const extent=new T.Vector3(w/2,h/2,d/2),normal=new T.Vector3(),v=new T.Vector3();
  r=Math.min(w*.49,h*.49,d*.49,r);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    normal.copy(v).divide(extent);
    for(const axis of ['x','y','z']){
      const k=Math.sign(normal[axis]);
      normal[axis]=k*Math.max(0,Math.abs(normal[axis])-.2);
      v[axis]=k*(extent[axis]-r);
    }
    normal.normalize();v.addScaledVector(normal,r);
    p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return geo;
}

// A continuous series of rounded panel sections, including the shoulder,
// beltline, tumblehome of the windows, and rolled roof edge.
export function coachwork(T,rows){
  const vertices=[],faces=[],N=28;
  rows.forEach(([y,w,f,b,r],i)=>{
    for(let corner=0;corner<4;corner++){
      const cx=(corner===0||corner===3?1:-1)*(w-r),cz=corner<2?b-r:f+r;
      for(let j=0;j<=6;j++){
        const a=(corner+j/6)*Math.PI/2;
        vertices.push(cx+r*Math.cos(a),y,cz+r*Math.sin(a));
      }
    }
    if(i)for(let j=0;j<N;j++){
      const a=i*N+j,b=i*N+(j+1)%N;
      faces.push(a,b,b-N,a,b-N,a-N);
    }
  });
  const i=(rows.length-1)*N;
  for(let n=1;n<N-1;n++)faces.push(i,i+n+1,i+n);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(faces);geo.computeVertexNormals();return geo;
}
let environment;
export function winterSky(T){
  if(environment)return environment;
  const faces=[];
  for(let f=0;f<6;f++){
    const c=document.createElement('canvas');c.width=c.height=256;
    const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,256);
    v.addColorStop(0,'#2b2e3e');v.addColorStop(.38,'#9b8b7b');v.addColorStop(.52,'#202027');v.addColorStop(.53,'#e1d3bc');v.addColorStop(.7,'#887766');v.addColorStop(1,'#433c39');
    g.fillStyle=f===2?'#2b2e3e':f===3?'#433c39':v;g.fillRect(0,0,256,256);
    if(f!==2&&f!==3){
      for(let j=0;j<90;j++){
        const x=Math.random()*256,h=18+100*Math.random(),y=132-h;
        g.fillStyle=j%3?'#14151a':'#242127';g.fillRect(x,y,1,132-y);
        for(let l=0;l<25;l++){
          const a=Math.random(),w=a*h*.22;
          g.beginPath();g.moveTo(x,y+a*h-10);g.lineTo(x-w,y+a*h);g.lineTo(x+w,y+a*h);g.fill();
        }
      }
      for(const x of [22,132,227]){
        const glow=g.createRadialGradient(x,78,0,x,78,48);
        glow.addColorStop(0,'#fff6dc');glow.addColorStop(.24,'#efaa5999');glow.addColorStop(1,'#d5803100');
        g.fillStyle=glow;g.fillRect(x-48,30,96,96);
      }
    }
    faces.push(c);
  }
  environment=new T.CubeTexture(faces);environment.colorSpace=T.SRGBColorSpace;environment.needsUpdate=true;
  return environment;
}

// Object-space wheel wells follow the axle dimensions even when the car rotates.
export function fenders(T,base,axle,radius){
  const mat=base.clone();
  mat.customProgramCacheKey=()=> 'fenders-'+axle+'-'+radius;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 panelPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panelPosition=position;');
    shader.fragmentShader='varying vec3 panelPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec2 well=vec2(abs(panelPosition.z)-'+axle.toFixed(4)+',max(0.,panelPosition.y-'+radius.toFixed(4)+'));',
      'float dist=length(well)-'+(radius+.044).toFixed(4)+';',
      'if(dist<0. && abs(panelPosition.x)>.48)discard;',
      'float grit=fract(sin(dot(floor(panelPosition.zy*350.),vec2(23.41,51.47)))*1733.1);',
      'float low=1.-smoothstep(.26,.65,panelPosition.y);',
      'diffuseColor.rgb*=1.-low*(.48+.38*grit);',
      'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.234,.21),low*.6*step(.91,grit));',
      'diffuseColor.rgb*=.62+.38*smoothstep(0.,.067,abs(dist));'
    ].join('\n'));
  };
  return mat;
}
let tireSurface;
export function wheels(T,root,half,axle,radius,style,travel){
  const pivots=[];
  function tex(width,height,paint){
    const c=document.createElement('canvas');c.width=width;c.height=height;
    paint(c.getContext('2d'));
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  if(!tireSurface)tireSurface=tex(1024,256,g=>{
    g.fillStyle='#232223';g.fillRect(0,0,1024,256);
    for(const dy of [22,52,62,81,126,169,194,204,234]){
      g.fillStyle='#111013';g.fillRect(0,dy,1024,4);
      g.fillStyle='#454341';g.fillRect(0,dy+4,1024,2);
    }
    for(let i=-1;i<65;i++)for(const side of [-1,1]){
      g.save();g.translate(i*16,128);g.scale(1,side);
      for(const [y,b] of [[4,15],[29,10],[50,3]]){
        g.fillStyle=i%6===0?'#6f6b68':'#494744';
        g.beginPath();g.moveTo(0,y);g.lineTo(12,y);g.lineTo(12+b,y+18);g.lineTo(b,y+18);g.fill();
        g.strokeStyle='#151415';g.beginPath();g.moveTo(4,y);g.lineTo(5+b,y+18);g.stroke();
      }
      g.restore();
    }
    g.fillStyle='#77726b';g.font='bold 14px sans-serif';g.fillText('WINTER     175/70 R13',120,46);g.fillText('M + S',727,46);
    for(let j=0;j<8000;j++){g.fillStyle='rgba(236,232,223,'+Math.random()*.32+')';g.fillRect(Math.random()*1024,57+139*Math.random(),3,2)}
  });
  const tireMat=new T.MeshPhongMaterial({map:tireSurface,emissiveMap:tireSurface,emissive:0x525252,shininess:8,specular:0x141414});
  const rimMap=tex(256,256,g=>{
    g.translate(128,128);
    const metal=g.createRadialGradient(0,0,8,0,0,128);
    for(const [t,col] of [[0,'#90887e'],[.24,'#383532'],[.32,'#d9d4c9'],[.47,'#777471'],[.76,'#b1b1b0'],[.849,'#4b4945'],[.91,'#b7b7b7'],[.96,'#eff0ef'],[1,'#494744']])metal.addColorStop(t,col);
    g.fillStyle=metal;g.fillRect(-128,-128,256,256);
    function disk(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
    const num=[12,8,5,6,9][style];
    for(let j=0;j<num;j++){
      g.rotate(2*Math.PI/num);g.fillStyle='#141518';g.beginPath();
      g.ellipse(0,79,style===2?29:15,style===2?28:18,style===1?.36:0,0,Math.PI*2);g.fill();
      g.strokeStyle='#555454';g.lineWidth=3;g.stroke();
    }
    const lugs=style>=2?5:4;
    for(let j=0;j<lugs;j++){g.rotate(2*Math.PI/lugs);disk(0,31,9,'#171819');disk(1,32,5,'#c7c4c0')}
    disk(0,0,22,'#686461');disk(0,0,15,'#bbb8ad');disk(0,112,5,'#191818');
  });
  const rimMat=new T.MeshPhongMaterial({map:rimMap,emissiveMap:rimMap,emissive:0x535353,shininess:64,specular:0x939495});
  // Revolved, UV-mapped tyre and pressed steel rim with recessed centre.
  function lathe(profile,material,rim){
    const verts=[],uv=[],faces=[],N=48;
    profile.forEach(([x,r,t],j)=>{
      for(let i=0;i<=N;i++){
        const a=i*Math.PI*2/N,co=Math.cos(a),si=Math.sin(a);
        verts.push(x*radius,r*co*radius,r*si*radius);
        if(rim)uv.push(.5+.5*si*r/.605,.5+.5*co*r/.605);
        else uv.push(i/N,t);
        const k=j*(N+1)+i;
        if(i&&j)faces.push(k-N-2,k-N-1,k,k-N-2,k,k-1);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(faces);geo.computeVertexNormals();return new T.Mesh(geo,material);
  }
  const tire=lathe([[-.26,.55,0],[-.315,.73,.11],[-.305,.9,.2],[-.253,.984,.28],[-.17,1,.33],[.17,1,.67],[.253,.984,.72],[.305,.9,.8],[.315,.73,.89],[.26,.55,1]],tireMat,false);
  const rim=lathe([[.224,.605],[.306,.591],[.312,.552],[.262,.51],[.23,.426],[.284,.25],[.286,.19],[.24,.15],[.26,.108],[.316,.088],[.316,0]],rimMat,true);
  const archMat=new T.MeshLambertMaterial({color:0x211e1d});
  const archGeo=new T.TorusGeometry(radius+.044,.015,7,28,Math.PI+.36).rotateZ(-.18).rotateY(Math.PI/2);
  const innerGeo=new T.CylinderGeometry(radius+.043,radius+.043,.157,28).rotateZ(Math.PI/2);
  for(const sign of [-1,1])for(const end of [-1,1]){
    const steer=new T.Group(),spin=new T.Group(),face=new T.Group();
    steer.name=end===travel?'front-knuckle':'rear-knuckle';spin.name='rolling-wheel';
    steer.position.set(sign*(half-radius*.276),radius,axle*end);
    root.add(steer);steer.add(spin);spin.add(face);
    face.rotation.y=sign<0?Math.PI:0;face.add(tire.clone(),rim.clone());
    pivots.push({steer,spin,front:end===travel});
    const edge=new T.Mesh(archGeo,archMat);edge.position.set(sign*(half-.002),radius,axle*end);root.add(edge);
    const inner=new T.Mesh(innerGeo,archMat);inner.position.set(sign*(half-.305),radius,axle*end);root.add(inner);
  }
  return (distance,steering=0,lock=false,extra=0)=>{
    for(const {steer,spin,front} of pivots){
      if(front)steer.rotation.y=travel*steering*.49;
      if(front||!lock)spin.rotation.x=(spin.rotation.x+travel*(distance+(front?0:extra))/radius)%(Math.PI*2);
    }
  };
}
export function car(T, scene){
  const root=new T.Group();
  scene.add(root);
  const body=new T.Group();
  root.add(body);
  function paint(color,emissive=0){return new T.MeshLambertMaterial({color,emissive,side:T.DoubleSide})}
  function gloss(color,emissive,reflectivity,shininess,specular){
    return new T.MeshPhongMaterial({color,emissive,envMap:winterSky(T),reflectivity,combine:T.MixOperation,shininess,specular});
  }
  const enamel=gloss(0xb9c0c6,0x28292b,.18,60,0x5d5e60),rubber=paint(0x171719),
    steel=gloss(0x9b9b9b,0x303030,.58,84,0xeeeeee),glass=gloss(0x11181f,0x0d0d0f,.34,90,0x878687);
  function mesh(geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);
    m.position.set(x,y,z);
    body.add(m); return m;
  }
  const cube=new T.BoxGeometry();
  function box(x,y,z,w,h,d,m){
    if(Math.min(w,h,d)>.032)return mesh(rounded(T,w,h,d,.04),m,x,y,z);
    const o=mesh(cube,m,x,y,z);o.scale.set(w,h,d);return o;
  }
  function texture(w,h,draw){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;draw(c.getContext('2d'));
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  mesh(coachwork(T,[
    [.222,.71,-1.89,1.96,.14],[.278,.771,-1.98,2.01,.106],
    [.42,.814,-2.047,2.048,.09],[.62,.825,-2.07,2.066,.085],
    [.77,.813,-2.071,2.065,.077],[.804,.805,-2.059,2.055,.084],
    [.813,.797,-2.058,2.05,.079],[.862,.787,-2.025,2.04,.09],
    [.894,.758,-1.963,1.777,.124],[.905,.663,-1.213,1.308,.159]
  ]),fenders(T,enamel,1.214,.305));
  mesh(coachwork(T,[
    [.882,.771,-1.013,1.258,.132],[.937,.761,-.965,1.197,.124],
    [1.315,.666,-.51,.844,.107],[1.405,.632,-.387,.744,.14]
  ]),glass);
  mesh(coachwork(T,[
    [1.371,.668,-.447,.806,.133],[1.397,.675,-.448,.812,.138],
    [1.419,.665,-.439,.802,.141],[1.447,.606,-.384,.737,.173],
    [1.467,.473,-.273,.649,.214],[1.472,.332,-.158,.509,.20]
  ]),enamel);
  for(const side of [-1,1]){
    box(side*.661,1.386,.18,.024,.021,1.126,steel);
    box(side*.697,.892,1.614,.009,.012,.703,rubber).rotation.x=.071;
  }
  const frost=texture(384,256,g=>{
    for(let i=0;i<16500;i++){
      const x=Math.random()*384,y=(Math.random()<.54?0:256)+(Math.random()**3)*36*(i%2?1:-1);
      g.fillStyle='rgba(222,224,226,'+Math.random()*.56+')';g.fillRect(x,y,Math.random()*5,Math.random()*3);
    }
    for(let i=0;i<680;i++){
      const x=Math.random()*384,y=Math.random()*256;
      g.fillStyle='rgba(228,230,232,'+Math.random()*.5+')';g.fillRect(x,y,Math.random()*3,Math.random()*2);
    }
  });
  const heating=texture(512,256,g=>{
    const tint=g.createLinearGradient(0,0,0,256);
    tint.addColorStop(0,'#121315');tint.addColorStop(.44,'#57504b');tint.addColorStop(.78,'#292620');tint.addColorStop(1,'#0e0d0c');
    g.fillStyle=tint;g.fillRect(0,0,512,256);
    g.fillStyle='#141218';
    g.fillRect(242,0,6,36);g.fillRect(204,32,82,17);
    g.fillRect(0,218,512,38);
    g.beginPath();g.ellipse(127,111,29,44,.12,0,Math.PI*2);g.fill();
    g.beginPath();g.ellipse(129,184,68,51,.1,0,Math.PI*2);g.fill();
    for(const x of [70,330]){g.beginPath();g.roundRect(x,141,108,124,19);g.fill()}
    for(let i=0;i<9;i++){g.fillStyle='#7c604b';g.fillRect(0,22+i*28,512,1.4)}
    for(let j=0;j<3600;j++){
      g.fillStyle='rgba(232,222,215,'+(.03+Math.random()*.32)+')';
      const x=Math.random()*512,y=256-Math.random()**3*40;
      g.fillRect(x,y,Math.random()*4,Math.random()*2.9);
    }
    g.lineWidth=11;g.strokeStyle='#100f0f';g.strokeRect(0,0,512,256);
  });
  const windowGeo=new T.PlaneGeometry(1.33,.68),pane=windowGeo.attributes.position;
  for(let i=0;i<4;i++)if(pane.getY(i)>0)pane.setX(i,pane.getX(i)*.885);
  mesh(windowGeo,new T.MeshBasicMaterial({map:heating,envMap:winterSky(T),combine:T.MixOperation,reflectivity:.28}),0,1.143,1.021).rotation.x=-.753;
  const roll=wheels(T,root,.822,1.214,.305,0,-1);
  for(const sign of [-1,1]){
    box(.821*sign,.668,0,.012,.028,3.98,rubber);
    for(const z of [-.825,.108,.83]){
      box(.823*sign,.59,z,.005,.275,.008,rubber);
      box(.817*sign,.755,z,.006,.104,.008,rubber).rotation.z=sign*.104;
    }
    box(.821*sign,.657,0,.013,.012,3.83,steel);
    box(.804*sign,.359,0,.012,.046,1.715,rubber);
    box(.757*sign,.903,.134,.023,.023,2.15,rubber);
    box(.768*sign,.91,.14,.026,.037,2.2,steel);
    box(.712*sign,1.15,.095,.044,.53,.069,rubber).rotation.z=sign*.195;
    const pillar=box(.672*sign,1.145,.952,.138,.72,.216,enamel);
    pillar.rotation.order='ZXY';pillar.rotation.z=sign*.197;pillar.rotation.x=-.739;
    const frontPillar=box(.704*sign,1.145,-.701,.082,.808,.065,enamel);
    frontPillar.rotation.order='ZXY';frontPillar.rotation.z=sign*.228;frontPillar.rotation.x=.866;
    const vent=box(.707*sign,1.163,.742,.025,.118,.158,rubber);vent.rotation.x=-.38;
    for(let j=0;j<3;j++)box(.724*sign,1.132+.03*j,.74,.011,.009,.128,steel);
    box(.705*sign,1.15,.539,.024,.516,.024,rubber).rotation.z=sign*.213;
    box(.869*sign,.987,-.725,.203,.13,.106,rubber);
    for(const z of [-.04,.762])box(.813*sign,.768,z,.023,.032,.157,steel);
  }
  // Radiator grille, bumper guards, individual headlamp lenses and bonnet seam.
  box(0,.388,-2.059,1.688,.114,.163,rubber);
  box(0,.427,-2.144,1.64,.018,.012,steel);
  box(0,.664,-2.082,.815,.327,.055,steel);
  box(0,.665,-2.112,.761,.29,.024,rubber);
  for(let n=0;n<6;n++)box(0,.55+.046*n,-2.128,.744,.009,.009,steel);
  for(const sign of [-1,1]){
    box(sign*.558,.656,-2.066,.368,.197,.075,rubber);
    box(sign*.555,.656,-2.108,.301,.157,.025,new T.MeshBasicMaterial({color:0xfff4ce}));
    box(sign*.735,.656,-2.095,.055,.16,.021,new T.MeshBasicMaterial({color:0xffa442}));
    box(sign*.795,.382,-1.991,.089,.133,.27,rubber);
    box(sign*.548,.397,-2.137,.086,.164,.081,rubber);
  }
  const rearMap=texture(1024,256,g=>{
    const coat=g.createLinearGradient(0,0,0,256);
    for(const [t,col] of [[0,'#5a5149'],[.11,'#d2c8ba'],[.35,'#9b928c'],[.6,'#837871'],[.97,'#58504c'],[1,'#191513']])coat.addColorStop(t,col);
    g.fillStyle=coat;g.fillRect(0,0,1024,256);
    g.fillStyle='#1b1715';g.fillRect(0,8,1024,5);g.fillRect(245,13,534,95);
    g.fillStyle='#736d63';g.fillRect(245,95,534,11);
    g.fillStyle='#e6e3d3';g.font='bold 30px sans-serif';g.fillText('L A D A',267,63);g.fillText('2107',676,63);
    g.fillStyle='#36302c';g.fillRect(307,104,410,111);
    g.fillStyle='#08090b';g.fillRect(332,116,360,87);
    g.fillStyle='#ad9f8c';g.fillRect(300,215,424,4);
    g.beginPath();g.arc(508,57,15,0,Math.PI*2);g.fill();
    g.fillStyle='#060506';g.fillRect(505,47,5,21);
    g.fillStyle='#d5d4cb';g.fillRect(338,122,348,75);
    g.fillStyle='#111114';g.font='bold 65px sans-serif';g.fillText('А 007 ВА',349,182,239);
    g.fillRect(597,122,3,75);g.font='bold 42px sans-serif';g.fillText('  77',603,160);
    g.font='bold 19px sans-serif';g.fillText('RUS',610,187);
    for(let i=0;i<3;i++){g.fillStyle=['#ffffff','#193898','#b42522'][i];g.fillRect(656,171+i*5,22,5)}
    for(let i=0;i<4800;i++){g.fillStyle='rgba(65,49,39,.2)';g.fillRect(Math.random()*1024,256-245*Math.random()**3,3,2)}
  });
  mesh(new T.PlaneGeometry(1.537,.36),new T.MeshBasicMaterial({map:rearMap,color:0xc2bbb1}),0,.64,2.069);
  box(0,.392,2.042,1.71,.139,.19,rubber);
  box(0,.309,1.992,1.523,.122,.123,enamel);
  box(0,.224,1.792,1.41,.083,.32,rubber);
  for(const sign of [-1,1]){
    box(sign*.705,.158,1.831,.221,.266,.086,rubber).rotation.x=-.153;
    box(sign*.808,.386,1.959,.084,.114,.346,rubber);
  }
  box(0,.436,2.139,1.702,.025,.01,steel);
  const lid=mesh(rounded(T,1.395,.044,.866,.02),enamel,0,.879,1.654);lid.rotation.x=.066;
  mesh(new T.PlaneGeometry(1.326,.81),new T.MeshLambertMaterial({map:frost,transparent:true,depthWrite:false}),0,.905,1.65).rotation.x=-Math.PI/2+.066;
  box(0,.82,2.068,1.458,.012,.025,rubber);
  box(0,.843,2.055,1.40,.017,.024,steel);
  box(0,.323,2.035,1.42,.045,.095,enamel);
  mesh(new T.CylinderGeometry(.033,.033,.31,12),rubber,-.53,.174,2.01).rotation.x=Math.PI/2;
  const glow=texture(128,128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);
    a.addColorStop(0,'white');a.addColorStop(.33,'rgba(255,255,255,.32)');a.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=a;g.fillRect(0,0,128,128);
  });
  const tailLens=texture(256,64,g=>{
    g.fillStyle='#630401';g.fillRect(0,0,256,64);
    for(const x of [61,183]){
      const light=g.createRadialGradient(x,31,2,x,31,68);
      for(const [k,col] of [[0,'#ffb180'],[.21,'#ff4a19'],[.48,'#ff1705'],[1,'#770202']])light.addColorStop(k,col);
      g.fillStyle=light;g.fillRect(x-60,1,118,62);
    }
    g.fillStyle='#ffdad334';for(let j=0;j<256;j+=4)g.fillRect(j,1,1,62);
    g.fillStyle='#34010065';for(let j=0;j<64;j+=5)g.fillRect(0,j,256,1);
    g.fillStyle='#ffb68988';g.fillRect(0,2,256,2);
  });
  const lamp=new T.MeshBasicMaterial({map:tailLens}), lens=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,color:0xff1a07,depthWrite:false});
  for(const sign of [-1,1]){
    const x=sign*.564;
    box(x,.643,2.075,.441,.204,.031,rubber);
    mesh(new T.PlaneGeometry(.402,.093),lamp,x,.602,2.106);
    box(x,.643,2.077,.444,.205,.019,steel);
    box(x,.647,2.106,.402,.007,.006,rubber);
    box(x+sign*.115,.688,2.097,.175,.064,.016,paint(0xdd6114,0x8c3203));
    box(x-sign*.099,.688,2.097,.197,.064,.016,steel);
    const flare=new T.Sprite(lens);flare.position.set(x,.607,2.14);flare.scale.set(1.5,.87,1);body.add(flare);
  }
  const shadeMap=texture(128,128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);
    a.addColorStop(0,'white');a.addColorStop(.52,'rgba(255,255,255,.92)');a.addColorStop(.72,'rgba(255,255,255,.42)');a.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=a;g.fillRect(0,0,128,128);
  });
  const shade=mesh(new T.PlaneGeometry(3.2,6.6),new T.MeshBasicMaterial({color:0x000008,map:shadeMap,transparent:true,opacity:.92,depthWrite:false}),0,.043,0);
  root.add(shade);
  shade.rotation.x=-Math.PI/2;
  const n=480,p=new Float32Array(3*n),velocity=new Float32Array(3*n),geo=new T.BufferGeometry();
  const attr=new T.BufferAttribute(p,3);geo.setAttribute('position',attr);
  attr.setUsage(T.DynamicDrawUsage);
  const spray=new T.Points(geo,new T.PointsMaterial({map:glow,size:.39,color:0xe6e1d5,depthWrite:false,transparent:true,opacity:.67}));
  scene.add(spray);spray.frustumCulled=false;p.fill(-99);
  let next=0,budget=0,frontShare=0,frontSide=1,rearSide=1,live=0;
  let replacement
  function update(s,dt,visible,brake){
    if(!replacement)roll(s.v*dt*(s.direction||1),s.steer,!!s.hand,((s.snowSpin||0)+(s.freeSpin||0))*dt*(s.direction||1));
    // Out of the scene, its hundreds of parts cost nothing per frame.
    if(root.visible!==visible||!visible===!!root.parent){
      root.visible=visible
      if(visible)scene.add(root)
      else root.removeFromParent()
    }
    spray.visible=visible;
    if(!visible){
      if(live){p.fill(-99);live=0;attr.needsUpdate=true}
      budget=frontShare=0;
      if(!root.visible)return;
    }
    root.position.set(s.x,elevation(s.d),-s.d);
    root.rotation.x=Math.atan(grade(s.d));
    root.rotation.y=-s.yaw;
    // Spray coordinates use height above the tangent at the rear wheels.
    const slope=grade(s.d)
    spray.matrixAutoUpdate=false
    spray.matrix.makeShear(0,0,0,0,0,-slope).setPosition(0,root.position.y-s.d*slope,0)
    spray.matrixWorldNeedsUpdate=true
    body.position.y=s.ride?.height??0;
    body.rotation.set(s.ride?.pitch??0,0,s.ride?.roll??0);
    if(!visible)return;
    lens.opacity=brake?1.26:.51;lamp.color.setScalar(brake?3.9:1.04);
    const direction=s.direction||1;
    const speed=Math.min(1,s.v/18),slide=Math.min(1,Math.abs(s.slip)*2.1);
    const hand=s.handPressure??Number(!!s.hand);
    const spin=Math.min(1,Math.max(0,s.wheelSpin??0));
    const rear=(54+350*slide+200*hand)*speed+160*spin;
    const front=(18+70*slide+28*Math.abs(s.steer??0))*speed;
    const total=rear+front;
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw);
    const lateral=-direction*Math.sin(s.slip)*s.v*.31;
    budget+=total*dt;
    while(budget>=1&&total>0){
      budget--;
      frontShare+=front/total;
      const isFront=frontShare>=1;
      if(isFront)frontShare--;
      const side=isFront?(frontSide*=-1):(rearSide*=-1);
      // The 2105 hubs are 1.21 m from the centre, with a 1.4 m track.
      const offset=side*((replacement?.70:.79)+Math.random()*.09);
      const axle=(isFront?-1.212:1.212)+direction*.12;
      const k=3*next;
      next=(next+1)%n;
      if(p[k+1]<=0)live++;
      p[k]=s.x+offset*cos-axle*sin;
      p[k+1]=.075;
      p[k+2]=-s.d+offset*sin+axle*cos;
      const force=isFront?slide*.35:slide+spin*.6+hand*.35;
      const rearward=direction*(.7+Math.random()*(1.35+speed*2+force*2));
      const outward=side*(.4+Math.random()*(1+force))+lateral;
      velocity[k]=outward*cos-rearward*sin;
      velocity[k+1]=.35+Math.random()*(.75+speed*.7+force*2.4);
      velocity[k+2]=outward*sin+rearward*cos;
    }
    if(!live)return;
    for(let k=0;k<p.length;k+=3)if(p[k+1]>0){
      p[k]+=velocity[k]*dt;velocity[k+1]-=10*dt;p[k+1]+=velocity[k+1]*dt;p[k+2]+=velocity[k+2]*dt;
      if(p[k+1]<=0){p[k+1]=-99;live--}
    }
    attr.needsUpdate=true;
  }
  update.replace=model=>{
    replacement=model
    for(const child of root.children)child.visible=child===body||child===shade
    body.clear()
    body.add(model)
  }
  return update
}

