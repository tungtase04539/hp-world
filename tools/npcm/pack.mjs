#!/usr/bin/env node
// Offline npcm-assets/1 producer. JPEG RGB plus lossless coverage is one RGBA
// texture allocation; the coverage buffer is not a second image or GPU page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { registerHooks } from 'node:module';
import { Matrix4, Vector3 } from '../../lib/three.module.js';
import { validateBody, inspectGLB, encodeGLB, imageInfo, sha256 } from './validate.mjs';
import { NPC5_LIMITS } from '../../js/npc5/lod.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// The browser import map is unavailable in the Node CLI. Install only its
// exact local three mapping, then import the same pure runtime planner.
const hooks = registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? { url: new URL('../../lib/three.module.js', import.meta.url).href, shortCircuit: true } : next(specifier, context);
} });
const { NPCM_PAYLOAD_VERSION, npcmFirstPayload, npcmResident, npcmPagePlan, npcmGeometryBytes } = await import('../../js/npcm/payload.js');
hooks.deregister();
const check = (ok, message) => { if (!ok) throw Error('NPCM pack ' + message); };
const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(k => [k, sorted(value[k])])) : value;
const jsonBytes = value => Buffer.from(JSON.stringify(sorted(value), null, 2) + '\n');
const safePath = p => typeof p === 'string' && p.length > 0 && !/^(?:[/\\]|[a-z]:)/i.test(p) && !p.split(/[\\/]/).includes('..');

export function validateProxyCount(bodyCount, proxyCount) {
  check(Number.isInteger(bodyCount) && bodyCount > 0 && Number.isInteger(proxyCount) && proxyCount > 0,
    'proxy count');
  check(bodyCount > 16 ? proxyCount === 12 : proxyCount === bodyCount, 'cluster >16 bodies into 12 proxies');
}

/** Fixed sex x three bbox builds x lower-body bbox shape bins. Every generic
 * slot gets a deterministic nearest real-body representative, even empty bins.
 */
export function assignProxies(bodies) {
  const list = [...bodies].sort((a, b) => a.id.localeCompare(b.id, 'en'));
  check(list.length > 0 && new Set(list.map(b => b.id)).size === list.length, 'duplicate/empty body id');
  if (list.length <= 16) return { proxies: list.map(b => ({ id: b.id, representative: b.id })), bodies: Object.fromEntries(list.map(b => [b.id, b.id])) };
  const shape = b => {
    const s = b.measurements?.proxyShape;
    check(s && [s.width, s.height, s.hemRatio].every(Number.isFinite) && s.height > 0, 'measured proxy bbox ' + b.id);
    return { ratio: s.width / s.height, skirt: s.hemRatio > 1.25 };
  };
  const key = b => { const s = shape(b); return `${b.sex.toLowerCase()}_${s.ratio < .27 ? 'slim' : s.ratio < .36 ? 'regular' : 'broad'}_${s.skirt ? 'skirt' : 'trousers'}`; };
  const proxies = [];
  for (const sex of ['F', 'M']) for (const [build, ratio] of [['slim', .23], ['regular', .31], ['broad', .40]]) for (const skirt of [false, true]) {
    const id = `${sex.toLowerCase()}_${build}_${skirt ? 'skirt' : 'trousers'}`;
    const rank = b => (b.sex === sex ? 0 : 10) + Math.abs(shape(b).ratio - ratio) + (shape(b).skirt === skirt ? 0 : 1);
    const representative = [...list].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id, 'en'))[0].id;
    proxies.push({ id, representative });
  }
  proxies.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  return { proxies, bodies: Object.fromEntries(list.map(b => [b.id, key(b)])) };
}

export function buildRects(plan) {
  const p = plan.items.find(x => x.kind === 'impostor');
  const rect = (x, y, w, h) => [(x + .5) / p.w, (y + .5) / p.h, (w - 1) / p.w, (h - 1) / p.h];
  const body = Array.from({ length: plan.proxyCount * 16 }, (_, i) => rect(i % p.cols * p.tileW, Math.floor(i / p.cols) * p.tileH, p.tileW, p.tileH));
  const heads = Array.from({ length: 16 }, (_, i) => rect(i % p.cols * p.tileW,
    p.bodyRows * p.tileH + Math.floor(i / p.cols) * p.tileW, p.tileW, p.tileW));
  return { body, head: { none: heads.slice(0, 8), helmet: heads.slice(8) } };
}

