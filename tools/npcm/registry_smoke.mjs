import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';
import * as THREE from '../../lib/three.module.js';
import { pin } from './bodies.mjs';

// Match the repository import map without installing packages or loading a world.
const root = new URL('../../', import.meta.url);
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('lib/three.module.js', root).href, shortCircuit: true };
  if (specifier.startsWith('three/addons/')) return { url: new URL('lib/jsm/' + specifier.slice('three/addons/'.length), root).href, shortCircuit: true };
  return next(specifier, context);
} });
const ensure = (value, message) => { if (!value) throw Error(message); };
function packed(json, bin) {
  const j = Buffer.from(JSON.stringify(json)), n = (j.length + 3) & ~3, m = (bin.length + 3) & ~3;
  const out = Buffer.alloc(28 + n + m); out.writeUInt32LE(0x46546c67); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(n, 12); out.writeUInt32LE(0x4e4f534a, 16); out.fill(32, 20, 20 + n); out.set(j, 20);
  out.writeUInt32LE(m, 20 + n); out.writeUInt32LE(0x004e4942, 24 + n); out.set(bin, 28 + n);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}
function placeholder(descriptor = {}) {
  const texture = new THREE.Texture({ width: descriptor.w ?? 1, height: descriptor.h ?? 1 });
  texture.userData.npcmPlaceholder = true; texture.flipY = false; return texture;
}

/** Image-free Node seam. Geometry, skin, primitive extras and animations use the
 * real repository GLTFLoader/MeshoptDecoder; image allocations are placeholders.
 */
export async function parseNode(bytes, { kind, file = {} } = {}) {
  if (kind === 'texture') return placeholder(file.textures?.[0]);
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  ensure(input.length >= 28 && input.readUInt32LE(0) === 0x46546c67 && input.readUInt32LE(4) === 2 && input.readUInt32LE(8) === input.length, 'NPCM_GLB_HEADER');
  let json, bin;
  for (let at = 12; at < input.length;) {
    ensure(at + 8 <= input.length, 'NPCM_GLB_CHUNK'); const n = input.readUInt32LE(at), type = input.readUInt32LE(at + 4); at += 8;
    ensure(n % 4 === 0 && at + n <= input.length, 'NPCM_GLB_CHUNK');
    if (type === 0x4e4f534a) { ensure(!json, 'NPCM_GLB_JSON'); json = JSON.parse(input.subarray(at, at + n).toString('utf8')); }
    else if (type === 0x004e4942) { ensure(!bin, 'NPCM_GLB_BIN'); bin = input.subarray(at, at + n); }
    else throw Error('NPCM_GLB_CHUNK'); at += n;
  }
  ensure(json?.asset?.version === '2.0' && bin && !(json.buffers ?? []).some(b => b.uri), 'NPCM_GLB_BUFFER');
  delete json.images; delete json.textures; delete json.samplers; delete json.materials;
  for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives) delete primitive.material;
  await MeshoptDecoder.ready; const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(packed(json, bin), '');
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    for (const material of [o.material].flat()) for (const descriptor of file.textures ?? [])
      material[descriptor.role === 'normal' ? 'normalMap' : 'map'] = placeholder(descriptor);
  });
  return gltf;
}

