import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THREE = await import('three');
const { startNpc80 } = await import('../../js/npc80/index.js');
const { makeHumanoid } = await import('../../js/character.js');
const { walkNpc } = await import('../../js/npc80/walk.js');
const { npc4Budget } = await import('../../js/npc4_policy.js');
const { createDom } = await import('../v2/fixtures/g12_dom.mjs');
const { content } = await import('../v2/fixtures/g12_content.mjs');
const { createMemorySoloStore } = await import('../v2/harness.mjs');
const { GAME_DAY_S, V2_CLOCK_EPOCH_MS } = await import('../../js/shared/v2/clock.js');
const { NPCM_CANONICAL } = await import('../../js/npcm/retarget.js');
const root = new URL('../../', import.meta.url), fixtureRoot = new URL('fixtures/bridge/', import.meta.url);
const read = async name => JSON.parse(await fs.readFile(new URL(name, fixtureRoot), 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hour = value => V2_CLOCK_EPOCH_MS + value * GAME_DAY_S * 1000 / 24;
const data = content(), record = id => data.records.find(r => r.id === id);
const holdFactory = () => ({ before() {}, apply() {} });
const world = () => ({ groundHeight: () => 2, footSurfaceY: () => 2,
  makeTextSprite() { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.Texture() })); sprite.name = 'label'; return sprite; } });
function slot(scene, i = 0) {
  const rig = makeHumanoid(), sprite = world().makeTextSprite(); rig.group.name = 'slot-' + i;
  scene.add(rig.group, sprite);
  return { rig, sprite, data: { storyAnchor: { x: 0, z: 0 } } };
}
function freeSlots(slots, scene) {
  for (const s of slots) {
    s.rig.group.removeFromParent(); s.sprite.removeFromParent();
    s.rig.mesh.geometry.dispose(); s.rig.mesh.skeleton.dispose();
    s.rig.blob.geometry.dispose(); s.rig.blob.material.dispose(); s.sprite.material.map.dispose(); s.sprite.material.dispose();
  }
  assert.equal(scene.children.length, 0);
}
async function feature() {
  assert.ok(await fs.stat(new URL('js/npc80/npcm_bridge.js', root)).then(() => true, () => false),
    'FEATURE NPCM7: flagged NPC80 bridge and per-NPC fallback must exist');
  return import('../../js/npc80/npcm_bridge.js');
}
async function scripted(t, options = {}, search = '') {
  const previous = { document: globalThis.document, search: location.search, hp: globalThis.__hp };
  globalThis.document = createDom(); location.search = search; globalThis.__hp = {};
  let clock = 0, instant = hour(10), saturated = false, imports = 0;
  const mock = t.mock.method(performance, 'now', () => clock);
  const scene = new THREE.Scene(), slots = Array.from({ length: 8 }, (_, i) => slot(scene, i));
  const w = world(), budget = npc4Budget(0), origin = data.anchors.points[data.anchors.npcs[data.records[0].id].work];
  const game = { tier: 0, scene, world: w, pState: { pos: { ...origin } }, camera: { position: { ...origin } },
    weather: { current: { state: 'clear', precipitation: 0 } }, npc4: { budget, isEnabled: () => true,
      stats: () => saturated ? { near: 2, mid: 6, active: 24 } : { near: 0, mid: 0, active: 0 } } };
  const service = startNpc80({ game, npcs: slots, scene, world: w, options: {
    store: createMemorySoloStore(), now: () => instant, monotonic: () => clock,
    fetch: async url => ({ ok: true, json: async () => JSON.parse(await fs.readFile(new URL(url), 'utf8')) }),
    npcmImport: async () => { imports++; throw Error('FEATURE NPCM7: flag-off imported NPCM'); }, ...options } });
  const frames = [];
  try {
    await service.ready; assert.equal(service.snapshot().status, 'ready');
    for (let i = 0; i < 60; i++) {
      clock = i * 100; instant = hour(i < 20 ? 10 : i < 30 ? 21 : i < 40 ? 6 : 10);
      saturated = i >= 40 && i < 45;
      game.camera.position = i >= 50 && i < 55 ? { x: 100000, z: 100000 } : { ...origin };
      game.weather.current.precipitation = i >= 30 && i < 40 ? .8 : 0;
      service.update(1 / 30, i / 30);
      if (options.npcmObserve) { await new Promise(resolve => setImmediate(resolve)); options.npcmObserve(globalThis.__hp?.npcm); }
      frames.push({ children: scene.children.map(o => [o.name, o.type, o.visible]),
        slots: slots.map(s => [s.npc80Record?.id ?? null, s.rig.group.visible, s.rig.mesh.visible, s.rig.blob.visible, s.sprite.visible]),
        budget: { ...budget }, stats: service.snapshot().stats });
    }
    return { schema: 'npcm-flagoff/1', source: '63c99f94be8d0209180896a85a77643c1929d9b9', frames, imports };
  } finally {
    service.dispose(); mock.mock.restore(); globalThis.document = previous.document; location.search = previous.search; globalThis.__hp = previous.hp;
  }
}

