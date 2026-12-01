import test from 'node:test';
import assert from 'node:assert/strict';
import { mountNeedsHud, needsEffects } from '../../js/v2/needs_hud.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { S2C, STAT } from '../../js/shared/protocol.js';
import { loadTables, createMemorySoloStore } from './harness.mjs';
import { dom, rings, readings, toggle } from './fixtures/nx64/hud_dom.mjs';

const tables = loadTables(undefined, ['needs']);
const NEUTRAL = Object.freeze({ moveMul: 1, canRun: true, heavyTaskMul: 1 });
const LOW = Object.freeze({ moveMul: .9, canRun: true, heavyTaskMul: .9 });
const HUNGRY = Object.freeze({ moveMul: .9, canRun: true, heavyTaskMul: 1 });
const TIRED = Object.freeze({ moveMul: 1, canRun: true, heavyTaskMul: .9 });
const EMPTY = Object.freeze({ moveMul: .9, canRun: false, heavyTaskMul: .9 });
const EMPTY_HUNGER = Object.freeze({ moveMul: .9, canRun: false, heavyTaskMul: 1 });
const frame = (mask, hunger, energy) => ({ op: S2C.STATS, mask, v: [hunger, 0, energy, 0, 0] });

function rig(t) {
  const env = dom(), baseline = env.counts(), subscriptions = new Map();
  const mount = (options = {}) => {
    const subscription = { off: 0, active: true };
    const hud = mountNeedsHud({ ...env, tables, enabled: true, ...options,
      subscribeStats(receive) {
        subscription.receive = receive;
        return () => { subscription.off++; subscription.active = false; };
      },
    });
    subscriptions.set(hud, subscription);
    return hud;
  };
  t.after(() => {
    for (const hud of [...subscriptions.keys()].reverse()) hud.dispose();
    for (const subscription of subscriptions.values()) {
      assert.equal(subscription.off, 1, 'unsubscribe exactly once per successful mount');
      assert.equal(subscription.active, false);
    }
    assert.deepEqual(env.counts(), baseline, 'all DOM, CSS links and listeners return to baseline');
    assert.deepEqual(needsEffects(), NEUTRAL);
    assert.ok(Object.isFrozen(needsEffects()));
  });
  return { ...env, mount, subscriptions };
}

test('NX64: late A update and disposal preserve B effects and its exact event sequence', { timeout: 2000 }, t => {
  const env = rig(t), a = env.mount({ viewerId: 'a' });
  a.update({ bungNo: 0, suc: 100 });
  const b = env.mount({ viewerId: 'b' });
  b.update({ bungNo: 20, suc: 10 });
  assert.deepEqual(env.events.map(event => event.detail), [NEUTRAL, EMPTY_HUNGER, NEUTRAL, LOW]);
  assert.ok(env.events.every(event => event.type === 'hp-v2-needs' && Object.isFrozen(event.detail)));
  const bEffects = needsEffects(), bEvents = env.events.slice();

  a.update({ bungNo: 100, suc: 100 });
  assert.deepEqual(needsEffects(), bEffects, 'NX64 late A update must preserve B effects');
  assert.deepEqual(env.events, bEvents, 'NX64 stale A must not publish a needs event');
  assert.deepEqual(readings(a), ['100', '100'], 'stale live A still refreshes its own DOM');
  a.dispose(); a.dispose();
  assert.deepEqual(needsEffects(), bEffects, 'NX64 disposing A must preserve B effects');
  assert.deepEqual(env.events, bEvents, 'dispose emits no event');
  assert.equal(env.subscriptions.get(a).off, 1);
  assert.deepEqual(env.counts(), { dom: 1, css: 1, listeners: 1 });

  a.update({ bungNo: 0, suc: 0 });
  env.subscriptions.get(a).receive(frame(5, 0, 0));
  a.refresh();
  assert.deepEqual(readings(a), ['100', '100'], 'disposed updates leave detached DOM unchanged');
  assert.deepEqual(needsEffects(), bEffects);
  assert.deepEqual(env.events, bEvents);
  b.update({ bungNo: 29, suc: 29 });
  assert.deepEqual(env.events, bEvents, 'the current owner keeps its per-mount effect deduplication');
  b.update({ bungNo: 30, suc: 29 });
  assert.deepEqual(needsEffects(), TIRED);
  assert.equal(env.events.length, bEvents.length + 1);
  assert.deepEqual(env.events.at(-1).detail, TIRED);
  b.update({ bungNo: 100, suc: 100 });
  b.update({ bungNo: 99, suc: 99 });
  assert.equal(env.events.length, bEvents.length + 2);
  assert.deepEqual(env.events.at(-1).detail, NEUTRAL);
  const beforeDispose = env.events.slice();
  b.dispose(); b.dispose();
  assert.deepEqual(env.events, beforeDispose);
  assert.deepEqual(needsEffects(), NEUTRAL);
});

