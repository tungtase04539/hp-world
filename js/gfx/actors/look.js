import * as THREE from 'three';
import { ACTOR_LOOK } from './look_data.js';
import { contactOcclusionPatch, insertActorChunk } from './contact.js';
import { parseGfx2 } from '../flags.js';
import { WEATHER_WET_U } from '../../weather.js';
import { qaAllowed } from '../../qagate.js';

const patched = new WeakSet();
const cheapMaterials = new WeakSet();
let override = null, cached = undefined, patches = [], compiled = false, cachedKey = null, patchedCount = 0;
const classId = name => ACTOR_LOOK.classIds.indexOf(name);
const number = x => Number.isInteger(x) ? x + '.0' : String(x);
const bit = (opt, n) => (Math.floor(opt / 2 ** n) & 1) !== 0;
/** Pure channel classifier; no import from models_kit (which imports us). */
export function kitActorClass({ ch = -1, opt = 0, rough = .8, metal = 0, lum = 1 } = {}) {
  const rule = ACTOR_LOOK.classTable.channels[Math.round(ch)];
  if (rule === 'fixed') {
    const f = ACTOR_LOOK.classTable.fixed;
    return metal > f.metalThreshold ? 'metal' : rough <= f.glassMaxRoughness ? 'glass'
      : lum < f.rubberMaxLum && rough >= f.rubberMinRoughness ? 'rubber' : 'plastic';
  }
  if (rule?.startsWith('shorts')) return bit(opt, ACTOR_LOOK.classTable.bits[rule]) ? 'skin' : 'cloth';
  if (rule?.startsWith('sleeve')) return bit(opt, ACTOR_LOOK.classTable.bits[rule]) ? 'cloth' : 'skin';
  return rule || 'other';
}
const fixed = ACTOR_LOOK.classTable.fixed;
/** Generated from the same channel table as kitActorClass. Integer IDs are flat. */
export const KIT_CLASS_GLSL = /* glsl */`
int xb7_classFor(int xb7_ch, float xb7_opt, float xb7_rough, float xb7_metal, float xb7_lum) {
${ACTOR_LOOK.classTable.channels.map((rule, ch) => {
  let value;
  if (rule === 'fixed') value = `xb7_metal > ${number(fixed.metalThreshold)} ? ${classId('metal')} : xb7_rough <= ${number(fixed.glassMaxRoughness)} ? ${classId('glass')} : (xb7_lum < ${number(fixed.rubberMaxLum)} && xb7_rough >= ${number(fixed.rubberMinRoughness)}) ? ${classId('rubber')} : ${classId('plastic')}`;
  else if (/^(shorts|sleeve)/.test(rule)) {
    const test = `mod(floor(xb7_opt / ${number(2 ** ACTOR_LOOK.classTable.bits[rule])}), 2.0) > 0.5`;
    value = rule.startsWith('shorts') ? `${test} ? ${classId('skin')} : ${classId('cloth')}` : `${test} ? ${classId('cloth')} : ${classId('skin')}`;
  } else value = String(classId(rule));
  return ` if (xb7_ch == ${ch}) return ${value};`;
}).join('\n')}
 return ${classId('other')};
}
`;
/** Exactly XB4c's pure kit-seed permutation and G-normalised linear colours. */
export function headlampClassFor(seed) {
  const r = ACTOR_LOOK.headlampRule;
  const index = (((seed & 255) * r.multiply + r.add) & 255) < Math.round(r.seedCount * ACTOR_LOOK.lampClasses[0].share) ? 0 : 1;
  return ACTOR_LOOK.lampClasses[index];
}
export function headlampMask() {
  const mask = new Uint32Array(16);
  for (let seed = 0; seed < 256; seed++) {
    const id = ACTOR_LOOK.lampClasses.findIndex(c => c.id === headlampClassFor(seed).id);
    mask[seed >>> 4] |= id << ((seed & 15) * 2);
  }
  return mask;
}
export const KIT_VERTEX_PARS_GLSL = /* glsl */`
// xb7:kit:pars
flat out int xb7_actorClass;
flat out int xb7_headClass;
uniform uvec4 xb7_headMask[4];
${KIT_CLASS_GLSL}
`;
export const KIT_CLASS_VERTEX_GLSL = /* glsl */`
// xb7:kit:class
{
 int xb7_ch = int(floor(aKit.x + 0.5));
 float xb7_lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
 xb7_actorClass = xb7_classFor(xb7_ch, aOpt, vKitRM.x, vKitRM.y, xb7_lum);
${['paint', 'skin', 'cloth', 'glass'].map(name => {
 const [lo, hi] = ACTOR_LOOK.classes[name].roughness;
 return ` if (xb7_actorClass == ${classId(name)}) vKitRM.x = clamp(vKitRM.x, ${number(lo)}, ${number(hi)});`;
}).join('\n')}
 uint xb7_seed = uint(floor(aOpt / 8192.0)) & 255u;
 uint xb7_word = xb7_headMask[int(xb7_seed >> 6u)][int((xb7_seed >> 4u) & 3u)];
 xb7_headClass = int((xb7_word >> ((xb7_seed & 15u) * 2u)) & 3u);
}
`;
export const KIT_FRAGMENT_PARS_GLSL = /* glsl */`
// xb7:kit:fragment:pars
flat in int xb7_actorClass;
flat in int xb7_headClass;
uniform vec3 xb7_headColors[3];
`;
export const HEADLAMP_FRAGMENT_GLSL = /* glsl */`
// xb7:lamp:recolor
if ((vKitLamp > 0.5 && vKitLamp < 1.5) || (vKitLamp > 4.5 && vKitLamp < 6.5)) {
 vec3 xb7_chroma = xb7_headColors[xb7_headClass];
 float xb7_emissionY = dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722));
 totalEmissiveRadiance = xb7_chroma * (xb7_emissionY / dot(xb7_chroma, vec3(0.2126, 0.7152, 0.0722)));
}
`;
export const WET_FRAGMENT_PARS_GLSL = /* glsl */`
// xb7:wet:pars
uniform float xb7_wet;
uniform float xb7_debug;
vec3 xb7_wetRow(int xb7_class) {
${ACTOR_LOOK.classIds.map((name, i) => {
 const r = ACTOR_LOOK.wet.classes[ACTOR_LOOK.wet.classRows[name]];
 return ` if (xb7_class == ${i}) return vec3(${number(r.albedoWetMul)}, ${number(r.satWetMul)}, ${number(r.roughWet)}); // ${r.id}`;
}).join('\n')}
 return vec3(1.0);
}
float xb7_surfaceWetness(vec3 xb7_n) {
 float xb7_y = clamp(xb7_n.y, -1.0, 1.0);
 return xb7_wet * (xb7_y >= 0.0 ? mix(${number(ACTOR_LOOK.wet.vertical)}, 1.0, xb7_y) : mix(${number(ACTOR_LOOK.wet.vertical)}, ${number(ACTOR_LOOK.wet.underside)}, -xb7_y));
}
`;
// Both kit and GLTF use the same code; GLTF declares a constant cloth class.
export const WET_ALBEDO_GLSL = /* glsl */`
// xb7:wet:albedo
 // Face/interpolated geometric world normal, available before normal_fragment_begin.
 #ifdef FLAT_SHADED
 vec3 xb7_n = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
 #else
 vec3 xb7_n = normalize(vNormal);
 #ifdef DOUBLE_SIDED
 xb7_n *= gl_FrontFacing ? 1.0 : -1.0;
 #endif
 #endif
 xb7_n = normalize(xb7_n * mat3(viewMatrix));
