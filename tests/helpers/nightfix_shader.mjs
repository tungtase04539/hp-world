// Offline capture of real material hooks. The caller installs its Node import
// map/DOM fixture explicitly; importing this helper has no loader side effects.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const step = (edge, x) => x < edge ? 0 : 1;
export const hat = (a, c, w) => Math.max(0, 1 - Math.abs(a - c) / w);
export const shaSource = s => s.replace(/\r\n/g, '\n');

export async function captureFacade(root, cityx = false, webgl2 = true, unlit = false) {
  const url = p => pathToFileURL(path.resolve(root, p)).href;
  const THREE = await import('three');
  const {fabricMaterial} = await import(url('js/citygen.js'));
  if (unlit) (await import(url('js/post.js'))).installToneMapping({});
  const previous = globalThis.Worker;
  globalThis.Worker = class { postMessage() {} };
  let material;
  try { material = fabricMaterial(); }
  finally { if (previous) globalThis.Worker = previous; else delete globalThis.Worker; }
  let assets;
  if (cityx) {
    const {createCityxMaterials} = await import(url('js/cityx_materials.js'));
    assets = createCityxMaterials(material); material = assets.facade;
  }
  const shader = {vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {}};
  material.onBeforeCompile(shader, {capabilities: {isWebGL2: webgl2}});
  const cacheKey = material.customProgramCacheKey();
  assets?.dispose();
  const atlas = await import(url('js/facade_atlas.js'));
  const {GROUND_H} = await import(url('js/buildings_data.js'));
  const expand = source => source.replace(/#include <(\w+)>/g, (_, name) => expand(THREE.ShaderChunk[name]));
  return {shader: shader.fragmentShader, expanded: expand(shader.fragmentShader), vertex: shader.vertexShader,
    cacheKey, cityx, MOD: {...atlas.MOD}, GROUND_H, SIGN_Y: atlas.SIGN_Y,
    SHUTTER_FOOT_GAP: atlas.SHUTTER_FOOT_GAP ?? atlas.OPEN_BOX.G_SHUT1[3]};
}

// Check the generated GLSL against the source constants before evaluating the
// known classification formulas. No dynamic JS evaluation of shader text.
export function classificationPort(shader, {MOD: M, GROUND_H, SIGN_Y, SHUTTER_FOOT_GAP, cityx = false}) {
  const upperIds = [...new Set(Object.entries(M).filter(([name]) => name.startsWith('U_')).map(([, id]) => id))].sort((a, b) => a - b);
  const runs = [];
  for (const id of upperIds) { const last = runs.at(-1); if (last && id === last[1] + 1) last[1] = id; else runs.push([id, id]); }
  const upper = runs.map(([a, b]) => a === b ? `abs(m - ${a}.0) < 0.5` : `(m >= ${a - 0.5} && m < ${b + 0.5})`).join(' || ');
  const detail = ['D_RAIL', 'D_DOOR'].map(k => `abs(m - ${M[k]}.0) < 0.5`).join(' || ');
  const sides = Object.entries(M).filter(([name]) => name.startsWith('S_')).map(([, id]) => id);
  const side = cityx ? ' || ' + sides.map(id => `abs(m - ${id}.0) < 0.5`).join(' || ') : '';
  const sample = shader.match(/if \(([^\n]+)\) \{\s*(?:#ifdef GL_EXT_shader_texture_lod\s*)?fabGlass =/);
  assert.ok(sample, 'glass sample predicate');
  const forms = [upper + side, upper + ' || ' + detail + side,
    upper + ` || ((${detail}) && emissive.r > 0.0)` + side];
  const form = forms.indexOf(sample[1]);
  assert.ok(form >= 0, `unknown glass sample predicate: ${sample[1]}`);
  assert.equal(shader.match(/if \(([^\n]+)\) \{\s*\/\/ Upper-floor masks/)?.[1], upper + side);
  assert.ok(shader.includes('float wW = clamp((a - 0.80) / 0.12, 0.0, 1.0);'));
  assert.ok(shader.includes('float gW = hat(a, 0.75, 0.125), kW = hat(a, 0.5, 0.125), sW = hat(a, 0.25, 0.125), tW = clamp((0.125 - a) / 0.125, 0.0, 1.0);'));
  assert.ok(shader.includes('wW = clamp((a * 255.0 - 128.0 - 63.0 * gW) / 127.0, 0.0, 1.0 - gW);'));
  assert.doesNotMatch(shader, /float sk = smoothstep/, 'port covers the shipping decode, no debug soft masks');
  const night = shader.match(/float nightGlass = ([^;]+);/);
  if (night) assert.equal(night[1], `(${detail}) ? clamp(fabGlass, 0.0, 1.0) : (gW / sum)`);
  const gate = shader.match(/lit \*= ([^;]+);/);
  // Normalize only numeric spelling (3.90 and 3.9 are the same GLSL float).
  const numbers = s => s.replace(/\b\d+\.\d+\b/g, n => String(Number(n)));
  if (gate) assert.equal(numbers(gate[1]), numbers(`(isG < 0.5 ? 1.0 : abs(m - ${M.G_WARE}.0) < 0.5 ? 0.0 : abs(m - ${M.G_SHUT0}.0) < 0.5 ? step(${SIGN_Y[0]} / ${GROUND_H}, f.y) : abs(m - ${M.G_SHUT1}.0) < 0.5 ? 1.0 - step(${SHUTTER_FOOT_GAP} / ${GROUND_H}, f.y) + step(${SIGN_Y[0]} / ${GROUND_H}, f.y) : 1.0)`));
  const decodes = m => upperIds.includes(m) || cityx && sides.includes(m);
  const isDetail = m => m === M.D_RAIL || m === M.D_DOOR;
  const samples = (m, nightFactor = 1) => decodes(m) || form > 0 && isDetail(m) && (form === 1 || nightFactor > 0);
  return {
    samples, decodes,
    weights(m, a, membership) {
      let w = clamp((a - .8) / .12, 0, 1), g = hat(a, .75, .125), k = hat(a, .5, .125), s = hat(a, .25, .125), t = clamp((.125 - a) / .125, 0, 1);
      if (decodes(m)) {
        g = samples(m) ? clamp(membership, 0, 1) : 0;
        w = clamp((a * 255 - 128 - 63 * g) / 127, 0, 1 - g);
        k = 1 - g - w; s = t = 0;
      }
      const sum = Math.max(w + g + k + s + t, 1e-3);
      return [w, g, k, s, t].map(x => x / sum);
    },
    nightGlass(m, membership, normalizedGlass) {
      return night && isDetail(m) ? clamp(samples(m) ? membership : 0, 0, 1) : normalizedGlass;
    },
    lit(m, isG, fy, selected = 1) {
      const sign = step(SIGN_Y[0] / GROUND_H, fy), gap = 1 - step(SHUTTER_FOOT_GAP / GROUND_H, fy);
      return selected * (!gate || isG < .5 ? 1 : m === M.G_WARE ? 0 : m === M.G_SHUT0 ? sign : m === M.G_SHUT1 ? gap + sign : 1);
    },
  };
}
