import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { decision, polygon, locate } from '../tools/qa/e3c/e3c1_math.mjs';
import { checkE3c1Contracts, e3c1Slice } from './helpers/nx13_e3c1.mjs';

const root = path.resolve(process.env.E3C1_ROOT || '.');
const readSource = (p) => fs.readFileSync(path.join(root, p), 'utf8').replaceAll('\r\n', '\n');
const imp = (p) => import(pathToFileURL(path.join(root, p)));
const C = await imp('js/claims.js'), { matchOwnerPins } = await imp('js/ownerpins.js');
const { decodeRB } = await imp('js/buildings_data.js'), { RB_B64 } = await imp('js/buildings_real.js'), D = decodeRB(RB_B64);
const source = readSource('js/cellsink.js');
const stepBounds = { start: '  // 3d PINNED', end: '  // 4) trùng lặp' };
const shopFixture = JSON.parse(readSource('tests/fixtures/nx13/slices.json')).slices.find((s) => s.id === 'shops-removal-reasons');

test('E3c1 explicit shapes sampler equals registry union, rotation/boundary/empty', () => {
  assert.equal(typeof C.shapesOverlapFrac, 'function');
  assert.equal(typeof C.shapesContain, 'function');
  const boxes = [{ cx: 31e3, cz: 31e3, hx: 8, hz: 4, rot: 0.37 }, { cx: 31008, cz: 30998, hx: 3, hz: 7, rot: -0.8 }];
  boxes.forEach((b) => C.claimBox(b.cx, b.cz, b.hx, b.hz, b.rot, 'e3c1fixture'));
  const P = [[30985, 30980], [31022, 30980], [31022, 31019], [30985, 31019]];
  assert.equal(C.shapesOverlapFrac(P, boxes), C.claimOverlapFrac(P, ['e3c1fixture']));
  for (let x = 30988; x < 31020; x += 0.7) for (let z = 30989; z < 31010; z += 0.9) assert.equal(C.shapesContain(boxes, x, z), !!C.claimAt(x, z, ['e3c1fixture']));
  assert.equal(C.shapesOverlapFrac(P, []), 0);
  assert.equal(C.shapesContain([], 31e3, 31e3), false);
  const boundary = [{ cx: 0, cz: 0, hx: 2, hz: 3, rot: 0 }];
  assert.equal(C.shapesContain(boundary, 2, 3), true);
  assert.equal(C.shapesContain(boundary, 2.00001, 3), false);
});

test('E3c1 solid stand-in fixture overlap; padding-only decision A', () => {
  const wing = locate(D).find((p) => p.way === '1019670905');
  assert.ok(C.shapesOverlapFrac(wing.P, [{ cx: -979.8, cz: 381.7, hx: 23, hz: 10.5, rot: -3.044 }]) > 0.2);
  assert.equal(decision(0, true), 'A');
  assert.equal(decision(0.01, false), 'A');
  assert.equal(decision(0.27, true), 'remove');
  assert.equal(decision(0.05, true), 'STOP');
  assert.equal(decision(0.27, false), 'STOP');
});

function assertShopReasons(s) {
  const line = e3c1Slice(s, shopFixture);
  assert.equal(line, shopFixture.text.replaceAll('\r\n', '\n'), 'shop-removal reasons');
  const run = new Function('live', 'bl', 'shops', 'shopAttrs', 'sink', line);
  const bl = ['overlap', 'near', 'clear', 'hero', 'pinned', 'duplicate', undefined].map((removed) => ({ removed }));
  const shops = [], sink = { recordTexts: new Map() };
  run(true, bl, shops, (it, texts) => { assert.equal(texts, sink.recordTexts); return it.removed; }, sink);
  assert.deepEqual(shops, ['overlap', 'near', 'clear'], 'shop-removal behavior');
  const inactive = [];
  run(false, bl, inactive, () => assert.fail('inactive shops'), sink);
  assert.deepEqual(inactive, []);
}

test('E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged', () => {
  const result = checkE3c1Contracts({ readSource });
  const relevant = result.rows.filter((r) => /^(pinned\.|shops\.)/.test(r.invariant));
  assert.ok(relevant.length >= 9);
  for (const r of relevant) assert.equal(r.pass, true, `${r.invariant}: ${r.reason}`);
  assertShopReasons(source);
});

function execute(s) {
  const step = e3c1Slice(s, stepBounds);
  assert.ok(step.includes('const ownerPins'), 'actual PINNED step must exist');
  return new Function('D', 'bl', 'claimRects', 'matchOwnerPins', 'shapesContain', 'shapesOverlapFrac', step + '\nreturn { nPinned, pinned };');
}

