import {elevation} from './terrain.js'
export function wind(T,scene){
  // The snow fills a block of air around the car, from the road up to the top
  // of the view, and wraps around as the car moves through it.
  const counts=[0,90000,210000,360000],wide=36,tall=14,low=1.2,exposure=1/42
  const pos=new Float32Array(counts[3]*3), geo=new T.BufferGeometry()
  for(let i=0;i<pos.length;i++)pos[i]=Math.random()*(i%3===1?tall:wide)
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      pixelScale:{value:1},
      flakeScale:{value:1},
      travel:{value:new T.Vector3()},
      drift:{value:0},
      // Velocity past the car, and how far a flake moves aside by itself.
      rate:{value:new T.Vector3()},
      sway:{value:0},
      ahead:{value:new T.Vector2(0,-1)},
      stream:{value:0},
      screen:{value:new T.Vector2(1,1)},
      elapsed:{value:0},
      // Both headlights and the nearest oncoming car.
      beamFrom:{value:[0,1,2].map(()=>new T.Vector3())},
      beamAxis:{value:[0,1,2].map(()=>new T.Vector3(0,0,-1))},
      // Cosines of the outer and inner edge of the cone, then brightness.
      beamCone:{value:[0,1,2].map(()=>new T.Vector3(.9,1,0))},
      lampFrom:{value:[new T.Vector3(),new T.Vector3()]},
      lampColor:{value:[new T.Vector3(),new T.Vector3()]}
    },
    vertexShader:`
    uniform float pixelScale;
    uniform float flakeScale;
    uniform vec3 travel;
    uniform float drift;
    uniform vec3 rate;
    uniform float sway;
    uniform vec2 ahead;
    uniform float stream;
    uniform vec2 screen;
    uniform float elapsed;
    uniform vec3 beamFrom[3];
    uniform vec3 beamAxis[3];
    uniform vec3 beamCone[3];
    uniform vec3 lampFrom[2];
    uniform vec3 lampColor[2];
    varying float alpha;
    varying vec3 tint;
    varying vec3 streak;
    // Air climbs over the bonnet and the windscreen and takes the snow along.
    vec3 flow(vec3 p){
      float f=dot(p.xz,ahead),l=dot(p.xz,vec2(-ahead.y,ahead.x)),h=p.y+1.;
      if(stream<.01||f>4.4||f<-4.||abs(l)>2.4||h<-.1||h>2.)return p;
      float near=stream*exp(-l*l*.75)*(1.-smoothstep(.8,4.4,f))*smoothstep(-4.,-2.3,f);
      p.y+=near*(2.-h)*.9;
      return p;
    }
    void main(){
      float r=fract(float(gl_VertexID)*.61803);
      float k=fract(float(gl_VertexID)*.06976744);
      float turn=elapsed*(.8+1.7*r)+k*43.;
      vec3 offset=travel+vec3(drift*k+.16*sin(turn), -elapsed*k*.7, .16*cos(turn*.83));
      vec3 local=mod(position+offset,vec3(${wide}.,${tall}.,${wide}.))-vec3(${wide/2}.,${low},${wide/2}.);
      vec3 air=local;
      local=flow(local);
      vec4 view=modelViewMatrix*vec4(local,1.);
      float dist=max(.1,-view.z);
      gl_Position=projectionMatrix*view;
      // Most flakes are behind the camera, off screen or too far to be seen.
      // Drop them before the costly lighting.
      if(-view.z<=.2||-view.z>=19.||any(greaterThan(abs(gl_Position.xy),vec2(gl_Position.w*1.05)))){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;alpha=0.;tint=vec3(0.);streak=vec3(0.);
        return;
      }
      float size=clamp((8.+12.*r)/dist,1.,2.8)*pixelScale*flakeScale*(.65+.55*k);
      vec3 before=flow(air-(rate+vec3(sway*k,-.7*k,0.))*${exposure.toFixed(5)});
      // The eye catches a passing flake as a short dash along its path.
      vec4 past=modelViewMatrix*vec4(before,1.);
      past.z=min(past.z,-.25);
      vec4 trail=projectionMatrix*past;
      vec2 way=(trail.xy/trail.w-gl_Position.xy/gl_Position.w)*.5*screen;
      float run=length(way),dash=min(max(0.,run-4.*pixelScale)*.9,32.*pixelScale);
      way=run>.01?way/run:vec2(1.,0.);
      float whole=max(1.,size)+dash;
      gl_Position.xy+=way*dash/screen*gl_Position.w;
      gl_PointSize=whole;
      streak=vec3(way,dash/whole);
      // Subpixel flakes contribute only the part of the pixel they cover.
      alpha=(.44+.42*r)*smoothstep(.5,2.2,dist)*(1.-smoothstep(11.,19.,dist))*min(1.,size*size)*pow(max(1.,size)/whole,.85);
      // Flakes are faint in the dark and flare up inside a cone of light.
      float beam=0.;
      for(int n=0;n<3;n++){
        vec3 ray=local-beamFrom[n];
        float reach=length(ray);
        float cutoff=n==2||beamCone[n].z>.9?1.:1.-.86*smoothstep(-.02,.08,ray.y/max(.01,reach));
        beam+=cutoff*beamCone[n].z*smoothstep(beamCone[n].x,beamCone[n].y,dot(ray,beamAxis[n])/max(.01,reach))/(1.+reach*reach*.012);
      }
      vec3 light=vec3(.18,.20,.25)+beam*vec3(1.,.95,.84);
      for(int n=0;n<2;n++){
        vec3 fall=lampFrom[n]-local;
        float span=length(fall);
        light+=lampColor[n]*smoothstep(.15,.8,fall.y/max(.01,span))/(1.+span*span*.05);
      }
      float power=max(light.r,max(light.g,light.b));
      tint=light/power;
      alpha*=min(1.35,power);
    }`,
    fragmentShader:`
    varying float alpha;
    varying vec3 tint;
    varying vec3 streak;
    void main(){
      vec2 p=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
      float along=max(0.,abs(dot(p,streak.xy))-streak.z*.5);
      float r=length(vec2(along,p.x*streak.y-p.y*streak.x)),edge=.5-.5*streak.z;
      gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.16*edge,edge,r)));
    }`
  })
  const flakes=new T.Points(geo,mat)
  let state
  // Read the lights right before drawing: they move after the snow does.
  function illuminate(){
    const {beams,lamps,oncoming}=state??{},u=mat.uniforms
    if(!beams)return
    ;[...beams,oncoming].forEach((beam,n)=>{
      u.beamFrom.value[n].copy(beam.position).sub(flakes.position)
      u.beamAxis.value[n].copy(beam.target.position).sub(beam.position).normalize()
      u.beamCone.value[n].set(Math.cos(beam.angle),Math.cos(beam.angle*(1-beam.penumbra)),beam.userData.glow)
    })
    lamps.forEach((lamp,n)=>{
      u.lampFrom.value[n].copy(lamp.position).sub(flakes.position)
      const {r,g,b}=lamp.color,power=lamp.intensity/228*1.3
      // Light colours are linear, the flakes are drawn in display space.
      u.lampColor.value[n].set(Math.sqrt(r),Math.sqrt(g),Math.sqrt(b)).multiplyScalar(power)
    })
  }
  flakes.onBeforeRender=(renderer,scene,camera)=>{
    const target=renderer.getRenderTarget()
    const height=target ? target.height : renderer.domElement.height
    mat.uniforms.screen.value.set(target?target.width:renderer.domElement.width,height)
    // Match the projected size across the main view and the rear camera.
    mat.uniforms.pixelScale.value=height*camera.projectionMatrix.elements[5]/(600/Math.tan(63*Math.PI/360))
    illuminate()
    mat.uniformsNeedUpdate=true
  }
  flakes.frustumCulled=false;scene.add(flakes)
  let time=0,air=0,sideways=0,headway=0,fallDistance=0
  const place=new T.Vector3(),last=new T.Vector3(),speed=new T.Vector3()
  return (s,dt,w,preset,open=1,fall=1)=>{
    time+=dt;state=s
    const base=preset===0?[.16,.5,.85,1][w]*open:[0,0,.5,1][preset]
    const gust=.71+.18*Math.sin(time*1.35)+.11*Math.sin(time*3.1)
    air+=(1.65*base*gust*Math.tanh(90*Math.cos(Math.PI*Math.max(0,time-450)/900))-air)*(1-Math.exp(-dt*2.7))
    s.time=time;s.wind=air
    // Snow is carried by the wind much slower than a car goes, so at speed it
    // comes from ahead. Only a blizzard pushes it noticeably to the side.
    const push=air*(1.5+1.7*Math.abs(air))
    sideways+=push*dt;headway+=Math.abs(push)*.35*dt
    s.windTravel=sideways
    s.spindrift=Math.min(1,Math.abs(push)*.17)*[.19,.47,.81,1][w]
    fallDistance+=(1.1+Math.abs(air)*2)*dt
    // Keep the same flakes when shelter changes, only vary the visible count.
    geo.setDrawRange(0,Math.round(counts[w]*fall))
    mat.uniforms.flakeScale.value=w===3?1.22:.86
    place.set(sideways-s.x,-fallDistance,s.d+headway)
    last.subVectors(place,last).divideScalar(Math.max(.001,dt))
    // A jump along the road is not a movement.
    if(dt>0&&last.length()<90)speed.lerp(last,1-Math.exp(-dt*14))
    last.copy(place)
    const u=mat.uniforms
    u.travel.value.set(place.x%wide,place.y%tall,place.z%wide)
    u.rate.value.copy(speed)
    u.drift.value=sideways*.5
    u.sway.value=push*.5
    u.ahead.value.set(Math.sin(s.yaw),-Math.cos(s.yaw))
    u.stream.value=Math.min(1,Math.max(0,s.v*(s.direction??1)-2)/11)
    mat.uniforms.elapsed.value=time
    flakes.position.set(s.x,1+elevation(s.d),-s.d)
  }
}
