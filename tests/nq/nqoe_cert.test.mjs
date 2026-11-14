await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { envSkip, gitHas } = await import('../helpers/env_gate.mjs');
const lib = await import('../../tools/qa/nq/nqoe_lib.mjs');
const { readStorageBlob, readStorageDiff } = await import('../../tools/qa/nq/nqoe_cert.mjs');
const { collectGlbUrls, parseAssetsSha } = await import('../../tools/asset_urls.mjs');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
// Dispatch authority NQOEF, owner 14/11 20:16; content-only checks, no Git history requirement.
const S = '9a994e2034d4d00d24049d52f73cdf63b73a698e';
const P0 = '0120be106238e95d8db230ce960061a1defa15ec';
const C_Q2 = '9a994e2034d4d00d24049d52f73cdf63b73a698e';
const C_NPCQBpin3 = '0120be106238e95d8db230ce960061a1defa15ec';
const PARENT = '23545943032b3dbdb0c66c1fcd4019b8ca086d08';
const CERTIFIED = [
  {
    "path": "assets/n2/nq_cn_female.glb",
    "sha256": "7615b510cfe419342c73da2cf4937b12fe2a6a4366260923cf3d3eb2ca1b8846",
    "bytes": 12355228
  },
  {
    "path": "assets/n2/nq_cn_male.glb",
    "sha256": "cccc45bd32e0005550ab89afb00a2b28bc3abc45a6137c90b33d0ad7cb700f80",
    "bytes": 11322372
  },
  {
    "path": "assets/n2/nq_hs_female.glb",
    "sha256": "15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935",
    "bytes": 11180944
  },
  {
    "path": "assets/n2/nq_hs_male.glb",
    "sha256": "644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45",
    "bytes": 10003624
  },
  {
    "path": "assets/n2/nq_hsw_female.glb",
    "sha256": "a8ec75a289baf10c23175c755dcfe3f79d874305f1fb825c40bdc9ff318e076a",
    "bytes": 10761012
  },
  {
    "path": "assets/n2/nq_hsw_male.glb",
    "sha256": "f7f8cf0f804b7cacbd0af44fbc1fd1ff3b97338b5c168341944e72f1fe2dddb8",
    "bytes": 10607628
  },
  {
    "path": "assets/n2/nq_le_female.glb",
    "sha256": "1262c9412c501f57b8370109f4baff3401aaf22f6a7d4a2bee38c0a0b1361d58",
    "bytes": 9756572
  },
  {
    "path": "assets/n2/nq_le_male.glb",
    "sha256": "a3c3ee7b9619cd84054a9f5d06ccaabff3fda402b9cd2b9b78ff0411ca5148de",
    "bytes": 10914308
  },
  {
    "path": "assets_lite/n2/nq_cn_female.glb",
    "sha256": "ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642",
    "bytes": 5637544
  },
  {
    "path": "assets_lite/n2/nq_cn_male.glb",
    "sha256": "1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6",
    "bytes": 4902016
  },
  {
    "path": "assets_lite/n2/nq_hs_female.glb",
    "sha256": "8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698",
    "bytes": 5091800
  },
  {
    "path": "assets_lite/n2/nq_hs_male.glb",
    "sha256": "d81a4e37104bbc6796bc16dc19f994b28b73ceebb85d27c1c8a3eaf8432a2eed",
    "bytes": 4542808
  },
  {
    "path": "assets_lite/n2/nq_hsw_female.glb",
    "sha256": "da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e",
    "bytes": 4884668
  },
  {
    "path": "assets_lite/n2/nq_hsw_male.glb",
    "sha256": "e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40",
    "bytes": 4896192
  },
  {
    "path": "assets_lite/n2/nq_le_female.glb",
    "sha256": "db1bce5ee0c9b947b2897623886fc81af40c0ee2f17a850f61022b94aea1414e",
    "bytes": 4532904
  },
  {
    "path": "assets_lite/n2/nq_le_male.glb",
    "sha256": "ea1f324e85378d0e0d65f41cfbaf9b34ac9b79ec9b69e403b0ea0776f6ad8b7c",
    "bytes": 4991752
  }
];

test('NQOE pin/registration: eight literal NQ_FILES belong to collectGlbUrls and live pin advances P0', () => {
  const source = read('js/assets.js');
  assert.match(parseAssetsSha(source), /^[a-f0-9]{40}$/);
  assert.notEqual(parseAssetsSha(source), P0, 'register the published S or its certified continuation');
  const line = source.match(/^export const NQ_FILES = \[([^\]\n]+)\];$/m);
  assert.ok(line, 'eight NQ_FILES literals required');
  const files = [...line[1].matchAll(/'(assets\/n2\/nq_[^']+\.glb)'/g)].map(m => m[1]);
  assert.deepEqual(files.slice().sort(), lib.NQ_PATHS.slice().sort());
  const collected = collectGlbUrls(read); for (const f of files) assert.ok(collected.includes(f), f);
  assert.equal(C_Q2, S); assert.equal(C_NPCQBpin3, P0);
});

