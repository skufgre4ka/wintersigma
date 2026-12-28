// Collisions of cars seen from above: rotated boxes with mass and spin.
// x is across the world, d along it. A heading of 0 looks along +d and grows
// to the right, so forward is (sin, cos) and right is (cos, -sin).
export const inertia=1.7 // of a unit mass, m²

// Overlap of two bodies {x,d,yaw,half,long}: the normal points from a to b.
export function touch(a,b){
  const dx=b.x-a.x,dd=b.d-a.d
  if(dx*dx+dd*dd>(Math.hypot(a.half,a.long)+Math.hypot(b.half,b.long))**2)return null
  const axes=[a,b].map(o=>{const s=Math.sin(o.yaw),c=Math.cos(o.yaw);return {fx:s,fd:c,rx:c,rd:-s}})
  let depth=Infinity,nx=0,nd=0
  for(const o of axes)for(const [x,d] of [[o.fx,o.fd],[o.rx,o.rd]]){
    let reach=0
    for(const [k,body] of [a,b].entries()){
      const u=axes[k]
      reach+=body.long*Math.abs(u.fx*x+u.fd*d)+body.half*Math.abs(u.rx*x+u.rd*d)
    }
    const apart=dx*x+dd*d,over=reach-Math.abs(apart)
    if(over<=0)return null
    if(over<depth){
      const side=apart<0?-1:1
      depth=over;nx=x*side;nd=d*side
    }
  }
  // The middle of the corners that are inside the other body.
  let px=0,pd=0,n=0
  for(const [body,u,other,v] of [[a,axes[0],b,axes[1]],[b,axes[1],a,axes[0]]])
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=body.x+u.fx*body.long*i+u.rx*body.half*j,d=body.d+u.fd*body.long*i+u.rd*body.half*j
      const ox=x-other.x,od=d-other.d
      if(Math.abs(ox*v.fx+od*v.fd)<=other.long+.02&&Math.abs(ox*v.rx+od*v.rd)<=other.half+.02){px+=x;pd+=d;n++}
    }
  return {depth,nx,nd,x:n?px/n:(a.x+b.x)/2,d:n?pd/n:(a.d+b.d)/2}
}

// Exchange momentum at the contact and move the bodies apart. Bent metal
// swallows most of the blow. Returns how hard it was, or null while parting.
export function strike(a,b,hit){
  const {nx,nd,depth}=hit,wa=1/a.mass,wb=1/b.mass
  const share=(depth+.01)/(wa+wb)
  a.x-=nx*share*wa;a.d-=nd*share*wa;b.x+=nx*share*wb;b.d+=nd*share*wb
  const ax=hit.x-a.x,ad=hit.d-a.d,bx=hit.x-b.x,bd=hit.d-b.d
  const vx=b.vx+b.spin*bd-a.vx-a.spin*ad,vd=b.vd-b.spin*bx-a.vd+a.spin*ax
  let closing=-(vx*nx+vd*nd)
  let tx=-nd,td=nx,slide=vx*tx+vd*td
  if(slide<0){tx=-tx;td=-td;slide=-slide}
  // Panels that scrape along each other still shove a little.
  if(closing>-.1&&slide>3)closing=Math.max(closing,Math.min(.9,slide*.035))
  if(closing<=0)return {closing:0,slide,a:0,b:0}
  const lever=(rx,rd,x,d)=>x*rd-d*rx
  const mass=(x,d)=>1/(wa+wb+lever(ax,ad,x,d)**2*wa/inertia+lever(bx,bd,x,d)**2*wb/inertia)
  const push=(x,d,j)=>{
    a.vx-=x*j*wa;a.vd-=d*j*wa;a.spin-=lever(ax,ad,x,d)*j*wa/inertia
    b.vx+=x*j*wb;b.vd+=d*j*wb;b.spin+=lever(bx,bd,x,d)*j*wb/inertia
  }
  const j=(1+.28*Math.exp(-closing/5))*closing*mass(nx,nd)
  push(nx,nd,j)
  push(tx,td,-Math.min(.3*j,slide*mass(tx,td)))
  return {closing,slide,a:j*wa,b:j*wb}
}

// A car nobody steers: tires drag sideways, locked wheels drag along.
export function coast(o,dt,brake,grip=5.4){
  const s=Math.sin(o.yaw),c=Math.cos(o.yaw)
  const along=o.vx*s+o.vd*c,side=o.vx*c-o.vd*s
  const front=-grip*.53*Math.tanh((side+1.14*o.spin)/.7),rear=-grip*.47*Math.tanh((side-1.28*o.spin)/.7)
  const drag=-(.25+grip*.85*brake)*Math.tanh(along/.25),pull=front+rear
  o.vx+=(drag*s+pull*c)*dt;o.vd+=(drag*c-pull*s)*dt
  o.spin+=(1.14*front-1.28*rear)/inertia*dt
  o.x+=o.vx*dt;o.d+=o.vd*dt;o.yaw+=o.spin*dt
  return pull
}
