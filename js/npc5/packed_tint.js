// D4 PackedTint. No prototype edits, actor registration, fetch or GPU work at import.
import * as THREE from 'three';

export const NPC5_MATERIALS = Object.freeze(Object.fromEntries(Object.entries({
  cotton: [.85, 0], linen: [.9, 0], denim: [.9, 0], knit: [.95, 0],
  polyester: [.55, 0], windbreaker: [.55, 0], silk: [.5, 0, .3],
  leather: [.6, 0], rubber: [.4, 0], PVC: [.4, 0], oilskin: [.4, 0],
  hivis: [.7, 0], reflective: [.35, 0], hardhat: [.35, 0],
  metal: [.4, .8], brass: [.4, .8], trumpet: [.25, .8],
  skin: [.6, 0], hair: [.55, 0], flashlight: [.4, 0],
}).map(([key, value]) => [key, Object.freeze(value)])));
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export function linearPalette(hex) {
  if (!Array.isArray(hex) || hex.length !== 16 || hex.some(h => !/^#[0-9a-f]{6}$/i.test(h))) throw Error('NPC5_PALETTE_16');
  return hex.map(h => new THREE.Color(h)); // Three converts sRGB once.
}
export function patternInk(top) {
  const c = top.isColor ? top.clone() : new THREE.Color(top);
  const darken = c.r * .2126 + c.g * .7152 + c.b * .0722 > .25;
  // The source contract rounds the adjusted sRGB bytes, then uniforms are
  // converted to linear once, like the other fifteen palette entries.
  c.convertLinearToSRGB();
  for (const channel of ['r', 'g', 'b']) c[channel] = Math.round((darken ? c[channel] * .65 : c[channel] + (1 - c[channel]) * .35) * 255) / 255;
  return c.convertSRGBToLinear();
}
export function materialConstants(name) {
  const v = NPC5_MATERIALS[name];
  if (!v) throw Error(`NPC5_MATERIAL:${name}`);
  return { roughness: v[0], metalness: v[1], sheen: v[2] ?? 0, emissiveOnly: name === 'flashlight' };
}
export function propEffects(propId, tier = 2) {
  return { reflectiveBoost: tier >= 2 ? .25 : 0, night: tier >= 2, emissiveOnly: propId === 'flashlight' && tier >= 2, twoHanded: ['trumpet', 'phin_tray', 'fish_tray'].includes(propId) };
}
/** CPU oracle uses the same D4 definition, but no shader parsing. Values are
 * linear floats; mask/luma input is normalized, not byte data. */
export function samplePackedTint({ format = 'part', mask, luma = .5, palette, slots = [10, 4, 11, 3], pattern = 0, patternWeight = 0, fixed }) {
  if (!palette || palette.length !== 16 || !mask || mask.length !== 4) throw Error('NPC5_SAMPLE');
  const p = palette.map(c => c.isColor ? [c.r, c.g, c.b] : c);
  const weights = format === 'garment' ? mask : [mask[0], mask[1], mask[2], 0];
  const rest = Math.max(0, 1 - weights.reduce((a, b) => a + b, 0));
  let sum = [0, 0, 0];
  const add = (w, color) => { sum = sum.map((v, i) => v + w * color[i]); };
  if (format === 'garment') {
    const top = p[0].map((v, i) => v * (1 - patternWeight) + p[12][i] * patternWeight);
    add(weights[0], pattern > 0 && pattern < 6 ? top : p[0]);
    [1, 2, 8].forEach((s, i) => add(weights[i + 1], p[s])); add(rest, p[3]);
  } else {
    [...weights.slice(0, 3), rest].forEach((w, i) => {
      const s = slots[i]; if (!Number.isInteger(s) || s < 0 || s > 15) throw Error('NPC5_SLOT');
      add(w, fixed && s >= 13 ? fixed[s - 13] : p[s]);
    });
    luma = mask[3];
  }
  return sum.map(v => v * clamp(luma * 2, 0, 1.6));
}
const vertexPars = /* glsl */`
attribute vec4 aSlot;
attribute vec4 aRough;
attribute vec4 aMetal;
attribute vec4 aEffects;
attribute vec3 aFixedMain;
attribute vec3 aFixedDark;
attribute vec3 aFixedLight;
attribute float aFormat;
attribute vec2 aPatternUv;
varying vec2 d4Uv;
varying vec2 d4PatternUv;
varying vec4 d4Slot;
varying vec4 d4Rough;
varying vec4 d4Metal;
varying vec4 d4Effects;
varying vec3 d4FixedMain;
varying vec3 d4FixedDark;
varying vec3 d4FixedLight;
varying float d4Format;
`;
const vertexBody = /* glsl */`
d4Uv=uv; d4PatternUv=aPatternUv; d4Slot=aSlot; d4Rough=aRough; d4Metal=aMetal;
d4Effects=aEffects; d4FixedMain=aFixedMain; d4FixedDark=aFixedDark; d4FixedLight=aFixedLight;
d4Format=aFormat;
`;
const fragmentPars = /* glsl */`
uniform vec3 uPal[16];
uniform sampler2D tMask;
uniform sampler2D tLuma;
uniform sampler2D tPattern;
uniform vec2 uMaskSize;
uniform vec2 uLumaSize;
uniform vec2 uPatternSize;
uniform float uMaskMaxMip;
uniform float uLumaMaxMip;
uniform float uPatternMaxMip;
uniform float uFormat;
uniform float uPattern;
uniform vec2 uPatternScale;
uniform vec4 uPatternRect;
uniform vec4 uRough;
uniform float uFootRough;
uniform float uNight;
uniform float uWet;
uniform float uLitBoost;
uniform float uSheen;
uniform float uCoverage;
uniform float uGarmentReflective;
varying vec2 d4Uv;
varying vec2 d4PatternUv;
varying vec4 d4Slot;
varying vec4 d4Rough;
varying vec4 d4Metal;
varying vec4 d4Effects;
varying vec3 d4FixedMain;
varying vec3 d4FixedDark;
varying vec3 d4FixedLight;
varying float d4Format;
vec3 d4c;
float d4r;
float d4metal;
float d4band;
vec4 d4Read(sampler2D tex,vec2 uv,vec2 size,float maxMip) {
 vec2 dx=dFdx(uv)*size,dy=dFdy(uv)*size;
 float level=clamp(0.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1.0)),0.0,maxMip);
 return textureLod(tex,uv,level);
}
vec3 d4Colour(float slot) {
 int s=int(slot+0.5);
 if(d4Effects.w>0.5) {
  if(s==13)return d4FixedMain;
  if(s==14)return d4FixedDark;
  if(s==15)return d4FixedLight;
 }
 return uPal[s];
}
`;
const mapBody = /* glsl */`
// npc5:packed-tint
// aFormat=2 is a solid procedural helmet, sharing the same program and atlas.
vec4 d4m=d4Format>1.5?vec4(1.0,0.0,0.0,0.5):d4Read(tMask,d4Uv,uMaskSize,uMaskMaxMip);
vec4 d4l=d4Read(tLuma,d4Uv,uLumaSize,uLumaMaxMip);
if(d4Format<1.5 && uCoverage>0.5 && d4l.g<0.5)discard;
float d4f=uFormat<0.0?d4Format:uFormat;
vec4 d4w=d4f<0.5?d4m:vec4(d4m.rgb,0.0);
float d4rest=max(0.0,1.0-dot(d4w,vec4(1.0)));
float d4L=d4f<0.5?d4l.r:d4m.a;
vec3 d4top=uPal[0];
if(uPattern>0.5 && uPattern<5.5) {
 vec2 patternUv=uPatternRect.xy+fract(d4PatternUv*uPatternScale)*uPatternRect.zw;
 float ink=d4Read(tPattern,patternUv,uPatternSize,uPatternMaxMip).r;
 d4top=mix(d4top,uPal[12],ink);
}
d4c=d4f<0.5 ? d4w.r*d4top+d4w.g*uPal[1]+d4w.b*uPal[2]+d4w.a*uPal[8]+d4rest*uPal[3]
 : d4w.r*d4Colour(d4Slot.x)+d4w.g*d4Colour(d4Slot.y)+d4w.b*d4Colour(d4Slot.z)+d4rest*d4Colour(d4Slot.w);
vec4 d4weights=vec4(d4w.rgb,d4rest);
d4r=d4f<0.5?dot(d4weights,uRough)+d4w.a*uFootRough:dot(d4weights,d4Rough);
d4metal=d4f<0.5?0.0:dot(d4weights,d4Metal);
d4band=d4Effects.x>3.5?1.0:(d4Effects.x>2.5?d4w.b:(d4Effects.x>1.5?d4w.g:(d4Effects.x>0.5?d4w.r:0.0)));
if(d4f<0.5)d4band=max(d4band,uGarmentReflective*d4w.b);
float d4wetDark=mix(0.7,1.0,step(0.5,d4metal));
diffuseColor.rgb*=d4c*clamp(d4L*2.0,0.0,1.6)*mix(1.0,d4wetDark,uWet);
`;
function replaceOnce(source, marker, text) {
  if (source.split(marker).length !== 2) throw Error(`NPC5_SHADER_ANCHOR:${marker}`);
  return source.replace(marker, text);
}

/** One material per actor. format/profile are program variants; looks, texture
 * pages, prop triplets, night and wetness are data. Assignment goes through any
 * installed XB4 prototype setter and preserves the captured receiver/key. */
export function makePackedTint({ tier = 2, format = 'mixed', material, palette = Array(16).fill('#EDE7DA') } = {}) {
  if (!['mixed', 'garment', 'part'].includes(format) || !Number.isInteger(tier) || tier < 0 || tier > 3) throw Error('NPC5_TINT_OPTIONS');
  const m = material ?? (tier >= 2 ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0 }) : new THREE.MeshLambertMaterial({ color: 0xffffff }));
  if (!(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) throw Error('NPC5_LIT_MATERIAL');
  const u = {
    uPal: { value: linearPalette(palette) }, tMask: { value: null }, tLuma: { value: null }, tPattern: { value: null },
    uMaskSize: { value: new THREE.Vector2(1, 1) }, uLumaSize: { value: new THREE.Vector2(1, 1) }, uPatternSize: { value: new THREE.Vector2(1, 1) },
    uMaskMaxMip: { value: 0 }, uLumaMaxMip: { value: 0 }, uPatternMaxMip: { value: 0 },
    uFormat: { value: format === 'mixed' ? -1 : format === 'garment' ? 0 : 1 },
    uPattern: { value: 0 }, uPatternScale: { value: new THREE.Vector2(1, 1) }, uPatternRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uRough: { value: new THREE.Vector4(.85, .9, .85, .6) }, uFootRough: { value: .4 },
    uNight: { value: 0 }, uWet: { value: 0 }, uLitBoost: { value: tier >= 2 ? 1 : 0 },
    uSheen: { value: tier === 3 ? 1 : 0 }, uCoverage: { value: 0 }, uGarmentReflective: { value: 0 },
  };
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  const sourceKey = key === THREE.Material.prototype.customProgramCacheKey ? function() { return before.toString(); } : key;
  const seen = new WeakSet(); let disposed = false;
  m.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    if (seen.has(shader)) return;
    seen.add(shader);
    shader.vertexShader = replaceOnce(shader.vertexShader, '#include <common>', '#include <common>\n' + vertexPars);
    shader.vertexShader = replaceOnce(shader.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\n' + vertexBody);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <common>', '#include <common>\n' + fragmentPars);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <map_fragment>', mapBody);
    if (m.isMeshStandardMaterial) {
      shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <roughnessmap_fragment>', 'float roughnessFactor=mix(d4r,min(d4r,0.35),uWet);');
      shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <metalnessmap_fragment>', 'float metalnessFactor=d4metal;');
    }
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uLitBoost*uNight*(vec3(d4band*0.25)+d4c*d4Effects.y);');
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <opaque_fragment>',
      'outgoingLight+=uSheen*d4Effects.z*0.3*pow(1.0-abs(dot(normal,normalize(vViewPosition))),5.0)*reflectedLight.indirectDiffuse;\n' +
      'if(uLitBoost>0.5 && d4Effects.y>0.5)outgoingLight=totalEmissiveRadiance;\n#include <opaque_fragment>');
    Object.assign(shader.uniforms, u);
  };
  // Keep the host key first and add only the NPC5 lit profile/tint variant.
  const kind = format;
  m.customProgramCacheKey = function() { return sourceKey.call(this) + `|d4-tint-${kind}-${m.isMeshLambertMaterial ? 'lambert' : 'standard'}`; };
  m.name = 'npc5-packed-tint';
  return {
    material: m, uniforms: u,
    setPalette(hex) { const p = linearPalette(hex); p.forEach((c, i) => u.uPal.value[i].copy(c)); },
    update({ night = u.uNight.value, wet = u.uWet.value, pattern = u.uPattern.value, reflectiveTrim = u.uGarmentReflective.value } = {}) {
      u.uNight.value = clamp(night); u.uWet.value = clamp(wet); u.uPattern.value = Number(String(pattern).replace('PT', '')) || 0;
      u.uGarmentReflective.value = reflectiveTrim ? 1 : 0;
    },
    bindDraw(draw, textures, renderer) {
      for (const [role, uniform] of [['mask', 'Mask'], ['luma', 'Luma'], ['pattern', 'Pattern']]) {
        const texture = textures.get(draw[role + 'Id'] ?? draw.maskId);
        if (!texture) throw Error(`NPC5_DRAW_TEXTURE:${role}`);
        u['t' + uniform].value = texture;
        u['u' + uniform + 'Size'].value.set(texture.image.width, texture.image.height);
        u['u' + uniform + 'MaxMip'].value = texture.userData.npc5MaxMip ?? 0;
      }
      u.uCoverage.value = draw.coverage ? 1 : 0;
      u.uRough.value.fromArray(draw.roughness ?? [.85, .9, .85, .6]);
      u.uFootRough.value = draw.footRoughness ?? .4;
      u.uPatternScale.value.fromArray(draw.patternScale ?? [1, 1]);
      u.uPatternRect.value.fromArray(draw.patternRect ?? [0, 0, 1, 1]);
      // r186 built-in materials upload custom uniforms on material/target
      // changes. Reassert the SAME public target to refresh consecutive groups;
      // do not spoof isShaderMaterial or change renderer/material prototypes.
      if (renderer?.setRenderTarget) renderer.setRenderTarget(renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel());
    },
    dispose() { if (disposed) return; disposed = true; m.dispose(); },
    info: () => ({ disposed, format, tier }),
  };
}