const missing = [S, P0, PARENT].filter(sha => !gitHas(sha, ROOT));
const storageSkip = envSkip('NQOE_STORAGE', { missing, owner: 'NQOE', hint: 'provide local published assets-storage objects; do not fetch in the Mac lane' });
test('NQOE pin: sixteen A0-verified SHA256/byte literals at the live pin', { skip: storageSkip }, () => {
  const live = parseAssetsSha(read('js/assets.js'));
  // Content-only continuation check: history is deliberately not a precondition.
  // A later client pin must retain every certified S blob without modification.
  if (live !== S) assert.deepEqual(readStorageDiff(ROOT, S, live).filter(r => CERTIFIED.some(f => f.path === r.path)), []);
  for (const r of CERTIFIED) {
    const bytes = readStorageBlob(ROOT, live, r.path);
    assert.equal(bytes.length, r.bytes, r.path); assert.equal(lib.sha256(bytes), r.sha256, r.path);
  }
});
test('NQOE pin: P0..S contains only certified rows; parent..S is exactly the published16', { skip: storageSkip }, () => {
  const delta = (a, b) => readStorageDiff(ROOT, a, b);
  const expected = CERTIFIED.map(r => r.path).sort();
  assert.deepEqual(delta(PARENT, S).map(r => r.path).sort(), expected);
  assert.ok(delta(PARENT, S).every(r => r.status === 'A'));
  const uncertified = delta(P0, S).filter(r => !expected.includes(r.path) || r.status !== 'A');
  assert.deepEqual(uncertified, [], 'NQOEF TASK 9 forbids uncertified storage changes; do not hide parent changes');
});

test('NQOE sixteen offline GLB facts have exact clips/joints, triangle/map caps and lite meshopt', { skip: storageSkip }, () => {
  const animation = new Map();
  for (const row of CERTIFIED) {
    const facts = lib.glbFacts(readStorageBlob(ROOT, S, row.path), { lite: row.path.startsWith('assets_lite/') });
    assert.equal(facts.pass, true, row.path + ': ' + facts.errors.join(', '));
    animation.set(row.path, facts.animationSha256);
  }
  for (const row of CERTIFIED.filter(r=>r.path.endsWith('_male.glb'))) assert.notEqual(animation.get(row.path),animation.get(row.path.replace('_male.glb','_female.glb')),'female animation set differs: '+row.path);
});

function glb({ triangles = 29900, clips = lib.CLIPS, lite = false, joints = lib.JOINTS, width = lite ? 1024 : 2048 } = {}) {
  const image = Buffer.alloc(24); image.write('PNG', 1); image.writeUInt32BE(width, 16); image.writeUInt32BE(width, 20);
  const json = { asset: { version: '2.0' }, nodes: joints.map(name => ({ name })), skins: [{ joints: joints.map((_, i) => i) }], meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 0 } }] }], accessors: [{ count: triangles * 3 }], animations: clips.map(name => ({ name, samplers: [] })), images: [{ bufferView: 0 }], bufferViews: [{ byteOffset: 0, byteLength: image.length, ...(lite ? { extensions: { EXT_meshopt_compression: {} } } : {}) }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 32)]);
  const b = Buffer.alloc(12 + 8 + j.length + 8 + image.length); b.write('glTF'); b.writeUInt32LE(2, 4); b.writeUInt32LE(b.length, 8); b.writeUInt32LE(j.length, 12); b.writeUInt32LE(0x4e4f534a, 16); j.copy(b, 20); b.writeUInt32LE(image.length, 20 + j.length); b.writeUInt32LE(0x004e4942, 24 + j.length); image.copy(b, 28 + j.length); return b;
}
test('NQOE glbFacts accepts full/lite boundaries and rejects 31k triangles, seven clips, bad joints/maps/header', () => {
  assert.equal(lib.glbFacts(glb()).pass, true); assert.equal(lib.glbFacts(glb({ triangles: 14900, lite: true }), { lite: true }).pass, true);
  for (const options of [{ triangles: 31000 }, { clips: lib.CLIPS.slice(1) }, { joints: lib.JOINTS.slice(1) }, { width: 4096 }]) assert.equal(lib.glbFacts(glb(options)).pass, false);
  assert.throws(() => lib.glbFacts(Buffer.alloc(30)), /header/);
  const broken = glb(); broken.writeUInt32LE(0xffffffff, 12); assert.throws(() => lib.glbFacts(broken), /chunk/);
});