test('flag-off real index equals the unchanged BASE 60-step scene/budget/stats golden and never imports NPCM', async t => {
  const actual = await scripted(t);
  if (process.env.NPCM7_SNAPSHOT_OUT) {
    const destination = path.resolve(process.env.NPCM7_SNAPSHOT_OUT);
    assert.ok(path.isAbsolute(process.env.NPCM7_SNAPSHOT_OUT) && !destination.startsWith(fileURLToPath(root)), 'snapshot evidence must be outside the repository');
    await fs.writeFile(destination, JSON.stringify(actual) + '\n');
  }
  if (process.env.NPCM7_RECORD_GOLDEN === '1') {
    assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', timeout: 10000 }).trim(), actual.source);
    assert.equal(execFileSync('git', ['diff', '--', 'js/npc80/index.js'], { cwd: root, encoding: 'utf8', timeout: 10000 }), '');
    assert.equal(await fs.stat(new URL('js/npc80/npcm_bridge.js', root)).then(() => true, () => false), false);
    const bytes = JSON.stringify(actual) + '\n'; assert.ok(Buffer.byteLength(bytes) <= 65536);
    await fs.mkdir(fixtureRoot, { recursive: true }); await fs.writeFile(new URL('flagoff_snapshot.json', fixtureRoot), bytes);
  }
  assert.deepEqual(actual, await read('flagoff_snapshot.json')); assert.equal(actual.imports, 0);
});

async function fixture({ tier = 1, count = 3, search = '?qa=1&npcm=1', hostname = 'localhost', mutate, extension, manifestFailure, beforeReady } = {}) {
  const M = await feature(), previous = { hp: globalThis.__hp, search: location.search, hostname: location.hostname };
  globalThis.__hp = {}; location.search = search; location.hostname = hostname;
  const bodies = await read('bodies.json'), assets = await read('assets.json'), requests = [], parsed = [], decodeErrors = new Set(), decodeGate = {};
  mutate?.(bodies, assets);
  const scene = new THREE.Scene(), slots = Array.from({ length: count }, (_, i) => slot(scene, i)), w = world();
  const budget = npc4Budget(tier), game = { tier, scene, world: w, camera: { position: { x: 0, y: 3, z: 0 } }, pState: { pos: { x: 0, z: 0 } }, npc4: { budget } };
  const buffers = new Map(['tile', 'impostor', 'pack'].map(kind => ['fixture/' + kind, Buffer.from('NPCM7 ' + kind)]));
  const { parseNode } = await import('../../tools/npcm/registry_smoke.mjs');
  const options = { npcm: true, npcmHoldFactory: holdFactory, npcmExtensions: extension ? [extension] : [],
    npcmFetch: async (url, { signal } = {}) => {
      if (signal?.aborted) throw new DOMException('cancelled', 'AbortError');
      const path = new URL(url, root).pathname.slice(new URL(root).pathname.length); requests.push(path);
      if (path.endsWith('assets.json') && manifestFailure === 'http') return new Response('', { status: 404 });
      if (path.endsWith('assets.json') && manifestFailure === 'json') return new Response('invalid JSON');
      if (path.endsWith('bodies.json')) return Response.json(bodies);
      if (path.endsWith('assets.json')) return Response.json(assets);
      if (path.startsWith('fixture/')) return new Response(buffers.get(path) ?? '', { status: buffers.has(path) ? 200 : 404 });
      return new Response(await fs.readFile(new URL(path, root)));
    },
    npcmParse: async (bytes, ctx) => {
      parsed.push(ctx);
      if (ctx.kind === 'body' && decodeGate.wait) { decodeGate.enter?.(); await decodeGate.wait; }
      if (ctx.kind === 'body' && decodeErrors.has(ctx.row.canonicalId)) throw Error('NPCM7_FIXTURE_DECODE');
      if (ctx.kind === 'texture' || ctx.kind === 'impostor') {
        const texture = new THREE.DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1); texture.needsUpdate = true; return texture;
      }
      if (ctx.kind === 'pack') return { scene: new THREE.Group(), animations: NPCM_CANONICAL.map(name => new THREE.AnimationClip(name, 2,
        [new THREE.QuaternionKeyframeTrack('Hips.quaternion', [0, 2], [0, 0, 0, 1, 0, .01, 0, Math.sqrt(1 - .0001)])])) };
      return parseNode(bytes, ctx);
    } };
  const bridge = M.createNpcmBridge({ game, scene, slots, options }); beforeReady?.({ bridge, slots, world: w }); await bridge.ready;
  const frame = async (i, id = bodies.bodies[i]?.canonicalId, distance = 35, details = {}) => {
    const s = slots[i]; s.npc80Record = record(id) ?? { id }; s.rig.group.visible = true;
    const state = { x: distance, z: 0, face: .4, moving: false, activity: 'work', ...details.state };
    walkNpc(s, state, w, details.dt ?? .1, details.time ?? .2);
    bridge.frame(s, state, details.lod ?? 'mid', details.dt ?? .1, details.time ?? .2, { talking: details.talking ?? false });
    return state;
  };
  const flush = async () => { await bridge.endFrame(slots); };
  const close = () => {
    bridge.dispose(); freeSlots(slots, scene); globalThis.__hp = previous.hp; location.search = previous.search; location.hostname = previous.hostname;
  };
  return { bridge, game, scene, slots, bodies, assets, options, requests, parsed, buffers, decodeErrors, decodeGate, frame, flush, close };
}