function subset(rows) {
  const x = [], z = [], floors = [], vStart = [0];
  for (const p of rows) {
    for (const [px, pz] of p.P) { x.push(px); z.push(pz); }
    floors.push(p.floors); vStart.push(x.length);
  }
  return { nB: rows.length, x, z, floors, vStart };
}

// The same assertions run against the real current step and in-memory mutants.
function assertPinnedBehavior(s) {
  const run = execute(s), shape = { cx: -979.8, cz: 381.7, hx: 22.5, hz: 10, rot: -3.044 };
  const bl = ['civic', 'tower', 'house', 'heritage', 'bespoke'].map((kind, i) => ({ kind, name: 'fixture-' + i }));
  for (const removed of ['hero', 'pinned', 'overlap', 'duplicate']) bl.push({ kind: 'civic', name: 'removed-' + removed, removed });
  const padded = { ...shape, hx: 23, hz: 10.5 };
  const overlap = (P, shapes) => {
    assert.equal(shapes[0].hx, padded.hx, 'padding hx');
    assert.equal(shapes[0].hz, padded.hz, 'padding hz');
    return C.shapesOverlapFrac(P, shapes);
  };
  const result = run(D, bl, () => [shape], matchOwnerPins, C.shapesContain, overlap);
  assert.equal(result.nPinned, 2, 'only civic and tower removed');
  const wing = locate(D).find((p) => p.way === '1019670905');
  const frac = +C.shapesOverlapFrac(polygon(D, wing.b), [padded]).toFixed(4);
  assert.deepEqual(result.pinned, [['fixture-0', wing.way, frac], ['fixture-1', wing.way, frac]], 'owner attribution and fraction');
  assert.ok(bl.slice(0, 2).every((it) => it.removed === 'pinned' && it.pinnedBy === wing.way));
  assert.ok(bl.slice(2, 5).every((it) => !it.removed), 'excluded kinds stay live');
  assert.deepEqual(bl.slice(5).map((it) => it.removed), ['hero', 'pinned', 'overlap', 'duplicate'], 'already removed stay unchanged');
  assert.ok(bl.slice(5).every((it) => it.pinnedBy === undefined));

  const points = locate(D).slice(0, 3);
  for (const data of [subset(points.slice(0, 2)), subset([...points, points[2]])]) {
    const fail = [{ kind: 'civic', name: 'no-partial' }];
    const off = run(data, fail, () => [shape], matchOwnerPins, C.shapesContain, C.shapesOverlapFrac);
    assert.equal(off.nPinned, 0, 'missing/ambiguous pins fail closed');
    assert.deepEqual(off.pinned, []);
    assert.equal(fail[0].removed, undefined);
  }

  // Independent exact threshold boundary, including containment overriding a
  // zero overlap. The real sampler/containment APIs are also used above.
  const data = subset([{ P: [[0, 0], [10, 0], [10, 10], [0, 10]], floors: 1 }]);
  const pins = () => new Map([[0, { way: 'fixture-owner', cx: 5, cz: 5 }]]);
  for (const [fraction, contains, count] of [[0.199999, false, 0], [0.2, false, 0], [0.200001, false, 1], [0, true, 1]]) {
    const out = run(data, [{ kind: 'civic', name: 'threshold' }], () => [shape], pins, () => contains, () => fraction);
    assert.equal(out.nPinned, count, `threshold ${fraction}, contains=${contains}`);
  }
}

test('E3c1 executes the actual sink step with matching/missing/ambiguous pins and excluded kinds', () => assertPinnedBehavior(source));

for (const [name, before, after, reason] of [
  ['lose civic', "it.kind !== 'civic' && ", '', /only civic and tower/],
  ['lose tower', " && it.kind !== 'tower'", '', /only civic and tower/],
  ['remove kind exclusions', "(it.kind !== 'civic' && it.kind !== 'tower')", 'false', /only civic and tower/],
  ['padding hx', 'r.hx + 0.5', 'r.hx + 0.25', /padding hx/],
  ['padding hz', 'r.hz + 0.5', 'r.hz + 0.25', /padding hz/],
  ['threshold', 'frac <= 0.2', 'frac < 0.2', /threshold 0.2/],
]) test(`E3c1 PINNED mutation rejects ${name}`, () => {
  const step = e3c1Slice(source, stepBounds);
  assert.ok(step.includes(before));
  assert.throws(() => assertPinnedBehavior(source.replace(step, step.replace(before, after))), reason);
});

test('E3c1 shop-removal regression rejects a changed reason', () => {
  assert.throws(() => assertShopReasons(source.replace(shopFixture.text, shopFixture.text.replace("'near'", "'hero'"))), /shop-removal reasons/);
});