/** Rects are [u,v,width,height], bottom-left origin, half-texel inset. */
export function validateRects(rects, page, { shared = false } = {}) {
  const all = [...rects.body, ...rects.head.none, ...rects.head.helmet], seen = [];
  for (const r of all) {
    check(Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[0] >= .5 / page.w - 1e-12
      && r[1] >= .5 / page.h - 1e-12 && r[2] > 0 && r[3] > 0
      && r[0] + r[2] <= 1 - .5 / page.w + 1e-12 && r[1] + r[3] <= 1 - .5 / page.h + 1e-12, 'rect bounds/inset');
    for (const q of seen) {
      if (shared && r.every((v, i) => v === q[i])) continue;
      check(!(r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3]), 'rect overlap');
    }
    seen.push(r);
  }
  return true;
}

export function validateFirstPayload(first, startIds) {
  const allowed = new Set(startIds);
  check(allowed.size <= 10 && first.items.every(i => !i.body || allowed.has(i.body)), 'non-start-zone file in first payload');
  check(first.bytes === first.items.reduce((n, i) => n + i.bytes, 0), 'first payload byte sum');
  return true;
}

export function chooseAtlas({ tiles, atlas }) {
  return atlas.first < tiles.first && atlas.resident < tiles.resident;
}

/** Resolve K1 from explicit fixture metadata or the pinned NPC catalogue.
 * Only the two named trial fixtures may omit an identity/zone altogether.
 * Never substitute an arbitrary sorted prefix for a starting zone.
 */
export function resolveStartZone(bodies, catalogue) {
  check(Array.isArray(bodies) && bodies.length > 0 && new Set(bodies.map(b => b.id)).size === bodies.length, 'duplicate/empty start zone bodies');
  check(Array.isArray(catalogue), 'starting zone catalogue');
  const rows = bodies.map(body => {
    if (body.zone !== undefined) {
      check(typeof body.zone === 'string' && /^K[1-9]\d*$/.test(body.zone), 'invalid body zone');
      return { id: body.id, zone: body.zone };
    }
    const matches = catalogue.filter(row => {
      const canonical = row.canonicalId ?? '';
      const short = canonical.match(/^npc\.(n\d+)(?:_|$)/)?.[1]
        ?? (Number.isInteger(row.row) ? `n${String(row.row).padStart(2, '0')}` : null);
      return body.canonicalId === canonical || body.id === canonical || body.id === canonical.replace(/^npc\./, '')
        || body.id === canonical.replace(/^npc\.n\d+_/, '') || body.id === row.d4Id
        || body.id === short || body.row !== undefined && body.row === row.row;
    });
    check(matches.length <= 1, 'ambiguous body catalogue identity ' + body.id);
    return { id: body.id, zone: matches[0]?.zone };
  });
  if (rows.some(row => row.zone === undefined)) {
    check(bodies.length <= 2 && bodies.every(b => /^trial_[fm]$/.test(b.id)), 'starting zone metadata/catalogue identity required');
    return rows.map(row => row.id).sort();
  }
  const ids = rows.filter(row => row.zone === 'K1').map(row => row.id).sort();
  check(ids.length <= 10, 'starting zone exceeds 10 bodies');
  return ids;
}

function coverageRLE(input) {
  const parts = [];
  for (let i = 0; i < input.length;) {
    let j = i + 1; while (j < input.length && input[j] === input[i] && j - i < 65535) j++;
    const b = Buffer.alloc(3); b.writeUInt16LE(j - i); b[2] = input[i]; parts.push(b); i = j;
  }
  return Buffer.concat(parts);
}
function decodeCoverage(bytes, length) {
  check(bytes.length % 3 === 0, 'coverage RLE bounds');
  const output = new Uint8Array(length); let at = 0;
  for (let i = 0; i < bytes.length; i += 3) {
    const n = bytes.readUInt16LE(i); check(n > 0 && at + n <= length, 'coverage RLE length');
    output.fill(bytes[i + 2], at, at + n); at += n;
  }
  check(at === length, 'coverage RLE truncated'); return output;
}