test('NQOE scope reads the material base-colour image rather than image zero (normal map)', () => {
  const json={meshes:[{primitives:[{material:0}]}],materials:[{pbrMetallicRoughness:{baseColorTexture:{index:1}}}],textures:[{source:0},{source:2}],images:[{}, {}, {}]};
  assert.equal(lib.baseColourImageIndex(json),2);
  assert.throws(()=>lib.baseColourImageIndex({...json,materials:[]}),/missing/);
  assert.throws(()=>lib.baseColourImageIndex({...json,meshes:[]}),/ambiguous/);
});

function perfRows(overrides = {}) {
  return ['square', 'yard', 'far'].flatMap(view => Array.from({ length: 5 }, (_, pair) => [...'ABBA'].map((side, order) => ({ profile: 'T1', tier: 1, gpu: 'ANGLE Metal Apple M5 Ultra', frames: 60, errors: 0, view, pair, side, order, gpuMem: 200, calls: 100, tris: 500000, programs: 20, frame_p95: 16.7, extraTemplates: side === 'B' ? 8 : 0, ...overrides, ...(side === 'B' ? overrides.B : {}) })))).flat();
}
test('NQOE perfVerdict requires complete ABBA, Apple GPU and frames, detects +17 inherited calls', () => {
  assert.equal(lib.perfVerdict(perfRows(), 'T1').pass, true);
  assert.equal(lib.perfVerdict(perfRows({hostLoad:45,ncpu:30}), 'T1').pass, true);
  assert.equal(lib.perfVerdict(perfRows({hostLoad:46,ncpu:30}), 'T1').pass, false);
  assert.equal(lib.perfVerdict(perfRows({ calls: 200, B: { calls: 216 } }), 'T1').pass, true);
  assert.equal(lib.perfVerdict(perfRows({ calls: 200, B: { calls: 217 } }), 'T1').pass, false);
  assert.equal(lib.perfVerdict(perfRows({ B: { gpuMem: 301 } }), 'T1').pass, false);
  assert.equal(lib.perfVerdict(perfRows({ B: { frame_p95: 19 } }), 'T1').pass, false);
  for (const mutation of [r => r.slice(1), r => r.map(x => ({ ...x, gpu: 'SwiftShader' })), r => r.map(x => ({ ...x, tier: 3 })), r => r.map(x => ({ ...x, frames: 59 })), r => r.map(x => ({ ...x, programs: x.side === 'B' ? 22 : 20 }))]) assert.equal(lib.perfVerdict(mutation(perfRows()), 'T1').pass, false);
  assert.throws(() => lib.perfVerdict([], 'UNKNOWN'), /profile/);
});