float xb7_w = xb7_surfaceWetness(xb7_n);
vec3 xb7_row = xb7_wetRow(xb7_actorClass);
// Some kit panes bake a bright blue sky gradient into their vertex colour.
// XD1 veh.glass dark #101616 is the diffuse ceiling, never an albedo lift.
// Actual sky colour belongs to the specular probe, not this baked gradient.
if (xb7_actorClass == ${classId('glass')}) diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.00518152, 0.00802319, 0.00802319));
// Keep dark navy/black fabric matte, including when wet. This is evaluated
// from the original albedo, before XD6's multiplicative darkening.
float xb7_clothSheen = xb7_actorClass == ${classId('cloth')} ? smoothstep(0.03, 0.08, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))) : 1.0;
diffuseColor.rgb *= mix(1.0, xb7_row.x, xb7_w);
float xb7_y = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
diffuseColor.rgb = mix(vec3(xb7_y), diffuseColor.rgb, mix(1.0, xb7_row.y, xb7_w));
`;
export const WET_ROUGHNESS_GLSL = /* glsl */`
// xb7:wet:rough
#ifdef STANDARD
roughnessFactor = mix(roughnessFactor, mix(roughnessFactor, xb7_row.z, xb7_clothSheen), xb7_w);
#endif
`;
const glassContrastY = Number(ACTOR_LOOK.classes.glass.source.match(/; ambient contrast ceiling Y ([0-9.]+)/)?.[1]);
if (!(glassContrastY > 0 && glassContrastY <= .02)) throw Error('xb7: missing generated glass contrast bound');
const CONTRAST_GLSL = /* glsl */`
// xb7:contrast:ambient
reflectedLight.indirectSpecular *= xb7_clothSheen;
#ifdef STANDARD
if (xb7_actorClass == ${classId('glass')}) {
 // Budget the actual lit ambient diffuse + specular, not unlit albedo.
 // Otherwise the hemisphere/environment already exceeds the contrast target
 // before specular is added. Preserve direct highlights and grazing reflection.
 float xb7_directY = dot(reflectedLight.directDiffuse + reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722));
 float xb7_diffuseY = dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722));
 float xb7_specY = dot(reflectedLight.indirectSpecular, vec3(0.2126, 0.7152, 0.0722));
 float xb7_limit = max(0.0, ${number(glassContrastY)} - xb7_directY);
 float xb7_grazing = pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 5.0);
 float xb7_ambientScale = mix(min(1.0, xb7_limit / max(xb7_diffuseY + xb7_specY, 0.000001)), 1.0, xb7_grazing);
 reflectedLight.indirectDiffuse *= xb7_ambientScale;
 reflectedLight.indirectSpecular *= xb7_ambientScale;
}
#endif
`;
export const DEBUG_CLASS_GLSL = /* glsl */`
// xb7:debug:class
if (xb7_debug > 0.5) {
 // QA only: deterministic ID in byte R, no lighting/tone mapping.
 gl_FragColor = vec4(float(xb7_actorClass + 1) / 255.0, 0.0, 0.0, 1.0);
}
`;
function hash(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function lookKey() { return cachedKey ??= hash(JSON.stringify(ACTOR_LOOK) + JSON.stringify(patches.map(p => [p.id, p.cacheKey]))); }
function profile(cheap = false) { return globalThis.window?.__hp?.gfx?.profile?.id || override?.profile?.id || override?.profile || (cheap ? 'T1' : 'T2'); }
function cheapPath() { return override?.cheapPath || ACTOR_LOOK.cheapPath; }
function diagnostic(cheap = false) {
  const gfx = globalThis.window?.__hp?.gfx;
  if (gfx) gfx.actors = { on: true, key: lookKey(), profile: profile(cheap), cheapPath: cheapPath(), patched: patchedCount, classMask: (1 << ACTOR_LOOK.classIds.length) - 1, patches: patches.map(p => p.id) };
}
export function isActorMaterial(material) { return patched.has(material); }
export function registerActorPatch(patch) {
  if (patches.some(p => p.id === patch?.id)) return;
  if (compiled) throw Error('xb7: actor program already compiled; register before first compile');
  if (!patch?.id || typeof patch.appliesTo !== 'function' || typeof patch.transform !== 'function' || typeof patch.cacheKey !== 'string') throw Error('xb7: invalid actor patch');
  patches.push(patch); cachedKey = null;
}
export function setActorLookOverride(value) {
  override = value; cached = undefined; patches = []; compiled = false; cachedKey = null;
}
function selected(material) { return patches.filter(p => p.appliesTo(material)); }
const knownSuffixes = new Set();
function suffix(key, material, cheap) {
  let clean = String(key);
  for (const old of [...knownSuffixes].sort((a, b) => b.length - a.length)) clean = clean.split(old).join('');
  const keys = selected(material).map(p => p.cacheKey);
  // XB7's code is profile-independent. A boot-time fallback is diagnostic only:
  // putting T2 in the key would retain a second, identical T3/T2M program later.
  // Three already keys the material/maps/defines; profile-specific registered
  // patches must describe their actual shader variant in their own cacheKey.
  const tail = '|xb7:' + lookKey() + (material.isMeshLambertMaterial ? ':lambert' : ':standard') + (keys.length ? '|' + keys.join('|') : '');
  knownSuffixes.add(tail); diagnostic(cheap);
  return clean + tail;
}
function parts(shader, material, kind, renderer) {
  compiled = true;
  if (!shader.fragmentShader.includes('// xb7:wet:albedo\n')) {
    let v = shader.vertexShader, f = shader.fragmentShader;
    if (kind === 'kit') {
      v = insertActorChunk(v, 'common', KIT_VERTEX_PARS_GLSL);
      v = insertActorChunk(v, 'beginnormal_vertex', KIT_CLASS_VERTEX_GLSL, false);
      f = insertActorChunk(f, 'common', KIT_FRAGMENT_PARS_GLSL);
      f = insertActorChunk(f, 'lights_fragment_begin', HEADLAMP_FRAGMENT_GLSL, false);
      shader.uniforms.xb7_headMask = { value: headlampMask() };
      shader.uniforms.xb7_headColors = { value: ACTOR_LOOK.lampClasses.map(c => new THREE.Vector3(...c.color)) };
    } else f = insertActorChunk(f, 'common', `const int xb7_actorClass = ${classId('cloth')};`);
    f = insertActorChunk(f, 'common', WET_FRAGMENT_PARS_GLSL);
    f = insertActorChunk(f, 'color_fragment', WET_ALBEDO_GLSL);
    f = insertActorChunk(f, 'normal_fragment_begin', WET_ROUGHNESS_GLSL, false);
    f = insertActorChunk(f, 'aomap_fragment', CONTRAST_GLSL);
    f = insertActorChunk(f, 'dithering_fragment', DEBUG_CLASS_GLSL);
    shader.vertexShader = v; shader.fragmentShader = f;
    shader.uniforms.xb7_wet = WEATHER_WET_U;
    shader.uniforms.xb7_debug = { value: override?.debugClass === true ? 1 : 0 };
    contactOcclusionPatch(kind).transform(shader, renderer);
  }
  // Registry patches have their own idempotence markers (XB4 contract).
  // Per-shader WeakSet also protects third-party transforms through reentry.
  let seen = shaderPatches.get(shader); if (!seen) shaderPatches.set(shader, seen = new Set());
  for (const patch of selected(material)) if (!seen.has(patch.id)) { patch.transform(shader, renderer); seen.add(patch.id); }
  diagnostic(cheapMaterials.has(material));
}
const shaderPatches = new WeakMap();
function sourceProgramKey(material, before) {
  const key = material.customProgramCacheKey;
  // Three's default key reads this.onBeforeCompile. After composition that is
  // our shared wrapper, so retain the source hook's identity, still lazily.
  return key === THREE.Material.prototype.customProgramCacheKey ? () => before.toString() : key;
}
function applyKit(material) {
  if (patched.has(material)) return material;
  const before = material.onBeforeCompile, key = sourceProgramKey(material, before);
  material.onBeforeCompile = function(shader, renderer) { before.call(this, shader, renderer); parts(shader, material, 'kit', renderer); };
  material.customProgramCacheKey = function() { return suffix(key.call(this), material, false); };
  patched.add(material); patchedCount++; return material;
}
function applySkinned(material) {
  if (patched.has(material)) return material;
  if ('roughness' in material && !material.roughnessMap) material.roughness = THREE.MathUtils.clamp(material.roughness, .45, .9);
  // Each getter returns a stable composition of the assignment current at that
  // point. A later npc4 wrapper may call that snapshot without recursion.
  const initialKey = sourceProgramKey(material, material.onBeforeCompile);
  let compile, cacheKey;
  const compose = before => function(shader, renderer) {
    before?.call(this, shader, renderer);
    parts(shader, material, 'skinned', renderer);
  };
  const composeKey = before => function() { return suffix(before.call(this), material, cheapMaterials.has(material)); };
  compile = compose(material.onBeforeCompile);
  cacheKey = composeKey(initialKey);
  Object.defineProperties(material, {
    onBeforeCompile: { configurable: true, enumerable: true, get: () => compile, set: fn => { compile = compose(fn); } },
    customProgramCacheKey: { configurable: true, enumerable: true, get: () => cacheKey, set: fn => { cacheKey = composeKey(fn); } },
  });
  patched.add(material); patchedCount++; return material;
}
function cheap(m) {
  const Material = cheapPath() === 'lambert' ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const result = new Material({ color: m.color, map: m.map, alphaTest: m.alphaTest, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite });
  if (result.isMeshStandardMaterial) {
    // A scalar alone cannot represent source roughness * texture.g. Keep the
    // same lighting inputs as the full N1 material; XH1 owns the hardware cost.
    result.roughnessMap = m.roughnessMap;
    result.normalMap = m.normalMap;
    result.normalMapType = m.normalMapType;
    if (m.normalScale) result.normalScale.copy(m.normalScale);
    result.roughness = m.roughnessMap ? m.roughness : THREE.MathUtils.clamp(m.roughness ?? .8, .45, .9);
    result.metalness = 0;
  }
  cheapMaterials.add(result); return result;
}
export function actorLook() {
  if (cached !== undefined) return cached;
  const on = override ? override.actors : globalThis.location ? parseGfx2(globalThis.location.search, { qa: qaAllowed() }).has('actors') : false;
  cached = on ? { get key() { return lookKey(); }, profile, applyKit, applySkinned, cheap } : null;
  return cached;
}
