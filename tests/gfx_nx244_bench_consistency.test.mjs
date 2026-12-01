import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyWindow, makeBenchResult } from '../js/gfx/bench.js';
import { evaluate, PROFILES } from '../js/gfx/budget.js';
import { BENCH_SCHEMA_VERSION, validateBench } from '../js/gfx/bench_schema.js';

// Every case checks repeatability and both JSON and structural input preservation.
function verify(report, ok, path = '') {
  const before = JSON.stringify(report), copy = structuredClone(report);
  let first;
  for (let i = 0; i < 3; i++) {
    let result;
    assert.doesNotThrow(() => { result = validateBench(report); });
    assert.equal(result.ok, ok, JSON.stringify(result.errors));
    assert.deepEqual(Object.keys(result).sort(), ['errors', 'ok']);
    assert.ok(Array.isArray(result.errors));
    assert.ok(result.errors.every(error => typeof error === 'string'));
    if (ok) assert.deepEqual(result.errors, []);
    else assert.ok(result.errors.some(error => error.includes(path)), `${path}: ${result.errors}`);
    if (i) assert.deepEqual(result, first);
    else first = result;
    assert.equal(JSON.stringify(report), before);
    assert.deepEqual(report, copy);
  }
  return first;
}

test('NX244 pass=true rejects an explicit failed finite budget row first', () => {
  const report = structuredClone(makeBenchResult());
  report.evaluation.rows = [{ key: 'frameMs', value: 40, limit: 16, ok: false, unit: 'ms' }];
  report.evaluation.pass = true;
  assert.equal(validateBench(report).ok, false);
  verify(report, false, 'evaluation.pass');
});

// Complete measured data, with real budget evaluation and independent p95 counters.
function measured(profile = 'T1') {
  const report = structuredClone(makeBenchResult({ profile, tier: 1, gpu: 'fixture', gpuTimer: 'webgl2', gpuMs: 8 }));
  const stats = {
    n: 64, frameMin: 9, frameP50: 12, frameP95: 15, frameP99: 18,
    cpuFrameP50: 6, cpuFrameP95: 8, cpuRenderP95: 3, gpuP95: 8,
    callsP95: { main: 90, shadow: 60, post: 20, total: 120 },
    trisP95: { main: 60000, shadow: 50000, post: 20000, total: 100000 },
    programs: 6, programsBase: 4, renderScale: .75, droppedFrames: 0, hostStalls: 0,
    texMiB: 32, geoMiB: 16, rtMiB: 8, gfx2TexMiB: 8, renderMP: .6,
    subsystems: { buildings: { callsMain: 30, callsShadow: 10, trisMain: 50000, trisShadow: 10000 } },
    renderSideDeltas: { kits: { cpuRenderMs: 1 } },
  };
  report.mode = 'soak';
  report.startedAt = 1000;
  report.endedAt = 61000;
  report.survived = true;
  report.overall = stats;
  report.scenes = ['walk', 'high'].map((camera, i) => {
    const window = structuredClone(stats);
    Object.assign(window, { n: i ? 41 : 23, frameMin: 8 + 2 * i, frameP50: 11 + 2 * i,
      frameP95: 14 + 2 * i, frameP99: 17 + 2 * i, gpuP95: 7 + 2 * i });
    return { id: 'C1', camera, stats: window, teleportHitchMs: i ? 0 : 25,
      bytes: { texMiB: 32, geoMiB: 16, rtMiB: 8, gfx2TexMiB: 8 }, evaluation: evaluate(profile, window) };
  });
  report.evaluation = evaluate(profile, stats);
  report.minutes = [{ minute: 1, frameP50: 12, frameP95: 15, cpuFrameP95: 8, renderScale: .75,
    programs: 6, texMiB: 32, geoMiB: 16, rtMiB: 8, jsHeapMiB: 64, geometries: 20, textures: 10 }];
  return report;
}

