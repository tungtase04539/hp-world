import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { E3C1_INPUT_CONTRACT, checkE3c1Contracts, canonicalLF, e3c1Slice } from './helpers/nx13_e3c1.mjs';

const root = path.resolve(process.env.E3C1_ROOT || '.');
const readSource = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const contracts = JSON.parse(readSource('tests/fixtures/nx13/contracts.json'));
const fixtures = JSON.parse(readSource('tests/fixtures/nx13/slices.json'));
const imp = (p) => import(pathToFileURL(path.join(root, p)));
const currentPaths = [...new Set([
  'tests/fixtures/nx13/contracts.json', 'tests/fixtures/nx13/slices.json',
  ...contracts.regressionProvides.map((r) => r.path), 'js/cellsink.js', 'js/world.js',
  'js/buildings_data.js', 'js/buildings_real.js',
])];
const current = new Map(currentPaths.map((p) => [p, readSource(p)]));
const fakeRead = (sources) => (p) => {
  assert.ok(sources.has(p), `only repository-relative declared inputs: ${p}`);
  return sources.get(p);
};
const check = (sources) => checkE3c1Contracts({ readSource: fakeRead(sources) });
const failed = (result) => result.rows.filter((r) => !r.pass);

// Historical pre-feature REQUIRES are retained as attribution only. Applying
// them to current implementation would freeze obsolete code owned elsewhere.
test('E3c1 approved historical REQUIRES are provenance; current scoped invariants pass', () => {
  assert.equal(contracts.historicalOnlyRequires.length, 14);
  assert.equal(contracts.runtimeMode, 'regression-only-no-strip-queue');
  const result = checkE3c1Contracts({ readSource });
  assert.equal(result.ok, true, JSON.stringify(failed(result)));
  for (const row of result.rows) {
    assert.deepEqual(Object.keys(row), ['invariant', 'path', 'pass', 'reason']);
    assert.equal(typeof row.pass, 'boolean');
    for (const k of ['invariant', 'path', 'reason']) assert.equal(typeof row[k], 'string');
    assert.ok(!path.isAbsolute(row.path));
  }
});

test('E3c1 Provides plus shapesContain checks actual APIs and source', async () => {
  const { OWNER_PINS, matchOwnerPins } = await imp('js/ownerpins.js');
  assert.equal(OWNER_PINS.length, 3); assert.equal(typeof matchOwnerPins, 'function');
  const claims = await imp('js/claims.js'), anchorwalls = await imp('js/anchorwalls.js');
  for (const name of ['shapesOverlapFrac', 'shapesContain']) assert.equal(typeof claims[name], 'function');
  for (const name of ['cbStripSpans', 'cbWallPieces']) assert.equal(typeof anchorwalls[name], 'function');
  const { decodeRB } = await imp('js/buildings_data.js'), { RB_B64 } = await imp('js/buildings_real.js');
  assert.equal(typeof decodeRB, 'function'); assert.equal(typeof RB_B64, 'string');
  assert.ok(decodeRB(RB_B64).nB > 0);
  assert.equal(check(current).ok, true);
});