/** Texture-only GLB: exactly one JPEG, sampler and texture. JPEG lacks alpha;
 * sRGB-encoded masks/luma and independent lossless coverage reconstruct RGBA.
 * GPU allocation remains one complete RGBA8 mip chain.
 */
export function textureEnvelope(jpeg, { w, h, coverage, colourSpace = 'srgb' } = {}) {
  const info = imageInfo(Buffer.from(jpeg), 'image/jpeg');
  check(info.w === w && info.h === h, 'JPEG dimensions');
  const views = [{ buffer: 0, byteOffset: 0, byteLength: jpeg.length }];
  const binary = [Buffer.from(jpeg), Buffer.alloc((-jpeg.length) & 3)];
  const extras = { schema: 'npcm-texture/1', width: w, height: h, encoding: 'jpeg', quality: 90, colourSpace,
    channels: coverage ? 'after sRGB decode: R=top,G=bottom,B=luma; skin=1-R-G' : 'RGB=base',
    decodeOrigin: 'bottom-left; invert JPEG rows before combining coverage' };
  if (coverage) {
    check(coverage.length === w * h, 'coverage dimensions');
    const bytes = coverageRLE(coverage), offset = binary.reduce((n, b) => n + b.length, 0);
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length }); binary.push(bytes);
    extras.coverage = { bufferView: 1, encoding: 'rle-u8', byteLength: coverage.length, origin: 'bottom-left' };
  }
  const json = { asset: { version: '2.0', generator: 'npcm-assets/1' }, bufferViews: views,
    images: [{ bufferView: 0, mimeType: 'image/jpeg' }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    textures: [{ source: 0, sampler: 0 }], extras };
  return encodeGLB(json, Buffer.concat(binary));
}

export function inspectTextureEnvelope(input, descriptor) {
  const bytes = Buffer.from(input);
  if (descriptor) { check(bytes.length === descriptor.bytes, 'envelope bytes'); check(sha256(bytes) === descriptor.sha256, 'envelope sha mismatch'); }
  const model = inspectGLB(bytes), g = model.json;
  check(g.buffers?.length === 1 && g.buffers[0].uri === undefined && !g.extensionsRequired?.length, 'embedded texture buffer');
  for (const key of ['meshes', 'nodes', 'skins', 'animations', 'accessors', 'materials', 'scenes']) check(!g[key]?.length, 'texture envelope has ' + key);
  check(g.images?.length === 1 && g.textures?.length === 1 && g.samplers?.length === 1
    && g.textures[0].source === 0 && g.textures[0].sampler === 0 && g.images[0].uri === undefined
    && g.images[0].mimeType === 'image/jpeg', 'one embedded JPEG/texture/sampler required');
  const info = imageInfo(Buffer.from(model.view(g.images[0].bufferView)), 'image/jpeg');
  if (descriptor) check(info.w === descriptor.w && info.h === descriptor.h, 'envelope image dimensions');
  const c = g.extras?.coverage;
  if (c) check(c.encoding === 'rle-u8' && c.byteLength === info.w * info.h && c.origin === 'bottom-left', 'coverage descriptor');
  const coverage = c ? decodeCoverage(Buffer.from(model.view(c.bufferView)), info.w * info.h) : undefined;
  return { ...model, coverage, info };
}

