// One batch for both pairs of lamps. Overlapping cross sections approximate
// light scattered along a beam. Each section depth-tests against the world,
// so the bonnet, a crest or a passing car can hide part of the column.
export function shafts(T,scene){
  const sections=16
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const vectors=()=>Array.from({length:4},()=>new T.Vector4())
  const start=vectors(),aim=vectors(),tint=vectors()
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{start:{value:start},aim:{value:aim},tint:{value:tint}},
    vertexShader:`
      uniform vec4 start[4],aim[4],tint[4];
      varying vec2 uvBeam;
      varying vec4 glow;
      void main(){
        const int slices=${sections};
        int lamp=gl_InstanceID/slices;
        float t=(float(gl_InstanceID%slices)+.5)/float(slices);
        vec3 axis=aim[lamp].xyz;
        float lengthM=start[lamp].w;
        float d=lengthM*t*t;
        vec3 centre=start[lamp].xyz+axis*d;
        vec4 view=viewMatrix*vec4(centre,1.);
        if(view.z>=-.9){
          gl_Position=vec4(2.,2.,2.,1.);glow=vec4(0.);uvBeam=vec2(0.);
          return;
        }
        vec3 direction=mat3(viewMatrix)*axis;
        // Project the depth of the slice too, so side views join smoothly.
        float stepM=2.*lengthM*t/float(slices);
        vec2 lateral=direction.xy-direction.z*view.xy/view.z;
        vec2 radii=vec2(.21,.105)+vec2(aim[lamp].w,.095)*d;
        vec2 reach=radii+abs(lateral)*stepM*1.12;
        float fade=smoothstep(.9,3.8,-view.z)*(1.-smoothstep(.42,1.,t));
        float haze=fade*stepM/(1.+d*.47);
        float coverage=radii.x*radii.y/(reach.x*reach.y);
        haze*=sqrt(coverage)*(1.+2.7*smoothstep(.1,.85,length(direction.xy)));
        glow=vec4(tint[lamp].rgb,haze*tint[lamp].w);
        view.xy+=position.xy*reach;
        uvBeam=position.xy;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 uvBeam;
      varying vec4 glow;
      void main(){
        float q=max(0.,1.-dot(uvBeam,uvBeam));
        gl_FragColor=vec4(glow.rgb,glow.a*q*q*q);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2
  scene.add(mesh)
  const axis=new T.Vector3(),origin=new T.Vector3()
  return (s,snow,high)=>{
    let n=0
    const haze=.012+.067*snow+Math.max(0,scene.fog.density-.011)*1.6
    function add(light,point,far,width,strength){
      axis.subVectors(light.target.position,light.position).normalize()
      start[n].set(point.x,point.y,point.z,far)
      aim[n].set(axis.x,axis.y,axis.z,width)
      const {r,g,b}=light.color
      tint[n++].set(r,g,b,haze*strength)
    }
    for(const beam of s.beams)add(beam,beam.position,high?42:25,high?.16:.26,high?.62:.35)
    const other=s.oncoming
    if(other.intensity>0)for(const {halo} of other.userData.lenses??[]){
      if(!halo.visible)continue
      halo.getWorldPosition(origin)
      add(other,origin,30,.19,1.3*other.userData.glow)
    }
    geo.instanceCount=n*sections
    mesh.visible=n>0
  }
}
