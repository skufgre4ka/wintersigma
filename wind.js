export function wind(T,scene){
  const counts=[0,230000,540000,925000]
  const pos=new Float32Array(counts[3]*3), geo=new T.BufferGeometry()
  for(let i=0;i<pos.length;i++)pos[i]=Math.random()*36-18
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{
      pixelScale:{value:1},
      flakeScale:{value:1},
      travel:{value:new T.Vector3()},
      drift:{value:0},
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
    uniform float elapsed;
    uniform vec3 beamFrom[3];
    uniform vec3 beamAxis[3];
    uniform vec3 beamCone[3];
    uniform vec3 lampFrom[2];
    uniform vec3 lampColor[2];
    varying float alpha;
    varying vec3 tint;
    void main(){
      float r=fract(float(gl_VertexID)*.61803);
      float k=fract(float(gl_VertexID)*.06976744);
      vec3 offset=travel+vec3(drift*k, -elapsed*k*1.6, 0.);
      vec3 local=mod(position+offset+18.,36.)-18.;
      vec4 view=modelViewMatrix*vec4(local,1.);
      float dist=max(.1,-view.z);
      gl_Position=projectionMatrix*view;
      // Most flakes are behind the camera, off screen or too far to be seen.
      // Drop them before the costly lighting.
      if(-view.z<=.2||-view.z>=19.||any(greaterThan(abs(gl_Position.xy),vec2(gl_Position.w*1.05)))){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;alpha=0.;tint=vec3(0.);
        return;
      }
      float size=clamp((10.+10.*r)/dist,1.,2.8)*pixelScale*flakeScale;
      gl_PointSize=max(1.,size);
      // Subpixel flakes contribute only the part of the pixel they cover.
      alpha=(.44+.42*r)*smoothstep(.2,1.3,dist)*(1.-smoothstep(11.,19.,dist))*min(1.,size*size);
      // Flakes are faint in the dark and flare up inside a cone of light.
      float beam=0.;
      for(int n=0;n<3;n++){
        vec3 ray=local-beamFrom[n];
        float reach=length(ray);
        beam+=beamCone[n].z*smoothstep(beamCone[n].x,beamCone[n].y,dot(ray,beamAxis[n])/max(.01,reach))/(1.+reach*reach*.012);
      }
      vec3 light=vec3(.3,.32,.37)+beam*vec3(1.,.95,.84);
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
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.08,.5,r)));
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
    // Match the projected size across the main view and the rear camera.
    mat.uniforms.pixelScale.value=height*camera.projectionMatrix.elements[5]/(600/Math.tan(63*Math.PI/360))
    illuminate()
    mat.uniformsNeedUpdate=true
  }
  flakes.frustumCulled=false;scene.add(flakes)
  let time=0,air=0,windDistance=0,fallDistance=0
  return (s,dt,w,preset)=>{
    time+=dt;state=s
    const base=preset===0?[.16,.5,.85,1][w]:[0,0,.5,1][preset]
    const gust=.71+.18*Math.sin(time*1.35)+.11*Math.sin(time*3.1)
    air+=(1.65*base*gust*Math.tanh(90*Math.cos(Math.PI*Math.max(0,time-450)/900))-air)*(1-Math.exp(-dt*2.7))
    s.time=time;s.wind=air
    windDistance+=air*dt
    fallDistance+=(1.1+Math.abs(air)*2)*dt
    geo.setDrawRange(0,counts[w])
    mat.uniforms.flakeScale.value=w===3?1.55:1
    mat.uniforms.travel.value.set((8*windDistance-s.x)%36,-fallDistance%36,(s.d+2*windDistance)%36)
    mat.uniforms.drift.value=windDistance*5
    mat.uniforms.elapsed.value=time
    flakes.position.set(s.x,1,-s.d)
  }
}
