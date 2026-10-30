// Offline capture of the real material hooks. No renderer, canvas or GPU.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import '../../tests/net/register.mjs';
register('../cityx_node_loader.mjs', import.meta.url);
const THREE = await import('three');
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const step = (edge, x) => x < edge ? 0 : 1;
export const hat = (a, c, w) => Math.max(0, 1 - Math.abs(a - c) / w);
export const shaSource = s => s.replace(/\r\n/g, '\n');

export async function captureFacade(root, cityx = false, webgl2 = true) {
  const url = p => pathToFileURL(path.resolve(root, p)).href;
  const {fabricMaterial} = await import(url('js/citygen.js'));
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
  assets?.dispose();
  const {MOD} = await import(url('js/facade_atlas.js'));
  return {shader: shader.fragmentShader, vertex: shader.vertexShader, MOD: {...MOD}};
}

// Compile only the scalar expressions read from the generated GLSL. The port
// deliberately refuses a changed decode formula instead of silently testing a
// stale reimplementation. Tests also pin the emission site and gate placement.
export function classificationPort(shader) {
  const scalar = (s, args) => new Function(...args, 'abs', 'clamp', 'step', `return (${s});`);
  const predicate = re => {
    const match = shader.match(re); assert.ok(match, `shader anchor: ${re}`);
    const fn = scalar(match[1], ['m']);
    return m => fn(m, Math.abs, clamp, step);
  };
  const samples = predicate(/if \(([^\n]+)\) \{\s*(?:#ifdef GL_EXT_shader_texture_lod\s*)?fabGlass =/);
  const decodes = predicate(/if \(([^\n]+)\) \{\s*\/\/ Upper-floor masks/);
  assert.ok(shader.includes('float wW = clamp((a - 0.80) / 0.12, 0.0, 1.0);'));
  assert.ok(shader.includes('float gW = hat(a, 0.75, 0.125), kW = hat(a, 0.5, 0.125), sW = hat(a, 0.25, 0.125), tW = clamp((0.125 - a) / 0.125, 0.0, 1.0);'));
  assert.ok(shader.includes('wW = clamp((a * 255.0 - 128.0 - 63.0 * gW) / 127.0, 0.0, 1.0 - gW);'));
  assert.doesNotMatch(shader, /float sk = smoothstep/, 'port covers the shipping decode, no debug soft masks');
  const night = shader.match(/float nightGlass = ([^;]+);/);
  const nightFn = night ? scalar(night[1], ['m', 'fabGlass', 'gW', 'sum']) : null;
  const gate = shader.match(/lit \*= ([^;]+);/);
  const gateFn = gate ? scalar(gate[1].replaceAll('f.y', 'fy'), ['m', 'isG', 'fy']) : null;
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
      return nightFn ? nightFn(m, samples(m) ? membership : 0, normalizedGlass, 1, Math.abs, clamp, step) : normalizedGlass;
    },
    lit(m, isG, fy, selected = 1) {
      return selected * (gateFn ? gateFn(m, isG, fy, Math.abs, clamp, step) : 1);
    },
  };
}
