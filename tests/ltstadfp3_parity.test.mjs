await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { BASE, CONTROLS, calibrateBytes, compareBytes, compareCounters, compareEvidence } = await import('../tools/qa/ltstadfp3/run.mjs');

const sources = [1, 2, 3].map(i => ({ arm: 'BASE', base: BASE, boot: 'base-' + i, finished: '2026-11-14T16:00:00.000Z' }));
const metadata = { sources, frozenAt: '2026-11-14T16:00:01.000Z' };
const raw = () => [Uint8Array.of(10, 20, 30, 255, 40, 50, 60, 255), Uint8Array.of(11, 20, 30, 255, 40, 50, 60, 255), Uint8Array.of(10, 20, 30, 255, 40, 51, 60, 255)];
const counters = () => ({ first: null, passes: [{ scene: 'world', camera: 'chase', calls: 7, triangles: 900 }, { scene: 'post', calls: 1, triangles: 1 }],
  frames: Array.from({ length: 120 }, () => ({ passes: [{ calls: 7, triangles: 900 }, { calls: 1, triangles: 1 }], resources: { geometries: 12, textures: 8, programs: 3 } })), provenance: [{ path: 'scene/0:Mesh:stadium', vertices: 120 }] });
const evidence = (label = 'street') => ({ label, pre: { position: [0, 2, 0], projection: [1, 2, 3], matrixWorldNeedsUpdate: false }, post: { near: .3, world: [1, 0, 0, 1] },
  state: { pState: { sit: false, vy: 0 }, cam: { yaw: 0, cur: 13 }, visibility: [['local', true]], input: { forward: 0 } },
  nativePixels: { source: 'production-rendered-readPixels' }, counters: counters(), firstReturn: label.endsWith('-first'), returnFrames: label.endsWith('-first') ? 1 : null,
  ...(label === 'aerial' ? { aerial: { orthographic: true, exited: true } } : {}) });

test('LTSTADFP3 comparator freezes every RGBA byte across all three independent BASE pairs', () => {
  const b = calibrateBytes(raw(), metadata);
  assert.deepEqual([...b.floor], [1, 0, 0, 0, 0, 1, 0, 0]); assert.equal(b.pairs.length, 3); assert.equal(b.D, 2);
  for (const sample of raw()) for (const reference of raw()) assert.equal(compareBytes(reference, sample, b).pass, true);
});

test('LTSTADFP3 comparator independently rejects count overflow and channel overflow', () => {
  const samples = raw(), b = calibrateBytes(samples, metadata);
  const wrongChannel = Uint8Array.from(samples[0]); wrongChannel[1]++;
  assert.equal(compareBytes(samples[0], wrongChannel, b).count, 1);
  assert.equal(compareBytes(samples[0], wrongChannel, b).pass, false, 'same pixel is not the same channel budget');
  const tooLarge = Uint8Array.from(samples[0]); tooLarge[0] += 2;
  assert.equal(compareBytes(samples[0], tooLarge, b).overBudgetBytes, 1);
  const broad = calibrateBytes([Uint8Array.of(0, 0, 0), Uint8Array.of(1, 0, 0), Uint8Array.of(0, 1, 0)], metadata);
  broad.D = 1; const count = compareBytes(Uint8Array.of(0, 0, 0), Uint8Array.of(1, 1, 0), broad);
  assert.equal(count.overBudgetBytes, 0); assert.equal(count.pass, false);
});

test('LTSTADFP3 exact BASE floor requires exact equality and immutable floor bytes', () => {
  const samples = [1, 2, 3].map(() => Uint8Array.of(1, 2, 3, 255)), b = calibrateBytes(samples, metadata);
  assert.equal(b.D, 0); assert.equal(compareBytes(samples[0], samples[1], b).pass, true);
  assert.equal(compareBytes(samples[0], Uint8Array.of(2, 2, 3, 255), b).pass, false);
  b.floor[0] = 255; assert.throws(() => compareBytes(samples[0], samples[1], b), /immutable/);
});

test('LTSTADFP3 HEAD-tainted, duplicate, late and missing calibration sources are rejected', () => {
  assert.throws(() => calibrateBytes(raw(), { ...metadata, sources: sources.map((s, i) => i === 2 ? { ...s, arm: 'HEAD' } : s) }), /BASE-only/);
  assert.throws(() => calibrateBytes(raw(), { ...metadata, sources: [sources[0], sources[0], sources[2]] }), /BASE-only/);
  assert.throws(() => calibrateBytes(raw(), { ...metadata, frozenAt: '2026-11-14T15:00:00Z' }), /freeze follows/);
  assert.throws(() => calibrateBytes(raw().slice(0, 2), metadata), /three independent/);
});

test('LTSTADFP3 counter comparator rejects BOTH +1 and -1 in each matched render and resource field', () => {
  for (const delta of [-1, 1]) for (const [field, kind] of [['calls', 'pass'], ['triangles', 'pass'], ['geometries', 'resource'], ['textures', 'resource'], ['programs', 'resource']]) {
    const a = counters(), b = structuredClone(a);
    if (kind === 'pass') b.frames[119].passes[0][field] += delta; else b.frames[119].resources[field] += delta;
    assert.equal(compareCounters(a, b), false, field + ' delta=' + delta);
  }
  const a = counters(), b = counters(); b.frames[70].passes.push({ calls: 1, triangles: 1 }); assert.equal(compareCounters(a, b), false, 'extra render pass');
  assert.equal(compareCounters(counters(), counters()), true);
  assert.throws(() => compareCounters({ frames: [] }, counters()), /per-pass/);
});

test('LTSTADFP3 state comparison rejects camera flags, private chase, pose/input and local visibility drift', () => {
  for (const mutate of [v => v.pre.matrixWorldNeedsUpdate = true, v => v.post.near = .08, v => v.state.cam.cur++, v => v.state.pState.vy++, v => v.state.input.forward++, v => v.state.visibility[0][1] = false]) {
    const a = evidence(), b = structuredClone(a); mutate(b); assert.equal(compareEvidence(a, b).pass, false);
  }
  assert.equal(compareEvidence(evidence(), evidence()).pass, true);
});

test('LTSTADFP3 missing/late FIRST returns, aerial proxies and absent boundary readback fail closed', () => {
  assert.equal(CONTROLS.length, 13); assert.ok(CONTROLS.includes('aerial')); assert.ok(!CONTROLS.includes('drone'));
  for (const label of ['W-centre-TP-first', 'W-stand-first']) {
    const a = evidence(label), b = structuredClone(a); b.returnFrames = 2; assert.equal(compareEvidence(a, b).pass, false);
    b.returnFrames = 1; delete b.firstReturn; assert.equal(compareEvidence(a, b).pass, false);
  }
  const a = evidence('aerial'), b = structuredClone(a); b.aerial.orthographic = false; assert.equal(compareEvidence(a, b).pass, false);
  b.aerial.orthographic = true; b.aerial.exited = false; assert.equal(compareEvidence(a, b).pass, false);
  const c = evidence(); delete c.nativePixels; assert.equal(compareEvidence(evidence(), c).pass, false);
  assert.equal(compareEvidence(null, null).pass, false);
});