const q = angle => [0, Math.sin(angle * Math.PI / 360), 0, Math.cos(angle * Math.PI / 360)];
const pose = angle => Object.fromEntries(lib.JOINTS.map(k => [k, q(angle)]));
test('NQOE plant slide, ground gap, 5-degree seam, 26-degree pop and sit-gap gates', () => {
  const walk = d => [{ left: [0, 0, 0], right: [0, 0, 0], floor: 0 }, { left: [d, 0, 0], right: [0, .1, 0], floor: 0 }];
  assert.equal(lib.slideVerdict(walk(.03), 'Walk').pass, true); assert.equal(lib.slideVerdict(walk(.045), 'Walk').pass, false);
  assert.equal(lib.slideVerdict(walk(.04), 'Run').pass, true); assert.equal(lib.slideVerdict([], 'Run').pass, false);
  assert.equal(lib.groundGapVerdict([-.02, .03]).pass, true); assert.equal(lib.groundGapVerdict([-.021]).pass, false); assert.equal(lib.groundGapVerdict([]).pass, false);
  assert.equal(lib.loopSeamVerdict(pose(0), pose(3)).pass, true); assert.equal(lib.loopSeamVerdict(pose(0), pose(5)).pass, false);
  const frames = a => [{ clip: 'Idle', quaternions: pose(0) }, { clip: 'Idle', quaternions: pose(a) }];
  assert.equal(lib.popVerdict(frames(25)).pass, true); assert.equal(lib.popVerdict(frames(26)).pass, false);
  assert.equal(lib.popVerdict(frames(40).map((f,i)=>({...f,at:i*100}))).pass,true,'normalize a 10 Hz trace to 60 Hz');
  assert.equal(lib.sitGapVerdict({ hips: .53, seat: .5, feet: [0, .01] }).pass, true);
  assert.equal(lib.sitGapVerdict({ hips: .49, seat: .5, feet: [0] }).pass, false);
});
test('NQOE stretch 1.7, left-sleeve logo and missing colour measurements fail', () => {
  assert.equal(lib.stretchVerdict([1, 2], [1.5, 3]).pass, true); assert.equal(lib.stretchVerdict([1], [1.7]).pass, false); assert.equal(lib.stretchVerdict([], []).pass, false);
  const good = { key: 'hs', gender: 'male', logoSides: ['right_upper_sleeve'], tag: null, navyChestPixels: 0, pocketEdges: true, cap: false, bow: false, deltaE00: 18 };
  assert.equal(lib.scopeVerdict(good).pass, true); assert.equal(lib.scopeVerdict({ ...good, logoSides: ['left_upper_sleeve'] }).pass, false);
  assert.equal(lib.scopeVerdict({ ...good, navyChestPixels: 1 }).pass, false); assert.equal(lib.scopeVerdict({ ...good, deltaE00: null }).pass, false);
  assert.equal(lib.scopeVerdict({ ...good, key: 'cn', logoSides: [], cap: true }).pass, true);
});
test('NQOE diag-delta and request gate preserve inherited diagnostics and reject T1 full NQ/HTTP errors', () => {
  assert.equal(lib.diagDelta(['old'], ['old']).pass, true); assert.equal(lib.diagDelta(['old'], ['old', 'new']).pass, false);
  const clean = { errors: [], responses: [], requests: [], tier: 1 };
  assert.equal(lib.errorVerdict(clean).pass, true);
  assert.equal(lib.errorVerdict({ ...clean, requests: ['/assets/n2/nq_hs_male.glb'] }).pass, false);
  assert.equal(lib.errorVerdict({ ...clean, responses: [{ status: 404, path: '/assets_lite/n2/nq_hs_male.glb' }] }).pass, false);
  assert.equal(lib.errorVerdict({ ...clean, errors: ['pageerror: broken'] }).pass, false);
  assert.equal(lib.errorVerdict({ ...clean, errors: ['console: [NQ] failed'] }).pass, false);
});
test('NQOE pinVerdict rejects malformed receipt, changed bytes and unrelated storage diff without history', () => {
  const manifest = { schema: 'hp.nqocq2-bundle/1', files: CERTIFIED, sourcePin: P0, expectedParent: PARENT };
  const published = { schema: 'hp.asset-bundle-published/1', files: 16, assetsSha: S, parent: PARENT, tarSha256: 'tar', manifestSha256: 'manifest' };
  const approval = { schema: 'hp.owner-visual-approval/1', tag: 'NQOCQ2F', decision: 'approved', candidateTarSha256: 'tar' };
  const good = { manifest, published, approval, rows: CERTIFIED, diff: CERTIFIED.map(r => ({ path: r.path, status: 'A' })), sourcePin: P0, assetsSha: S, manifestSha256: 'manifest' };
  assert.equal(lib.pinVerdict(good).pass, true);
  for (const patch of [{ manifestSha256: 'bad' }, { rows: CERTIFIED.slice(1) }, { published: { ...published, files: 15 } }, { diff: [...good.diff, { path: 'assets/other.glb', status: 'A' }] }, { rows: CERTIFIED.map((r, i) => i ? r : { ...r, bytes: 1 }) }]) assert.equal(lib.pinVerdict({ ...good, ...patch }).pass, false);
});

test('NQOE capture CLI import has no GPU/server side effects and validates every mode/tier', async () => {
  const {parseOptions}=await import('../../tools/qa/nq/nqoe_cert.mjs');
  for(const mode of ['perf','anim','wear','drape'])for(const tier of ['1','2m','3'])assert.equal(parseOptions(['--mode',mode,'--tier',tier,'--root',ROOT,'--out',ROOT]).tier,tier);
  assert.equal(parseOptions(['--mode','anim','--root',ROOT,'--out',ROOT,'--stop-at','2026-11-14T18:03:30Z']).stopAt,'2026-11-14T18:03:30Z');
  assert.throws(()=>parseOptions(['--mode','anim','--root',ROOT,'--out',ROOT,'--stop-at','invalid']),/ISO/);
  for(const args of [[],['--mode','preflight'],['--mode','perf','--root',ROOT,'--out',ROOT,'--tier','2'],['--mode','perf','--root',ROOT,'--out',ROOT,'--pairs','0']])assert.throws(()=>parseOptions(args));
});