export function validateAssets(assets) {
  check(assets?.schema === 'npcm-assets/1' && assets.version === NPCM_PAYLOAD_VERSION, 'assets schema/version');
  const entries = Object.entries(assets.bodies ?? {}); check(entries.length > 0, 'assets bodies');
  const usedProxies = new Set(entries.map(([, b]) => b.proxy));
  validateProxyCount(entries.length, assets.proxyCount ?? usedProxies.size);
  check(usedProxies.size <= (assets.proxyCount ?? usedProxies.size) && (entries.length <= 16 || usedProxies.size <= 12), 'unclustered body proxies');
  check(Array.isArray(assets.proxies) && assets.proxies.length === assets.proxyCount
    && new Set(assets.proxies.map(p => p.id)).size === assets.proxyCount
    && [...usedProxies].every(id => typeof id === 'string' && assets.proxies.some(p => p.id === id)), 'proxy assignments');
  check(Array.isArray(assets.startZone) && assets.startZone.length <= 10 && new Set(assets.startZone).size === assets.startZone.length
    && assets.startZone.every(id => Object.hasOwn(assets.bodies, id)), 'start zone bodies');
  for (let tier = 0; tier < 4; tier++) {
    const p = assets.impostor?.[tier], plan = npcmPagePlan(entries.length, tier), expected = plan.items[0];
    check(p && p.w === expected.w && p.h === expected.h && p.tileW === expected.tileW && p.tileH === expected.tileH
      && p.encoding === 'jpeg' && p.gpuBytes === expected.gpuBytes && safePath(p.path)
      && Number.isSafeInteger(p.bytes) && p.bytes > 0 && /^[a-f0-9]{64}$/.test(p.sha256), 'impostor descriptor');
    const byProxy = new Map(), bodyRects = [];
    for (const [id, b] of entries) {
      check(/^[a-z][a-z0-9_]{0,63}$/.test(id) && /^[a-f0-9]{64}$/.test(b.manifestSha256), 'body manifest sha/id');
      for (const key of ['top', 'bottom', 'skin']) check(Array.isArray(b.impostorTint?.[key]) && b.impostorTint[key].length === 3
        && b.impostorTint[key].every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'linear impostorTint');
      const rects = b.impostorRects?.[tier];
      check(rects?.body?.length === 16 && rects.head?.none?.length === 8 && rects.head?.helmet?.length === 8, 'body rect count');
      validateRects(rects, p);
      check(JSON.stringify(rects.head) === JSON.stringify(entries[0][1].impostorRects[tier].head), 'shared head row');
      if (byProxy.has(b.proxy)) check(JSON.stringify(byProxy.get(b.proxy)) === JSON.stringify(rects.body), 'cluster proxy rect mismatch');
      else { byProxy.set(b.proxy, rects.body); bodyRects.push(...rects.body); }
    }
    // Shared head silhouettes are checked once; distinct body proxies cannot overlap.
    validateRects({ body: bodyRects, head: entries[0][1].impostorRects[tier].head }, p);
    const first = assets.payload?.[tier]?.first, resident = assets.resident?.[tier];
    check(first && Number.isSafeInteger(first.bytes) && first.bytes >= p.bytes && first.limit === NPC5_LIMITS.payload[tier] && first.bytes <= first.limit
      && Array.isArray(first.files) && first.files.every(safePath), 'first payload budget');
    check(first.files.every(file => !file.includes('/') || assets.startZone.includes(file.split('/')[0])), 'non-start-zone L1 in first payload');
    check(resident && Number.isSafeInteger(resident.bytes) && resident.bytes >= p.gpuBytes
      && resident.limit === NPC5_LIMITS.resident[tier] && resident.bytes <= resident.limit
      && resident.heroLimit === NPC5_LIMITS.heroBytes[tier] && resident.heroBytes <= resident.heroLimit, 'resident budget');
    if (assets.atlas?.[tier]) {
      const atlas = assets.atlas[tier];
      check(safePath(atlas.path) && atlas.selected === true && atlas.w === plan.items[1].w && atlas.h === plan.items[1].h, 'atlas descriptor');
      validateRects({ body: Object.values(atlas.rects), head: { none: [], helmet: [] } }, atlas);
      check(Object.keys(atlas.rects).length === entries.length && entries.every(([id]) => atlas.rects[id]), 'atlas body coverage');
      check(assets.atlasComparison?.[tier]?.selected === true && chooseAtlas(assets.atlasComparison[tier]), 'atlas must lower both budgets');
    }
  }
  return true;
}

/** Keep strict validation at the pack boundary, including every file SHA. */
export function validatePackBody(input) {
  const result = validateBody(input, { strict: true });
  check(result.ok, 'strict body validation: ' + JSON.stringify(result.errors));
  return result;
}