if (process.env.NPCM7_RECORD_GOLDEN !== '1') {
  test('identity comparator decodes all PNG row filters and counts exact RGBA pixel differences', async t => {
    await feature();
    const { pngPixels, pixelDifference, compareIdentityCaptures, freezeCaptureClock } = await import('../../tools/qa/npcm_identity.mjs');
    const image = (delta, changes = []) => {
      const width = 2, height = 5, stride = width * 4, pixels = Buffer.from(Array.from({ length: height * stride }, (_, i) => i * 3 % 256));
      pixels[0] += delta;
      for (const [at, value] of changes) pixels[at] += value;
      const paeth = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
      const rows = Buffer.alloc(height * (stride + 1));
      for (let y = 0; y < height; y++) {
        rows[y * (stride + 1)] = y;
        for (let x = 0; x < stride; x++) {
          const a = x >= 4 ? pixels[y * stride + x - 4] : 0, b = y ? pixels[(y - 1) * stride + x] : 0, c = y && x >= 4 ? pixels[(y - 1) * stride + x - 4] : 0;
          const prediction = y === 0 ? 0 : y === 1 ? a : y === 2 ? b : y === 3 ? Math.floor((a + b) / 2) : paeth(a, b, c);
          rows[y * (stride + 1) + x + 1] = (pixels[y * stride + x] - prediction) & 255;
        }
      }
      const chunk = (type, value) => { const buffer = Buffer.alloc(value.length + 12); buffer.writeUInt32BE(value.length); buffer.write(type, 4); value.copy(buffer, 8); buffer.writeUInt32BE(crc32(buffer.subarray(4, 8 + value.length)), 8 + value.length); return buffer; };
      const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
      return { pixels, png: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]) };
    };
    const base = image(0), changed = image(10);
    assert.deepEqual(pngPixels(base.png).pixels, base.pixels);
    assert.deepEqual(pixelDifference(base.png, base.png), { pixelsDiffering: 0, totalAbsolute: 0, maxDelta: 0, totalPixels: 10, bounds: null });
    assert.deepEqual(pixelDifference(base.png, changed.png), { pixelsDiffering: 1, totalAbsolute: 10, maxDelta: 10, totalPixels: 10,
      bounds: { x: 0, y: 0, width: 1, height: 1 } });
    assert.deepEqual(pixelDifference(base.png, image(0, [[7, 3], [36, 5]]).png), {
      pixelsDiffering: 2, totalAbsolute: 8, maxDelta: 5, totalPixels: 10, bounds: { x: 1, y: 0, width: 1, height: 5 },
    });
    const baselines = Array.from({ length: 10 }, (_, i) => ({ file: 'base-' + i, png: image(0).png }));
    baselines[8].png = image(20).png; baselines[9].png = image(20, [[4, 20]]).png;
    const candidates = Array.from({ length: 3 }, (_, i) => ({ file: 'candidate-' + i, png: image(0).png }));
    const compared = compareIdentityCaptures(baselines, candidates);
    assert.equal(compared.independentBasePairs, 5); assert.equal(compared.noisePairs, 45);
    assert.deepEqual(compared.noise, { pixelsDiffering: 2, totalAbsolute: 40, maxDelta: 20, totalPixels: 10 });
    assert.equal(compared.pass, true); assert.ok(compared.candidates.every(run => run.comparisons.length === 10));
    for (const png of [image(21).png, image(20, [[4, 20], [1, 1]]).png, image(1, [[4, 1], [8, 1]]).png]) {
      const failure = compareIdentityCaptures(baselines, candidates.map((capture, i) => i === 2 ? { ...capture, png } : capture));
      assert.deepEqual(failure.noise, compared.noise, 'candidate errors must never inflate the BASE floor');
      assert.equal(failure.pass, false, 'the third candidate and all three strict metrics are mandatory');
      assert.equal(failure.candidates[2].pass, false);
    }
    assert.throws(() => compareIdentityCaptures(baselines.slice(1), candidates), /five independent BASE pairs/);
    assert.throws(() => compareIdentityCaptures(baselines, candidates.slice(1)), /three candidate runs/);
    assert.throws(() => compareIdentityCaptures(baselines, candidates.map(capture => ({ ...capture, file: 'same' }))), /distinct capture/);
    for (const file of ['js/life2.js', 'js/v2/world.js', 'js/audio_files.js']) {
      const original = await fs.readFile(new URL(file, root)), frozen = freezeCaptureClock(file, original);
      assert.ok(frozen, file + ': explicit capture-clock control required');
      assert.equal(frozen.source.inputSha256, sha(original)); assert.equal(frozen.source.servedSha256, sha(frozen.body));
      assert.notDeepEqual(frozen.body, original); assert.deepEqual(await fs.readFile(new URL(file, root)), original);
      assert.throws(() => freezeCaptureClock(file, Buffer.from('changed source')), /capture-clock anchor changed/);
      assert.throws(() => freezeCaptureClock(file, Buffer.concat([original, original])), /capture-clock anchor changed/);
    }
    assert.equal(freezeCaptureClock('js/npc80/index.js', Buffer.from('unchanged')), null);

    // A motion control must actually advance the production solo clock. If it
    // silently applies the acceptance freeze, a clean diagnosis proves nothing.
    const worldSource = await fs.readFile(new URL('js/v2/world.js', root));
    const diagnostic = freezeCaptureClock('js/v2/world.js', worldSource, { diagnoseMotion: true });
    assert.deepEqual(diagnostic.body, worldSource, 'motion diagnosis must serve the original world clock');
    assert.equal(diagnostic.source.frozen, false);
    const companion = await fs.readFile(new URL('js/life2.js', root));
    assert.deepEqual(freezeCaptureClock('js/life2.js', companion, { diagnoseMotion: true }).body,
      freezeCaptureClock('js/life2.js', companion).body, 'only the suspected clock differs between controls');
    let elapsed = 0;
    const mock = t.mock.method(performance, 'now', () => elapsed);
    try {
      const clockFrom = async bytes => {
        const source = bytes.toString().match(/^export function createWorldClock\([^]*?^\}/m)?.[0];
        assert.ok(source, 'exercise the actual served createWorldClock implementation');
        const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
        return module.createWorldClock({}, { utc: () => hour(10) });
      };
      const moving = await clockFrom(diagnostic.body), fixed = await clockFrom(freezeCaptureClock('js/v2/world.js', worldSource).body);
      assert.equal(moving(), Math.floor(hour(10))); assert.equal(fixed(), Math.floor(hour(10)));
      elapsed = 5000;
      assert.equal(moving(), Math.floor(hour(10)) + 5000, 'original solo clock advances despite fixed UTC and simulation dt');
      assert.equal(fixed(), Math.floor(hour(10)), 'acceptance freezes only the served visual clock');
      assert.equal(performance.now(), 5000, 'scheduling clock stays live');
      const audioSource = await fs.readFile(new URL('js/audio_files.js', root));
      const audioDiagnostic = freezeCaptureClock('js/audio_files.js', audioSource, { diagnoseMotion: true });
      assert.deepEqual(audioDiagnostic.body, audioSource, 'diagnosis retains the original subtitle clock');
      const audioClockFrom = (bytes, options = {}) => {
        const expression = bytes.toString().match(/this\.clock = ([^;]+);/)?.[1];
        assert.ok(expression, 'exercise the actual served audio clock seam');
        return new Function('options', 'performance', 'return ' + expression)(options, performance);
      };
      const audioFixedSource = freezeCaptureClock('js/audio_files.js', audioSource).body;
      const audioMoving = audioClockFrom(audioDiagnostic.body), audioFixed = audioClockFrom(audioFixedSource);
      elapsed = 0; assert.equal(audioMoving(), 0); assert.equal(audioFixed(), 0);
      elapsed = 5000; assert.equal(audioMoving(), 5); assert.equal(audioFixed(), 0);
      assert.equal(audioClockFrom(audioFixedSource, { clock: () => 9.5 })(), 9.5, 'explicit clock injection is preserved');
    } finally { mock.mock.restore(); }
  });

  test('FEATURE NPCM7 Provides patterns and flag-on real index lazily imports only after content is ready', async t => {
    await feature();
    for (const [file, expression] of [
      ['js/npc80/npcm_bridge.js', 'export function createNpcmBridge\\b'], ['js/npc80/npcm_bridge.js', '__hp\\.npcm'],
      ['js/npc80/npcm_bridge.js', 'stage'], ['js/npc80/npcm_bridge.js', "'no-assets'"],
      ['js/npc80/index.js', 'npcm_bridge\\.js'], ['js/npc80/index.js', 'npcmImport'],
      ['tests/npcm/fixtures/bridge/flagoff_snapshot.json', '"budget"'],
    ]) assert.match(await fs.readFile(new URL(file, root), 'utf8'), new RegExp(expression, 'm'));
    let imported = 0, frames = 0, ends = 0, hidden = 0, disposed = 0;
    const on = await scripted(t, { npcm: true, npcmImport: async () => { imported++; return { createNpcmBridge: () => ({
      ready: Promise.resolve(), frame: () => frames++, endFrame: () => ends++, hide: () => hidden++, dispose: () => disposed++ }) }; } });
    assert.equal(imported, 1); assert.ok(frames > 0); assert.ok(ends >= 60); assert.ok(hidden > 0); assert.equal(disposed, 1);
    assert.deepEqual(on.frames, (await read('flagoff_snapshot.json')).frames);
  });

  test('only options.npcm===true or the pure first npcm=1 URL parameter enables the real index hook', async t => {
    for (const [value, search, enabled] of [[undefined, '', false], [1, '', false], ['true', '', false],
      [false, '?npcm=true', false], [false, '?npcm=0&npcm=1', false], [true, '?npcm=0', true], [false, '?npcm=1', true]]) {
      let imports = 0, contentReady = false;
      await scripted(t, { npcm: value, npcmImport: async () => {
        imports++; return { createNpcmBridge({ game }) {
          contentReady = game.npc80.snapshot().records.length === 80 && game.npc80.snapshot().status === 'ready';
          return { ready: Promise.resolve(), frame() {}, endFrame() {}, hide() {}, dispose() {} };
        } };
      } }, search);
      assert.equal(imports, enabled ? 1 : 0, JSON.stringify({ value, search })); if (enabled) assert.equal(contentReady, true);
    }
    const unavailable = await scripted(t, { npcm: true });
    assert.equal(unavailable.imports, 1); assert.deepEqual(unavailable.frames, (await read('flagoff_snapshot.json')).frames);
  });

  test('real flag-on bridge preserves NPC4 budgets and every NPC80 stat across the scripted run', async t => {
    const f = await fixture({ tier: 0, count: 0 }); let boundPeak = 0;
    try {
      const on = await scripted(t, { ...f.options, npcmImport: undefined, npcmObserve: qa => { boundPeak = Math.max(boundPeak, qa?.stats().bound ?? 0); } });
      assert.ok(boundPeak > 0, 'the actual bridge must bind during this accounting comparison');
      assert.deepEqual(on.frames.map(({ budget, stats }) => ({ budget, stats })), (await read('flagoff_snapshot.json')).frames.map(({ budget, stats }) => ({ budget, stats })));
    } finally { f.close(); }
  });

  test('optional module and manifest loading never delay NPC80 humanoid readiness, and late imports cannot revive disposal', async () => {
    await feature();
    for (const phase of ['import', 'manifest']) {
      const previous = { document: globalThis.document, hp: globalThis.__hp, search: location.search };
      globalThis.document = createDom(); globalThis.__hp = {}; location.search = '';
      const scene = new THREE.Scene(), slots = Array.from({ length: 8 }, (_, i) => slot(scene, i)), w = world();
      const origin = data.anchors.points[data.anchors.npcs[data.records[0].id].work];
      const game = { tier: 0, camera: { position: { ...origin } }, pState: { pos: { ...origin } }, npc4: { budget: npc4Budget(0) } };
      let release, entered, constructed = 0, disposals = 0;
      const gate = new Promise(resolve => { release = resolve; }), started = new Promise(resolve => { entered = resolve; });
      const module = { createNpcmBridge() { constructed++; if (phase === 'manifest') entered(); return {
        ready: phase === 'manifest' ? gate : Promise.resolve(), frame() {}, endFrame() {}, hide() {}, dispose() { disposals++; },
      }; } };
      const service = startNpc80({ game, scene, npcs: slots, world: w, options: { npcm: true, store: createMemorySoloStore(), now: () => hour(10), monotonic: () => 0,
        fetch: async url => Response.json(JSON.parse(await fs.readFile(new URL(url), 'utf8'))),
        npcmImport: async () => { if (phase === 'import') { entered(); await gate; } return module; },
      } });
      try {
        await started;
        let timer; const ready = await Promise.race([service.ready.then(() => true), new Promise(resolve => { timer = setTimeout(() => resolve(false), 1000); })]); clearTimeout(timer);
        assert.equal(ready, true, 'FEATURE NPCM7: optional IO must leave the original humanoid path immediately usable');
        assert.ok(service.snapshot().stats.visible > 0); assert.ok(slots.some(s => s.rig.group.visible && s.rig.mesh.visible));
        service.dispose(); release(); await service.ready; await new Promise(resolve => setImmediate(resolve));
        assert.equal(constructed, phase === 'import' ? 0 : 1); assert.equal(disposals, phase === 'import' ? 0 : 1);
        assert.equal(scene.children.length, 0); assert.equal(game.npc80.snapshot().status, 'disposed');
      } finally { release(); service.dispose(); globalThis.document = previous.document; globalThis.__hp = previous.hp; location.search = previous.search; }
    }
  });

  test('ready trial_f L1 binds Linh under her walking group; unbuilt n03 retains humanoid and siblings', async () => {
    const f = await fixture({ count: 2 });
    try {
      const accessory = new THREE.Group(); accessory.name = 'independent'; f.slots[0].rig.group.add(accessory);
      await f.frame(0, 'npc.n01_linh'); await f.frame(1, 'npc.n03_bac_truc'); await f.flush();
      const list = f.bridge.instances(), linh = list.find(i => i.id === 'npc.n01_linh');
      assert.equal(f.bridge.stats().bound, 1, JSON.stringify({ stats: f.bridge.stats(), info: f.bridge.info(), requests: f.requests })); assert.equal(linh.lod, 'l1');
      assert.equal(f.slots[0].rig.mesh.visible, false); assert.equal(f.slots[0].rig.blob.visible, false);
      assert.equal(f.slots[0].rig.group.visible, true); assert.equal(f.slots[0].sprite.visible, true); assert.equal(accessory.visible, true);
      const body = f.slots[0].rig.group.children.find(o => o.name.startsWith('npcm-slot-'));
      assert.ok(body?.visible); assert.equal(body.position.length(), 0); assert.equal(f.slots[0].rig.group.position.x, 35);
      assert.equal(f.slots[1].rig.mesh.visible, true); assert.equal(f.slots[1].rig.blob.visible, true);
      assert.equal(f.bridge.stats().fallback.NPCM_BODY_UNKNOWN, 1);
      assert.ok(f.parsed.some(p => p.kind === 'body' && p.file.path.endsWith('fixtures/export/trial_f/l1.glb')));
      assert.equal(globalThis.__hp.npcm.stats, f.bridge.stats);
    } finally { f.close(); }
  });

  test('loading slots keep their humanoid, then bind once the optional manifests become ready', async () => {
    const f = await fixture({ count: 1, beforeReady({ bridge, slots, world }) {
      const s = slots[0], state = { x: 35, z: 0, face: 0, moving: false };
      s.npc80Record = record('npc.n01_linh'); walkNpc(s, state, world, 0, 0); bridge.frame(s, state, 'mid', 0, 0, {});
      assert.equal(bridge.stats().status, 'loading'); assert.equal(s.rig.mesh.visible, true); void bridge.endFrame(slots);
    } });
    try { await f.frame(0); await f.flush(); assert.equal(f.bridge.stats().bound, 1); assert.equal(f.slots[0].rig.mesh.visible, false); }
    finally { f.close(); }
  });

  for (const failure of ['hash', 'http', 'decode', 'registry', 'budget']) test(`per-NPC ${failure} refusal releases the instance while another NPC stays bound`, async () => {
    const f = await fixture({ mutate(bodies) {
      const row = bodies.bodies[1];
      if (failure === 'hash') row.files.l1.sha256 = '0'.repeat(64);
      if (failure === 'http') row.files.l1.path = 'fixture/' + failure;
      if (failure === 'registry') row.status = 'pending-export';
      if (failure === 'budget') row.files.tile128.textures[0].gpuBytes = 33 * 1048576;
    } });
    try {
      if (failure === 'decode') f.decodeErrors.add(f.bodies.bodies[1].canonicalId);
      await f.frame(0); await f.frame(1); await f.flush();
      assert.equal(f.slots[0].rig.mesh.visible, false); assert.equal(f.slots[1].rig.mesh.visible, true);
      assert.equal(f.bridge.stats().bound, 1); assert.equal(Object.values(f.bridge.stats().fallback).reduce((a, b) => a + b, 0), 1);
      const reasons = { hash: 'NPCM_FILE_HASH', http: 'NPCM_FILE_HTTP', decode: 'NPCM7_FIXTURE_DECODE', registry: 'NPCM_BODY_PENDING', budget: 'NPCM_TEXTURE_BUDGET' };
      assert.equal(f.bridge.stats().fallback[reasons[failure]], 1);
      assert.equal(f.bridge.info().registry.refs, 1);
    } finally { f.close(); }
  });

  test('all tier hero limits apply over visible bound slots, with closest fallback excluded', async () => {
    for (const tier of [0, 1, 2, 3]) {
      const f = await fixture({ tier, count: 7 });
      try {
        await f.frame(0, 'npc.n03_bac_truc', 0);
        for (let i = 1; i < 7; i++) await f.frame(i, f.bodies.bodies[(i - 1) % 3].canonicalId, i);
        await f.flush(); assert.equal(f.bridge.stats().bound, 6); assert.equal(f.bridge.stats().lod.hero, [0, 1, 2, 4][tier]);
        assert.deepEqual(f.bridge.instances().filter(i => i.visible).map(i => i.heroRank), [0, 1, 2, 3, 4, 5]);
        assert.deepEqual(f.game.npc4.budget, npc4Budget(tier));
      } finally { f.close(); }
    }
  });

  test('Walk/Talk/Idle, distance hero caps and optional renderer extension use the merged renderer', async () => {
    const calls = [], f = await fixture({ extension: { attach: ctx => calls.push(['attach', ctx.id]), update: (_ctx, state) => calls.push(['clip', state.clip]), detach: () => calls.push(['detach']) } });
    try {
      await f.frame(0, undefined, 3, { state: { moving: true } }); await f.frame(1, undefined, 4); await f.flush();
      assert.equal(f.bridge.stats().lod.hero, 1); assert.equal(f.bridge.instances().find(i => i.id === f.bodies.bodies[0].canonicalId).clip, 'Walk');
      await f.frame(0, undefined, 3, { talking: true }); await f.frame(1, undefined, 4); await f.flush();
      assert.equal(f.bridge.instances().find(i => i.id === f.bodies.bodies[0].canonicalId).clip, 'Talk');
      await f.frame(0, undefined, 3); await f.frame(1, undefined, 4); await f.flush();
      assert.equal(f.bridge.instances().find(i => i.id === f.bodies.bodies[0].canonicalId).clip, 'Idle');
      assert.ok(calls.some(c => c[0] === 'attach')); assert.deepEqual(f.game.npc4.budget, npc4Budget(1));
    } finally { f.close(); }
    assert.ok(calls.some(c => c[0] === 'detach'));
  });

  test('slot reassignment/hide/dispose release leases, restore humanoid visibility and leave no NPCM graph', async () => {
    const f = await fixture({ count: 1 });
    try {
      await f.frame(0); await f.flush(); assert.equal(f.bridge.info().registry.refs, 1);
      await f.frame(0, 'npc.n03_bac_truc'); await f.flush(); assert.equal(f.bridge.info().registry.refs, 0);
      await f.frame(0); await f.flush(); assert.equal(f.bridge.stats().bound, 1);
      f.slots[0].rig.group.visible = false; f.bridge.hide(f.slots[0]); await f.flush();
      assert.equal(f.bridge.info().registry.refs, 0); assert.equal(f.bridge.stats().bound, 0);
      await f.frame(0); await f.flush(); f.bridge.dispose(); f.bridge.dispose();
      assert.equal(f.bridge.info().registry.refs, 0); assert.equal(f.bridge.info().registry.residentBytes, 0);
      assert.ok(f.slots.every(s => !s.rig.group.children.some(o => o.name.startsWith('npcm-'))));
      assert.equal(globalThis.__hp.npcm, undefined); assert.equal(f.slots[0].rig.mesh.visible, true);
    } finally { f.close(); }
  });

  test('missing/invalid manifests expose no-assets and keep every old humanoid', async () => {
    for (const invalid of [null, {}, { schema: 'wrong', bodies: [] }]) {
      const f = await fixture({ mutate(bodies, assets) { Object.keys(assets).forEach(k => delete assets[k]); Object.assign(assets, invalid); } });
      try { await f.frame(0); await f.flush(); assert.equal(f.bridge.stats().status, 'no-assets'); assert.equal(f.bridge.stats().bound, 0);
        assert.equal(f.slots[0].rig.mesh.visible, true); assert.equal(f.bridge.stats().fallback['no-assets'], 1); }
      finally { f.close(); }
    }
    for (const manifestFailure of ['http', 'json']) {
      const f = await fixture({ manifestFailure });
      try { await f.frame(0); await f.flush(); assert.equal(f.bridge.stats().status, 'no-assets'); assert.equal(f.slots[0].rig.mesh.visible, true); }
      finally { f.close(); }
    }
  });

  test('dispose during a real delayed body decode cancels publication and frees all registry references', async () => {
    const f = await fixture({ count: 1 }); let resume, enter;
    const entered = new Promise(resolve => { enter = resolve; }); f.decodeGate.enter = enter;
    f.decodeGate.wait = new Promise(resolve => { resume = resolve; });
    try {
      await f.frame(0); const pending = f.flush(); await entered;
      assert.equal(f.bridge.info().registry.refs, 1); f.bridge.dispose();
      assert.equal(f.bridge.info().registry.refs, 0); resume(); await pending;
      assert.equal(f.bridge.stats().bound, 0); assert.equal(f.bridge.stats().residentBytes, 0);
      assert.equal(f.slots[0].rig.group.children.some(o => o.name.startsWith('npcm-')), false);
    } finally { resume?.(); f.close(); }
  });

  test('dispose during either manifest request stays disposed even when injected IO ignores abort', async () => {
    const { createNpcmBridge } = await feature(), previous = globalThis.__hp;
    for (const held of ['bodies', 'assets']) {
      let resume, entered; const started = new Promise(resolve => { entered = resolve; }), gate = new Promise(resolve => { resume = resolve; });
      const bodies = held === 'bodies' ? JSON.parse(await fs.readFile(new URL('content/v2/npcm/bodies.json', root), 'utf8')) : await read('bodies.json');
      const assets = await read('assets.json'), requests = [], scene = new THREE.Scene(); globalThis.__hp = {};
      const bridge = createNpcmBridge({ game: { tier: 1 }, scene, slots: [], options: { npcm: true, npcmFetch: async url => {
        const kind = String(url).endsWith('/bodies.json') ? 'bodies' : 'assets'; requests.push(kind);
        if (kind === held) { entered(); await gate; }
        return Response.json(kind === 'bodies' ? bodies : assets);
      } } });
      try {
        await started; bridge.dispose(); resume(); await bridge.ready;
        assert.equal(bridge.stats().status, 'disposed'); assert.equal(bridge.stats().residentBytes, 0);
        assert.equal(bridge.info().registry.refs, 0); assert.equal(scene.children.length, 0); assert.equal(globalThis.__hp.npcm, undefined);
        assert.equal(requests.length, held === 'bodies' ? 1 : 2);
      } finally { resume(); bridge.dispose(); globalThis.__hp = previous; }
    }
  });

  test('stage is absent outside qa=1 loopback, fills tier bands and restores on unstage', async () => {
    for (const [search, hostname] of [['?npcm=1', 'localhost'], ['?qa=1', 'example.invalid'], ['?qa=0', '127.0.0.1']]) {
      const f = await fixture({ search, hostname });
      try { assert.equal(globalThis.__hp.npcm.stage, undefined); assert.equal(f.bridge.stage, undefined); } finally { f.close(); }
    }
    const f = await fixture({ count: 1 });
    try {
      const initial = f.scene.children.length; await f.frame(0); await f.flush();
      const stage = await globalThis.__hp.npcm.stage({ center: { x: 0, y: 2, z: 0 }, yaw: 0, near: 2, mid: 3, fallback: true });
      assert.equal(stage.ok, true); assert.equal(f.bridge.instances().filter(i => i.staged).length, 5);
      assert.equal(f.slots[0].rig.group.visible, false); assert.deepEqual(f.game.npc4.budget, npc4Budget(1));
      await globalThis.__hp.npcm.stage({ near: 0, mid: 0 });
      assert.equal(f.scene.children.length, initial); assert.equal(f.slots[0].rig.group.visible, true);
      location.search = '?qa=0'; assert.equal((await f.bridge.stage()).reason, 'NPCM_STAGE_FORBIDDEN');
    } finally { f.close(); }
  });

  test('stage cycles all twelve phase-1 identities at the tier caps and releases its standalone pool', async () => {
    const roster = JSON.parse(await fs.readFile(new URL('content/v2/npcm/bodies.json', root), 'utf8')).bodies.filter(row => row.named);
    const f = await fixture({ count: 1, mutate(bodies, assets) {
      const template = structuredClone(bodies.bodies[0]), visual = structuredClone(assets.bodies[template.id]);
      bodies.bodies = roster.map(row => ({ ...template, id: row.id, canonicalId: row.canonicalId, row: row.row }));
      for (const row of bodies.bodies) assets.bodies[row.id] = structuredClone(visual);
    } });
    try {
      await f.frame(0); await f.flush(); const initial = f.scene.children.length;
      const result = await f.bridge.stage({ center: { x: 0, y: 2, z: 0 }, yaw: 0 });
      assert.deepEqual(result, { ok: true, staged: 24 }); assert.equal(f.bridge.stats().bound, 24);
      const instances = f.bridge.instances(); assert.equal(new Set(instances.map(i => i.id)).size, 12);
      assert.equal(f.bridge.stats().lod.hero, 1);
      assert.ok(instances[0].distance <= 7); assert.ok(instances.slice(1, 6).every(i => i.distance > 7 && i.distance < 18));
      assert.ok(instances.slice(6).every(i => i.distance > 26 && i.distance < 41));
      for (const group of f.scene.children.filter(o => o.name.startsWith('npcm-stage-'))) assert.ok(Math.abs(Math.atan2(group.position.x, group.position.z)) <= .2);
      assert.deepEqual(f.game.npc4.budget, npc4Budget(1));
      assert.equal((await f.bridge.stage({ near: 7 })).reason, 'NPCM_STAGE_BUDGET');
      await f.bridge.stage({ near: 0, mid: 0 }); assert.equal(f.bridge.info().registry.refs, 0); assert.equal(f.scene.children.length, initial);
      await f.frame(0); await f.flush(); assert.equal(f.bridge.stats().bound, 1);
    } finally { f.close(); }
  });

  test('proxy uses NPCM6 four-triangle single-material impostor, hides L1 and returns to L1 on approach', async () => {
    const f = await fixture({ count: 1 });
    try {
      await f.frame(0, undefined, 75, { lod: 'far' }); await f.flush();
      const meshes = []; f.slots[0].rig.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
      assert.equal(meshes.length, 1); assert.equal(meshes[0].geometry.index.count / 3, 4);
      assert.equal(meshes[0].geometry.groups.length, 1); assert.equal(Array.isArray(meshes[0].material), false);
      assert.equal(f.bridge.stats().lod.proxy, 1); assert.equal(f.bridge.instances()[0].calls, 1); assert.equal(f.bridge.instances()[0].tris, 4);
      assert.ok(meshes[0].material.uniforms.page.value.isTexture);
      await f.frame(0, undefined, 35); await f.flush();
      assert.equal(f.bridge.stats().lod.proxy, 0); assert.equal(f.bridge.stats().lod.l1, 1);
      const live = []; f.slots[0].rig.group.traverseVisible(o => { if (o.isMesh) live.push(o); });
      assert.equal(live.length, 1); assert.equal(live[0].isSkinnedMesh, true);
    } finally { f.close(); }
  });

  test('proxy hides extension props on the NPCM rig and restores them on approach', async () => {
    let prop;
    const f = await fixture({ count: 1, extension: {
      attach(ctx) { prop = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1), new THREE.MeshBasicMaterial()); ctx.rig.clone.add(prop); },
      detach() { prop.removeFromParent(); prop.geometry.dispose(); prop.material.dispose(); },
    } });
    try {
      await f.frame(0, undefined, 75); await f.flush();
      const visible = []; f.slots[0].rig.group.traverseVisible(o => { if (o.isMesh) visible.push(o); });
      assert.equal(visible.length, 1); assert.equal(visible[0].geometry.index.count, 12);
      await f.frame(0, undefined, 35); await f.flush();
      const near = []; f.slots[0].rig.group.traverseVisible(o => { if (o.isMesh) near.push(o); });
      assert.ok(near.includes(prop)); assert.ok(near.some(o => o.isSkinnedMesh));
    } finally { f.close(); }
  });
}
