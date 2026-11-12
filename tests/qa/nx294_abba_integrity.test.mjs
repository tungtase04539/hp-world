import test from 'node:test';
import assert from 'node:assert/strict';
import {abba, CSV_HEADER, csvRow, parseCSV, pairedSummary} from '../../tools/qa/gfx/perf_gate_lib.mjs';

const metrics = ['calls_total'];
const identity = {phase:'abba', GPU:'fixture-gpu', TIER:2, profile:'T2', profileSource:'qaProfile', targetFps:60};
const rowsFor = (pairs=1) => abba(pairs).map(r => ({
  ...r, ...identity, viewport:'640x360', view:'C1', valid:1,
  calls_total:r.side === 'A' ? 10 + r.order / 3 * 2 : 10 + r.order * 2 + r.pair,
  frame_p95:r.side === 'A' ? 10 : 8,
}));
function rejects(rows, reason) {
  assert.throws(() => pairedSummary(rows, metrics), error => {
    assert.equal(error.code, 'ERR_ABBA_INTEGRITY');
    assert.match(error.message, /pair=.*viewport=.*view=/);
    if (reason) assert.match(error.message, reason);
    assert.ok(Object.hasOwn(error, 'pair'));
    assert.ok(Object.hasOwn(error, 'viewport'));
    assert.ok(Object.hasOwn(error, 'view'));
    return true;
  });
}
function permutations(values) {
  if (!values.length) return [[]];
  return values.flatMap((value, i) => permutations(values.filter((_, j) => j !== i)).map(rest => [value, ...rest]));
}
const describe = deltas => {
  const sorted = deltas.slice().sort((a,b) => a-b), middle = Math.floor(sorted.length / 2);
  const medianDelta = sorted.length % 2 ? sorted[middle] : (sorted[middle-1] + sorted[middle]) / 2;
  return {pairs:deltas.length, medianDelta, signConsistency:deltas.filter(d => Math.sign(d) === Math.sign(medianDelta)).length / deltas.length, deltas};
};
const fivePairExpected = {
  byView:{'640x360/C1':{calls_total:describe([2,3,4,5,6])}},
  overall:{calls_total:describe([2,3,4,5,6])}, timingVerdict:null, invalidRows:0,
};

test('NX294 rejects duplicate ABBA slots instead of reporting a complete numeric delta', () => {
  const rows = rowsFor();
  rows[3].order = 0;
  rejects(rows, /duplicate.*order/);
});

test('NX294 rejects A and B captured with different GPUs', () => {
  const rows = rowsFor();
  for (const row of rows) if (row.side === 'B') row.GPU = 'other-fixture-gpu';
  rejects(rows, /GPU/);
});

test('NX294 all 24 row permutations preserve a valid pair without mutating input', () => {
  const rows = rowsFor().map(Object.freeze), expected = pairedSummary(rows, metrics);
  assert.equal(expected.overall.calls_total.medianDelta, 2);
  for (const indexes of permutations([0,1,2,3])) {
    assert.deepEqual(pairedSummary(Object.freeze(indexes.map(i => rows[i])), metrics), expected);
  }
});

test('NX294 all 24 slot assignments require the exact sides at slots 0 through 3', () => {
  for (const orders of permutations([0,1,2,3])) {
    const rows = rowsFor().map((row, i) => ({...row, order:orders[i]}));
    if (rows.every(row => row.side === 'ABBA'[row.order])) {
      assert.equal(pairedSummary(rows, metrics).overall.calls_total.medianDelta, 2);
    } else rejects(rows, /side/);
  }
});

test('NX294 duplicate and dropped cells never manufacture a complete pair', () => {
  for (const indexes of [[0,3], [1,2]]) for (const [from,to] of [indexes, indexes.slice().reverse()]) {
    const rows = rowsFor(); rows[to].order = rows[from].order;
    rejects(rows, /duplicate.*order/);
  }
  for (let index=0; index<4; index++) {
    const rows = rowsFor(); delete rows[index].order;
    rejects(rows, /order/);
    rejects([...rowsFor(), {...rowsFor()[index]}], /duplicate.*order/);
  }
  for (let mask=1; mask<15; mask++) {
    const rows = rowsFor().filter((_, index) => mask & (1 << index));
    const summary = pairedSummary(rows, metrics);
    assert.deepEqual(summary.byView, {'640x360/C1':{}});
    assert.deepEqual(summary.overall, {});
  }
});

