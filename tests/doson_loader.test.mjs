await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {read, clock, flush} = await import('./fixtures/doson_m1c/harness.mjs');
const {cityxBudget} = await import('../js/cityx_policy.js');
const {CITYX_IO, cityxRetryDelay} = await import('../js/cityx_loader.js');
const module = () => import('../js/doson_loader.js');
const position = {x: 13510, y: 2, z: 13510};
const costs = ['triangles', 'calls', 'bytes'];

test('M1c flag parses only doson=1', async () => {
  const m = await import('../js/doson_loader.js').catch(e => e.code === 'ERR_MODULE_NOT_FOUND' ? {} : Promise.reject(e));
  assert.equal(m.dosonEnabled?.('?doson=1'), true, 'M1c dosonEnabled missing');
  assert.equal(m.DOSON_FLAG, 'doson');
  for (const search of ['', '?doson', '?doson=0', '?doson=true', '?doson=01', '?doson=1x', '?xdoson=1', '?cityx=1']) assert.equal(m.dosonEnabled(search), false, search);
  assert.equal(m.dosonEnabled('?qa=1&doson=1'), true);
});

test('M1c per-field minima bind independently and sliceMs belongs to CITYX', async () => {
  const {dosonBudget} = await module(), manifest = read('manifest.json');
  const fields = {cells: 'residentCells', triangles: 'triangles', calls: 'calls', bytes: 'bytes', radius: 'radiusM'};
  for (let tier = 0; tier < 4; tier++) for (const smaller of [true, false]) {
    const budget = read('budget.json'), city = cityxBudget(tier), profile = budget.profiles['T' + tier];
    for (const [key, source] of Object.entries(fields)) profile[source] = smaller ? Math.floor(city[key] / 2) : city[key] * 2;
    profile.sliceMs = 999;
    const actual = dosonBudget(tier, manifest, budget);
    for (const [key, source] of Object.entries(fields)) assert.equal(actual[key], Math.min(city[key], profile[source]), `${tier} ${key}`);
    assert.equal(actual.sliceMs, city.sliceMs); assert.deepEqual(actual.perCell, profile.perCell);
    assert.notEqual(actual.perCell, profile.perCell);
  }
});

test('M1c invalid tiers and missing fields name their real JSON path', async () => {
  const {dosonBudget} = await module();
  for (const tier of [4, -1, 1.5, 'T2M', '1', NaN, undefined]) assert.throws(() => dosonBudget(tier, read('manifest.json'), read('budget.json')), TypeError);
  for (let tier = 0; tier < 4; tier++) {
    for (const field of ['residentCells', 'radiusM', ...costs, 'perCell', ...costs.map(k => 'perCell.' + k)]) {
      const b = read('budget.json'), parts = field.split('.'), p = b.profiles['T' + tier];
      delete (parts.length === 1 ? p : p.perCell)[parts.at(-1)];
      assert.throws(() => dosonBudget(tier, read('manifest.json'), b), new RegExp(`profiles\\.T${tier}\\.${field.replaceAll('.', '\\.')}`));
    }
    const m = read('manifest.json'); delete m.cells[0].tier['T' + tier].calls;
    assert.throws(() => dosonBudget(tier, m, read('budget.json')), new RegExp(`manifest\\.json.*cells\\.0\\.tier\\.T${tier}\\.calls`));
  }
});

