// A single full-screen triangle. Only the polar preset needs neighbouring pixels.
// Grade in display space so that the masks respond to visible light levels.
export function shaders(T, renderer, scene, camera) {
  const size=new T.Vector2();
  const post=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=new T.WebGLRenderTarget(1,1,{
    colorSpace:T.SRGBColorSpace,
    samples:Math.min(2,renderer.capabilities.maxSamples),
    resolveDepthBuffer:false
  });
  const uniforms={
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
      void main(){
        coord=position.xy*.5+.5;
        gl_Position=vec4(position.xy,0.,1.);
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
      uniform float aspect,humidity;
      vec3 sampleAt(vec2 uv){return texture2D(imageMap,uv).rgb;}
      void main(){
        vec3 c=sampleAt(coord);
        if(look==2){
          vec3 near4=sampleAt(coord+texel.xy)+sampleAt(coord-texel.xy)
                    +sampleAt(coord+vec2(texel.x,-texel.y))+sampleAt(coord+vec2(-texel.x,texel.y));
          c+=clamp(.24*(c-.25*near4),vec3(-.011),vec3(.039));
        }
        if(humidity>.005){
          vec2 pos=(coord-.5)*vec2(aspect,-1.)-pose.xy-vec2(0.,viewport.z);
          vec2 uv=vec2(.5,.5)+mat2(pose.z,-pose.w,pose.w,pose.z)*pos/vec2(aspect,1.)/viewport.xy/1.075;
          uv.y*=720./560.;
          float wet=texture2D(film,uv).a*humidity;
          if(wet>.015){
            vec2 b=vec2(1./aspect,1.)*(.00095+.00145*wet);
            vec3 soft=(sampleAt(coord+b)+sampleAt(coord-b)+sampleAt(coord+vec2(b.x,-b.y))+sampleAt(coord+vec2(-b.x,b.y)))*.25;
            vec3 sides=(sampleAt(coord+vec2(b.x,0.))+sampleAt(coord-vec2(b.x,0.))+sampleAt(coord+vec2(0.,b.y))+sampleAt(coord-vec2(0.,b.y)))*.25;
            c=mix(c,soft*.33+sides*.67,min(.81,wet*1.7));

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
          vec3 warm=mix(vec3(.073,.008,-.046),vec3(.12,.043,-.092),smoothstep(.15,.55,y));
          c=mix(vec3(y),c,.92)+body*warm;
          c+=.16*c*(1.-c)*(2.*c-1.);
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
        c+=(sky+.018)*(.86*rim+1.65*glint)+vec3(.148,.136,.12)*glint;
        gl_FragColor=vec4(sRGBTransferOETF(vec4(c,1.)).rgb,.62*(1.-smoothstep(.78,1.,r)));
      }`
  })
  const beads=new T.Points(lenses,water)
  beads.frustumCulled=false;beads.renderOrder=1;post.add(beads)
  let lastFilm=-1
  const draw=(id,drops,ride,humidity,view)=>{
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
      uniforms.pose.value.set(ride.roll*.24,-ride.height*.55-ride.pitch*.68,Math.cos(-ride.roll*.72),Math.sin(-ride.roll*.72))
    }
    let count=0
    if(drops?.length){
      renderer.getDrawingBufferSize(size)
      const tilt=-ride.roll*.72,cs=Math.cos(tilt),sn=Math.sin(tilt)
      const ratio=innerHeight/innerWidth
      for(const a of drops){
        if(a.melt>0||a.y>421||a.x<374||a.y<95)continue
        const x=(a.x/720-1)*1.075*view.width,y=(a.y/360-1)*1.075*view.height
        centers.setXYZ(count,cs*x-sn*y*ratio+ride.roll*.48*ratio,
          -sn*x/ratio-cs*y-2*offset+2*(ride.height*.55+ride.pitch*.68),
          Math.max(1.5,a.r*size.y*view.height/720*2.52))
        shapes.setXY(count++,a.seed,Math.min(1,(a.speed||0)/55))
      }
      centers.needsUpdate=shapes.needsUpdate=true
    }
    lenses.setDrawRange(0,count);beads.visible=count>0
    if(!count && uniforms.humidity.value<.005 && !(id>=1 && id<=3)){renderer.render(scene,camera);return;}
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.texel.value.set(1/size.x,1/size.y);
    uniforms.look.value=Number(id);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    try{renderer.render(scene,camera);}
    finally{renderer.setRenderTarget(previous);}
    renderer.render(post,flat);
  };
  draw.target=target;
  return draw;
}