function renderBody(dir, manifest, validation) {
  const model = inspectGLB(path.join(dir, manifest.files.hero_lite.path)), g = model.json;
  check(g.meshes?.length === 1 && g.meshes[0].primitives.length === 1, 'one hero_lite primitive');
  const p = g.meshes[0].primitives[0], meshNode = g.nodes.find(n => n.mesh === 0), skin = g.skins[meshNode.skin];
  const arrays = Object.fromEntries(Object.entries(p.attributes).map(([key, id]) => [key, Array.from(model.accessor(id))]));
  const binds = Array.from(model.accessor(skin.inverseBindMatrices));
  const transforms = skin.joints.map((joint, i) => new Matrix4().fromArray(model.world(joint)).multiply(new Matrix4().fromArray(binds.slice(i * 16, i * 16 + 16))));
  const world = [], dominant = [], names = skin.joints.map(i => g.nodes[i].name);
  for (let i = 0; i < arrays.POSITION.length / 3; i++) {
    const result = new Vector3(), source = new Vector3().fromArray(arrays.POSITION, i * 3);
    let best = -1, name;
    for (let j = 0; j < 4; j++) {
      const weight = arrays.WEIGHTS_0[i * 4 + j], joint = arrays.JOINTS_0[i * 4 + j];
      result.addScaledVector(source.clone().applyMatrix4(transforms[joint]), weight);
      if (weight > best) { best = weight; name = names[joint]; }
    }
    world.push(result.toArray()); dominant.push(name);
  }
  const extent = (points, axis) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
  const aabb = validation.metrics.hero_lite.aabb, height = aabb.max[1] - aabb.min[1];
  const torso = world.filter((_, i) => ['Spine', 'Spine01', 'Spine02'].includes(dominant[i]));
  const lower = world.filter(p => p[1] > aabb.min[1] + height * .12 && p[1] < aabb.min[1] + height * .4);
  const shape = { width: extent(torso, 0), height, hemRatio: extent(lower, 0) / Math.max(.001, extent(torso, 0)) };
  const image = g.images[g.textures[g.materials[p.material].pbrMetallicRoughness.baseColorTexture.index].source];
  const basePath = path.join(dir, manifest.files.hero_lite.path);
  const animations = (g.animations ?? []).map(a => ({ name: a.name ?? '', channels: a.channels,
    samplers: a.samplers.map(s => ({ interpolation: s.interpolation ?? 'LINEAR', input: Array.from(model.accessor(s.input)), output: Array.from(model.accessor(s.output)) })) }));
  return { id: manifest.id, sex: manifest.sex, shape, arrays, indices: Array.from(model.accessor(p.indices)),
    nodes: g.nodes, skin: { ...skin, inverseBindMatrices: binds }, animations,
    baseGLB: basePath, baseImage: { offset: g.bufferViews[image.bufferView].byteOffset ?? 0, length: g.bufferViews[image.bufferView].byteLength },
    tile128: path.join(dir, manifest.files.tile128.path), geometryBytes: Object.fromEntries(Object.keys(validation.metrics).filter(k => k.startsWith('hero') || k === 'l0' || k === 'l1')
      .map(k => [k, Math.max(validation.metrics[k].geometryBytes + 3072, npcmGeometryBytes(manifest, k))])) };
}

async function runBlender(blender, args, log, timeoutMs) {
  await new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(log), child = spawn(blender, args, { detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let expired = false, forced;
    const kill = signal => { try { if (process.platform === 'win32') child.kill(signal); else process.kill(-child.pid, signal); } catch {} };
    const timer = setTimeout(() => { expired = true; kill('SIGTERM'); forced = setTimeout(() => kill('SIGKILL'), 2000); }, timeoutMs);
    const stop = () => { expired = true; kill('SIGTERM'); forced ??= setTimeout(() => kill('SIGKILL'), 1000); };
    process.once('SIGTERM', stop); process.once('SIGINT', stop);
    child.stdout.on('data', b => { stream.write(b); }); child.stderr.on('data', b => { stream.write(b); });
    const finish = () => { clearTimeout(timer); clearTimeout(forced); process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop); stream.end(); };
    child.once('error', e => { finish(); reject(e); });
    child.once('close', code => { finish(); code || expired ? reject(Error('Blender ' + (expired ? 'deadline exceeded' : 'exit ' + code) + '; ' + log)) : resolve(); });
  });
}

