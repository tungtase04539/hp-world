import test from 'node:test';
import assert from 'node:assert/strict';
import { createNeeds, evaluateServerNeeds } from '../../server/src/game/needs.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { initialNeeds, NEEDS_POLICY } from '../../js/shared/v2/needs/daily_costs.js';
import { evaluateNeeds, drinkTea, refreshBuff, lazyValue } from '../../js/shared/v2/needs.js';
import { GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { MODE, MODE_VMAX } from '../../js/shared/constants.js';
import { seededRandom, createMemorySoloStore } from './harness.mjs';
import { tables, memoryPersistence } from './fixtures/g10_memory.mjs';
const close = (actual, expected) => {
  assert.ok(Math.abs(actual.bungNo - expected.hunger) < 1e-9, `${actual.bungNo} != ${expected.hunger}`);
  assert.ok(Math.abs(actual.suc - expected.energy) < 1e-9, `${actual.suc} != ${expected.energy}`);
};
const contextFor = (mode, at) => mode === 'offline' ? null : ({ online: true, lastActiveMs: at,
  jobIdleMs: mode === 'idle' ? NEEDS_POLICY.idleAfterMs : 0, bench: mode === 'bench',
  vehicle: MODE.WALK, speed: mode === 'running' ? MODE_VMAX[MODE.WALK] + 1 : 0 });

test('G10: 2,000 seeded mode/effect sequences match server, solo and G0 within 1e-9', async () => {
  const random = seededRandom(101005), modes = ['active', 'idle', 'running', 'bench', 'heavy', 'sleep', 'offline'];
  for (let seq = 0; seq < 2000; seq++) {
    let at = 1000000, ctx = contextFor('active', at);
    const persistence = memoryPersistence(), store = createMemorySoloStore();
    let expected = { hunger: random() * tables.needs.max, energy: random() * tables.needs.max };
    const seed = { ...initialNeeds(tables.needs, at), ...expected, mode: 'active' };
    persistence.db.data.needs.set('a', seed); store.set('v2needs:solo:state', seed);
    const server = createNeeds({ ...persistence, tables, now: () => at, context: () => ctx });
    const solo = createSoloNeeds({ store, tables, now: () => at, context: () => ctx });
    server.observe('a', ctx, at);
    let buffUntil = 0;
    for (let step = 0; step < 8; step++) {
      const mode = modes[Math.floor(random() * modes.length)]; ctx = contextFor(mode, at);
      await server.heavyTask('a', false, `off:${step}`); solo.heavyTask(false, `off:${step}`);
      await server.state('a'); solo.state();
      if (mode === 'heavy') { await server.heavyTask('a', true, `heavy:${step}`); solo.heavyTask(true, `heavy:${step}`); }
      if (mode === 'sleep') { await persistence.db.tx(q => server.sleep(q, 'a', `sleep:${step}`)); solo.sleep(`sleep:${step}`); }
      const dt = 1 + Math.floor(random() * 120000), start = at; at += dt;
      const g0 = evaluateNeeds(tables.needs, expected, { seconds: dt / 1000, mode: mode === 'offline' ? 'active' : mode, online: mode !== 'offline' });
      const evaluated = evaluateServerNeeds(tables.needs, { ...seed, ...expected, at: start, mode,
        taskHeavy: mode === 'heavy', sleepSince: mode === 'sleep' ? start : null }, [{ at: start, mode, lastActiveMs: start }], at);
      assert.ok(Math.abs(evaluated.hunger - g0.hunger) < 1e-9);
      expected = g0;
      const online = await server.state('a');
      try { close(online, expected); close(solo.state(), expected); }
      catch (error) { throw new Error(error.message + JSON.stringify({ seq, step, mode, start, at, ctx, saved: persistence.db.data.needs.get('a') })); }
      if (random() < .4) {
        const tasty = random() < .5, food = tasty ? 'banh_mi_que' : 'tea';
        const effect = { kind: tasty ? 'food' : 'drink', id: food, tasty, key: `eat:${step}` };
        if (tasty) { expected = { ...expected, hunger: lazyValue(expected.hunger, tables.foods.rows.find(r => r.id === food).satiety.highQuality, 1) }; buffUntil = refreshBuff({}, at).refreshedUntil; }
        else expected = drinkTea(tables.needs, expected);
        await persistence.db.tx(q => server.consumeTx(q, 'a', effect)); solo.consume(effect);
        await persistence.db.tx(q => server.consumeTx(q, 'a', effect)); solo.consume(effect);
        close(await server.state('a'), expected); close(solo.state(), expected);
      }
      assert.equal((await server.state('a')).buffUntil, buffUntil);
      assert.equal(await server.qualityMul('a'), at < buffUntil ? tables.needs.buff.qualityMul : 1);
      assert.equal(solo.qualityMul(), await server.qualityMul('a'));
      assert.ok(expected.hunger >= 0 && expected.hunger <= tables.needs.max && expected.energy >= 0 && expected.energy <= tables.needs.max);
    }
    server.stop();
  }
});

test('G10: active/idle duration, sleep, tea once, refresh and ten offline hours', async () => {
  const p = memoryPersistence(); let at = 1000000, ctx = contextFor('active', at);
  const service = createNeeds({ ...p, tables, now: () => at, context: () => ctx });
  await service.state('a'); at += tables.needs.hungerGameDays * GAME_DAY_S * 1000;
  assert.equal((await service.state('a')).bungNo, 0);
  p.db.data.needs.get('a').energy = 0;
  await p.db.tx(q => service.sleep(q, 'a', 'sleep'));
  at += tables.needs.sleepFullSeconds * 1000;
  assert.equal((await service.state('a')).suc, tables.needs.max);
  ctx = null; await service.state('a'); const frozen = await service.state('a'); at += 10 * 3600000;
  assert.deepEqual(await service.state('a'), frozen);
  const base = { hunger: tables.needs.max, energy: 0 };
  const active = evaluateNeeds(tables.needs, base, { seconds: GAME_DAY_S });
  const idle = evaluateNeeds(tables.needs, base, { seconds: GAME_DAY_S, mode: 'idle' });
  assert.ok(Math.abs((tables.needs.max - idle.hunger) / (tables.needs.max - active.hunger) - tables.needs.idleHungerMul) < 1e-9);
  const tea = { kind: 'drink', id: 'tea', key: 'tea' };
  p.db.data.needs.get('a').energy = 0;
  await p.db.tx(q => service.consumeTx(q, 'a', tea)); await p.db.tx(q => service.consumeTx(q, 'a', tea));
  assert.equal((await service.state('a')).suc, tables.needs.teaEnergy);
  const meal = { kind: 'food', id: 'banh_da_cua', tasty: true, key: 'meal' };
  await p.db.tx(q => service.consumeTx(q, 'a', meal)); at += 1000;
  await p.db.tx(q => service.consumeTx(q, 'a', { ...meal, key: 'meal2' }));
  assert.equal((await service.state('a')).buffUntil, refreshBuff({}, at).refreshedUntil);
  at += GAME_DAY_S * 1000 / 24;
  assert.equal(await service.qualityMul('a'), 1);
});

test('G10: lazy writes, RAM sampling, rollback, restart and closed solo page freeze', async () => {
  const p = memoryPersistence(); let at = 100000, ctx = contextFor('active', at);
  const opts = { ...p, tables, now: () => at, context: () => ctx };
  const service = createNeeds(opts); await service.state('a'); const writes = p.db.writes;
  at += NEEDS_POLICY.writeAfterMs; await service.state('a'); assert.equal(p.db.writes, writes);
  at++; await service.state('a'); assert.equal(p.db.writes, writes + 1);
  const before = await service.state('a');
  await assert.rejects(p.db.tx(async q => { await service.consumeTx(q, 'a', { kind: 'food', id: 'banh_da_cua', key: 'rollback' }); throw new Error('rollback'); }), /rollback/);
  assert.deepEqual(await service.state('a'), before);
  const snapshot = structuredClone(p.db.data);
  ctx = contextFor('bench', at); service.observe('a', ctx); assert.deepEqual(p.db.data, snapshot);
  at += 36000000; const restarted = createNeeds(opts);
  close(await restarted.state('a'), p.db.data.needs.get('a'));
  const store = createMemorySoloStore(); let solo = createSoloNeeds({ store, tables, now: () => at });
  at += 12345; const closed = solo.close(); at += 36000000;
  solo = createSoloNeeds({ store, tables, now: () => at }); assert.deepEqual(solo.state(), closed);
});

test('G10: RAM samples preserve every mode segment; disconnected gap and restart cancel internal modes', async () => {
  const p = memoryPersistence(); let at = 1000000, ctx = contextFor('active', at);
  const service = createNeeds({ ...p, tables, now: () => at, context: () => ctx });
  await service.state('a');
  let expected = { hunger: tables.needs.max, energy: tables.needs.max };
  const segments = [['active', 7000], ['running', 19000], ['bench', 11000], ['idle', 17000], ['active', 3000]];
  for (const [mode, elapsed] of segments) {
    ctx = contextFor(mode, at); service.observe('a', ctx, at);
    at += elapsed;
    expected = evaluateNeeds(tables.needs, expected, { mode, seconds: elapsed / 1000 });
  }
  close(await service.state('a'), expected);
  const lastSeen = at; at += 36000000; ctx = null;
  service.observe('a', ctx, at); close(await service.state('a'), expected);
  ctx = contextFor('active', at); await service.state('a');
  await service.heavyTask('a', true, 'new-task');
  at += 36000000;
  const restarted = createNeeds({ ...p, tables, now: () => at, context: () => ctx });
  const result = await restarted.state('a'); close(result, expected);
  assert.equal(p.db.data.needs.get('a').taskHeavy, false);
  assert.equal(p.db.data.needs.get('a').sleepSince, null);
  assert.ok(at > lastSeen);
});

test('G10: a slow earlier read cannot rewind a later committed effect', async () => {
  const p = memoryPersistence(); let at = 1000000;
  const opts = { ...p, tables, now: () => at, context: () => ({ jobIdleMs: 0 }) };
  const initial = createNeeds(opts); await initial.state('a');
  let release, entered;
  const ready = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const earlier = createNeeds({ ...opts, context: async () => { entered(); await gate; return { jobIdleMs: 0 }; } });
  const pending = earlier.state('a', at); await ready;
  at += 2000; await initial.heavyTask('a', true, 'later');
  release(); const result = await pending;
  assert.equal(result.bungNo, (await initial.state('a')).bungNo);
  assert.equal(p.db.data.needs.get('a').at, at);
});

test('G10: walking/vehicle activity ends sleep; driving never drains running energy', async () => {
  const p = memoryPersistence(); let at = 1000000, ctx = contextFor('active', at);
  const service = createNeeds({ ...p, tables, now: () => at, context: () => ctx });
  await service.state('a'); p.db.data.needs.get('a').energy = 0;
  await p.db.tx(q => service.sleep(q, 'a', 'sleep'));
  at += tables.needs.sleepFullSeconds * 500;
  const half = await service.state('a'); assert.equal(half.suc, tables.needs.max / 2);
  ctx = { online: true, lastActiveMs: at + 1, jobIdleMs: 0, vehicle: MODE.MOTO, speed: MODE_VMAX[MODE.MOTO] };
  at++; service.observe('a', ctx, at); const awake = await service.state('a');
  at += 60000; assert.equal((await service.state('a')).suc, awake.suc);
});
