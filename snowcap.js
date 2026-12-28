// Snow settling on the bodywork. It is painted by the material itself, so the
// headlights and streetlights shade it like the snow on the road.
export function snowcap(T){
  const cover={value:0};
  let started=false;
  return {
    // toCar turns the vertices of a panel into car space: metres, front at -Z.
    dress(material,toCar=new T.Matrix4()){
      const coat=material.clone();
      coat.customProgramCacheKey=()=>'snowcap';
      coat.onBeforeCompile=shader=>{
        shader.uniforms.snowCover=cover;
        shader.uniforms.toCar={value:toCar.clone()};
        shader.vertexShader='uniform mat4 toCar;\nvarying vec3 capPosition;\nvarying vec3 capNormal;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            capPosition=(toCar*vec4(position,1.)).xyz;
            capNormal=mat3(toCar)*normal;`);
        shader.fragmentShader=`uniform float snowCover;
          varying vec3 capPosition;
          varying vec3 capNormal;
          float capHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float capNoise(vec2 p){
            vec2 i=floor(p),f=fract(p);
            f=f*f*(3.-2.*f);
            return mix(mix(capHash(i),capHash(i+vec2(1.,0.)),f.x),
              mix(capHash(i+vec2(0.,1.)),capHash(i+1.),f.x),f.y);
          }
          `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            vec2 capAt=capPosition.xz;
            float capGrain=capNoise(capAt*46.);
            float capField=.5*capNoise(capAt*vec2(5.,2.6))+.32*capNoise(capAt*13.)+.18*capGrain;
            // Drifts build up against the windshield and stay there the longest.
            float capDrift=.3*smoothstep(-1.55,-.85,capPosition.z)*(1.-smoothstep(-.8,-.6,capPosition.z));
            float snowcap=smoothstep(-.17,.23,snowCover*1.25+capDrift*min(1.,snowCover*4.)-.12-capField)
              *smoothstep(.72,.93,normalize(capNormal).y);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.73,.79)*(.8+.2*capGrain),snowcap*.94);`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor,1.,snowcap);`)
          .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
            metalnessFactor*=1.-snowcap;`);
      };
      return coat;
    },
    // Falls while it snows, blows off above 25 km/h, melts slowly in clear air.
    update(s,dt,snow){
      if(!started){cover.value=.6*snow;started=true}
      const settle=.05*snow*(1-cover.value);
      const blow=cover.value*.0055*Math.max(0,s.v-7);
      const melt=snow?0:.006;
      cover.value=Math.max(0,Math.min(1,cover.value+dt*(settle-blow-melt)));
    }
  };
}
