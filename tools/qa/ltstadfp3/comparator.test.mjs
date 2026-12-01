await import('../../../tests/net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { createHash } = await import('node:crypto');
const { BASE, CONTROLS, admitBaseRuns, calibrateBytes, compareBytes, compareCounters, compareEvidence, validateNativeViews } = await import('./run.mjs');
const digest = s => createHash('sha256').update(s).digest('hex');
// Fixed facts from the attached SPECCHK_LTSTADFP4 receipt, never derived from HEAD.
const pins = [
  ['run.mjs', 'export const CONTROLS', 'export function validateNativeViews', 'e314b5857b257eb87c42a0b9488815a9155f872c410419949cdbcb214cf947ac'],
  ['run.mjs', 'export function admitBaseRuns', 'async function main', '766ec232b6c4684af804b14ab5b4e2590d06dfd049f6476df9eb424c99e6bbfc'],
  ['run.mjs', 'export function validateNativeViews', 'function write', '0e6b7dacdbc80cd23122dda7bd6b39c9b01bdd1bb18507a50c6b4f21be741298'],
  ['browser.mjs', 'async function counterWindow', 'async function dismissCoach', 'a15ef98906fcce46cac4bf9f6a34d519b9d7c22819e116edd7571a66db4f4a55']
];
const sources = Object.fromEntries(['run.mjs', 'browser.mjs'].map(file => [file, fs.readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\r\n/g, '\n')]));
function checkPins(input) {
  for (const [file, start, end, expected] of pins) {
    const s = input[file]; assert.equal(s.split(start).length, 2, start + ' unique'); assert.equal(s.split(end).length, 2, end + ' unique');
    assert.equal(digest(s.slice(s.indexOf(start), s.indexOf(end))), expected, file + ' immutable span');
  }
}
const counters = () => ({ first: null, passes: [{ calls: 7, triangles: 900 }],
  frames: Array.from({ length: 120 }, () => ({ passes: [{ calls: 7, triangles: 900 }], resources: { geometries: 12, textures: 8, programs: 3 } })),
  provenance: [{ path: '/Scene:/Mesh:pitch', vertices: 4 }], residency: { templates: [{ key: 'P1' }], residents: [{ id: 'p1', source: 'P1' }] } });
const view = label => ({ label, pre: {}, post: {}, state: {}, nativePixels: { source: 'production-rendered-readPixels' },
  firstReturn: label.endsWith('-first'), returnFrames: label.endsWith('-first') ? 1 : null, counters: counters(),
  ...(label === 'aerial' ? { aerial: { orthographic: true, exited: true } } : {}) });
const runs = () => ['base', 'base-repeat', 'base-third'].map(phase => ({ phase, ok: true,
  rows: [1, 3].flatMap(tier => ['pc', 'phone'].map(profile => ({ tier, profile, views: CONTROLS.map(view) }))) }));
test('four comparator/validator/counter-producer spans match immutable receipt pins', () => checkPins(sources));
test('equality and tolerance mutants fail BOTH the immutable pin and the behavioral oracle', () => {
  const start = sources['run.mjs'].indexOf('export function compareCounters'), end = sources['run.mjs'].indexOf('export function compareEvidence');
  for (const replacement of ['return true;', 'return Math.abs(a.frames[0].resources.textures-b.frames[0].resources.textures)<=1;']) {
    const source = sources['run.mjs'].slice(0, start) + sources['run.mjs'].slice(start, end).replace('return same(a, b);', replacement) + sources['run.mjs'].slice(end);
    assert.throws(() => checkPins({ ...sources, 'run.mjs': source }), /immutable span/);
    const body = source.slice(start, source.indexOf('export function compareEvidence')).replace('export function', 'function');
    const mutant = new Function('assert', 'same', body + ';return compareCounters;')(assert, (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } });
    const a = counters(), b = counters(); b.frames[0].resources.textures++;
    assert.throws(() => assert.equal(mutant(a, b), false), /true !== false/);
  }
});
test('exact counter equality rejects either sign, every frame field and extra/missing passes', () => {
  for (const delta of [-1, 1]) for (const field of ['calls', 'triangles', 'geometries', 'textures', 'programs']) {
    const a = counters(), b = counters(), frame = b.frames[119];
    if (field === 'calls' || field === 'triangles') frame.passes[0][field] += delta; else frame.resources[field] += delta;
    assert.equal(compareCounters(a, b), false, field + '/' + delta);
  }
  for (const mutate of [b => b.frames[50].passes.push({ calls: 1 }), b => b.frames[50].passes.pop(),
    b => b.residency.templates.push({ key: 'P2' }), b => b.residency.residents[0].source = 'P2']) {
    const a = counters(), b = counters(); mutate(b); assert.equal(compareCounters(a, b), false);
  }
});
test('BASE admission rejects template/resident/state-only drift and missing native rows', () => {
  assert.equal(admitBaseRuns(runs()).valid, true);
  for (const mutate of [v => v.counters.residency.templates[0].key = 'P2', v => v.counters.residency.residents[0].source = 'P2', v => v.state.pose = 1]) {
    const r = runs(); mutate(r[2].rows[0].views[0]); assert.equal(admitBaseRuns(r).valid, false);
  }
  const r = runs(); r[2].rows.pop(); assert.equal(admitBaseRuns(r).valid, false);
});
test('FIRST late return and missing boundary evidence are rejected by the original comparator', () => {
  for (const label of ['W-centre-TP-first', 'W-stand-first']) {
    const a = view(label), b = view(label); b.returnFrames = 2; assert.equal(compareEvidence(a, b).pass, false);
    b.returnFrames = 1; delete b.firstReturn; assert.equal(compareEvidence(a, b).pass, false);
  }
  const b = view('street'); delete b.nativePixels; assert.equal(compareEvidence(view('street'), b).pass, false);
  assert.equal(validateNativeViews({ rows: [] }).pass, false);
});
test('BASE-only byte budgets reject independent count/channel overflow, mutation and HEAD-tainted sources', () => {
  const raw = [Uint8Array.of(0, 0, 0, 255), Uint8Array.of(1, 0, 0, 255), Uint8Array.of(0, 1, 0, 255)];
  const meta = { sources: [1, 2, 3].map(i => ({ arm: 'BASE', base: BASE, boot: 'base-' + i, finished: '2026-11-14T16:00:00Z' })), frozenAt: '2026-11-14T16:00:01Z' };
  const budget = calibrateBytes(raw, meta);
  assert.equal(compareBytes(raw[0], Uint8Array.of(0, 0, 1, 255), budget).pass, false, 'wrong channel');
  assert.equal(compareBytes(raw[0], Uint8Array.of(2, 0, 0, 255), budget).pass, false, 'channel overflow');
  assert.equal(compareBytes(raw[0], Uint8Array.of(1, 1, 0, 255), { ...budget, D: 1 }).pass, false, 'count overflow');
  budget.floor[0] = 255; assert.throws(() => compareBytes(raw[0], raw[1], budget), /immutable/);
  assert.throws(() => calibrateBytes(raw, { ...meta, sources: meta.sources.map((s, i) => i === 2 ? { ...s, arm: 'HEAD' } : s) }), /BASE-only/);
});
