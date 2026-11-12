#!/usr/bin/env node
// Offline phase-1 ingest. Binary outputs and storage.bundle stay outside code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { inspectGLB, bindReceipt, sha256, JOINTS, validateBody } from './validate.mjs';
import { buildBody, stopOwnedChild } from './build.mjs';
import { packBodies, validateAssets } from './pack.mjs';
import { check as checkBodies } from './bodies.mjs';
import { collectGlbUrls, parseAssetsSha, parseIpRemoved } from '../asset_urls.mjs';
import { assetTotals } from '../gen_assetsizes.mjs';

const { npcmFirstPayload, npcmResident, npcmGeometryBytes } = await import('../../js/npcm/payload.js');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PINNED_BASE = '752e14069f56253ddadd07a38bc4767e61dbbaac';
const CLASSES = ['f_me', 'f_y', 'm_e', 'm_y'];
const CORRECTED = ['tour_hong', 'tour_nu'];
export const BASE_BLEED_LIMITS = Object.freeze({ maxLuminanceOutlier: .04, p999Delta: .02 });
const ensure = (ok, message) => { if (!ok) throw Error('NPCM8 ' + message); };
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n'); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isNpcm = p => /^(?:assets|assets_lite)\/npcm\//.test(p);
const safe = p => typeof p === 'string' && /^assets\/npcm\/[a-zA-Z0-9_/.-]+$/.test(p)
  && p.split('/').every(x => x && x !== '.' && x !== '..');
const git = (repo, args, options = {}) => execFileSync('git', ['-C', repo, ...args], {
  timeout: 120000, maxBuffer: 64 * 1048576, stdio: ['ignore', 'pipe', 'pipe'], ...options,
});
const gitText = (repo, args) => git(repo, args, { encoding: 'utf8' }).trim();
const descriptor = (p, bytes) => ({ path: p, bytes: bytes.length, sha256: sha256(bytes) });

export function validateBaseDownscale(receipt) {
  ensure(receipt?.sourcePaddingPx === 4 && receipt.destinationPaddingPx === 4 && receipt.jpegQuality === 94
    && same(receipt.limits, BASE_BLEED_LIMITS), 'base downscale method/limits');
  for (const [key, size] of [['hero_t3', 1024], ['hero_t2', 512], ['hero_lite', 512]]) {
    const m = receipt.lods?.[key];
    ensure(m?.size === size && m.decodedJpeg === true && Number.isSafeInteger(m.darkPixels) && m.darkPixels > 0 && m.darkSourceMax === .15
      && m.luminanceSpace === 'linear Rec.709', 'base downscale measurement ' + key);
    for (const [metric, cap] of Object.entries(BASE_BLEED_LIMITS))
      ensure(Number.isFinite(m[metric]) && m[metric] >= 0 && m[metric] <= cap, 'BASE_BLEED ' + key + ' ' + metric);
  }
  return true;
}

export function collectNpcmFiles(bodies, assets) {
  const files = new Map();
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.path === 'string') {
      ensure(safe(value.path), 'file path ' + value.path);
      ensure(Number.isSafeInteger(value.bytes) && value.bytes > 0 && /^[a-f0-9]{64}$/.test(value.sha256), 'file descriptor ' + value.path);
      const d = { path: value.path, bytes: value.bytes, sha256: value.sha256 };
      ensure(!files.has(d.path) || same(files.get(d.path), d), 'conflicting file descriptor ' + d.path);
      files.set(d.path, d);
    }
    for (const v of Object.values(value)) if (v && typeof v === 'object') visit(v);
  }
  for (const b of bodies.bodies.filter(b => b.named)) visit(b.files);
  // Unselected atlas candidates describe rejected files, never shipped files.
  visit(assets.impostor); visit(assets.atlas); visit(assets.packs);
  return [...files.values()].sort((a, b) => a.path.localeCompare(b.path, 'en'));
}