function reevaluate(report) {
  report.evaluation = evaluate(report.profile, report.overall);
  for (const scene of report.scenes) scene.evaluation = evaluate(report.profile, scene.stats);
}

for (const profile of PROFILES) {
  test(`NX244 accepts the real empty template and measured ${profile} report`, () => {
    assert.equal(BENCH_SCHEMA_VERSION, 1);
    verify(makeBenchResult({ profile }), true);
    verify(measured(profile), true);
  });
}

const validControls = [
  ['empty abort', () => { const r = makeBenchResult(); r.abortReason = 'cancelled'; return r; }],
  ['measured abort', () => { const r = measured(); r.survived = false; r.abortReason = 'cancelled'; return r; }],
  ['abort with an empty scene window', () => {
    const r = measured(); r.survived = false; r.abortReason = 'cancelled';
    r.scenes[0].stats = emptyWindow(); reevaluate(r); return r;
  }],
  ['no completed timer results', () => {
    const r = measured(); r.device.gpuTimer = 'none'; r.device.gpuMs = null;
    r.overall.gpuP95 = null; for (const s of r.scenes) s.stats.gpuP95 = null;
    reevaluate(r); return r;
  }],
  ['mixed completed and missing scene timer results', () => {
    const r = measured(); r.scenes[0].stats.gpuP95 = null; reevaluate(r);
    assert.equal(r.scenes[0].evaluation.rows.find(row => row.key === 'gpuMs').skipped, 'no-gpu-timer');
    return r;
  }],
  ['provisional failed shares with passing budget rows', () => {
    const r = measured();
    for (const s of [r.overall, ...r.scenes.map(scene => scene.stats)]) s.subsystems.buildings.callsMain = 90;
    reevaluate(r);
    for (const e of [r.evaluation, ...r.scenes.map(scene => scene.evaluation)]) {
      assert.equal(e.pass, true);
      assert.equal(e.rows.some(row => row.ok === false), false);
      assert.equal(e.shares.some(row => row.ok === false && row.provisional), true);
    }
    return r;
  }],
  ['independent component and scene percentiles', () => {
    const r = measured();
    for (const key of ['callsP95', 'trisP95']) {
      assert.notEqual(r.overall[key].total, r.overall[key].main + r.overall[key].shadow + r.overall[key].post);
      assert.notEqual(r.overall[key].total, r.scenes.reduce((sum, scene) => sum + scene.stats[key].total, 0));
    }
    return r;
  }],
  ['optional legacy evaluation fields omitted and extension fields retained', () => {
    const r = measured(); r.extra = { source: 'fixture' };
    for (const e of [r.evaluation, ...r.scenes.map(scene => scene.evaluation)]) {
      delete e.profile; delete e.targetFps; delete e.profileSource; e.extra = [1, null];
      for (const share of e.shares) delete share.provisional;
    }
    return r;
  }],
  ['no mandatory budget metrics', () => {
    const r = measured();
    for (const e of [r.evaluation, ...r.scenes.map(scene => scene.evaluation)]) { e.rows = []; e.shares = []; }
    return r;
  }],
  ['pass=false without a failed row', () => { const r = measured(); r.evaluation.pass = false; return r; }],
  ['equal known frame percentiles', () => {
    const r = measured();
    for (const s of [r.overall, ...r.scenes.map(scene => scene.stats)]) Object.assign(s, { frameMin: 12, frameP50: 12, frameP95: 12, frameP99: 12 });
    return r;
  }],
  ['ordered known percentiles separated by nulls', () => {
    const r = measured();
    for (const s of [r.overall, ...r.scenes.map(scene => scene.stats)]) { s.frameP50 = null; s.frameP95 = null; }
    return r;
  }],
  ['nullable legacy minute measurements', () => {
    const r = measured();
    for (const key of Object.keys(r.minutes[0]).filter(key => key !== 'minute')) r.minutes[0][key] = null;
    return r;
  }],
];
for (const [name, fixture] of validControls) test(`NX244 valid control: ${name}`, () => verify(fixture(), true));