export async function packBodies({ builds, out, atlas = false, blender = process.env.BLENDER_PATH, timeoutMs = 2300000 } = {}) {
  check(builds && out && blender && Number.isFinite(timeoutMs) && timeoutMs > 0, 'builds/out/BLENDER_PATH/deadline required');
  builds = path.resolve(builds); out = path.resolve(out);
  check(!fs.existsSync(out), 'output already exists');
  const dirs = fs.readdirSync(builds, { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(path.join(builds, d.name, 'manifest.json')))
    .map(d => path.join(builds, d.name)).sort();
  check(dirs.length > 0, 'no body manifests');
  const bodies = [], renderBodies = [], hashes = new Map();
  for (const dir of dirs) {
    const raw = fs.readFileSync(path.join(dir, 'manifest.json')), m = JSON.parse(raw), validation = validatePackBody(dir);
    check(m.id === path.basename(dir) && !hashes.has(m.id), 'duplicate or directory/id mismatch ' + m.id);
    hashes.set(m.id, sha256(raw));
    const render = renderBody(dir, m, validation); renderBodies.push(render);
    m.measurements = { ...m.measurements, proxyShape: render.shape };
    for (const [lod, bytes] of Object.entries(render.geometryBytes)) m.files[lod].geometryBytes = bytes;
    bodies.push(m);
  }
  bodies.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const catalogue = JSON.parse(fs.readFileSync(path.join(here, '../../content/v2/npc5/source_contract.json'), 'utf8')).bindings;
  const startZone = resolveStartZone(bodies, catalogue);
  const assignment = assignProxies(bodies), plans = [0, 1, 2, 3].map(tier => npcmPagePlan(bodies.length, tier));
  plans.forEach(p => check(p.ok, 'page plan exceeds contract'));
  const work = out + '.work'; check(!fs.existsSync(work), 'work output already exists'); fs.mkdirSync(work, { recursive: true });
  const request = { schema: 'npcm-pack-request/1', seed: 606, bodies: renderBodies, assignment, plans, atlas, out: work,
    contact: path.join(work, 'contact_impostor.png') };
  const requestPath = path.join(work, 'request.json'); fs.writeFileSync(requestPath, jsonBytes(request));
  await runBlender(blender, ['--background', '--factory-startup', '--disable-autoexec', '--threads', '4', '--python-exit-code', '1', '--python', path.join(here, 'pack_pages.py'), '--', '--request', requestPath],
    path.join(work, 'blender.log'), timeoutMs);
  const report = JSON.parse(fs.readFileSync(path.join(work, 'render.json'), 'utf8'));
  check(report.complete === true && report.cpuOnly === true, 'incomplete CPU render');
  const assets = { schema: 'npcm-assets/1', version: NPCM_PAYLOAD_VERSION, impostor: {}, bodies: {}, payload: {}, resident: {}, packs: {},
    proxyCount: assignment.proxies.length, proxies: assignment.proxies, clustered: bodies.length > 16, seed: 606,
    coverage: 'JPEG sRGB-encoded masks/luma plus lossless RLE-u8 coverage; one RGBA8 sRGB page, linear alpha',
    atlasComparison: {}, startZone };
  const outputs = new Map();
  for (const body of bodies) assets.bodies[body.id] = { proxy: assignment.bodies[body.id], impostorRects: {},
    impostorTint: report.bodies[body.id].impostorTint, tintSamples: report.bodies[body.id].tintSamples,
    animation: report.bodies[body.id].animation, manifestSha256: hashes.get(body.id) };
  const envelope = (name, p, coverage = false) => {
    const jpeg = fs.readFileSync(path.join(work, name + '.jpg'));
    const bytes = textureEnvelope(jpeg, { w: p.w, h: p.h, colourSpace: 'srgb',
      ...(coverage ? { coverage: fs.readFileSync(path.join(work, name + '.alpha')) } : {}) });
    outputs.set(name + '.glb', bytes);
    const descriptor = { path: name + '.glb', bytes: bytes.length, sha256: sha256(bytes), w: p.w, h: p.h,
      tileW: p.tileW, tileH: p.tileH, encoding: 'jpeg', colourSpace: 'srgb', gpuBytes: p.gpuBytes };
    inspectTextureEnvelope(bytes, descriptor); return descriptor;
  };
  for (let tier = 0; tier < 4; tier++) {
    const plan = plans[tier], rects = buildRects(plan); validateRects(rects, plan.items[0]);
    assets.impostor[tier] = envelope('impostor_t' + tier, plan.items[0], true);
    for (const body of bodies) {
      const i = assignment.proxies.findIndex(p => p.id === assignment.bodies[body.id]);
      assets.bodies[body.id].impostorRects[tier] = { body: rects.body.slice(i * 16, (i + 1) * 16), head: rects.head };
    }
    const tilesFirst = npcmFirstPayload({ tier, bodies, assets, startZone: assets.startZone });
    const tilesResident = npcmResident({ tier, bodies, assets });
    if (atlas) {
      const candidate = envelope('C_t' + tier, plan.items[1]);
      assets.atlas ??= {}; assets.atlas[tier] = { ...candidate, selected: true, uvFlipV: true, rects: {} };
      const cols = candidate.w / candidate.tileW;
      bodies.forEach((b, i) => { assets.atlas[tier].rects[b.id] = [(i % cols * candidate.tileW + .5) / candidate.w,
        (Math.floor(i / cols) * candidate.tileH + .5) / candidate.h, (candidate.tileW - 1) / candidate.w, (candidate.tileH - 1) / candidate.h]; });
      const atlasFirst = npcmFirstPayload({ tier, bodies, assets, startZone: assets.startZone });
      const atlasResident = npcmResident({ tier, bodies, assets });
      const comparison = { tiles: { first: tilesFirst.bytes, resident: tilesResident.bytes }, atlas: { first: atlasFirst.bytes, resident: atlasResident.bytes } };
      assets.atlasComparison[tier] = { ...comparison, candidate, selected: chooseAtlas(comparison) };
      if (!chooseAtlas(comparison)) { delete assets.atlas[tier]; outputs.delete(candidate.path); }
    }
    const first = npcmFirstPayload({ tier, bodies, assets, startZone: assets.startZone }), resident = npcmResident({ tier, bodies, assets });
    validateFirstPayload(first, assets.startZone); check(first.ok && resident.ok, 'tier ' + tier + ' payload/resident cap');
    assets.payload[tier] = { first: { bytes: first.bytes, limit: first.limit, files: first.items.map(i => i.path) } };
    assets.resident[tier] = { bytes: resident.bytes, limit: resident.limit, heroBytes: resident.heroBytes, heroLimit: resident.heroLimit };
  }
  if (assets.atlas && !Object.keys(assets.atlas).length) delete assets.atlas;
  validateAssets(assets);
  fs.mkdirSync(out, { recursive: true });
  for (const [name, bytes] of [...outputs].sort(([a], [b]) => a.localeCompare(b, 'en'))) fs.writeFileSync(path.join(out, name), bytes);
  fs.writeFileSync(path.join(out, 'assets.json'), jsonBytes(assets));
  console.log(JSON.stringify({ schema: assets.schema, bodies: bodies.length, proxies: assignment.proxies.length, payload: assets.payload, resident: assets.resident, atlasComparison: assets.atlasComparison }, null, 2));
  return assets;
}

async function main() {
  const [command, ...args] = process.argv.slice(2); check(command === 'pack', 'usage: pack --builds <dir> --out <dir> [--atlas]');
  const options = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--atlas') { check(!options.atlas, 'duplicate --atlas'); options.atlas = true; }
    else { check(['--builds', '--out'].includes(args[i]) && args[i + 1] && !args[i + 1].startsWith('--'), 'unknown/missing option ' + args[i]);
      const key = args[i].slice(2); check(!options[key], 'duplicate option ' + key); options[key] = args[++i]; }
  }
  await packBodies(options);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