test('NX64: stale update, masked STATS and solo refresh change local values without reclaiming ownership', { timeout: 2000 }, t => {
  const env = rig(t); let state = { bungNo: 60, suc: 80 }, reads = 0;
  const a = env.mount({ solo: { state() { reads++; return state; } } });
  const b = env.mount(); b.update({ bungNo: 0, suc: 5 });
  const events = env.events.slice(), receive = env.subscriptions.get(a).receive;
  a.update({ bungNo: 90, suc: 10 });
  assert.deepEqual(readings(a), ['90', '10']);
  receive(frame(1 << STAT.HUNGER, 25, Number.NaN));
  assert.deepEqual(readings(a), ['25', '10'], 'HUNGER mask preserves stale local energy');
  receive(frame(1 << STAT.STAMINA, Number.NaN, 35));
  assert.deepEqual(readings(a), ['25', '35'], 'STAMINA mask preserves stale local hunger');
  for (const stat of [STAT.THIRST, STAT.HEALTH, STAT.HEAT, STAT.MONEY]) receive(frame(1 << stat, 0, 0));
  assert.deepEqual(readings(a), ['25', '35']);
  state = { bungNo: 70, suc: 40 }; a.refresh();
  assert.equal(reads, 2);
  assert.deepEqual(readings(a), ['70', '40']);
  assert.deepEqual(needsEffects(), EMPTY, 'all stale entry points leave the current owner intact');
  assert.deepEqual(env.events, events);
});

test('NX64: reverse and repeated disposal yield frozen neutral effects without reviving A', { timeout: 2000 }, t => {
  const env = rig(t); let soloReads = 0;
  const a = env.mount({ solo: { state() { soloReads++; return { bungNo: 10, suc: 10 }; } } });
  const b = env.mount({ solo: { state() { soloReads++; return { bungNo: 0, suc: 0 }; } } });
  const events = env.events.slice();
  b.dispose(); b.dispose();
  const neutral = needsEffects();
  assert.deepEqual(neutral, NEUTRAL); assert.ok(Object.isFrozen(neutral));
  a.update({ bungNo: 0, suc: 0 });
  env.subscriptions.get(a).receive(frame(1 << STAT.HUNGER, 15, 100));
  a.refresh();
  assert.deepEqual(readings(a), ['10', '10']);
  assert.strictEqual(needsEffects(), neutral, 'live A cannot reacquire an unowned effects slot');
  const readsAfterA = soloReads, bReadings = readings(b);
  b.update({ bungNo: 100, suc: 100 });
  env.subscriptions.get(b).receive(frame(5, 100, 100)); b.refresh();
  assert.equal(soloReads, readsAfterA, 'disposed refresh must not read solo authority');
  assert.deepEqual(readings(b), bReadings);
  assert.deepEqual(env.events, events, 'disposal and stale calls never emit');
  a.dispose(); a.dispose();
  assert.strictEqual(needsEffects(), neutral);
  const c = env.mount(); c.update({ bungNo: 90, suc: 10 });
  assert.deepEqual(needsEffects(), TIRED, 'a new successful mount can claim the vacant slot');
});

test('NX64: disabled and throwing validation or DOM mounts leave the current owner intact', { timeout: 2000 }, t => {
  const env = rig(t), hud = env.mount(); hud.update({ bungNo: 10, suc: 10 });
  const events = env.events.slice(), counts = env.counts();
  const forbidden = () => { throw new Error('disabled mount touched a dependency'); };
  assert.equal(mountNeedsHud({ enabled: false, tables,
    document: { createElement: forbidden }, storage: { getItem: forbidden }, subscribeStats: forbidden }), null);
  assert.throws(() => mountNeedsHud({ ...env, enabled: true, tables: null }), /needs_hud_requires_tables/);
  assert.throws(() => mountNeedsHud({ ...env, enabled: true, tables, document: null }), /needs_hud_requires_tables/);
  const bad = dom(), createElement = bad.document.createElement;
  bad.document.createElement = tag => {
    if (tag === 'link') throw new Error('NX64 DOM setup failed');
    return createElement(tag);
  };
  assert.throws(() => mountNeedsHud({ ...bad, tables, enabled: true }), /NX64 DOM setup failed/);
  assert.deepEqual(bad.counts(), { dom: 0, css: 0, listeners: 0 });
  assert.deepEqual(needsEffects(), LOW);
  assert.deepEqual(env.events, events); assert.deepEqual(env.counts(), counts);
});

