await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('../lib/three.module.js');
const { audit, webgl1Matches } = await import(process.env.CIFIX121OR_AUDIT_MODULE || '../tools/gfx/patch_audit.mjs');
const actorUrl = process.env.CIFIX121OR_ACTOR_MODULE || new URL('../js/actor_material.js', import.meta.url).href;
const { actorMaterial } = await import(actorUrl);

test('character LOD clamp follows the WebGL2-only renderer contract without legacy capabilities', () => {
  // r186 only constructs WebGLRenderer with WebGL2. Its public type marker
  // suffices even when the deprecated compatibility capabilities are absent.
  const renderer = { isWebGLRenderer: true };
  Object.defineProperty(renderer, 'capabilities', { get() { throw Error('legacy capability access'); } });
  const material = actorMaterial(new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, renderer);
  assert.match(shader.fragmentShader, /#define ACTOR_TEXTURE_LOD_MAX 1\.5/);
  assert.match(shader.fragmentShader, /actorTextureGrad\(\s*map\s*,/);
  assert.match(shader.fragmentShader, /actorTextureGrad\(\s*emissiveMap\s*,/);
  assert.match(material.customProgramCacheKey(), /actor_lod_clamp_v1:1\.5/);
});

test('character sampler patch passes the existing WebGL2-only audit, including its texture2D regex', () => {
  const source = readFileSync(new URL(actorUrl), 'utf8');
  assert.deepEqual(webgl1Matches(source), []);
  // Force the AST scanner's fast prefilter open: texture2D is an upstream
  // Three chunk token to replace, not a legacy renderer branch.
  assert.deepEqual(webgl1Matches(source + '\n// isWebGL2 scanner probe\n'), []);
});

test('unrelated shader modules cannot crowd out a connected authored shader producer', async () => {
  const fs = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const tree = fs.mkdtempSync(join(process.env.CIFIX121OR_TMP_ROOT || tmpdir(), 'cifix121or-'));
  try {
    fs.mkdirSync(join(tree, 'js'));
    const vendor = join(tree, 'three.mjs');
    fs.writeFileSync(vendor, "export const REVISION='fixture', ShaderChunk={common:''}, ShaderLib={basic:{fragmentShader:'#include <common>'}};\n");
    const consumer = 'js/a_consumer.js', producer = 'js/b_producer.js';
    fs.writeFileSync(join(tree, consumer), "export function install(material) { material.fragmentShader = material.fragmentShader.replace('float fixtureGain=', 'float fixtureGain='); }\n");
    fs.writeFileSync(join(tree, producer), "export const makeMaterial = () => ({fragmentShader:'float fixtureGain=1.0;'});\n");
    fs.writeFileSync(join(tree, 'js/z_main.js'), "import {install} from './a_consumer.js'; import {makeMaterial} from './b_producer.js'; install(makeMaterial());\n");
    // The production regression appeared when VETCAM1 added a shader module
    // to the shared extraction cache. Keep each source proof's bound intact.
    for (let i = 0; i < 126; i++) fs.writeFileSync(join(tree, 'js/filler' + i + '.js'),
      "const shader = {}; shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '');\n");
    const result = await audit({ three: vendor, tree });
    const row = result.targets.find(t => t.file === consumer);
    assert.equal(row?.status, 'self', JSON.stringify(row));
    assert.ok(row.provenance.producers.some(p => p.file === producer && p.role === 'source'));
    assert.equal(result.counts.missing, 0);
    fs.writeFileSync(join(tree, producer), "export const makeMaterial = () => ({fragmentShader:'float absentGain=1.0;'});\n");
    const missing = await audit({ three: vendor, tree });
    assert.equal(missing.targets.find(t => t.file === consumer)?.status, 'missing');
    assert.equal(missing.counts.missing, 1, 'a consumer cannot prove its own replacement anchor');
  } finally {
    fs.rmSync(tree, { recursive: true, force: true });
  }
});
