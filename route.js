// The shape of the road and what lies along it. Everything here is a pure
// function of the distance d, so any stretch can be rebuilt at any time.
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}

// Calm stretches alternate with twisty ones on top of long sweeping bends.
export function road(d){
  const twist=.72+.4*Math.sin(d/390+1.1)
  return twist*(13*Math.sin(d/59)+6*Math.sin(d/32)-3*Math.sin(d/17))+34*Math.sin(d/450)
}

// The road streams indefinitely. Only the nearby stretch has live scenery.
export const period=30000
export const stations=[[84,-1],[4150,1],[8750,-1],[13360,1],[17600,-1],[23100,-1],[27400,1]]
export function serviceLocation(d){
  const lap=Math.floor(d/period)
  let best=null,delta=Infinity
  for(let k=lap-1;k<=lap+1;k++)for(const [at,side] of stations){
    const center=k*period+at,gap=Math.abs(center-d)
    if(gap<delta){delta=gap;best={d:center,side}}
  }
  return delta<36?best:null
}
export function serviceSide(d){
  const place=serviceLocation(d)
  return place&&Math.abs(place.d-d)<31?place.side:0
}

export function stopAt(k){return k*1250+360+Math.round(126*Math.sin(k*2.7))}
export function stopSide(d){
  const k=Math.round((d-360)/1250),at=stopAt(k)
  return Math.abs(d-at)<10&&!serviceLocation(at)?(k%2?-1:1):0
}

// Scenery changes every few hundred metres. The order is fixed, details vary.
export const section=560
// Four or five kilometres of open country lie between a village and the next.
const order=['forest','lake','birch','field','forest','village','birch','field','forest','birch','lake','forest',
  'field','town','birch','field','forest','birch','lake','field','village','birch','forest','field']
const unlit=[8,16]
export const kindOf=k=>order[(k%order.length+order.length)%order.length]
export const kindAt=d=>kindOf(Math.floor(d/section))
export const lean=d=>Math.atan((road(d-3)-road(d+3))/6)

// A lake takes one side of its section: which one, and how fully here.
export const ice=-1.7
export function lakeAt(d){
  const k=Math.floor(d/section),t=d-k*section
  if(kindOf(k)!=='lake')return null
  return {side:Math.floor(k/7)%2?-1:1,depth:smooth(t,25,90)*(1-smooth(t,section-90,section-25))}
}
// Bridges and lake shores have a railing that stops a car.
export function railed(d,side){
  if(bridge(d)<19)return true
  const lake=lakeAt(d)
  return !!lake&&lake.side===side&&lake.depth>.1
}

// Bridges over small rivers, away from forecourts, bus stops and villages.
export const river=-4.6
const crossings=new Map()
export function crossing(k){
  if(!crossings.has(k)){
    let found=null
    for(let i=0;i<14&&found===null;i++){
      const d=k*1650+790+i*110
      const quiet=[-150,-75,0,75,150].every(e=>!serviceLocation(d+e)&&!stopSide(d+e)&&!/village|town|lake/.test(kindAt(d+e)))
      const stop=Math.round((d-360)/1250)
      if(quiet&&Math.abs(stopAt(stop)-d)>90)found=d
    }
    crossings.set(k,found)
  }
  return crossings.get(k)
}
// Distance to the middle of the nearest bridge. The deck is 34 m long.
export function bridge(d){
  let best=Infinity
  const k=Math.floor((d-790)/1650)
  for(const i of [k-1,k,k+1]){
    const at=crossing(i)
    if(at!==null)best=Math.min(best,Math.abs(at-d))
  }
  return best
}

// Streetlights stand in villages, near stops and stations, and along some
// of the forest. Elsewhere there are only headlights.
export function lit(d){
  if(bridge(d)<30)return false
  if(serviceLocation(d)||serviceLocation(d-60)||serviceLocation(d+60))return true
  if(Math.abs(stopAt(Math.round((d-360)/1250))-d)<65)return true
  const k=Math.floor(d/section),kind=kindOf(k)
  return kind==='village'||kind==='town'||kind==='forest'&&!unlit.includes((k%order.length+order.length)%order.length)
}

// Height of the snow at an offset from the centre of the road: loose powder
// on the shoulders, then the bank. Forecourts and bus stops are cleared.
export function ground(d,x,service=serviceSide(d)||stopSide(d)){
  const a=Math.abs(x)
  if(a<=5.5)return !service&&a>3.65?.026*(a-3.65)/1.85*(1+.45*Math.sin(d*3+x*7)):0
  if(Math.sign(x)===service)return 0
  const span=bridge(d)
  if(span<17)return a<6.28?.17:river
  const t=d+Math.sign(x)*17;
  const crest=6.9+.18*Math.sin(t*.73)+.11*Math.sin(t*1.55);
  const height=.78+.23*Math.sin(t*.32)+.14*Math.sin(t*1.07)+.08*Math.sin(t*2.7+x*3);
  const edge=Math.min(1,(a-5.5)/.83);
  const flank=(a-crest)/(a<crest?.72:1.04);
  const ridge=Math.exp(-flank*flank);
  const snow=edge*(ridge*height+.055*Math.sin(t*1.3+x*2)+.04*Math.sin(t*2.7-x*4)+.04);
  if(span>36){
    const lake=lakeAt(d)
    if(!lake||lake.side!==Math.sign(x)||!lake.depth){
      // A ploughed ditch beyond the bank, shallower where the ground levels out.
      const ditch=smooth(a,7,8.5)*(1-smooth(a,8.5,11))
      return snow-ditch*(.28+.11*Math.cos(d*.21))*smooth(span,36,49)
    }
    // A low bank keeps the view open, then the shore slopes under the ice.
    const near=smooth(a,8,18+2.2*Math.sin(d/23)),far=smooth(a,92,130)
    return snow*(1-.72*lake.depth)-lake.depth*(2.7*near-4.4*far)
  }
  // The embankment falls away towards the river.
  const valley=(1-smooth(span,15,36))*smooth(a,6.6,14)
  return snow*smooth(span,16,24)*(1-valley)+river*valley
}
