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
      elapsed:{value:0}
    },
    vertexShader:`
    uniform float pixelScale;
    uniform float flakeScale;
    uniform vec3 travel;
    uniform float drift;
    uniform float elapsed;
    varying float alpha;
    void main(){
      float r=fract(float(gl_VertexID)*.61803);
      float k=fract(float(gl_VertexID)*.06976744);
      vec3 offset=travel+vec3(drift*k, -elapsed*k*1.6, 0.);
      vec3 local=mod(position+offset+18.,36.)-18.;
      vec4 view=modelViewMatrix*vec4(local,1.);
      float dist=max(.1,-view.z);
      gl_Position=projectionMatrix*view;
      float size=clamp((10.+10.*r)/dist,1.,2.8)*pixelScale*flakeScale;
      gl_PointSize=max(1.,size);
      // Subpixel flakes contribute only the part of the pixel they cover.
      alpha=(.44+.42*r)*smoothstep(.2,1.3,dist)*(1.-smoothstep(11.,19.,dist))*min(1.,size*size);
    }`,
    fragmentShader:`
    varying float alpha;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.96,.89,alpha*(1.-smoothstep(.08,.5,r)));
    }`
  })
  const flakes=new T.Points(geo,mat)
  flakes.onBeforeRender=(renderer,scene,camera)=>{
    const target=renderer.getRenderTarget()
    const height=target ? target.height : renderer.domElement.height
    // Match the projected size across the main view and the rear camera.
    mat.uniforms.pixelScale.value=height*camera.projectionMatrix.elements[5]/(600/Math.tan(63*Math.PI/360))
    mat.uniformsNeedUpdate=true
  }
  flakes.frustumCulled=false;scene.add(flakes)
  let time=0,air=0,windDistance=0,fallDistance=0
  return (s,dt,w,preset)=>{
    time+=dt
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