const evaluations = [
  ['evaluation', r => r.evaluation],
  ['scenes[0].evaluation', r => r.scenes[0].evaluation],
];
const badVerdicts = [
  ['string value', { value: '1' }, 'value'],
  ['string limit', { limit: '16' }, 'limit'],
  ['nonfinite value', { value: Infinity }, 'value'],
  ['nonfinite limit', { limit: NaN }, 'limit'],
  ['true with missing value', { value: null, ok: true }, 'value'],
  ['false with missing value', { value: null, ok: false }, 'value'],
  ['true with missing limit', { limit: null, ok: true }, 'limit'],
  ['false with missing limit', { limit: null, ok: false }, 'limit'],
  ['nonboolean verdict', { ok: 1 }, 'ok'],
  ['missing verdict', { ok: undefined }, 'ok'],
  ['false at the limit', { value: 16, limit: 16, ok: false }, 'ok'],
  ['true above the limit', { value: 40, limit: 16, ok: true }, 'ok'],
  ['evaluated with active skip', { value: 1, limit: 16, ok: true, skipped: 'missing' }, 'skipped'],
  ['null without skip', { value: null, limit: 16, ok: null }, 'skipped'],
  ['unknown skip', { value: null, limit: 16, ok: null, skipped: 'unknown' }, 'skipped'],
  ['missing with measured value', { value: 1, limit: 16, ok: null, skipped: 'missing' }, 'value'],
  ['missing with inapplicable limit', { value: null, limit: null, ok: null, skipped: 'missing' }, 'limit'],
  ['no timer with measured value', { value: 1, limit: 16, ok: null, skipped: 'no-gpu-timer' }, 'value'],
  ['no timer with inapplicable limit', { value: null, limit: null, ok: null, skipped: 'no-gpu-timer' }, 'limit'],
  ['not applicable with a limit', { value: null, limit: 16, ok: null, skipped: 'not-applicable' }, 'limit'],
];
const goodVerdicts = [
  ['true at the limit', { value: 16, limit: 16, ok: true }],
  ['false above the limit', { value: 40, limit: 16, ok: false }],
  ['zero comparison', { value: 0, limit: 0, ok: true }],
  ['inactive skip', { value: 1, limit: 16, ok: true, skipped: null }],
  ['missing', { value: null, limit: 16, ok: null, skipped: 'missing' }],
  ['no timer', { value: null, limit: 16, ok: null, skipped: 'no-gpu-timer' }],
  ['not applicable and unmeasured', { value: null, limit: null, ok: null, skipped: 'not-applicable' }],
  ['not applicable but measured', { value: 40, limit: null, ok: null, skipped: 'not-applicable' }],
];
for (const [path, getEvaluation] of evaluations) {
  for (const collection of ['rows', 'shares']) {
    const rowPath = `${path}.${collection}[0]`;
    for (const [name, patch, field] of badVerdicts) {
      test(`NX244 rejects ${rowPath}: ${name}`, () => {
        const r = measured(), e = getEvaluation(r);
        e.pass = false;
        e[collection] = [{ ...e[collection][0], ...patch }];
        verify(r, false, `${rowPath}.${field}`);
      });
    }
    for (const [name, patch] of goodVerdicts) {
      test(`NX244 accepts ${rowPath}: ${name}`, () => {
        const r = measured(), e = getEvaluation(r), row = { ...e[collection][0], ...patch };
        if (!('skipped' in patch)) delete row.skipped;
        e[collection] = [row];
        if (collection === 'rows' && row.ok === false) e.pass = false;
        verify(r, true);
      });
    }
    for (const [name, entry] of [['null', null], ['undefined', undefined], ['array', []], ['string', 'bad'], ['number', 1]]) {
      test(`NX244 rejects malformed ${rowPath}: ${name}`, () => {
        const r = measured(); getEvaluation(r)[collection] = [entry]; verify(r, false, rowPath);
      });
    }
    test(`NX244 rejects a sparse ${rowPath} without throwing`, () => {
      const r = measured(); getEvaluation(r)[collection] = new Array(1); verify(r, false, rowPath);
    });
  }
  for (const profile of ['T2', null, 1]) {
    test(`NX244 rejects ${path}.profile mismatch ${profile}`, () => {
      const r = measured(); getEvaluation(r).profile = profile; verify(r, false, `${path}.profile`);
    });
  }
  const malformedFields = [
    ['rows', 'key', 1], ['rows', 'unit', null],
    ['shares', 'key', null], ['shares', 'group', 1],
    ['shares', 'share', null], ['shares', 'share', '0.35'], ['shares', 'share', Infinity],
  ];
  for (const [collection, field, value] of malformedFields) {
    test(`NX244 rejects ${path}.${collection}[0].${field}=${value}`, () => {
      const r = measured(); getEvaluation(r)[collection][0][field] = value;
      verify(r, false, `${path}.${collection}[0].${field}`);
    });
  }
  test(`NX244 rejects ${path}.pass=true with a failed row`, () => {
    const r = measured(), e = getEvaluation(r);
    e.rows = [{ key: 'frameMs', unit: 'ms', value: 40, limit: 16, ok: false }]; e.pass = true;
    verify(r, false, `${path}.pass`);
  });
}

