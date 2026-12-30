// A single full-screen triangle for glass and colour grading.
// Grade in display space so that the masks respond to visible light levels.
export function shaders(T, renderer, scene, camera) {
  const size=new T.Vector2();
  const post=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=new T.WebGLRenderTarget(1,1,{
    colorSpace:T.SRGBColorSpace,
    samples:Math.min(2,renderer.capabilities.maxSamples),
    resolveDepthBuffer:false
  });
  const sources=Array.from({length:4},()=>new T.Vector3())
  const uniforms={
    wake:{value:0},exposure:{value:0},sources:{value:sources},inside:{value:false},
    imageMap:{value:target.texture},
    texel:{value:new T.Vector2()},
    viewport:{value:new T.Vector3()},film:{value:null},humidity:{value:0},pose:{value:new T.Vector4()},aspect:{value:1},
    look:{value:0}
  };
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 coord;
      uniform sampler2D imageMap;
      uniform vec3 sources[4];
      varying vec3 shine[4];
      void main(){
        coord=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
        // Check the rendered light once per vertex. A tree or a car in front
        // of a bulb hides its glare without a depth readback.
        for(int i=0;i<4;i++){
          vec3 bulb=texture2D(imageMap,sources[i].xy).rgb;
          shine[i]=bulb*sources[i].z*smoothstep(.15,.65,max(bulb.r,bulb.b));
        }
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D imageMap;
      uniform vec2 texel;
      uniform int look;
      uniform sampler2D film;
      uniform vec4 pose;
      uniform vec3 viewport;
      uniform bool inside;
      uniform vec3 sources[4];
      varying vec3 shine[4];
      uniform float aspect,humidity,wake,exposure;
      vec3 sampleAt(vec2 uv){return texture2D(imageMap,uv).rgb;}
      void main(){
        vec3 c=sampleAt(coord);
        if(look==2){
          vec3 near4=sampleAt(coord+texel.xy)+sampleAt(coord-texel.xy)
                    +sampleAt(coord+vec2(texel.x,-texel.y))+sampleAt(coord+vec2(-texel.x,texel.y));
          c+=clamp(.24*(c-.25*near4),vec3(-.011),vec3(.039));
        }
        if(inside){
          // Distant contrast briefly disappears in airborne powder. The
          // dark adaptation recovers more slowly than a passing headlight.
          float veil=wake*.32*(1.-smoothstep(.05,.46,abs(coord.y-.51)));
          c=mix(c,vec3(.29,.31,.34),veil)*(1.-.24*exposure);
          vec2 pos=(coord-.5)*vec2(aspect,-1.)-pose.xy-vec2(0.,viewport.z);
          vec2 uv=vec2(.5,.5)+mat2(pose.z,-pose.w,pose.w,pose.z)*pos/vec2(aspect,1.)/viewport.xy/1.075;
          uv.y*=720./560.;
          float wet=texture2D(film,uv).a*humidity;
          // Skip the eight blur taps in the clear part of the wiper sweep.
          if(wet>.16){
            vec2 b=vec2(1./aspect,1.)*(.00095+.00145*wet);
            vec3 soft=(sampleAt(coord+b)+sampleAt(coord-b)+sampleAt(coord+vec2(b.x,-b.y))+sampleAt(coord+vec2(-b.x,b.y)))*.25;
            vec3 sides=(sampleAt(coord+vec2(b.x,0.))+sampleAt(coord-vec2(b.x,0.))+sampleAt(coord+vec2(0.,b.y))+sampleAt(coord-vec2(0.,b.y)))*.25;
            c=mix(c,soft*.33+sides*.67,.81*smoothstep(.16,.68,wet));
          }
          c+=wet*(vec3(.007,.009,.013)-c*.06);
          if(uv.y<.8){
            // Worn arcs are fixed to the glass while the source travels
            // across them. Moisture spreads the core into a wider aureole.
            vec2 pane=uv*vec2(1440.,560.);
            vec2 arc=pane-vec2(pane.x<780.?525.:974.,449.);
            float radius=max(1.,length(arc));
            vec2 radial=arc/radius;
            float scratch=sin(radius*.91+.7*sin(radius*.33))*sin(radius*.39);
            vec3 glare=vec3(0.);
            for(int i=0;i<4;i++){
              if(sources[i].z==0.)continue;
              vec2 d=(coord-sources[i].xy)*vec2(aspect,1.);
              float r2=dot(d,d);
              float halo=.068/(1.+r2*450.)+.039*wet/(1.+r2*95.);
              float streak=.19/(1.+d.x*d.x*520.+d.y*d.y*125000.);
              float along=dot(d,vec2(radial.y,radial.x));
              float flare=.095/(1.+r2*320.+along*along*13500.);
              float ring=1.-smoothstep(.0,.009,abs(sqrt(r2)-.044));
              glare+=shine[i]*(halo+streak+flare*(.68+.54*scratch)+.017*ring*wet);
            }
            c+=glare*(.46+.85*wet+.15*scratch)*(1.-smoothstep(.72,.80,uv.y));
          }
        }
        c=sRGBTransferOETF(vec4(max(c,vec3(0.)),1.)).rgb;
        if(look==0){gl_FragColor=vec4(c,1.);return;}
        float y=dot(c,vec3(.25,.68,.07));
        vec2 p=coord*2.-1.;
        float edge=smoothstep(.35,2.,dot(p,p));
        // Restrict tint to midtones. Keep black silhouettes and white lamps.
        float body=4.*y*(1.-y);
        if(look==1){
          vec3 warm=mix(vec3(-.018,-.003,.022),vec3(.056,.014,-.040),smoothstep(.16,.60,y));
          c=mix(vec3(y),c,.94)+body*warm;
          c+=.32*c*(1.-c)*(2.*c-1.);
          c*=1.-edge*.22;
        }else if(look==2){
          float sodium=smoothstep(.09,.42,c.r-c.b);
          vec3 cold=mix(vec3(-.067,.014,.134),vec3(-.065,.044,.086),smoothstep(.12,.54,y));
          c=mix(vec3(y),c,.84)+body*mix(cold,vec3(.069,.019,-.046),sodium);
          c*=1.-edge*.10;
        }else{
          float tail=smoothstep(.13,.42,c.r-max(c.g,c.b))*smoothstep(.48,.81,c.r);
          float silver=y+.34*y*(1.-y)*(2.*y-.81);
          c=mix(vec3(silver)+body*vec3(-.012,0.,.019),c*vec3(1.07,.8,.82),tail);
          c*=1.-edge*.27;
        }
        gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }
    `
  });
  const triangle=new T.Mesh(geometry,material);
  triangle.frustumCulled=false;
  post.add(triangle);
  // One batch of tiny lenses. Sample the already rendered road only inside each drop.
  const lenses=new T.BufferGeometry()
  const centers=new T.BufferAttribute(new Float32Array(128*3),3).setUsage(T.DynamicDrawUsage)
  const shapes=new T.BufferAttribute(new Float32Array(128*2),2).setUsage(T.DynamicDrawUsage)
  lenses.setAttribute('position',centers)
  lenses.setAttribute('shape',shapes)
  const water=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec2 shape;
      varying vec2 params;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        gl_PointSize=position.z;
        params=shape;
      }`,
    fragmentShader:`
      uniform sampler2D imageMap;
      uniform vec2 texel;
      varying vec2 params;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        q.y*=1.23-.22*params.y;
        q.x=q.x*(1.25+.14*sin(params.x)-.11*q.y)+.08*sin(params.x+q.y*2.);
        float r=length(q)+.036*sin(q.x*4.+params.x)*cos(q.y*5.);
        if(r>1.) discard;
        vec2 uv=gl_FragCoord.xy*texel;
        vec2 n=vec2(q.x,-q.y);
        vec3 base=texture2D(imageMap,uv).rgb;
        vec3 bent=texture2D(imageMap,uv-n*(.008+.017*r*r)).rgb;
        vec3 sky=texture2D(imageMap,uv+vec2(.01*sin(params.x),.052)).rgb;
        vec3 c=mix(base,bent,.72)*(1.-.69*smoothstep(.44,.84,r));
        float glint=exp(-45.*dot(q-vec2(-.26,-.48),q-vec2(-.26,-.48)));
        float rim=smoothstep(.54,.84,r)*max(q.y,0.);
        c+=(sky+base*.28+.005)*(.86*rim+1.65*glint)+vec3(.045,.042,.038)*glint;
        gl_FragColor=vec4(sRGBTransferOETF(vec4(c,1.)).rgb,.62*(1.-smoothstep(.78,1.,r)));
      }`
  })
  const beads=new T.Points(lenses,water)
  beads.frustumCulled=false;beads.renderOrder=1;post.add(beads)
  let lastFilm=-1
  const projected=new T.Vector3()
  function glareSources(s){
    for(const source of sources)source.set(0,0,0)
    let used=0
    function add(object,strength){
      projected.setFromMatrixPosition(object.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const distance=-projected.z
      if(distance<1||distance>95)return
      projected.applyMatrix4(camera.projectionMatrix)
      const edge=Math.max(Math.abs(projected.x),Math.abs(projected.y))
      if(edge>=1)return
      const fade=1-T.MathUtils.smoothstep(edge,.86,1)
      sources[used++].set(.5+.5*projected.x,.5+.5*projected.y,fade*strength/(1+distance*distance*.0006))
    }
    const beam=s.oncoming
    if(beam.intensity>0){
      for(const {halo} of beam.userData.lenses??[]){
        if(halo.visible)add(halo,beam.userData.glow*1.55)
      }
    }
    let incoming=0
    for(let i=0;i<used;i++){
      const source=sources[i]
      const centre=1-T.MathUtils.smoothstep(Math.abs(source.x-.5),.09,.5)
      incoming=Math.max(incoming,source.z*centre*.76)
    }
    const dt=Math.max(0,Math.min(.1,s.time-(s.eyeTime??s.time)))
    s.eyeTime=s.time
    const eye=s.eye??0
    s.eye=eye+(Math.min(1,incoming)-eye)*-Math.expm1(-dt*(incoming>eye?7:1.55))
    uniforms.exposure.value=s.eye
    uniforms.wake.value=s.spray?.cloud??0
    for(const lamp of s.streetLamps){
      if(used===sources.length)break
      if(lamp.on)add(lamp.halo,lamp.power)
    }
  }
  const draw=(id,drops,s,humidity,view)=>{
    const pose=s.cabinPose
    uniforms.inside.value=!!drops
    const offset=view.top+view.height*.5-.5
    uniforms.viewport.value.set(view.width,view.height,offset)
    uniforms.humidity.value=drops?humidity.strength:0
    if(drops && humidity.canvas){
      if(!uniforms.film.value){
        const map=new T.CanvasTexture(humidity.canvas)
        map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter
        uniforms.film.value=map
      }
      if(lastFilm!==humidity.version){
        uniforms.film.value.needsUpdate=true
        lastFilm=humidity.version
      }
      uniforms.aspect.value=innerWidth/innerHeight
      uniforms.pose.value.set(pose.x,pose.y,Math.cos(pose.tilt),Math.sin(pose.tilt))
    }
    let count=0
    if(drops?.length){
      renderer.getDrawingBufferSize(size)
      const tilt=pose.tilt,cs=Math.cos(tilt),sn=Math.sin(tilt)
      const ratio=innerHeight/innerWidth
      for(const a of drops){
        if(a.melt>0||a.y>421||a.x<374||a.y<95)continue
        const x=(a.x/720-1)*1.075*view.width,y=(a.y/360-1)*1.075*view.height
        centers.setXYZ(count,cs*x-sn*y*ratio+2*pose.x*ratio,
          -sn*x/ratio-cs*y-2*(offset+pose.y),
          Math.max(1.5,a.r*size.y*view.height/720*2.52))
        shapes.setXY(count++,a.seed,Math.min(1,(a.speed||0)/55))
      }
      centers.needsUpdate=shapes.needsUpdate=true
    }
    lenses.setDrawRange(0,count);beads.visible=count>0
    if(!drops && id===0){renderer.render(scene,camera);return;}
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.texel.value.set(1/size.x,1/size.y);
    uniforms.look.value=Number(id);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try{renderer.render(scene,camera);}
    finally{renderer.setRenderTarget(previous);}
    if(drops)glareSources(s)
    renderer.render(post,flat);
  };
  draw.target=target;
  return draw;
}