test('NX13 Provides source matches and version value; injected readSource behavior', () => {
  const source = readSource('tests/helpers/nx13_e3c1.mjs');
  assert.match(source, /export const E3C1_INPUT_CONTRACT\s*=\s*['"]nx13-e3c1\/1['"]/);
  assert.equal(E3C1_INPUT_CONTRACT, 'nx13-e3c1/1');
  assert.match(source, /export function checkE3c1Contracts\(/);
  assert.equal(typeof checkE3c1Contracts, 'function');
  assert.equal(check(current).ok, true);
  const crlf = new Map([...current].map(([p, s]) => [p, s.replaceAll('\n', '\r\n')]));
  assert.equal(check(crlf).ok, true, 'CRLF normalized before comparison');
  const unreadable = checkE3c1Contracts({ readSource: () => { throw new Error('fixture unavailable'); } });
  assert.equal(unreadable.ok, false);
  assert.ok(failed(unreadable).some((r) => r.invariant === 'input.read' && r.reason === 'fixture unavailable'));
  // Importing the helper must not perform host IO; all text arrives through
  // readSource, including fixture JSON in the in-memory run above.
  assert.doesNotMatch(source, /(?:from\s*|import\s*\()\s*['"](?:node:)?(?:fs|child_process)|readFile|process\.(?:env|cwd)/);
});

test('E3c1 current API source mutations fail their Provides rows', () => {
  for (const { path: p, regex } of contracts.regressionProvides) {
    const mutant = new Map(current), source = mutant.get(p), match = source.match(new RegExp(regex));
    assert.ok(match);
    mutant.set(p, source.replace(match[0], '/* removed export */'));
    const result = check(mutant);
    assert.equal(result.ok, false);
    assert.ok(failed(result).some((r) => r.invariant === 'api.provides' && r.path === p && r.reason === regex));
  }
});

for (const [name, before, after, invariant] of [
  ['kind exclusion', "(it.kind !== 'civic' && it.kind !== 'tower')", 'false', 'pinned.exclusions'],
  ['padding', 'r.hz + 0.5', 'r.hz + 0.1', 'pinned.padding'],
  ['threshold', 'frac <= 0.2', 'frac <= 0.3', 'pinned.threshold'],
  ['attribution', 'it.pinnedBy = pin.way', 'it.pinnedBy = null', 'pinned.attribution'],
  ['fail-closed Map', 'if (ownerPins instanceof Map)', 'if (ownerPins)', 'pinned.fail-closed'],
  ['ordering', "h.it.removed = 'hero'", "h.it.removed = 'other'", 'pinned.order'],
  ['shop reason', "it.removed === 'near' || it.removed === 'clear') shops.push", "it.removed === 'hero' || it.removed === 'clear') shops.push", 'shops.removal-reasons'],
]) test(`E3c1 scoped contract rejects ${name}`, () => {
  const mutant = new Map(current), source = mutant.get('js/cellsink.js');
  assert.ok(source.includes(before)); mutant.set('js/cellsink.js', source.replace(before, after));
  const result = check(mutant);
  assert.equal(result.ok, false);
  assert.ok(failed(result).some((r) => r.invariant === invariant), JSON.stringify(failed(result)));
});

const wallFixture = fixtures.slices.find((s) => s.id === 'world-anchor-wall-run-regression');
const assignment = 'world.rbData = fabricData(); world.rbGrid = _fab.grid;';
const directFlush = 'if (world._cbStrips) { world._cbStrips.flush(world.rbData, world.rbGrid); delete world._cbStrips; }';

function syntheticQueuedWorld() {
  // SYNTHETIC source contract probe only. This deliberately small mock is NOT
  // production code, a strip implementation or evidence of runtime execution.
  const registration = `  if (FABRIC === 'real') {
    world._cbStrips ||= { meshes: [], flush(D, G) {
      for (const mesh of this.meshes) {
        if (mesh.parent === null) continue;
        const live = G.near(mesh).filter(b => !D.dead[b]);
        cbStripSpans(0, 10, 0.3, live);
      }
    } };
    world._cbStrips.meshes.push(plinth, cap);
  }
`;
  const run = e3c1Slice(current.get('js/world.js'), wallFixture);
  const queuedRun = run.replace('    // Trụ kết thúc', registration + '    // Trụ kết thúc');
  return queuedRun + '\n// === cb1: SYNTHETIC delimiter\n' + assignment + '\n' + directFlush + '\n';
}

function withWorld(world) {
  const sources = new Map(current); sources.set('js/world.js', world); return sources;
}

test('E3c1 SYNTHETIC queued-source direct flush after data plus delete passes', () => {
  const result = check(withWorld(syntheticQueuedWorld()));
  assert.equal(result.ok, true, JSON.stringify(failed(result)));
  assert.ok(result.rows.some((r) => r.invariant === 'walls.direct-flush-delete' && r.pass));
  assert.ok(result.rows.some((r) => r.invariant === 'walls.queued-source' && r.pass));
});

for (const [name, mutate, invariant] of [
  ['omit flush', (s) => s.replace('world._cbStrips.flush(world.rbData, world.rbGrid);', ''), 'walls.direct-flush-delete'],
  ['omit delete', (s) => s.replace('delete world._cbStrips;', ''), 'walls.direct-flush-delete'],
  ['flush before data', (s) => s.replace(assignment + '\n' + directFlush, directFlush + '\n' + assignment), 'walls.direct-flush-delete'],
  ['observer', (s) => s.replace('world._cbStrips ||=', 'new MutationObserver(() => {}); world._cbStrips ||='), 'walls.no-observers-timers'],
  ['timer', (s) => s.replace('world._cbStrips ||=', 'setTimeout(() => {}, 0); world._cbStrips ||='), 'walls.no-observers-timers'],
  ['property observer', (s) => s.replace('world._cbStrips ||=', 'Object.defineProperty(world, "stripProbe", {}); world._cbStrips ||='), 'walls.no-observers-timers'],
  ['frame hook', (s) => s.replace('world._cbStrips ||=', 'requestAnimationFrame(() => {}); world._cbStrips ||='), 'walls.no-observers-timers'],
  ['conditional cap creation', (s) => s.replace('scene.add(cap);', "if (FABRIC === 'real') scene.add(cap);"), 'walls.queued-strips'],
  ['collider radius', (s) => s.replace('addCollider(px,pz,3.2)', 'addCollider(px,pz,3.3)'), 'walls.collider-loop'],
  ['collider loop', (s) => s.replace('d+=14', 'd+=4'), 'walls.collider-loop'],
  ['missing live-footprint filter', (s) => s.replace('!D.dead[b]', 'true'), 'walls.queued-source'],
]) test(`E3c1 SYNTHETIC queued-source rejects ${name}`, () => {
  const source = syntheticQueuedWorld(), mutant = mutate(source);
  assert.notEqual(mutant, source);
  const result = check(withWorld(mutant));
  assert.equal(result.ok, false);
  assert.ok(failed(result).some((r) => r.invariant === invariant), JSON.stringify(failed(result)));
});

test('E3c1 actual no-queue branch rejects newly injected incomplete queue', () => {
  const actual = current.get('js/world.js');
  assert.doesNotMatch(actual, /\b(?:_cbStrips|cbStripSpans)\b/);
  assert.equal(check(withWorld(actual)).ok, true);
  for (const injected of ['world._cbStrips = {};', 'cbStripSpans(0, 10, 0.3, []);']) {
    const result = check(withWorld(actual + '\n' + injected));
    assert.equal(result.ok, false);
    assert.ok(failed(result).some((r) => r.invariant === 'walls.direct-flush-delete'));
    assert.ok(!result.rows.some((r) => r.invariant === 'walls.regression-only'), 'no fallback to old evidence or no-queue branch');
  }
});

test('E3c1 scoped world contract allows unrelated owners to change', () => {
  const result = check(withWorld(current.get('js/world.js') + '\n// unrelated owner section\n'));
  assert.equal(result.ok, true, JSON.stringify(failed(result)));
  assert.equal(canonicalLF('a\r\n\r\n'), 'a\n');
});