test('NX294 invalid slots and sides fail even on an incomplete save', () => {
  for (const order of [-1,4,0.5,NaN,Infinity,-Infinity,null,undefined,'0','',true]) {
    rejects([{...rowsFor()[0], order}], /order/);
  }
  for (const side of ['B','a','',null,undefined]) rejects([{...rowsFor()[0], side}], /side/);
  const rows = rowsFor(); rows[2].side = 'A';
  rejects(rows, /side/);
});

test('NX294 supplied pair and run identifiers must be finite nonnegative numbers', () => {
  for (const field of ['pair','run']) {
    for (const value of [-1,NaN,Infinity,-Infinity,null,'0','',true,{}]) {
      rejects([{...rowsFor()[0], [field]:value}], new RegExp(field));
    }
    for (const value of [0,0.5,100]) {
      assert.doesNotThrow(() => pairedSummary(rowsFor().map(row => ({...row, [field]:value})), metrics));
    }
    const legacy = rowsFor().map(row => {const copy={...row}; delete copy[field]; return copy;});
    assert.equal(pairedSummary(legacy, metrics).overall.calls_total.medianDelta, 2);
  }
});

test('NX294 identity mismatches and partial metadata fail within pairs and across summaries', () => {
  for (const field of Object.keys(identity)) {
    const changed = rowsFor(); changed[2][field] = 'incompatible';
    rejects(changed, new RegExp(field));
    for (const missing of [undefined, null]) {
      const partial = rowsFor(); partial[2][field] = missing;
      rejects(partial, new RegExp(field));
    }
    const omitted = rowsFor().map(row => {const copy={...row}; delete copy[field]; return copy;});
    assert.equal(pairedSummary(omitted, metrics).overall.calls_total.medianDelta, 2);
    const differentPair = rowsFor(2).map(row => ({...row, [field]:row.pair === 1 ? 'incompatible' : row[field]}));
    rejects(differentPair, new RegExp(field));
    const differentView = [...rowsFor(), ...rowsFor().map(row => ({...row, view:'C2', [field]:'incompatible'}))];
    rejects(differentView, new RegExp(field));
    const differentViewport = [...rowsFor(), ...rowsFor().map(row => ({...row, viewport:'1280x720', [field]:'incompatible'}))];
    rejects(differentViewport, new RegExp(field));
  }
  for (const field of ['viewport','view']) {
    const rows = rowsFor(); delete rows[1][field];
    rejects(rows, new RegExp(field));
  }
});

test('NX294 identity comparison uses exact String values and detects public view-key collisions', () => {
  for (const field of [...Object.keys(identity), 'viewport','view']) {
    const rows = rowsFor().map((row,i) => ({...row, [field]:i % 2 ? '2' : 2}));
    assert.equal(pairedSummary(rows, metrics).overall.calls_total.medianDelta, 2);
  }
  const rows = rowsFor(); rows[0].targetFps = '060';
  rejects(rows, /targetFps/);
  rejects([
    ...rowsFor().map(row => ({...row, viewport:'wide/left', view:'C1'})),
    ...rowsFor().map(row => ({...row, viewport:'wide', view:'left/C1'})),
  ], /viewport|view/);
  const pipes = [
    ...rowsFor().map(row => ({...row, viewport:'wide|left', view:'C1'})),
    ...rowsFor().map(row => ({...row, viewport:'wide', view:'left|C1'})),
  ];
  const summary = pairedSummary(pipes, metrics);
  assert.deepEqual(Object.keys(summary.byView).sort(), ['wide/left|C1','wide|left/C1']);
  assert.equal(summary.overall.calls_total.pairs, 1);
});

test('NX294 renderScale is a positive finite measurement that can differ on each side', () => {
  const rows = rowsFor().map((row,i) => ({...row, renderScale:[1,0.5,0.75,1.25][i]}));
  assert.deepEqual(pairedSummary(rows, metrics), pairedSummary(rowsFor(), metrics));
  delete rows[1].renderScale;
  assert.doesNotThrow(() => pairedSummary(rows, metrics));
  for (const renderScale of [0,-1,NaN,Infinity,-Infinity,null,'1','',true]) {
    rejects([{...rowsFor()[0], renderScale}], /renderScale/);
  }
});