test('M1c selection is deterministic, half-open, radius bounded and own-first', async () => {
  const {dosonBudget, dosonSelect, dosonContains} = await module(), manifest = read('manifest.json'), budget = read('budget.json');
  const limits = dosonBudget(3, manifest, budget), cells = manifest.cells;
  const selected = dosonSelect(cells, position, position, 3, new Set(), undefined, limits);
  assert.deepEqual(selected.map(t => t.key), dosonSelect([...cells].reverse(), position, position, 3, new Set(), undefined, limits).map(t => t.key));
  assert.equal(selected[0].key, cells[0].key);
  assert.deepEqual(dosonSelect(cells, position, {...position, y: 1001}, 3, new Set(), undefined, limits), []);
  assert.equal(dosonContains(manifest, 13500, 13500), true);
  assert.equal(dosonContains(manifest, 14850, 13500), false);
  assert.equal(dosonContains(manifest, 13500, 13950), false);
  assert.equal(dosonContains(manifest, 13499.999, 13500), false);
  const p = {x: 13500 - limits.radius, z: 13510};
  assert.equal(dosonSelect([cells[0]], p, p, 3, new Set(), undefined, limits).length, 1);
  assert.equal(dosonSelect([cells[0]], {...p, x: p.x - .01}, {...p, x: p.x - .01}, 3, new Set([cells[0].key]), undefined, limits).length, 0);
});

test('M1c hysteresis retains a near-tie and greedy admission enforces every cap', async () => {
  const {dosonBudget, dosonSelect} = await module(), m = read('manifest.json'), b = read('budget.json');
  const [a, c] = m.cells, p = {x: 13950, z: 14030, y: 2};
  const limits = {...dosonBudget(3, m, b), cells: 1};
  assert.equal(dosonSelect([a, c], p, p, 3, new Set([c.key]), 'absent', limits)[0].key, c.key);
  for (const metric of costs) {
    const oversized = structuredClone(a); oversized.tier.T3[metric] = limits.perCell[metric] + 1;
    assert.deepEqual(dosonSelect([oversized], position, position, 3, new Set(), undefined, limits), []);
    const cap = {...dosonBudget(3, m, b), [metric]: a.tier.T3[metric]};
    const selected = dosonSelect(m.cells, position, position, 3, new Set(), undefined, cap);
    assert.equal(selected.length, 1, metric);
  }
});

function setup(m, overrides = {}) {
  const c = clock(), disposed = [], published = [], removed = [];
  const loader = m.createDosonLoader({tier: 3, manifest: read('manifest.json'), budget: read('budget.json'), ...c,
    load: async () => ({}),
    build: function* (tile) { yield; return {value: {dispose: () => disposed.push(tile.key)}, cost: tile.tier.T3}; },
    publish: key => published.push(key), remove(key, value) { removed.push(key); value.dispose(); }, ...overrides});
  return {loader, c, disposed, published, removed};
}

test('M1c loader cancels deselected IO and ignores its stale completion', async () => {
  const m = await module(); let signal, finish;
  const s = setup(m, {load: (_t, sig) => {signal = sig; return new Promise(r => {finish = r;});}});
  s.loader.update(position, position); await flush();
  assert.ok(s.loader.stats().pending); s.loader.update({x: -10000, z: -10000}, {x: -10000, z: -10000});
  assert.equal(signal.aborted, true); finish({}); await flush(); s.loader.pump();
  assert.equal(s.loader.stats().resident, 0); assert.equal(s.c.timers.size, 0);
  s.loader.dispose(); s.loader.dispose();
});

test('M1c loader retries with CITYX backoff and total-cap timeout on a manual clock', async () => {
  const m = await module(); let attempts = 0, signal;
  const s = setup(m, {load: (_t, sig) => {attempts++; signal = sig; return new Promise(() => {});}});
  s.loader.update(position, position); await flush(); s.c.advance(CITYX_IO.totalCapMs);
  assert.equal(signal.aborted, true);
  const failure = s.loader.stats().failures['30,30']; assert.equal(failure.kind, 'io');
  assert.equal(failure.retryAt, CITYX_IO.totalCapMs + cityxRetryDelay(1, true));
  // Stop neighbour admissions so the retry timing is directly observable.
  const near = read('manifest.json'); near.cells = [near.cells[0]];
  s.loader.dispose();
  const c = clock(); let loads = 0;
  const loader = m.createDosonLoader({tier: 0, manifest: near, budget: read('budget.json'), ...c,
    load: async () => {loads++; throw Error('offline');}, build: function* () {}, publish() {}, remove() {}});
  loader.update(position, position); await flush();
  c.advance(cityxRetryDelay(1, true) - 1); loader.update(position, position); await flush(); assert.equal(loads, 1);
  c.advance(cityxRetryDelay(1, true)); loader.update(position, position); await flush(); assert.equal(loads, 2);
  assert.equal(loader.stats().failures['30,30'].attempts, 2); loader.dispose();
  assert.equal(attempts, 1);
});

