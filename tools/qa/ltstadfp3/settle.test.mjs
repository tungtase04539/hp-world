await import('../../../tests/net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const os = await import('node:os');
const vm = await import('node:vm');
const { webcrypto } = await import('node:crypto');
const inventory = await import('./inventory.mjs');
const { waitForInventory } = inventory;
const { settleAssets, firstReturn, lookBeforeReturn } = await import('./browser.mjs');

test('LTSTADFP4 waits for ten inventory samples before measurement', async () => {
  let time = 0, reads = 0;
  const result = await waitForInventory({ requiredSamples: 10, quietMs: 0, timeoutMs: 10000,
    now: () => time, advance: async () => { time += 500; }, busy: s => s.pending.length > 0,
    sample: () => { reads++; return { pending: [], memory: { textures: 8 },
      templates: [reads < 4 ? 'old-template' : 'new-template'], residents: [reads < 4 ? 'old-resident' : 'new-resident'] }; } });
  assert.ok(result.consecutive >= 10 && reads >= 13 && time >= 6500,
    'early-admission: measurement requires ten identical NEW samples');
  assert.deepEqual(result.inventory.templates, ['new-template']);
  assert.deepEqual(result.inventory.residents, ['new-resident']);
});

function fixture(options = {}) {
  let time = 0, reads = 0;
  const seen = [];
  const run = waitForInventory({ requiredSamples: 10, quietMs: 4500, minIntervalMs: 500, timeoutMs: 20000,
    now: () => time, advance: async () => { time += 500; }, busy: s => !!s.pending.length,
    sample: () => ({ pending: [], templates: ['template'], residents: ['resident'], read: undefined }),
    ...options, onSample: s => seen.push(s) });
  return { run, seen, get time() { return time; }, get reads() { return reads; } };
}
test('K-1 cannot admit; K requires nine real intervals and the full quiet span', async () => {
  const f = fixture(); const result = await f.run;
  assert.equal(f.seen[8].consecutive, 9); assert.equal(f.seen.length, 10);
  assert.equal(result.consecutive, 10); assert.equal(result.stableMs, 4500); assert.equal(result.ms, 5000);
  assert.ok(f.seen.slice(1).every(s => s.intervalMs >= 500));
});
test('busy samples and equal-count identity changes reset the complete streak', async () => {
  for (const mode of ['busy', 'template', 'resident']) {
    let reads = 0;
    const f = fixture({ sample: () => { reads++; return { pending: mode === 'busy' && reads === 5 ? ['upload'] : [],
      templates: [mode === 'template' && reads >= 5 ? 'new' : 'old'], residents: [mode === 'resident' && reads >= 5 ? 'new' : 'old'] }; } });
    const result = await f.run;
    assert.equal(result.consecutive, 10); assert.equal(result.resets, 1);
    assert.equal(reads, mode === 'busy' ? 15 : 14);
  }
});
test('oscillating identities and too-close observations cannot admit', async () => {
  let time = 0, reads = 0;
  await assert.rejects(waitForInventory({ requiredSamples: 10, quietMs: 0, timeoutMs: 4000,
    now: () => time, advance: async () => { time += 500; }, busy: () => false,
    sample: () => ({ residents: [++reads % 2] }) }), /inventory stability timeout/);
  time = 0;
  await assert.rejects(waitForInventory({ requiredSamples: 10, quietMs: 0, minIntervalMs: 500, timeoutMs: 4000,
    now: () => time, advance: async () => { time += 100; }, busy: () => false,
    sample: () => ({ residents: ['same'] }) }), /inventory stability timeout/);
});
test('deadline tie and observer/advance/history overrun fail even on the Kth sample', async () => {
  for (const cost of ['tie', 'advance', 'sample', 'history']) {
    let time = 0, reads = 0;
    await assert.rejects(waitForInventory({ requiredSamples: 10, quietMs: 0, timeoutMs: cost === 'tie' ? 5000 : 5100,
      now: () => time, busy: () => false,
      advance: async () => { time += 500; if (cost === 'advance' && reads === 9) time += 200; },
      sample: () => { reads++; if (cost === 'sample' && reads === 10) time += 200; return { residents: ['same'] }; },
      onSample: () => { if (cost === 'history' && reads === 10) time += 200; } }), /inventory stability timeout/, cost);
  }
});
test('missing/invalid required observer and monotonic clock fail closed', async () => {
  for (const value of [null, undefined, 0, []]) {
    await assert.rejects(waitForInventory({ now: () => 0, advance: async () => {}, busy: () => false,
      sample: () => value, timeoutMs: 100 }), /inventory observer/);
  }
  await assert.rejects(waitForInventory({ now: () => NaN, advance: async () => {}, busy: () => false, sample: () => ({}) }), /monotonic clock/);
});
test('stuck advance and sample promises have a real deadline despite a frozen supplied clock', { timeout: 1000 }, async () => {
  for (const stuck of ['advance', 'sample']) {
    await assert.rejects(waitForInventory({ now: () => 0, timeoutMs: 20, quietMs: 0,
      advance: () => stuck === 'advance' ? new Promise(() => {}) : Promise.resolve(),
      sample: () => stuck === 'sample' ? new Promise(() => {}) : {}, busy: () => false }), /inventory stability timeout/);
  }
});

// Execute the actual browser evaluate callbacks. Only imports, browser I/O and
// the render boundary are substituted; FIRST orchestration itself is production QA.
function client({ missing, lmOff = false, stuck = false, invalidLandmark = false } = {}) {
  let time = 0; const events = [], q = { renders: 0, passes: [{}], counted: [],
    boundaryPre: {}, boundaryPost: {}, boundaryState: {}, lastRenderTotals: {} };
  const hp = { scene: { type: 'Scene', children: [] }, camera: {}, dayNight: { night: false },
    renderer: { info: { memory: { geometries: 12, textures: 8 }, programs: [1] } },
    player: { n1Status: () => missing === 'N1' ? null : { loading: false, loaded: true } },
    horizonCity: { update() {}, stats: () => ({ pending: 0 }) },
    npc4: { ltstadfp3ReadPending: () => missing === 'NPC' ? null : { templates: ['t'], residents: ['r'], pending: [], fetching: false, deferred: [] } },
    world: missing === 'landmark' ? {} : { lmProc: { pending: invalidLandmark ? NaN : 0 } },
    pState: { sit: true, pos: { toArray: () => [0, 2, 0] } } };
  const c = { held: false, now: () => time, wallNow: () => Date.now(), time: 99, hold() { this.held = true; }, release() { this.held = false; },
    step(n = 1) { events.push('render:' + n); for (let i = 0; i < n; i++) { q.renders++;
      q.frameRecord = { passes: [{}], resources: { geometries: 12, textures: 8, programs: 1 } };
      if (q.counting) q.counted.push(q.frameRecord);
      if (q.capturePixels) q.rawPixels = { data: Uint8Array.of(10, 20, 30, 255), width: 1, height: 1, render: q.renders, nonblack: 1, framebuffer: 'default-back' };
    } } };
  q.input = { input: {}, releaseKeys() {}, pressInteract() { events.push('trigger-stand'); hp.pState.sit = false; } };
  const window = { __hp: hp, __fpClock: c, __fpDt: 1 / 30, __ltstadb: q };
  const sandbox = { window, location: { search: lmOff ? '?lmproc=off' : '' }, URLSearchParams,
    crypto: webcrypto, TextEncoder, Uint8Array, performance: { now: () => 0 }, btoa,
    setTimeout(fn, ms) { assert.equal(window.__fpDt, 0); time += ms; events.push('wait:' + ms); queueMicrotask(fn); },
    __load: async name => name.endsWith('/inventory.mjs') ? { ...inventory, waitForInventory: options => {
      assert.equal(options.requiredSamples, 10); assert.equal(options.quietMs, 4500); assert.equal(options.minIntervalMs, 500);
      assert.equal(options.timeoutMs, 60000);
      return waitForInventory(stuck ? { ...options, timeoutMs: 20, advance: () => new Promise(() => {}) } : options);
    } } : name.endsWith('/assets.js') ? { assetsBusy: () => 0 } : { controlUi: () => ({}) } };
  const evaluate = async (fn, arg) => vm.runInNewContext('(' + fn.toString().replace(/import\('([^']+)'\)/g, '__load("$1")') + ')(__arg)', { ...sandbox, __arg: arg });
  return { events, window, context: {}, page: { evaluate,
    keyboard: { async press() { events.push('trigger-toggle'); } },
    locator: () => ({ async isVisible() { events.push('dismiss-check'); return false; } }),
    async waitForFunction(fn) { assert.ok(await evaluate(fn)); },
    async screenshot({ path: file }) { events.push('screenshot'); const b = Buffer.from('fixture'); fs.writeFileSync(file, b); return b; } } };
}
test('native missing N1/NPC/landmark observers fail; declared lmproc off exempts only landmarks', async () => {
  for (const missing of ['N1', 'NPC', 'landmark']) {
    const A = client({ missing }); await assert.rejects(settleAssets(A), /required N1\/NPC/);
    assert.equal(A.window.__fpDt, 1 / 30); assert.equal(A.window.__fpClock.held, false);
  }
  await settleAssets(client({ missing: 'landmark', lmOff: true }));
  for (const missing of ['N1', 'NPC']) await assert.rejects(settleAssets(client({ missing, lmOff: true })), /required N1\/NPC/);
  for (const lmOff of [true, false]) await assert.rejects(settleAssets(client({ invalidLandmark: true, lmOff })), /required N1\/NPC/);
});
test('native settle restores dt and clock in finally when an observer is stuck', { timeout: 1000 }, async () => {
  const A = client({ stuck: true }); await assert.rejects(settleAssets(A), /inventory stability timeout/);
  assert.equal(A.window.__fpDt, 1 / 30); assert.equal(A.window.__fpClock.held, false);
});
test('actual FIRST integration settles, dismisses and prewarms before toggle/stand with no post-trigger wait or render', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ltstadfp4-first-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const kind of ['toggle', 'stand']) {
    const A = client(), row = { tier: 1, profile: 'pc', phase: kind, views: [], log: [] };
    const label = kind === 'stand' ? 'W-stand-first' : 'W-centre-TP-first';
    const view = await firstReturn(A, row, label, dir, kind);
    assert.equal(view.returnFrames, 1); assert.equal(view.firstReturn, true);
    const trigger = A.events.indexOf('trigger-' + kind), screenshot = A.events.indexOf('screenshot');
    assert.ok(trigger > A.events.lastIndexOf('wait:500')); assert.ok(trigger > A.events.indexOf('dismiss-check'));
    assert.ok(A.events.indexOf('render:120') < A.events.lastIndexOf('wait:500'));
    assert.deepEqual(A.events.slice(trigger + 1, screenshot), ['render:1']);
  }
});
test('extra FIRST look uses a real drag inside PC AND phone viewports and requires a changed production view', async () => {
  for (const [width,height] of [[1920,1080],[390,844]]) {
    const A=client(),q=A.window.__ltstadb,moves=[];
    q.preRender={quaternion:[0,0,0,1]};
    A.page.viewportSize=()=>({width,height});
    A.page.mouse={async move(x,y){assert.ok(x>0&&x<width&&y>0&&y<height);moves.push([x,y]);},async down(){},async up(){}};
    const step=A.window.__fpClock.step.bind(A.window.__fpClock);
    A.window.__fpClock.step=n=>{step(n);q.preRender.quaternion=[.1,0,0,.99];};
    const result=await lookBeforeReturn(A);
    assert.equal(moves.length,2);assert.equal(result.end.x-result.start.x,50);
    assert.notDeepEqual(result.before,result.after);assert.equal(A.window.__fpDt,1/30);assert.equal(A.window.__fpClock.held,false);
    await assert.rejects(lookBeforeReturn(A),/must change the production FP view/);
  }
});