export async function smoke({ body, packs: packDirectory, tier }) {
  const [{ createNpcmRegistry }, { createNpcmRenderer }, { NPCM_CANONICAL }] = await Promise.all([
    import('../../js/npcm/registry.js'), import('../../js/npcm/renderer.js'), import('../../js/npcm/retarget.js'),
  ]);
  body = path.resolve(body); packDirectory = path.resolve(packDirectory);
  const temp = fs.mkdtempSync(path.join(path.dirname(body), '.npcm-smoke-'));
  let registry, runtime;
  try {
    const pending = JSON.parse(fs.readFileSync(new URL('content/v2/npcm/bodies.json', root), 'utf8'));
    const bodies = pin({ bodies: pending, id: 'x_trial_f', body, base: pathToFileURL(body + path.sep).href });
    const pinnedFile = path.join(temp, 'bodies.json'); fs.writeFileSync(pinnedFile, JSON.stringify(bodies, null, 2) + '\n');
    const packs = Object.fromEntries(['m_y', 'f_y', 'm_e', 'f_me'].map(name => [name, {
      ...JSON.parse(fs.readFileSync(path.join(packDirectory, name + '.json'), 'utf8')), path: pathToFileURL(path.join(packDirectory, name + '.glb')).href,
    }]));
    const objects = new Map(), requests = [], snapshots = [], errors = []; let context, restCrown = null;
    function watch(object) {
      if (object?.addEventListener && !objects.has(object)) { objects.set(object, 0); object.addEventListener('dispose', () => objects.set(object, objects.get(object) + 1)); }
    }
    function watchGLTF(gltf) {
      gltf.scene.traverse(o => {
        watch(o.geometry); watch(o.skeleton?.boneTexture);
        for (const mat of [o.material].flat().filter(Boolean)) { watch(mat); for (const v of Object.values(mat)) if (v?.isTexture) watch(v); }
      });
    }
    registry = createNpcmRegistry({ bodies: JSON.parse(fs.readFileSync(pinnedFile, 'utf8')), tier, packs, resolveURL: p => p,
      fetch: async (url, { signal } = {}) => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); requests.push(String(url)); return fs.promises.readFile(fileURLToPath(url)); },
      parse: async (bytes, ctx) => {
        const value = await parseNode(bytes, ctx);
        if (value.isTexture) watch(value); else {
          watchGLTF(value);
          if (ctx.kind === 'body' && ctx.lod === 'l1' && restCrown === null) {
            value.scene.updateMatrixWorld(true); value.scene.traverse(o => {
              if (!o.isSkinnedMesh) return; o.skeleton.update(); const p = new THREE.Vector3(); let top = -Infinity;
              for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld); top = Math.max(top, p.y); }
              restCrown = top;
            });
          }
        }
        return value;
      } });
    const scene = new THREE.Scene();
    runtime = createNpcmRenderer({ registry, tier, scene, renderer: { info: { render: { calls: 0, triangles: 0 } } },
      extensions: [{ attach(ctx) { context = ctx; watch(ctx.rig.skeleton.boneTexture); for (const mesh of ctx.meshes) { watch(mesh.geometry); watch(mesh.material); } } }],
      onError: error => errors.push(error.message) });
    const handle = runtime.bind('trial', 'x_trial_f', { distance: 40 }); const ready = await handle.ready;
    ensure(!ready?.fallback && context, 'NPCM_SMOKE_BIND ' + JSON.stringify(ready));
    const clips = (await registry.source('x_trial_f')).animations.map(c => c.name);
    ensure(NPCM_CANONICAL.every(name => clips.includes(name)), 'NPCM_SMOKE_CLIPS');
    let finite = true; const scale = context.rig.info().scale, crown = context.rig.source.scene.getObjectByProperty('isSkinnedMesh', true).geometry.userData.npc5Crown;
    const height = restCrown * scale;
    ensure(Math.abs(height - 1.6) <= .01, 'NPCM_SMOKE_HEIGHT ' + height);
    for (const [requested, distance] of [['l1', 40], ['l0', 10], ['hero', 3], ['l1', 40]]) {
      await runtime.update({ actors: { trial: { distance } } });
      for (const clip of ['Walk', 'Idle', 'Talk']) for (let frame = 0; frame < 30; frame++) {
        await runtime.update({ dt: 1 / 30, actors: { trial: { clip } } });
        finite &&= context.rig.skeleton.bones.every(b => b.matrixWorld.elements.every(Number.isFinite));
      }
      snapshots.push({ phase: requested, ...handle.info });
    }
    ensure(finite && !errors.length, 'NPCM_SMOKE_FINITE ' + errors.join(','));
    const assets = registry.info(), heroFile = requests.map(p => path.basename(fileURLToPath(p))).find(p => p.startsWith('hero_')) ?? null;
    ensure(heroFile === [null, 'hero_lite.glb', 'hero_t2.glb', 'hero_t3.glb'][tier], 'NPCM_SMOKE_HERO_FILE');
    runtime.release('trial'); runtime.dispose(); registry.dispose();
    const leaks = { refs: registry.info().refs, bytes: registry.info().bytes, sceneChildren: scene.children.length,
      objects: objects.size, undisposed: [...objects.values()].filter(n => n === 0).length, doubleDisposed: [...objects.values()].filter(n => n > 1).length };
    ensure(leaks.refs === 0 && leaks.bytes === 0 && leaks.sceneChildren === 0 && leaks.undisposed === 0 && leaks.doubleDisposed === 0, 'NPCM_SMOKE_LEAK ' + JSON.stringify(leaks));
    return { schema: 'npcm-registry-smoke/1', tier, headless: true, textureMode: 'placeholder', heroFile, bytes: assets.peakBytes,
      firstPayload: assets.firstPayload, payloadBytes: assets.payloadBytes, tris: Math.max(...snapshots.map(s => s.tris)), crown, scale, height,
      clips, compensations: assets.compensations, compensateMs: assets.compensateMs, finite, steps: snapshots, leaks };
  } finally { runtime?.dispose(); registry?.dispose(); fs.rmSync(temp, { recursive: true, force: true }); }
}

async function main() {
  const args = process.argv.slice(2), options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json') options.json = true;
    else { ensure(['--body', '--packs', '--tier'].includes(args[i]) && args[i + 1] !== undefined, 'NPCM_SMOKE_ARGUMENT'); options[args[i].slice(2)] = args[++i]; }
  }
  ensure(options.body && options.packs && options.tier !== undefined, 'usage: registry_smoke.mjs --body <dir> --packs <dir> --tier N --json');
  const result = await smoke({ ...options, tier: Number(options.tier) }); console.log(JSON.stringify(result, null, options.json ? 0 : 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch(error => { console.error(error.stack); process.exitCode = 1; });
