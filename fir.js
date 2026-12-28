// A felled fir tied to a car roof, butt forward. The origin is the middle of
// the roof's front edge, the tip points backwards along -Z.
const long=2.45,axis=.27;

export function roofTree(T){
  const root=new T.Group();
  const rand=(a=0,b=1)=>a+(b-a)*Math.random();
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');g.lineCap='round';
  function line(x,y,u,v,size,color){
    g.strokeStyle=color;g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  // One bough: twigs with needles, some of them snowed over.
  line(64,128,64,10,4,'#4b3828');
  for(let n=0;n<9;n++)for(const side of [-1,1]){
    const y=118-n*12,reach=side*(48-n*4.4),up=20+n;
    line(64,y,64+reach,y-up,2,'#443626');
    for(let k=0;k<17;k++){
      const t=k/16,x=64+reach*t,h=y-up*t;
      for(const d of [-1,1])
        line(x,h,x+side*rand(2,8),h+d*rand(4,10)-3,rand(1.6,3),['#1d3325','#28462f','#35573a','#456a45'][Math.floor(rand(0,4))]);
    }
    if(Math.random()<.45)line(64+reach*.35,y-up*.35-2,64+reach*.85,y-up*.85-2,rand(3,6),'#d3dce2');
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;

  const position=[],normal=[],uv=[],index=[];
  function bough(z,angle,reach,width,twist){
    const cos=Math.cos(angle),sin=Math.sin(angle);
    // The ropes fold the boughs back towards the tip.
    const tip=[cos*reach,sin*reach,-reach*1.05];
    const across=[-sin*Math.cos(twist),cos*Math.cos(twist),Math.sin(twist)];
    const first=position.length/3;
    for(const [along,side] of [[0,-1],[0,1],[1,-1],[1,1]]){
      const [x,y,w]=tip.map((v,k)=>v*along+across[k]*side*width);
      position.push(x,Math.max(.015+.05*Math.random(),axis+y*.86),z+w);
      normal.push(cos*.6,.5+sin*.6,-.25);
      uv.push(side*.5+.5,along);
    }
    index.push(first,first+1,first+2,first+1,first+3,first+2);
  }
  for(let n=0;n<19;n++){
    const t=n/18,reach=.07+.44*(1-t)**.75;
    for(let k=0;k<9;k++){
      const angle=(k+n*.4+rand(-.2,.2))/9*Math.PI*2;
      bough(-.2-t*(long-.3),angle,reach*rand(.8,1.12),reach*.4+.04,rand(-.5,.5));
      if(k%2)bough(-.2-t*(long-.3),angle,reach*rand(.7,1),reach*.36+.04,Math.PI/2);
    }
  }
  const boughs=new T.BufferGeometry();
  boughs.setAttribute('position',new T.Float32BufferAttribute(position,3));
  boughs.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  boughs.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  boughs.setIndex(index);
  root.add(new T.Mesh(boughs,new T.MeshLambertMaterial({map,alphaTest:.4,side:T.DoubleSide})));

  const add=(geo,color)=>{const m=new T.Mesh(geo,new T.MeshLambertMaterial({color}));root.add(m);return m};
  add(new T.CylinderGeometry(.012,.055,long,9).rotateX(-Math.PI/2).translate(0,axis,-long/2+.12),0x5b4532);
  add(new T.CircleGeometry(.054,14).translate(0,axis,.122),0xd0a873);
  const ropes=root.userData.ropes=[];
  for(const [z,bulk] of [[-.7,.39],[-1.3,.31]]){
    const over=[[-.66,-.03],[-bulk,axis*.9],[-bulk*.6,axis+bulk*.62],[0,axis+bulk*.86],[bulk*.6,axis+bulk*.62],[bulk,axis*.9],[.66,-.03]];
    const curve=new T.CatmullRomCurve3(over.map(([x,y])=>new T.Vector3(x,y,z)));
    ropes.push(add(new T.TubeGeometry(curve,28,.011,5),0xd8842a));
  }
  // A red rag marks the overhanging tip.
  const rag=add(new T.PlaneGeometry(.17,.26).rotateY(Math.PI),0xc81d14);
  rag.material.side=T.DoubleSide;rag.position.set(.02,axis-.12,-long+.06);
  return root;
}