test('M1c loader fatal decoding disables loading and clears the timer', async () => {
  const m = await module(); let fatal = 0;
  const s = setup(m, {load: async () => {throw Object.assign(Error('DecompressionStream unavailable'), {code: 'NO_DECOMPRESSION_STREAM'});}, onFatal: () => fatal++});
  s.loader.update(position, position); await flush();
  assert.equal(fatal, 1); assert.equal(s.loader.stats().disabled, true); assert.equal(s.c.timers.size, 0);
  s.loader.update(position, position); await flush(); assert.equal(fatal, 1); s.loader.dispose();
});

test('M1c actual cost overruns dispose staging and record budget failure', async () => {
  const m = await module();
  for (const metric of costs) {
    let disposed = 0;
    const s = setup(m, {build: function* (t) {return {value: {dispose: () => disposed++}, cost: {...t.tier.T3, [metric]: read('budget.json').profiles.T3.perCell[metric] + 1}};}});
    s.loader.update(position, position); await flush(); s.loader.pump();
    assert.equal(disposed, 1, metric); assert.equal(s.loader.stats().resident, 0);
    assert.equal(s.loader.stats().failures['30,30'].kind, 'budget'); s.loader.dispose();
  }
  const sidecar = read('budget.json'); sidecar.profiles.T3.bytes = 700;
  const s = setup(m, {budget: sidecar});
  for (let i = 0; i < 4; i++) {s.loader.update(position, position); await flush(); s.loader.pump();}
  assert.equal(s.loader.stats().resident, 1); assert.ok(s.loader.stats().bytes <= 700); s.loader.dispose();
});

test('M1c actual remaining total and slice yielding survive cancellation and publication failure', async () => {
  const m = await module(), c = clock(), sidecar = read('budget.json');
  sidecar.profiles.T3.bytes = 750; let slices = 0, disposed = 0;
  const s = setup(m, {...c, budget: sidecar, build: function* (t) {
    let complete = false;
    try { for (let i = 0; i < 5; i++) {slices++; c.work(cityxBudget(3).sliceMs); yield;} complete = true;
      return {value: {dispose: () => disposed++}, cost: {...t.tier.T3, bytes: 400}};
    } finally { if (!complete) disposed++; }
  }});
  s.loader.update(position, position); await flush(); s.loader.pump(); assert.equal(slices, 1);
  for (let i = 0; i < 16; i++) {s.loader.update(position, position); await flush(); s.loader.pump();}
  assert.equal(s.loader.stats().resident, 1); assert.equal(s.loader.stats().failures['31,30'].kind, 'budget');
  assert.ok(disposed >= 1); s.loader.dispose(); assert.equal(s.loader.stats().bytes, 0);
  const reject = setup(m, {publish() {throw Error('publish refused');}});
  reject.loader.update(position, position); await flush(); reject.loader.pump();
  assert.equal(reject.loader.stats().resident, 0); assert.equal(reject.disposed.length, 1); reject.loader.dispose();
});

test('M1c cancelling a partial build runs its finally exactly once', async () => {
  const m = await module(); let released = 0; const c = clock();
  const s = setup(m, {...c, build: function* () {try {c.work(3); yield;} finally {released++;}}});
  s.loader.update(position, position); await flush(); s.loader.pump();
  s.loader.update({x: -10000, z: -10000}, {x: -10000, z: -10000});
  assert.equal(released, 1); s.loader.dispose(); assert.equal(released, 1);
});