test('NX64: owner STATS masks are independent and invalid values retain the last valid state', { timeout: 2000 }, t => {
  const env = rig(t), hud = env.mount(), receive = env.subscriptions.get(hud).receive;
  hud.update({ bungNo: 40, suc: 20 });
  receive(frame(1 << STAT.HUNGER, 10, Number.NaN));
  assert.deepEqual(readings(hud), ['10', '20']); assert.deepEqual(needsEffects(), LOW);
  receive(frame(1 << STAT.STAMINA, Number.NaN, 70));
  assert.deepEqual(readings(hud), ['10', '70']); assert.deepEqual(needsEffects(), HUNGRY);
  const events = env.events.slice();
  for (const stat of [STAT.THIRST, STAT.HEALTH, STAT.HEAT, STAT.MONEY]) receive(frame(1 << stat, 0, 0));
  receive(frame(0, 0, 0)); receive({ ...frame(5, 0, 0), op: -1 });
  receive({ ...frame(5, 0, 0), v: null }); receive(null);
  receive(frame(1 << STAT.HUNGER, Number.NaN, 100));
  receive(frame(1 << STAT.STAMINA, 100, Infinity));
  for (const state of [null, undefined, {}, { bungNo: 0 }, { suc: 0 },
    { bungNo: '0', suc: 0 }, { bungNo: 0, suc: '0' }, { bungNo: Number.NaN, suc: 0 },
    { bungNo: Infinity, suc: 0 }, { bungNo: 0, suc: -Infinity }]) hud.update(state);
  assert.deepEqual(readings(hud), ['10', '70']);
  assert.deepEqual(needsEffects(), HUNGRY); assert.deepEqual(env.events, events);
  receive(frame(1 << STAT.STAMINA, 100, 15));
  assert.deepEqual(readings(hud), ['10', '15'], 'invalid frames must not corrupt the preserved field');
  assert.deepEqual(needsEffects(), LOW);
});

test('NX64: thresholds, clamping and hidden viewer preferences retain their semantics', { timeout: 2000 }, t => {
  const env = rig(t), hud = env.mount({ viewerId: 'hidden-a' });
  const cases = [
    [30, 30, NEUTRAL, ['30', '30'], ['false', 'false']],
    [29.5, 30, HUNGRY, ['30', '30'], ['true', 'false']],
    [30, 29.5, TIRED, ['30', '30'], ['false', 'true']],
    [29, 29, LOW, ['29', '29'], ['true', 'true']],
    [0, 29, EMPTY, ['0', '29'], ['true', 'true']],
    [.1, 30, HUNGRY, ['0', '30'], ['true', 'false']],
    [-10, 200, EMPTY_HUNGER, ['0', '100'], ['true', 'false']],
    [200, -10, TIRED, ['100', '0'], ['false', 'true']],
    [100, 100, NEUTRAL, ['100', '100'], ['false', 'false']],
  ];
  let previous = NEUTRAL, count = env.events.length;
  for (const [bungNo, suc, expected, now, low] of cases) {
    hud.update({ bungNo, suc });
    if (JSON.stringify(expected) !== JSON.stringify(previous)) count++;
    assert.deepEqual(needsEffects(), expected); assert.equal(env.events.length, count);
    assert.deepEqual(readings(hud), now); assert.deepEqual(rings(hud).map(ring => ring.parent.dataset.low), low);
    assert.ok(rings(hud).every(ring => ring.attributes['aria-valuemin'] === '0' && ring.attributes['aria-valuemax'] === '100'));
    previous = expected;
  }
  const beforeHide = env.events.slice(); toggle(hud).click();
  assert.equal(hud.element.children[0].hidden, true);
  assert.equal(env.backing.get('hp.v2.needs.hidden:hidden-a'), 'hidden');
  assert.equal(toggle(hud).attributes['aria-pressed'], 'true');
  assert.deepEqual(env.events, beforeHide);
  hud.update({ bungNo: 10, suc: 10 });
  assert.deepEqual(needsEffects(), LOW, 'hidden presentation does not suppress effects');
  hud.dispose();
  const restored = env.mount({ viewerId: 'hidden-a' });
  assert.equal(restored.element.children[0].hidden, true);
  restored.setHidden(false);
  assert.equal(env.backing.get('hp.v2.needs.hidden:hidden-a'), 'visible');
  const other = env.mount({ viewerId: 'hidden-b', language: 'en' });
  assert.equal(other.element.children[0].hidden, false);
  assert.deepEqual(rings(other).map(ring => ring.attributes['aria-label']), ['Fullness', 'Energy']);
});

test('NX64: active solo refresh uses the real adapter and disposed refresh never reads it', { timeout: 2000 }, t => {
  const env = rig(t); let at = 1_000_000, reads = 0;
  const solo = createSoloNeeds({ store: createMemorySoloStore(), tables, now: () => at,
    context: () => ({ online: true, jobIdleMs: 0 }) });
  const hud = env.mount({ solo: { state() { reads++; return solo.state(); } } });
  assert.equal(reads, 1); assert.deepEqual(readings(hud), ['100', '100']);
  at += tables.needs.hungerGameDays * GAME_DAY_S * 1000; hud.refresh();
  assert.deepEqual(readings(hud), ['0', '100']); assert.deepEqual(needsEffects(), EMPTY_HUNGER);
  const events = env.events.slice(); hud.refresh();
  assert.equal(reads, 3); assert.deepEqual(env.events, events);
  hud.dispose(); hud.refresh(); hud.update({ bungNo: 100, suc: 100 });
  assert.equal(reads, 3); assert.deepEqual(readings(hud), ['0', '100']);
  assert.deepEqual(needsEffects(), NEUTRAL); assert.deepEqual(env.events, events);
});
