// Complementary coverage keeps a moving LOD boundary depth-writing on both sides.
export function castCoverage(material,weight,inverse=false){
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);shader.uniforms.castWeight=weight;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float castWeight;')
      .replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029))) '+(inverse?'< 1.0-castWeight':'>= castWeight')+') discard;');
  };
  material.customProgramCacheKey=()=>key+(inverse?'|castFar':'|castNear');return material;
}