test('NX294 every capture prefix of five ABBA pairs saves and the complete result matches the base oracle', () => {
  const rows = rowsFor(5);
  for (let length=1; length<=20; length++) {
    const summary = pairedSummary(rows.slice(0,length), metrics), complete = Math.floor(length / 4);
    assert.equal(summary.overall.calls_total?.pairs ?? 0, complete);
    if (complete) assert.deepEqual(summary.overall.calls_total, describe([2,3,4,5,6].slice(0,complete)));
  }
  assert.deepEqual(pairedSummary(rows, metrics), fivePairExpected);
  assert.deepEqual(pairedSummary(rows.slice().reverse(), metrics), fivePairExpected);
});

test('NX294 two viewports and multiple views retain per-pair overall weighting under reordering', () => {
  const cells = [['640x360','C1'], ['640x360','C2'], ['1280x720','C1'], ['1280x720','C2']];
  const matrix = [[-8,-4,null,null], [4,null,null,null], [0,2,4,6], [null,null,10,14], [-2,2,4,null]];
  const rows = abba(5).flatMap(run => cells.flatMap(([viewport,view], cell) => {
    const delta = matrix[run.pair][cell];
    return delta === null ? [] : [{...run, ...identity, viewport, view, valid:1,
      calls_total:run.side === 'A' ? [10,0,0,14][run.order] : 12+delta}];
  }));
  const expected = {
    byView:Object.fromEntries(cells.map(([viewport,view],cell) => [`${viewport}/${view}`, {calls_total:describe(matrix.map(pair => pair[cell]).filter(delta => delta !== null))}])),
    overall:{calls_total:describe([-6,4,3,12,4/3])}, timingVerdict:null, invalidRows:0,
  };
  assert.deepEqual(pairedSummary(rows, metrics), expected);
  assert.equal(expected.overall.calls_total.medianDelta, 3);
  for (const reordered of [rows.slice().reverse(), [...rows.filter((_,i) => i%2), ...rows.filter((_,i) => !(i%2))]]) {
    assert.deepEqual(pairedSummary(reordered, metrics), expected);
  }
});

test('NX294 unavailable or nonnumeric measurements never become zero or partial deltas', () => {
  for (const metric of ['calls_total','frame_p95','cpu_frame_p95','cpu_render_p95','gpu_p95']) {
    for (const value of [undefined,null,'0','12','',NaN,Infinity,-Infinity]) for (let index=0; index<4; index++) {
      const rows = rowsFor().map(row => ({...row, [metric]:row.side === 'A' ? 3 : 5}));
      rows[index][metric] = value;
      const summary = pairedSummary(rows, [metric]);
      assert.equal(summary.overall[metric], undefined);
      assert.deepEqual(summary.byView, {'640x360/C1':{}});
    }
    const rows = rowsFor().map(row => ({...row, [metric]:row.side === 'A' ? 0 : 5}));
    assert.equal(pairedSummary(rows, [metric]).overall[metric].medianDelta, 5);
  }
  const text = CSV_HEADER+'\n'+rowsFor().map(csvRow).join('\n')+'\n';
  const parsed = parseCSV(text);
  assert.equal(typeof parsed[0].order, 'string');
  assert.equal(parsed[0].calls_total, '10');
  rejects(parsed, /pair|order|run/);
  assert.equal(parsed[0].calls_total, '10');
});

test('NX294 software and mixed-validity pairs keep counts and invalidRows without timing verdicts', () => {
  for (const validity of [[0,0,0,0], [1,1,0,1], ['1','1','0','1']]) {
    const rows = rowsFor().map((row,i) => ({...row, valid:validity[i]})), summary = pairedSummary(rows);
    assert.equal(summary.overall.frame_p95, undefined);
    assert.equal(summary.overall.calls_total.medianDelta, 2);
    assert.equal(summary.invalidRows, validity.filter(value => !+value).length);
    assert.equal(summary.timingVerdict, null);
  }
  const software = rowsFor(5).map(row => ({...row, valid:0})).sort((a,b) => a.side.localeCompare(b.side) || a.run-b.run);
  for (let length=1; length<=software.length; length++) assert.doesNotThrow(() => pairedSummary(software.slice(0,length)));
  assert.equal(pairedSummary(software).overall.calls_total.pairs, 5);
  assert.equal(pairedSummary(software).overall.frame_p95, undefined);
  assert.deepEqual(pairedSummary([]), {byView:{}, overall:{}, timingVerdict:null, invalidRows:0});
});

test('NX294 sign consistency includes negative, zero and positive pair deltas', () => {
  const rows = rowsFor(5).map(row => ({...row, calls_total:row.side === 'A' ? 10 : 6+row.pair*2}));
  assert.deepEqual(pairedSummary(rows, metrics).overall.calls_total, describe([-4,-2,0,2,4]));
});
