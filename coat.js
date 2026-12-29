// What a winter road does to a car: snow on top, salt along the sides, powder
// on the tail. Painted by the body material, so every lamp shades it too.
// Wraps the material of the wheel wells: it already knows the panel position.
export function winterCoat(material,axle,waist){
  const look={cover:{value:.5},salt:{value:.5},patch:{value:0}};
  const wells=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>'coat-'+waist+key;
  material.onBeforeCompile=(shader,renderer)=>{
    wells(shader,renderer);
    Object.assign(shader.uniforms,{coatCover:look.cover,coatSalt:look.salt,coatPatch:look.patch});
    shader.vertexShader='varying vec3 coatNormal;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n coatNormal=normal;');
    shader.fragmentShader=`varying vec3 coatNormal;
      uniform float coatCover,coatSalt,coatPatch;
      float coatHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float coatNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(coatHash(i),coatHash(i+vec2(1.,0.)),f.x),
          mix(coatHash(i+vec2(0.,1.)),coatHash(i+1.),f.x),f.y);
      }
      `+shader.fragmentShader.replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
        vec3 coatAt=panelPosition,coatUp=normalize(coatNormal);
        // Spray climbs higher right behind each wheel. The car faces +Z.
        vec2 fan=(coatAt.zz-vec2(${(axle-.5).toFixed(3)},${(-axle-.5).toFixed(3)}))/.34;
        float streak=coatNoise(vec2(coatAt.z*3.+coatPatch,coatAt.y*2.))*.6+coatNoise(coatAt.zy*vec2(13.,9.))*.4;
        float reach=.42+.55*coatSalt+.2*(exp(-fan.x*fan.x)+exp(-fan.y*fan.y));
        float salt=coatSalt*(1.-smoothstep(reach-.38,reach,coatAt.y+.3*(streak-.5)));
        salt=max(salt,.2*coatSalt);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.29,.28)*(.75+.5*streak),salt*.8);
        // Air swirling behind the car throws powder at the tail.
        float tail=smoothstep(-1.85,-2.06,coatAt.z)*smoothstep(.35,.85,-coatUp.z);
        float grain=coatNoise(coatAt.xz*41.);
        float powder=tail*smoothstep(.3,.8,coatNoise(coatAt.xy*vec2(5.,7.)+coatPatch)+.6*coatCover-.25)*.75;
        // The engine thaws the middle of the bonnet.
        float thaw=.42*smoothstep(.75,1.15,coatAt.z)*(1.-smoothstep(.35,.75,abs(coatAt.x)));
        float field=.52*coatNoise(coatAt.xz*vec2(4.,2.2)+coatPatch)+.3*coatNoise(coatAt.xz*12.)+.18*grain;
        float snow=smoothstep(-.15,.2,coatCover*1.3-.1-thaw-field)
          *smoothstep(.66,.9,coatUp.y)*smoothstep(${(waist-.16).toFixed(3)},${(waist-.1).toFixed(3)},coatAt.y);
        snow=max(snow,powder);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.73,.79)*(.82+.18*grain),snow*.95);
        specularStrength*=1.-max(snow,salt*.95);`);
  };
  return {material,look};
}