const windows = [
  ['overall', r => r.overall],
  ['scenes[0].stats', r => r.scenes[0].stats],
  ['scenes[1].stats', r => r.scenes[1].stats],
];
for (const [path, getWindow] of windows) {
  const inversions = [
    ['min/p50', { frameMin: 20 }],
    ['p50/p95', { frameP50: 20 }],
    ['p95/p99', { frameP95: 20 }],
    ['min/p99 across nulls', { frameMin: 20, frameP50: null, frameP95: null }],
  ];
  for (const [name, patch] of inversions) {
    test(`NX244 rejects ${path} percentile inversion ${name}`, () => {
      const r = measured(); Object.assign(getWindow(r), patch); verify(r, false, `${path}.frame`);
    });
  }
  for (const scale of [0, -.1, 1.01, Infinity, NaN, null]) {
    test(`NX244 rejects ${path}.renderScale=${scale}`, () => {
      const r = measured(); getWindow(r).renderScale = scale; verify(r, false, `${path}.renderScale`);
    });
  }
  for (const scale of [Number.EPSILON, 1]) {
    test(`NX244 accepts ${path}.renderScale=${scale}`, () => {
      const r = measured(); getWindow(r).renderScale = scale; verify(r, true);
    });
  }
  for (const key of ['n', 'programs', 'droppedFrames', 'hostStalls']) {
    for (const value of [-1, .5, null]) {
      test(`NX244 rejects ${path}.${key}=${value}`, () => {
        const r = measured(); getWindow(r)[key] = value; verify(r, false, `${path}.${key}`);
      });
    }
  }
  test(`NX244 rejects ${path}.gpuP95 without timer results`, () => {
    const r = measured(); r.device.gpuTimer = 'none'; r.device.gpuMs = null;
    r.overall.gpuP95 = null; for (const s of r.scenes) s.stats.gpuP95 = null;
    getWindow(r).gpuP95 = 1; reevaluate(r); verify(r, false, `${path}.gpuP95`);
  });
}

for (const [field, value] of [['programs', .5], ['renderScale', 0], ['renderScale', 1.1]]) {
  test(`NX244 rejects minute ${field}=${value}`, () => {
    const r = measured(); r.minutes[0][field] = value; verify(r, false, `minutes[0].${field}`);
  });
}

test('NX244 handles JSON strings and malformed input without new throws', () => {
  verify(JSON.stringify(measured()), true);
  for (const input of ['{', 'null', '[]', null, [], 1]) verify(input, false);
});

test('NX244 repeatedly validates a frozen measured report', () => {
  const freeze = value => {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  };
  verify(freeze(measured()), true);
});
