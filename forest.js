import {serviceSide,stopSide} from './track.js?v=3'
// A fixed seed keeps the forest in place when road segments are recycled.
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function spruce(kind){
  const c=document.createElement('canvas');
  c.width=448;c.height=1024;
  const g=c.getContext('2d'), r=random(3719+kind*3457);
  const pine=kind===3, bare=kind===2;
  const lean=(r()-.5)*35;
  const axis=y=>224+lean*(1-y/1024);
  function stroke(x,y,u,v,size,color){
    g.beginPath();g.strokeStyle=color;g.lineWidth=size;g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  g.lineCap='round';
  const base=pine?14:10;
  for(let n=0;n<6;n++){
    stroke(axis(52)-n*.4,52,224-n*base/6,1024,base*(2-n*.29),
      ['#191410','#32251d','#493b2e','#5c4936','#6d5440','#846448'][n]);
  }
  stroke(axis(5),5,axis(67),67,3,"#3d3729");
  for(let j=0;j<620;j++){
    const y=51+970*r(),x=axis(y)+(2*r()-1)*base*.92;
    stroke(x,y,x+r()*2-1,y+r()*15,1+r()*3,r()<.5?'#23181182':'#9685705f');
  }
  function bough(y,reach,shade){
    const x=axis(y),f=Math.abs(reach),sign=Math.sign(reach);
    const depth=12+r()*32+f*.23;
    const curve=t=>y+depth*(1.9*t-.96*t*t)-t*t*t*(5+r()*2);
    const twig=bare && y>445 || pine && y>385;
    const size=twig?6:(9+f*.108+r()*8)*Math.min(1,y/58);
    const snow=(!bare && !pine?.89:.55)*(.34+r()*.73);
    const shades=['#141c19','#1f2c27','#314037','#465342'];
    let px=x, py=y;
    for(let i=1;i<=9;i++){
      const t=i/9,nx=x+t*reach,ny=curve(t);
      stroke(px,py,nx,ny,1+(1-t)*5,'#43362b');
      if(twig){
        if(r()<.4)stroke(px,py,px+r()*17*sign,py+r()*18-8,1.3,'#493827');
        if(r()<.65)stroke(px,py-2,nx,ny-2,1.2+r()*2,'#9b9e9c');
      }
      px=nx;py=ny;
    }
    if(twig)return;
    const steps=5+Math.floor(f/7);
    for(let i=0;i<steps;i++){
      const t=i/steps,u=x+t*reach,v=curve(t);
      const width=size*(1-.63*t)*(.68+r()*.56);
      const tx=u+sign*width*(.58+r()),ty=v+width*(.55+r())-8*t;
      stroke(u,v,tx,ty,width*.48,shades[shade]);
      for(let j=0;j<9;j++){
        const w=r(),a=u+(tx-u)*w,b=v+(ty-v)*w;
        stroke(a,b,a+(r()-.28)*width*sign,b+(r()-.08)*width*.9,1+r()*2.2,shades[r()<.7?shade:Math.min(3,shade+1)]);
      }
    }
    // Uneven snow shelves follow each branch and break into ice crumbs.
    for(let j=0;j<steps;j++){
      if(r()>snow)continue;
      const t=j/steps,u=x+t*reach,v=curve(t)+size*(r()*.22-.1);
      const radius=size*(1-.6*t)*(.13+r()*.24);
      const color=shade===0?'#88969e':shade===1?'#b8c5ce':'#e5e9e9';
      stroke(u,v+2,u+radius*sign*2,v+radius*.67,radius*1.6,'#616d76');
      stroke(u,v,u+radius*sign*2,v+radius*.36,radius*1.39,color);
      for(let q=0;q<5;q++){
        const a=u+sign*radius*r()*3,b=v+(r()-.38)*radius*2;
        stroke(a,b,a+sign*2,b+1,1+r()*radius*.75,color);
      }
    }
  }
  const end=pine?835:bare?933:kind?906:1004;
  for(let y=18;y<end;y+=16+r()*18){
    const f=Math.min(1,(y+35)/(pine?363:bare?534:928));
    const radius=(18+f*148)*Math.min(1,y/69);
    for(const dir of [-1,1]){
      const trunk=(pine&&y>385)||(bare&&y>445);
      bough(y+r()*15,dir*radius*(.54+r()*.51)*(trunk?.1+.47*r():1),0);
      if(!trunk)bough(y+r()*35,dir*radius*(.15+r()*.8),r()<.4?2:1);
    }
    if(y<410||(!pine&&!bare))bough(y+8,(r()-.5)*radius,2);
  }
  return c;
}
export function forest(T,scene,road){
  const rows=66, layers=5, spacing=4.2;
  const plane=new T.PlaneGeometry(1,1);
  const batches=Array.from({length:4},(_,kind)=>{
    const map=new T.CanvasTexture(spruce(kind));
    map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.InstancedMesh(plane,new T.MeshLambertMaterial({map,alphaTest:.32}),rows*layers*2);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return {mesh,trees:[]};
  });
  const matrix=new T.Matrix4(),color=new T.Color();
  let start=NaN,lastTime=0,wind=0;
  return s=>{
    const time=s.time||0;
    const dt=Math.max(0,Math.min(.1,time-lastTime));
    lastTime=time;
    wind+=((s.wind||0)-wind)*(-Math.expm1(-dt*2.7));
    const first=Math.floor(s.d/spacing)-9;
    if(start!==first){
      start=first;
      for(const b of batches)b.trees.length=0;
      for(let j=first;j<first+rows;j++){
        const r=random(Math.imul(j+413,203573179));
        for(const side of [-1,1])for(let n=0;n<layers;n++){
          const d=(j+r())*spacing,x=road(d)+side*(9+n*4.6+r()*3.2);
          const kind=Math.floor(r()*4);
          const b=batches[kind];
          const h=n===0&&kind<2?5+9*r():11+11*r();
          const w=h*(.34+.16*r());
          if((serviceSide(d)||stopSide(d))===side)continue
          b.mesh.setColorAt(b.trees.length,color.setScalar((.54+.46*r())*(1-.11*n)));
          b.trees.push({x,d,w,h,phase:d*.23+x*.41,freq:1.1+9/h});
        }
      }
      for(const b of batches){
        b.mesh.count=b.trees.length;
        b.mesh.instanceColor.needsUpdate=true;
      }
    }
    for(const {mesh,trees} of batches){
      for(let j=0;j<trees.length;j++){
        const {x,d,h,w,phase,freq}=trees[j];
        const dx=s.x-x,dz=d-s.d,inv=1/Math.sqrt(dx*dx+dz*dz+.0001);
        const u=dx*inv,v=dz*inv;
        // Shear the vertical axis and shift its midpoint to anchor the roots.
        const bend=wind*h*(.031+.019*Math.sin(time*freq+phase)+.008*Math.sin(time*2.7-d*.16));
        matrix.set(v*w,bend,u,x+bend*.5, 0,h,0,h*.5-.2, -u*w,0,v,-d, 0,0,0,1);
        mesh.setMatrixAt(j,matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

