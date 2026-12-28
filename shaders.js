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
      vec3 sampleAt(vec2 uv){return texture2D(imageMap,uv).rgb;}
      void main(){
        vec3 c=sampleAt(coord);
        if(look==2){
          vec3 near4=sampleAt(coord+texel.xy)+sampleAt(coord-texel.xy)
                    +sampleAt(coord+vec2(texel.x,-texel.y))+sampleAt(coord+vec2(-texel.x,texel.y));
          c+=clamp(.24*(c-.25*near4),vec3(-.011),vec3(.039));
        }
        c=sRGBTransferOETF(vec4(max(c,vec3(0.)),1.)).rgb;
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
  return id=>{
    if(!(id>=1 && id<=3)){renderer.render(scene,camera);return;}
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
}
