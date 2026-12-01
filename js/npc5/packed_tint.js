import * as THREE from 'three';

export const NPC5_MATERIALS = Object.freeze({
  cotton: [.85, 0], linen: [.9, 0], denim: [.9, 0], knit: [.95, 0],
  polyester: [.55, 0], windbreaker: [.55, 0], silk: [.5, 0], leather: [.6, 0],
  rubber: [.4, 0], PVC: [.4, 0], oilskin: [.4, 0], hivis: [.7, 0],
  reflective: [.35, 0], plastic: [.35, 0], metal: [.4, .8], brass: [.4, .8],
  skin: [.6, 0], hair: [.55, 0], trumpet: [.25, .8],
});
export const NPC5_MORPHS = Object.freeze(['jawW', 'faceL', 'cheek', 'noseW', 'noseB', 'browR', 'eyeH',
  'eyeS', 'lipF', 'chin', 'sag', 'build_slim', 'build_heavy', 'build_athletic']);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const linear = n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
export function npc5Surface(part, kit) {
  if (part.surface) return [...part.surface];
  const kind = part.kind, id = part.designId;
  const material = id === 'trumpet' ? 'trumpet' : part.material ?? (kind === 'prop' ? kit?.props?.find(p => p.id === id)?.material
    : ['garment', 'classB'].includes(kind) && id === 'G13' ? 'silk'
    : kind === 'garment' && id === 'G07' ? 'windbreaker' : kind === 'garment' && id === 'G12' ? 'knit'
    : kind === 'garment' && id === 'G18' ? 'denim'
    : kind === 'footwear' ? ['F04', 'F06', 'F09'].includes(id) ? 'leather' : ['F01', 'F02', 'F05', 'F08'].includes(id) ? 'rubber' : 'cotton'
    : kind === 'hair' ? 'hair' : ['body', 'face', 'faceAccessory'].includes(kind) ? 'skin' : kind === 'headwear' ? 'plastic'
    : id === 'O03' || id === 'O07' || id === 'O13' ? 'rubber' : ['O06', 'O24'].includes(id) ? 'leather' : id === 'O04' ? 'hivis' : 'cotton');
  return [...(NPC5_MATERIALS[material] ?? NPC5_MATERIALS.cotton), +(id === 'O04'), +!!part.emissiveOnly];
}
export function linearColour(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw Error('NPC5_COLOUR');
  return [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
}

/** D4 source-contract palettes are authoritative, including its rounded ink. */
export function npc5Palette(look, { contract, kit, propId = look.prop } = {}) {
  const row = contract?.palette?.looks?.find(p => p.row === look.n);
  if (row) {
    const hex = [...row.hex];
    const prop = row.propFixed.find(p => p.id === propId) ?? contract.propBindings?.find(p => p.id === propId);
    if (prop) hex.splice(13, 3, ...(prop.hex ?? prop.slots13to15));
    if (hex.length !== 16) throw Error('NPC5_PALETTE_16');
    return hex.map(linearColour);
  }
  if (look.paletteLinear) {
    if (look.paletteLinear.length !== 16 || look.paletteLinear.some(c => c.length !== 3 || c.some(v => !Number.isFinite(v) || v < 0))) throw Error('NPC5_PALETTE_16');
    return look.paletteLinear.map(c => [...c]);
  }
  if (!kit) throw Error('NPC5_PALETTE_CONTRACT');
  const cloth = id => kit.cloth[id]?.[0] ?? '#EDE7DA';
  const bag = look.overlays?.find(p => ['O17', 'O18', 'O19', 'O21', 'O24', 'O26'].includes(p.id));
  const fixed = kit.props.find(p => p.id === propId)?.slots13to15 ?? Array(3).fill('#EDE7DA');
  const values = [cloth(look.palette.top), cloth(look.palette.bottom), cloth(look.palette.trim), kit.skin[look.skin]?.[0],
    kit.hairColour[look.hairColour]?.[0], cloth(look.overlays?.[0]?.colour), cloth(look.overlays?.[1]?.colour),
    cloth(look.head?.colour), cloth(look.foot?.colour), cloth(bag?.colour), Object.values(kit.lip)[look.n % 3],
    Object.values(kit.iris)[look.n % 2], '#EDE7DA', ...fixed].map(v => linearColour(v ?? '#EDE7DA'));
  const top = values[0], y = top[0] * .2126 + top[1] * .7152 + top[2] * .0722;
  values[12] = top.map(n => y > .25 ? n * .65 : n + (1 - n) * .35);
  return values;
}

/** CPU reference of the published colour equation; mask components are linear. */
export function samplePackedTint({ format = 'PartTint', mask, luma, palette, slots = [10, 4, 11, 3], pattern = 0 }) {
  const garment = format === 'GarmentTint', w = garment ? mask : [...mask.slice(0, 3), 0];
  const rest = Math.max(0, 1 - w.reduce((n, v) => n + v, 0));
  const top = palette[0].map((v, i) => v * (1 - pattern) + palette[12][i] * pattern);
  const ids = garment ? [0, 1, 2, 8] : slots, L = garment ? luma : mask[3];
  return [0, 1, 2].map(c => (w.reduce((n, v, i) => n + v * (garment && !i ? top[c] : palette[ids[i]][c]), 0)
    + rest * palette[garment ? 3 : slots[3]][c]) * clamp(L * 2, 0, 1.6));
}

const vertexPars = /* glsl */`
attribute vec4 aSlot;
attribute vec4 aSurface;
attribute float aLayer;
attribute float aPropIndex;
attribute vec2 aPatternUV;
attribute vec3 aRideDelta;
attribute vec3 aRideNormalDelta;
attribute float aWear;
attribute float aSheen;
uniform float uRiding;
varying vec2 npc5_uv;
varying vec2 npc5_patternUV;
flat varying vec4 npc5_slot;
flat varying vec4 npc5_surface;
flat varying float npc5_layer;
flat varying float npc5_prop;
flat varying float npc5_wear;
flat varying float npc5_sheen;
`;
const fragmentPars = /* glsl */`
uniform vec3 uPal[16];
uniform vec3 uPropPal[6];
uniform vec4 uRough;
uniform float uFootRough;
uniform float uNight;
uniform float uPattern;
uniform vec2 uPatternScale;
uniform float uReflectTrim;
uniform sampler2D tMask0;
uniform sampler2D tMask1;
uniform sampler2D tMask2;
uniform sampler2D tMask3;
uniform sampler2D tMask4;
uniform sampler2D tMask5;
uniform sampler2D tMask6;
uniform sampler2D tMask7;
uniform sampler2D tLuma;
uniform sampler2D tPattern;
uniform sampler2D tOpacity;
uniform float uCutout;
uniform float uRiding;
uniform float uSheen;
uniform vec4 uMaxMip0;
uniform vec4 uMaxMip1;
uniform float uLumaMaxMip;
uniform float uPatternMaxMip;
uniform vec4 uPatternRect[6];
varying vec2 npc5_uv;
varying vec2 npc5_patternUV;
flat varying vec4 npc5_slot;
flat varying vec4 npc5_surface;
flat varying float npc5_layer;
flat varying float npc5_prop;
flat varying float npc5_wear;
flat varying float npc5_sheen;
vec4 npc5_tex(sampler2D tex, vec2 coord, float maximum) {
 vec2 size=vec2(textureSize(tex,0));
 vec2 dx=dFdx(coord)*size,dy=dFdy(coord)*size;
 float level=0.5*log2(max(max(dot(dx,dx),dot(dy,dy)),0.000001));
 return textureLod(tex,coord,clamp(level,0.0,maximum));
}
vec4 npc5_mask() {
 if(npc5_layer<0.5) return npc5_tex(tMask0,npc5_uv,uMaxMip0.x);
 if(npc5_layer<1.5) return npc5_tex(tMask1,npc5_uv,uMaxMip0.y);
 if(npc5_layer<2.5) return npc5_tex(tMask2,npc5_uv,uMaxMip0.z);
 if(npc5_layer<3.5) return npc5_tex(tMask3,npc5_uv,uMaxMip0.w);
 if(npc5_layer<4.5) return npc5_tex(tMask4,npc5_uv,uMaxMip1.x);
 if(npc5_layer<5.5) return npc5_tex(tMask5,npc5_uv,uMaxMip1.y);
 if(npc5_layer<6.5) return npc5_tex(tMask6,npc5_uv,uMaxMip1.z);
 return npc5_tex(tMask7,npc5_uv,uMaxMip1.w);
}
vec3 npc5_pal(float slot) {
 int i=int(slot+0.5);
 if(i>=13) return uPropPal[int(npc5_prop+0.5)*3+i-13];
 return uPal[i];
}
float npc5_pattern() {
 if(uPattern<0.5 || uPattern>5.5) return 0.0;
 vec2 p=fract(npc5_patternUV*uPatternScale);
 vec4 rect=uPatternRect[int(uPattern)-1];
 return npc5_tex(tPattern,p*rect.zw+rect.xy,uPatternMaxMip).r;
}
`;
const garmentTint = /* glsl */`
vec4 npc5_m=npc5_mask();
float npc5_L=npc5_tex(tLuma,npc5_uv,uLumaMaxMip).r;
float npc5_rest=max(0.0,1.0-dot(npc5_m,vec4(1.0)));
vec3 npc5_top=mix(uPal[0],uPal[12],npc5_pattern());
vec3 npc5_c=npc5_m.r*npc5_top+npc5_m.g*uPal[1]+npc5_m.b*uPal[2]+npc5_m.a*uPal[8]+npc5_rest*uPal[3];
float npc5_rough=dot(npc5_m.rgb,uRough.xyz)+npc5_m.a*uFootRough+npc5_rest*uRough.w;
float npc5_band=npc5_m.b*uReflectTrim;
`;
const partTint = /* glsl */`
vec4 npc5_m=npc5_mask();
float npc5_L=npc5_m.a;
float npc5_rest=max(0.0,1.0-dot(npc5_m.rgb,vec3(1.0)));
vec3 npc5_c=npc5_m.r*npc5_pal(npc5_slot.x)+npc5_m.g*npc5_pal(npc5_slot.y)+npc5_m.b*npc5_pal(npc5_slot.z)+npc5_rest*npc5_pal(npc5_slot.w);
float npc5_band=npc5_surface.z*npc5_m.b;
float npc5_rough=mix(npc5_surface.x,0.35,npc5_band);
`;

/** No XB7 registration: XB4's existing lit-material accessor remains the owner. */
export function makePackedTint({ tier = 2, format = 'PartTint', material, palette = Array.from({ length: 16 }, () => [1, 1, 1]),
  propPalettes, masks = [], luma, patternTexture, opacityTexture, pattern = 0, patternScale = [1, 1],
  roughness = [.85, .9, .85, .6], footRoughness = .6, reflectiveTrim = false,
  sheen = 0, patternRects = Array.from({ length: 6 }, (_, i) => [(16 + i % 3 * 160) / 512, (16 + Math.floor(i / 3) * 160) / 512, .25, .25]) } = {}) {
  if (!['GarmentTint', 'PartTint'].includes(format)) throw Error('NPC5_TINT_FORMAT');
  if (palette.length !== 16 || masks.length > 8) throw Error('NPC5_TINT_LAYOUT');
  const m = material ?? (tier === 3 ? new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, sheen: 1, sheenColor: 0xffffff, sheenRoughness: .5 })
    : tier === 2 ? new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }) : new THREE.MeshLambertMaterial());
  if (!m.isMeshStandardMaterial && !m.isMeshLambertMaterial) throw Error('NPC5_LIT_MATERIAL');
  if (m.userData.npc5Tint) throw Error('NPC5_ALREADY_TINTED');
  const u = { uPal: { value: palette.map(c => new THREE.Vector3(...c)) },
    uPropPal: { value: (propPalettes ?? [...palette.slice(13), ...palette.slice(13)]).map(c => new THREE.Vector3(...c)) },
    uRough: { value: new THREE.Vector4(...roughness) }, uFootRough: { value: footRoughness },
    uNight: { value: 0 }, uRiding: { value: 0 }, uSheen: { value: tier === 3 ? sheen : 0 }, uPattern: { value: pattern }, uPatternScale: { value: new THREE.Vector2(...patternScale) },
    uReflectTrim: { value: +reflectiveTrim }, tLuma: { value: luma ?? null },
    tPattern: { value: patternTexture ?? null }, tOpacity: { value: opacityTexture ?? null }, uCutout: { value: +!!opacityTexture },
    uMaxMip0: { value: new THREE.Vector4() }, uMaxMip1: { value: new THREE.Vector4() },
    uLumaMaxMip: { value: luma?.userData.npc5?.samplerMaxLevel ?? 0 }, uPatternMaxMip: { value: patternTexture?.userData.npc5?.samplerMaxLevel ?? 0 },
    uPatternRect: { value: patternRects.map(r => new THREE.Vector4(...r)) } };
  for (let i = 0; i < 8; i++) u['tMask' + i] = { value: masks[i] ?? masks[0] ?? null };
  for (let i = 0; i < 8; i++) u[i < 4 ? 'uMaxMip0' : 'uMaxMip1'].value.setComponent(i % 4, (masks[i] ?? masks[0])?.userData.npc5?.samplerMaxLevel ?? 0);
  const before = m.onBeforeCompile, beforeKey = m.customProgramCacheKey;
  // In particular, do not evaluate a source key early or replace a prototype accessor.
  const sourceKey = beforeKey === THREE.Material.prototype.customProgramCacheKey ? () => before.toString() : beforeKey;
  m.onBeforeCompile = function(shader, renderer) {
    before.call(this, shader, renderer);
    if (shader.fragmentShader.includes('// npc5:packed-tint')) return;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + vertexPars)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nnpc5_uv=uv; npc5_patternUV=aPatternUV; npc5_slot=aSlot; npc5_surface=aSurface; npc5_layer=aLayer; npc5_prop=aPropIndex; npc5_wear=aWear; npc5_sheen=aSheen;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal+=aRideNormalDelta*uRiding;')
      .replace('#include <skinbase_vertex>', '#include <skinbase_vertex>\n#ifdef USE_SKINNING\nif(uRiding>0.5 && aWear>3.5){boneMatX=getBoneMatrix(9.0);boneMatY=boneMatX;boneMatZ=boneMatX;boneMatW=boneMatX;}\n#endif')
      .replace('#include <skinning_vertex>', 'transformed+=aRideDelta*uRiding;\n#include <skinning_vertex>');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + fragmentPars)
      .replace('#include <map_fragment>', '// npc5:packed-tint\n' + (format === 'GarmentTint' ? garmentTint : partTint)
        + '\nif(uRiding>0.5 && npc5_wear>1.5 && npc5_wear<3.5) discard;\n'
        + (tier <= 1 ? 'if(npc5_surface.w>0.5) discard;\n' : '')
        + 'if(uCutout>0.5 && texture2D(tOpacity,npc5_uv).r<0.5) discard;\ndiffuseColor.rgb *= npc5_c*clamp(npc5_L*2.0,0.0,1.6);\n')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=npc5_rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=npc5_surface.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= ' + (format === 'GarmentTint' ? 'uSheen*clamp(npc5_m.r+npc5_m.g+npc5_m.b,0.0,1.0)' : 'npc5_sheen') + ';\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (tier >= 2
        ? 'totalEmissiveRadiance += vec3(npc5_band*0.25*uNight);\nif(npc5_surface.w>0.5){totalEmissiveRadiance+=npc5_c*uNight;diffuseColor.rgb=vec3(0.0);}\n' : ''));
    if (tier >= 2) shader.fragmentShader = shader.fragmentShader.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
      'vec3 outgoingLight = npc5_surface.w>0.5 ? totalEmissiveRadiance : totalDiffuse + totalSpecular + totalEmissiveRadiance;');
    Object.assign(shader.uniforms, u);
  };
  m.customProgramCacheKey = function() {
    return sourceKey.call(this) + '|d4-tint-' + format + (m.isMeshLambertMaterial ? ':lambert' : ':standard') + ':T' + tier;
  };
  m.userData.npc5Tint = { format, uniforms: u };
  // White base, no material-global albedo/roughness mutations in frame updates.
  return Object.freeze({ material: m, uniforms: u, format,
    setNight(n) { u.uNight.value = clamp(n); },
    dispose() { m.dispose(); } });
}
