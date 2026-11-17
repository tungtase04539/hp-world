import { actorLook } from './gfx/actors/look.js';
import { Material, ShaderChunk } from 'three';

// Meshy packs unrelated UV islands only a few texels apart. Keep their mip
// footprint small without changing the shared textures or magnification.
export const ACTOR_TEXTURE_LOD_MAX = 1.5;
const lodPatched = new WeakSet();
const mapChunks = ['map_fragment', 'emissivemap_fragment', 'normal_fragment_maps', 'roughnessmap_fragment', 'metalnessmap_fragment'];
const lodSampling = /* glsl */`
// actor:lod-clamp
#define ACTOR_TEXTURE_LOD_MAX ${ACTOR_TEXTURE_LOD_MAX.toFixed(1)}
vec4 actorTextureGrad(sampler2D tex, vec2 uv) {
  vec2 size = vec2(textureSize(tex, 0));
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float lod = log2(max(max(length(dx * size), length(dy * size)), 1e-8));
  float k = exp2(min(0.0, ACTOR_TEXTURE_LOD_MAX - lod));
  return textureGrad(tex, uv, dx * k, dy * k);
}
`;
function clampActorTextureLod(material) {
  if (lodPatched.has(material)) return;
  const before = material.onBeforeCompile;
  // Three's default key reads onBeforeCompile lazily; preserve the source
  // hook's identity before installing our wrapper, as applySkinned does.
  const key = material.customProgramCacheKey === Material.prototype.customProgramCacheKey
    ? () => before.toString() : material.customProgramCacheKey;
  material.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    // r186 WebGLRenderer only accepts WebGL2; keep unsupported renderers inert.
    if (renderer?.isWebGLRenderer !== true || shader.fragmentShader.includes('// actor:lod-clamp')) return;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + lodSampling);
    for (const name of mapChunks) {
      const chunk = ShaderChunk[name].replace(/texture2D\(\s*(map|emissiveMap|normalMap|roughnessMap|metalnessMap)\s*,/g, 'actorTextureGrad( $1,');
      shader.fragmentShader = shader.fragmentShader.replace('#include <' + name + '>', chunk);
    }
  };
  material.customProgramCacheKey = function() { return key.call(this) + ':actor_lod_clamp_v1:' + ACTOR_TEXTURE_LOD_MAX; };
  lodPatched.add(material);
}
// Actor-only fill: preserve texture colour without changing street exposure or sky lighting.
export function actorMaterial(material) {
  if ('envMapIntensity' in material) material.envMapIntensity = 0.85;
  if (material.emissive) {
    material.emissive.setRGB(1, 1, 1);
    material.emissiveMap = material.map;
    material.emissiveIntensity = 0.085;
  }
  clampActorTextureLod(material);
  actorLook()?.applySkinned(material);
  return material;
}