export function storageFiles(full) {
  const byPath = new Map(full.map(f => [f.path, f]));
  ensure(byPath.size === full.length, 'duplicate storage file');
  const result = [];
  for (const f of full) {
    ensure(safe(f.path), 'storage file path ' + f.path);
    result.push({ ...f, source: f.path });
    const source = /\/hero_t[23]\.glb$/.test(f.path) ? f.path.replace(/hero_t[23]\.glb$/, 'hero_lite.glb') : f.path;
    ensure(byPath.has(source), 'missing lite source ' + source);
    result.push({ ...byPath.get(source), path: f.path.replace(/^assets\//, 'assets_lite/'), source });
  }
  return result.sort((a, b) => a.path.localeCompare(b.path, 'en'));
}

function tree(repo, commit) {
  return new Map(git(repo, ['ls-tree', '-r', '-l', '-z', commit], { encoding: 'utf8' }).split('\0').filter(Boolean).map(line => {
    const m = /^(\d+) (\w+) ([a-f0-9]+)\s+(\d+|-)\t([\s\S]+)$/.exec(line);
    ensure(m, 'unreadable storage tree'); return [m[5], { mode: m[1], type: m[2], oid: m[3], bytes: Number(m[4]) }];
  }));
}

export function validateStorage({ repo, currentPin, commit, files }) {
  git(repo, ['merge-base', '--is-ancestor', currentPin, commit]);
  const before = tree(repo, currentPin), after = tree(repo, commit), expected = new Map(files.map(f => [f.path, f]));
  ensure(expected.size === files.length && files.length > 0, 'storage file inventory');
  for (const p of new Set([...before.keys(), ...after.keys()])) if (!isNpcm(p))
    ensure(same(before.get(p), after.get(p)), 'storage drift, ASSET1 owner: ' + p);
  for (const [p, e] of after) if (isNpcm(p)) ensure(expected.has(p), 'unlisted storage file ' + p);
  let bytes = 0;
  const hashes = new Map();
  for (const f of files) {
    ensure(isNpcm(f.path) && safe(f.path.replace(/^assets_lite\//, 'assets/')), 'storage path ' + f.path);
    const e = after.get(f.path); ensure(e, 'missing lite twin or file ' + f.path);
    ensure(e.mode === '100644' && e.type === 'blob', 'nonregular storage file ' + f.path);
    ensure(e.bytes === f.bytes, 'storage bytes ' + f.path);
    if (!hashes.has(e.oid)) hashes.set(e.oid, sha256(git(repo, ['cat-file', 'blob', e.oid])));
    ensure(hashes.get(e.oid) === f.sha256, 'storage sha256 ' + f.path); bytes += f.bytes;
    if (f.path.startsWith('assets_lite/')) {
      const source = f.path.replace(/^assets_lite\//, 'assets/').replace(/hero_t[23]\.glb$/, 'hero_lite.glb');
      ensure(f.source === undefined || f.source === source, 'lite twin source mismatch ' + f.path);
      ensure(after.get(source)?.oid === e.oid, 'lite twin blob mismatch ' + f.path);
    }
  }
  return { ok: true, files: files.length, bytes, unchangedNonNpcm: [...before.keys()].filter(p => !isNpcm(p)).length };
}

function plannerBodies(bodies, assets) {
  return bodies.bodies.filter(b => b.named).map(b => ({ ...b, schema: 'npcm-body/1', files: Object.fromEntries(Object.entries(b.files).map(([k, d]) =>
    [k, { ...d, path: d.path.slice(('assets/npcm/' + b.id + '/').length),
      ...(assets.bodies[b.id].geometryBytes?.[k] !== undefined ? { geometryBytes: assets.bodies[b.id].geometryBytes[k] } : {}) }])) }));
}
const payloadPath = p => p.startsWith('assets/npcm/') ? p : 'assets/npcm/' + p;

export function validateRoster({ bodies, assets, expected, variants, bindings, looks }) {
  const named = bodies.bodies.filter(b => b.named);
  ensure(named.length === 12 && named.every(b => b.status === 'ready'), '12 named rows must be ready');
  ensure(assets?.schema === 'npcm-assets/1' && assets.version === 'npcm-payload/1', 'assets schema/version');
  ensure(same(named.map(b => b.id).sort(), Object.keys(expected).sort()), 'identity roster');
  ensure(same(Object.keys(assets.bodies).sort(), Object.keys(expected).sort()), 'assets identity roster');
  for (const b of named) {
    const e = expected[b.id], binding = bindings.find(r => r.d4Id === b.id), look = looks.find(r => r.id === b.id);
    ensure(b.heightM === e.heightM && b.heightM === look?.heightM, 'height binding ' + b.id);
    ensure(b.clipClass === e.clipClass && Object.hasOwn(assets.packs, b.clipClass), 'class ' + b.id);
    ensure(b.canonicalId === e.canonicalId && b.canonicalId === binding?.canonicalId && b.row === binding.row && b.sex === e.sex, 'identity binding ' + b.id);
    ensure(b.rigSha256 === e.sha256, 'NPCM4 rig pin ' + b.id);
    ensure(Object.values(b.files).every(d => d.path.startsWith('assets/npcm/' + b.id + '/')), 'body file path ' + b.id);
    const correction = assets.bodies[b.id].albedoCorrection;
    if (CORRECTED.includes(b.id)) {
      ensure(same(correction, variants.albedoCorrections[b.id]) && correction.dE2000After <= 3
        && b.sourceOverride === correction.outputSha256, 'NPCM5 correction ' + b.id);
    } else ensure(correction === undefined && b.sourceOverride === undefined, 'unexpected correction ' + b.id);
  }
  checkBodies(bodies);
  ensure(same(Object.keys(assets.packs).sort(), CLASSES), 'four P4 classes');
  for (const p of Object.values(assets.packs)) ensure(p.donorRest && p.clips?.length === 9, 'pack donor rest / nine clips');
  const startZone = named.filter(b => b.zone === 'K1').map(b => b.id).sort();
  ensure(same(startZone, ['coba', 'guide', 'thao_hoa', 'tour_minh', 'tour_nu']) && same(assets.startZone, startZone), 'K1 start zone');
  const list = plannerBodies(bodies, assets), tiers = [];
  for (let tier = 0; tier < 4; tier++) {
    const first = npcmFirstPayload({ tier, bodies: list, assets, startZone }), resident = npcmResident({ tier, bodies: list, assets });
    ensure(first.ok && first.bytes === assets.payload[tier].first.bytes && first.limit === assets.payload[tier].first.limit
      && same(first.items.map(i => payloadPath(i.path)), assets.payload[tier].first.files), 'payload T' + tier);
    ensure(resident.ok && ['bytes', 'limit', 'heroBytes', 'heroLimit'].every(k => resident[k] === assets.resident[tier][k]), 'resident T' + tier);
    tiers.push({ tier, first, resident });
  }
  collectNpcmFiles(bodies, assets);
  const relative = structuredClone(assets);
  for (const group of [relative.impostor, relative.atlas ?? {}]) for (const d of Object.values(group)) d.path = d.path.replace(/^assets\/npcm\//, '');
  for (const tier of Object.values(relative.payload)) tier.first.files = tier.first.files.map(p => p.replace(/^assets\/npcm\//, ''));
  validateAssets(relative);
  return { ready: named.length, startZone, tiers };
}

export function gateInputs({ expected, bodies, glb }) {
  const named = bodies.bodies.filter(b => b.named), receipts = [];
  ensure(named.length === 12 && same(named.map(b => b.id).sort(), Object.keys(expected).sort()), 'NPCM4 input roster');
  for (const b of named) {
    const e = expected[b.id], file = path.join(glb, b.id + '_rigged.glb'), bytes = fs.readFileSync(file);
    ensure(sha256(bytes) === e.sha256 && b.rigSha256 === e.sha256 && bytes.length === e.bytes, 'NPCM4 source SHA/bytes ' + b.id);
    const model = inspectGLB(bytes), g = model.json, skin = g.skins?.[0];
    ensure(g.skins.length === 1 && skin.joints.length === 24 && JOINTS.every(n => skin.joints.some(i => g.nodes[i].name === n)), '24 joints ' + b.id);
    let vertices = 0, maxInfluences = 0, maxWeightError = 0;
    for (const mesh of g.meshes) for (const p of mesh.primitives) {
      const material = g.materials[p.material], base = material?.pbrMetallicRoughness?.baseColorTexture, normal = material?.normalTexture;
      ensure(base && normal, 'base + normal required ' + b.id);
      for (const t of [base, normal]) { const im = g.images[g.textures[t.index].source]; ensure(Number.isInteger(im?.bufferView) && !im.uri, 'embedded texture ' + b.id); model.view(im.bufferView); }
      const count = g.accessors[p.attributes.POSITION].count;
      const sets = Object.keys(p.attributes).filter(k => /^WEIGHTS_\d+$/.test(k)).map(k => {
        const j = k.replace('WEIGHTS_', 'JOINTS_'); ensure(g.accessors[p.attributes[k]].type === 'VEC4' && p.attributes[j] !== undefined, 'weight layout ' + b.id);
        return [model.accessor(p.attributes[k]), model.accessor(p.attributes[j])];
      });
      ensure(sets.length > 0, 'weights required ' + b.id);
      for (let i = 0; i < count; i++) {
        let sum = 0, influences = 0;
        for (const [w, j] of sets) for (let c = 0; c < 4; c++) {
          const weight = w[i * 4 + c], joint = j[i * 4 + c];
          ensure(Number.isFinite(weight) && weight >= 0 && Number.isInteger(joint) && joint >= 0 && joint < 24, 'weight/joint value ' + b.id);
          sum += weight; if (weight > 0) influences++;
        }
        maxWeightError = Math.max(maxWeightError, Math.abs(sum - 1)); maxInfluences = Math.max(maxInfluences, influences);
      }
      vertices += count;
    }
    ensure(maxInfluences <= 4 && maxWeightError <= 1e-5, 'four normalized weights ' + b.id);
    receipts.push({ id: b.id, sha256: e.sha256, bytes: bytes.length, joints: 24, vertices, maxInfluences, maxWeightError,
      bindReceiptSha256: sha256(Buffer.from(JSON.stringify(bindReceipt(model)))) });
  }
  return receipts;
}

async function command(cmd, args, log, seconds = 300) {
  fs.mkdirSync(path.dirname(log), { recursive: true });
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(log), child = spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    // The outer packet deadline owns the process group, including Blender.
    let expired = false, forced;
    const timer = setTimeout(() => { expired = true; stopOwnedChild(child, 'SIGTERM', ROOT); forced = setTimeout(() => stopOwnedChild(child, 'SIGKILL', ROOT), 2000); }, seconds * 1000);
    child.stdout.on('data', b => output.write(b)); child.stderr.on('data', b => output.write(b));
    child.on('error', error => { clearTimeout(timer); clearTimeout(forced); output.end(); reject(error); });
    child.on('close', code => { clearTimeout(timer); clearTimeout(forced); output.end('\nEXIT ' + (expired ? 124 : code) + '\n'); resolve(expired ? 124 : code); });
  });
}
async function must(cmd, args, log, seconds) { ensure(await command(cmd, args, log, seconds) === 0, 'command failed; ' + log); }

async function correct(id, options, variants) {
  const dir = path.join(options.out, 'corrections', id), rigged = path.join(options.glb, id + '_rigged.glb');
  const dest = path.join(options.out, 'corrected', id + '.glb'); fs.mkdirSync(path.dirname(dest), { recursive: true });
  await must(process.env.BLENDER_PATH, ['--background', '--factory-startup', '--disable-autoexec', '--threads', '4', '--python-exit-code', '1',
    '--python', path.join(ROOT, 'tools/npcm/albedo.py'), '--', '--rigged', rigged, '--concept', path.join(options.concepts, id + '.png'),
    '--crop', path.join(options.crops, id + '.json'), '--id', id, '--out', dir], path.join(options.out, 'logs', id + '-albedo.log'), 900);
  const recordPath = path.join(dir, 'record.json');
  await must(process.execPath, [path.join(ROOT, 'tools/npcm/albedo.mjs'), 'splice', '--rigged', rigged, '--png', path.join(dir, 'base_corrected.png'),
    '--record', recordPath, '--out', dest], path.join(options.out, 'logs', id + '-splice.log'), 120);
  const actual = read(recordPath), expected = variants.albedoCorrections[id];
  const differences = Object.keys(expected).filter(k => !same(actual[k], expected[k]));
  write(path.join(dir, 'record-comparison.json'), { id, ok: !differences.length, differences, expected, actual });
  ensure(!differences.length && actual.bindIdentical && actual.jointsIdentical && actual.binPrefixIdentical && actual.dE2000After <= 3,
    'NPCM5 correction record mismatch ' + id + ': ' + differences.join(', '));
  return { rigged: dest, sha256: actual.outputSha256 };
}

async function storage({ root, out, currentPin, tip, full, sources }) {
  const repo = path.join(out, 'storage-wt'), branch = 'npcm8/storage';
  let amend = false;
  if (fs.existsSync(repo)) {
    const previous = read(path.join(out, 'storage.json'));
    ensure(previous.currentPin === currentPin && previous.tip === tip
      && gitText(repo, ['branch', '--show-current']) === branch
      && gitText(repo, ['rev-parse', 'HEAD']) === previous.commit
      && gitText(repo, ['rev-parse', 'HEAD^']) === tip
      && !gitText(repo, ['status', '--porcelain']), 'storage resume ownership/clean tip');
    // Replace only this job's already-committed NPCM candidate. Old asset
    // paths and assets-storage never move; the final bundle has one new commit.
    for (const prefix of ['assets/npcm', 'assets_lite/npcm']) fs.rmSync(path.join(repo, prefix), { recursive: true, force: true });
    amend = true;
  } else git(root, ['worktree', 'add', '-b', branch, repo, tip]);
  const files = storageFiles(full);
  for (const f of files) {
    const source = sources.get(f.source); ensure(source, 'missing source ' + f.source);
    const dest = path.join(repo, f.path); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(source, dest);
  }
  git(repo, ['add', '--', 'assets/npcm', 'assets_lite/npcm']);
  const staged = gitText(repo, ['diff', '--cached', '--name-only']).split('\n'); ensure(staged.every(isNpcm), 'storage staged allowlist');
  const env = { ...process.env, GIT_AUTHOR_NAME: 'npcm8', GIT_AUTHOR_EMAIL: 'npcm8@localhost', GIT_COMMITTER_NAME: 'npcm8',
    GIT_COMMITTER_EMAIL: 'npcm8@localhost', GIT_AUTHOR_DATE: '2026-11-12T12:00:00+07:00', GIT_COMMITTER_DATE: '2026-11-12T12:00:00+07:00' };
  git(repo, ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', ...(amend ? ['--amend'] : []), '-m', 'Nhập 12 thân NPC giai đoạn một và bản nhẹ'], { env });
  const commit = gitText(repo, ['rev-parse', 'HEAD']), proof = validateStorage({ repo, currentPin, commit, files });
  ensure(gitText(root, ['rev-parse', 'refs/heads/assets-storage']) === tip, 'assets-storage ref changed');
  const bundle = path.join(out, 'storage.bundle'), temporary = path.join(out, '.storage.bundle-' + process.pid);
  ensure(!fs.existsSync(temporary), 'storage bundle temporary already exists');
  git(repo, ['bundle', 'create', temporary, currentPin + '..' + branch]); git(repo, ['bundle', 'verify', temporary]); fs.renameSync(temporary, bundle);
  const before = tree(repo, currentPin), after = tree(repo, commit);
  const oldUrls = collectGlbUrls(p => git(root, ['show', PINNED_BASE + ':' + p], { encoding: 'utf8' }));
  const blobIdentity = oldUrls.flatMap(p => [p, p.replace(/^assets\//, 'assets_lite/')]).map(p => ({ path: p, before: before.get(p)?.oid, after: after.get(p)?.oid }));
  ensure(blobIdentity.every(p => p.before && p.before === p.after), 'pre-existing asset blob identity');
  write(path.join(out, 'blob-identity.json'), blobIdentity);
  const result = { currentPin, tip, commit, files, bytes: proof.bytes, proof, bundleSha256: sha256(fs.readFileSync(bundle)) };
  write(path.join(out, 'storage.json'), result); return result;
}

export async function runIngest(options) {
  for (const key of ['bodies', 'glb', 'packs', 'concepts', 'crops', 'out']) ensure(options[key], '--' + key + ' required');
  options = Object.fromEntries(Object.entries(options).map(([k, v]) => [k, path.resolve(v)]));
  const out = options.out, delivery = path.dirname(out), start = Date.now(); fs.mkdirSync(out, { recursive: true });
  const base = PINNED_BASE, sourceCodeHead = gitText(ROOT, ['rev-parse', 'HEAD']);
  git(ROOT, ['merge-base', '--is-ancestor', base, sourceCodeHead]);
  const currentPin = parseAssetsSha(git(ROOT, ['show', base + ':js/assets.js'], { encoding: 'utf8' }));
  const tip = gitText(ROOT, ['rev-parse', 'refs/heads/assets-storage']); git(ROOT, ['merge-base', '--is-ancestor', currentPin, tip]);
  const drift = gitText(ROOT, ['diff', '--name-only', currentPin, tip]).split('\n').filter(p => p && !isNpcm(p));
  ensure(!drift.length, 'storage drift, ASSET1 owner: ' + drift.join(', '));
  const bodiesPath = path.join(ROOT, 'content/v2/npcm/bodies.json'), expected = read(options.bodies), bodies = read(bodiesPath), variants = read(path.join(ROOT, 'content/v2/npcm/variants.json'));
  write(path.join(out, 'source.json'), { base, sourceCodeHead, currentPin, tip, inputBodiesSha256: sha256(fs.readFileSync(options.bodies)), startUtc: new Date().toISOString() });
  write(path.join(out, 'input-gates.json'), gateInputs({ expected, bodies, glb: options.glb }));
  const corrected = {};
  for (const id of CORRECTED) { console.log('NPCM8 correct', id); corrected[id] = await correct(id, options, variants); }
  const builds = path.join(out, 'build'); fs.mkdirSync(builds, { recursive: true });
  const queue = bodies.bodies.filter(b => b.named), buildReceipts = []; let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < queue.length) {
      const b = queue[next++]; console.log('NPCM8 build', b.id);
      const rigged = corrected[b.id]?.rigged ?? path.join(options.glb, b.id + '_rigged.glb'), dest = path.join(builds, b.id);
      try {
        if (fs.existsSync(dest)) {
          const m = read(path.join(dest, 'manifest.json'));
          ensure(m.id === b.id && m.sex === b.sex && m.heightM === b.heightM && m.sourceSha256 === sha256(fs.readFileSync(rigged))
            && validateBody(dest, { strict: true }).ok, 'resume body validation ' + b.id);
        } else await buildBody({ rigged, id: b.id, sex: b.sex, height: b.heightM, out: builds });
        validateBaseDownscale(read(path.join(dest, 'manifest.json')).measurements?.baseDownscale);
        buildReceipts.push({ id: b.id, ok: true, directory: dest });
      } catch (error) {
        buildReceipts.push({ id: b.id, ok: false, error: error.message });
        console.error('NPCM8 build failed', b.id, error.message);
      }
    }
  }));
  buildReceipts.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  write(path.join(out, 'build-receipts.json'), buildReceipts);
  ensure(buildReceipts.every(r => r.ok), 'NPCM2 export failures: ' + buildReceipts.filter(r => !r.ok).map(r => r.id).join(', '));
  const validation = queue.map(b => ({ id: b.id, ...validateBody(path.join(builds, b.id), { strict: true }) }));
  write(path.join(out, 'strict-validation.json'), validation); ensure(validation.every(r => r.ok), 'strict validation');
  for (const b of queue) {
    const args = [path.join(ROOT, 'tools/npcm/bodies.mjs'), 'pin', '--bodies', bodiesPath, '--id', b.id, '--body', path.join(builds, b.id),
      '--base', 'assets/npcm/' + b.id + '/', '--out', bodiesPath];
    if (corrected[b.id]) args.push('--source-sha', corrected[b.id].sha256);
    await must(process.execPath, args, path.join(out, 'logs', b.id + '-pin.log'), 120);
  }
  await must(process.execPath, [path.join(ROOT, 'tools/npcm/bodies.mjs'), 'check', bodiesPath], path.join(out, 'logs', 'bodies-check.log'), 120);
  const packOut = path.join(out, 'pack'); console.log('NPCM8 pack');
  const assets = fs.existsSync(packOut) ? read(path.join(packOut, 'assets.json')) : await packBodies({ builds, out: packOut, atlas: true });
  validateAssets(assets);
  for (const group of [assets.impostor, assets.atlas ?? {}]) for (const d of Object.values(group)) {
    const bytes = fs.readFileSync(path.join(packOut, d.path));
    ensure(bytes.length === d.bytes && sha256(bytes) === d.sha256, 'resume pack bytes/SHA ' + d.path);
  }
  const render = read(packOut + '.work/request.json');
  for (const b of render.bodies) {
    const directory = path.join(builds, b.id), raw = fs.readFileSync(path.join(directory, 'manifest.json')), m = JSON.parse(raw);
    ensure(sha256(raw) === assets.bodies[b.id].manifestSha256, 'pack manifest pin ' + b.id);
    const checked = validation.find(v => v.id === b.id);
    for (const [lod, bytes] of Object.entries(b.geometryBytes)) ensure(bytes === Math.max(checked.metrics[lod].geometryBytes + 3072, npcmGeometryBytes(m, lod)), 'pack geometry accounting ' + b.id + '/' + lod);
    assets.bodies[b.id].geometryBytes = b.geometryBytes;
    assets.bodies[b.id].baseDownscale = m.measurements.baseDownscale;
  }
  for (const id of CORRECTED) assets.bodies[id].albedoCorrection = variants.albedoCorrections[id];
  const sources = new Map(), pinned = read(bodiesPath);
  for (const b of queue) for (const d of Object.values(read(path.join(builds, b.id, 'manifest.json')).files)) sources.set('assets/npcm/' + b.id + '/' + d.path, path.join(builds, b.id, d.path));
  for (const group of [assets.impostor, assets.atlas ?? {}]) for (const d of Object.values(group)) {
    sources.set('assets/npcm/' + d.path, path.join(packOut, d.path)); d.path = 'assets/npcm/' + d.path;
  }
  for (const tier of Object.values(assets.payload)) tier.first.files = tier.first.files.map(payloadPath);
  for (const cls of CLASSES) {
    const glb = path.join(options.packs, cls + '.glb'), metadata = path.join(options.packs, cls + '.json'), p = read(metadata), bytes = fs.readFileSync(glb);
    ensure(p.schema === 'npcm-clips/1' && p.class === cls && p.bytes === bytes.length && p.sha256 === sha256(bytes) && p.clips.length === 9, 'P4 pack ' + cls);
    const rest = p.donor.rest; ensure(rest && rest.joints?.length === 24, 'P4 donor rest ' + cls);
    assets.packs[cls] = { ...descriptor('assets/npcm/clips/' + cls + '.glb', bytes), donorRest: rest, clips: p.clips,
      metadata: descriptor('assets/npcm/clips/' + cls + '.json', fs.readFileSync(metadata)) };
    sources.set(assets.packs[cls].path, glb); sources.set(assets.packs[cls].metadata.path, metadata);
  }
  const budgets = validateRoster({ bodies: pinned, assets, expected, variants, bindings: read(path.join(ROOT, 'content/v2/npc5/source_contract.json')).bindings,
    looks: read(path.join(ROOT, 'content/v2/npc_looks.json')).npcs }); write(path.join(out, 'budgets.json'), budgets);
  write(path.join(ROOT, 'content/v2/npcm/assets.json'), assets);
  const full = collectNpcmFiles(pinned, assets), assetsPath = path.join(ROOT, 'js/assets.js'), before = fs.readFileSync(assetsPath, 'utf8');
  const baseRead = p => git(ROOT, ['show', base + ':' + p], { encoding: 'utf8' }), oldTree = tree(ROOT, currentPin);
  const removed = parseIpRemoved(baseRead('js/assets.js')), oldUrls = collectGlbUrls(baseRead).filter(p => !removed.has(p));
  const total = lite => oldUrls.reduce((sum, p) => { const key = lite ? p.replace(/^assets\//, 'assets_lite/') : p;
    ensure(oldTree.has(key), 'pre-existing size ' + key); return sum + oldTree.get(key).bytes; }, 0);
  const oldTotals = { full: Math.round(total(false) / 1048576), lite: Math.round(total(true) / 1048576), mobile: Math.round(total(true) / 1048576), urls: oldUrls.length };
  const glbs = full.filter(f => f.path.endsWith('.glb')).map(f => f.path);
  const declaration = "export const NPCM_FILES = Object.freeze(['" + glbs.join("',\n  '") + "']);\n";
  const withoutNpcm = before.replace(/^export const NPCM_FILES = Object\.freeze\(\[[\s\S]*?\]\);\n/m, '');
  ensure(!withoutNpcm.includes('NPCM_FILES'), 'malformed prior NPCM_FILES');
  const atBasePin = withoutNpcm.replace(/export const ASSETS_SHA = '[a-f0-9]{40}';/, "export const ASSETS_SHA = '" + currentPin + "';");
  const candidate = atBasePin.replace(/(export const ASSETS_SHA = '[a-f0-9]{40}';\n)/, '$1' + declaration);
  ensure(candidate !== atBasePin, 'NPCM_FILES insertion'); fs.writeFileSync(assetsPath, candidate);
  const red = await command(process.execPath, [path.join(ROOT, 'tools/check_assets.mjs')], path.join(out, 'check-assets-before-repin.log'), 300);
  ensure(red === 1, 'check_assets must be red before repin');
  const stored = await storage({ root: ROOT, out: delivery, currentPin, tip, full, sources });
  fs.writeFileSync(assetsPath, candidate.replace("ASSETS_SHA = '" + currentPin + "'", "ASSETS_SHA = '" + stored.commit + "'"));
  await must(process.execPath, [path.join(ROOT, 'tools/check_assets.mjs')], path.join(out, 'check-assets-final.log'), 300);
  await must(process.execPath, [path.join(ROOT, 'tools/gen_assetsizes.mjs')], path.join(out, 'gen-assetsizes.log'), 180);
  write(path.join(out, 'result.json'), { ok: true, bodies: queue.length, storageCommit: stored.commit, oldTotals, newTotals: assetTotals(ROOT), seconds: (Date.now() - start) / 1000 });
}

async function main() {
  const [command, ...args] = process.argv.slice(2); ensure(command === 'run' && args.length % 2 === 0, 'usage: ingest.mjs run --bodies ... --glb ... --packs ... --concepts ... --crops ... --out ...');
  const options = {};
  for (let i = 0; i < args.length; i += 2) { ensure(['--bodies', '--glb', '--packs', '--concepts', '--crops', '--out'].includes(args[i]) && !options[args[i].slice(2)], 'unknown/duplicate argument ' + args[i]); options[args[i].slice(2)] = args[i + 1]; }
  await runIngest(options);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await main(); } catch (error) { console.error(error.stack ?? error.message); process.exitCode = 1; }
}
