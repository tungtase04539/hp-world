import test from 'node:test';
import assert from 'node:assert/strict';
import * as needsMath from '../../js/shared/v2/needs.js';
import { validateRuleTable } from '../../js/shared/v2/index.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameHourFloat } from '../../js/shared/v2/clock.js';
import { advanceNeeds, consumeNeeds, evaluateObservedNeeds, initialNeeds, needsView } from '../../js/shared/v2/needs/daily_costs.js';
import { createNeeds } from '../../server/src/game/needs.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { createMemorySoloStore } from './harness.mjs';
import { tables, memoryPersistence } from './fixtures/g10_memory.mjs';

const proposal = { rainBenchEnergyMul: .8, sunnyTeaEnergyMul: 1.5,
  sunnyKinds: ['clear'], sunnyHours: [6, 18], status: 'PROPOSAL' };
const table = { ...tables.needs, weather: proposal };
const stats = { hunger: 80, energy: 0 };
const atHour = hour => V2_CLOCK_EPOCH_MS + hour / 24 * GAME_DAY_S * 1000;
const flags = (weather, hour, t = table) => {
  assert.equal(typeof needsMath.needsWeatherFlags, 'function', 'shared weather flags must be exported');
  return needsMath.needsWeatherFlags(t, weather, hour);
};

test('NX216: proposal content and optional strict weather envelope', () => {
  assert.deepEqual(tables.needs.weather, proposal);
  assert.equal(tables.needs.schema.weather, 'object');
  assert.equal(validateRuleTable('needs', tables.needs), true);
  const legacy = structuredClone(tables.needs);
  delete legacy.weather; delete legacy.schema.weather;
  assert.equal(validateRuleTable('needs', legacy), true);
  for (const [key, value] of [
    ['rainBenchEnergyMul', -.01], ['rainBenchEnergyMul', 1.01], ['rainBenchEnergyMul', NaN],
    ['sunnyTeaEnergyMul', .99], ['sunnyTeaEnergyMul', 3.01], ['sunnyTeaEnergyMul', Infinity],
    ['sunnyKinds', ['unknown']], ['sunnyKinds', 'clear'], ['sunnyHours', [6]],
    ['sunnyHours', [6, 18, 24]], ['sunnyHours', [6.5, 18]], ['sunnyHours', [-1, 18]],
    ['sunnyHours', [6, 25]], ['sunnyHours', [18, 6]], ['sunnyHours', [6, 6]], ['status', ''],
  ]) {
    const bad = structuredClone(table); bad.weather[key] = value;
    assert.equal(validateRuleTable('needs', bad).ok, false, `${key}: ${String(value)}`);
  }
  for (const key of Object.keys(proposal)) {
    const bad = structuredClone(table); delete bad.weather[key];
    assert.equal(validateRuleTable('needs', bad).ok, false, `required weather.${key}`);
  }
  const fullDay = structuredClone(table); fullDay.weather.sunnyHours = [0, 24];
  fullDay.weather.sunnyKinds = ['clear', 'cloudy', 'overcast', 'drizzle', 'showers', 'thunderstorm', 'fog', 'cold', 'humid'];
  assert.equal(validateRuleTable('needs', fullDay), true);
  const extra = structuredClone(table); extra.weather.extra = true;
  assert.equal(validateRuleTable('needs', extra).ok, false);
});

test('NX216: only a positive bench energy rate slows by exactly the table rain factor', () => {
  const dry = needsMath.evaluateNeeds(table, stats, { seconds: 60, mode: 'bench' });
  const rain = needsMath.evaluateNeeds(table, stats, { seconds: 60, mode: 'bench', rain: true });
  assert.equal(dry.energy, table.energyPerMinute.bench);
  assert.equal(rain.energy, dry.energy * proposal.rainBenchEnergyMul);
  assert.equal(rain.hunger, dry.hunger);
  for (const mode of ['active', 'idle', 'heavy', 'running', 'sleep']) {
    const input = { hunger: 80, energy: 50 };
    assert.deepEqual(needsMath.evaluateNeeds(table, input, { seconds: 60, mode, rain: true }),
      needsMath.evaluateNeeds(table, input, { seconds: 60, mode }), mode);
  }
  for (const bench of [0, -5]) {
    const changed = { ...table, energyPerMinute: { ...table.energyPerMinute, bench } };
    assert.deepEqual(needsMath.evaluateNeeds(changed, { ...stats, energy: 50 }, { seconds: 60, mode: 'bench', rain: true }),
      needsMath.evaluateNeeds(changed, { ...stats, energy: 50 }, { seconds: 60, mode: 'bench' }));
  }
  assert.deepEqual(needsMath.evaluateNeeds(table, stats, { seconds: 600, mode: 'bench', online: false, rain: true }), stats);
  for (const rain of [null, 0, 1, 'true', {}, []]) {
    assert.equal(needsMath.evaluateNeeds(table, stats, { seconds: 60, mode: 'bench', rain }).code, 'invalid_needs');
  }
});

test('NX216: sunny tea uses table multipliers, clamps, and rejects nonboolean flags', () => {
  assert.equal(needsMath.drinkTea(table, stats, { sunny: true }).energy, table.teaEnergy * proposal.sunnyTeaEnergyMul);
  assert.equal(needsMath.drinkTea(table, stats).energy, table.teaEnergy);
  assert.equal(needsMath.drinkTea(table, { hunger: 80, energy: 99 }, { sunny: true }).energy, table.max);
  const changed = { ...table, teaEnergy: 9, energyPerMinute: { ...table.energyPerMinute, bench: 7 },
    weather: { ...proposal, rainBenchEnergyMul: .4, sunnyTeaEnergyMul: 2.25 } };
  assert.equal(needsMath.drinkTea(changed, stats, { sunny: true }).energy, 9 * 2.25);
  assert.equal(needsMath.evaluateNeeds(changed, stats, { seconds: 60, mode: 'bench', rain: true }).energy, 7 / 60 * .4 * 60);
  for (const sunny of [null, 0, 1, 'true', {}, []]) {
    assert.equal(needsMath.drinkTea(table, stats, { sunny }).code, 'invalid_needs');
    assert.throws(() => consumeNeeds({ ...tables, needs: table }, { ...initialNeeds(table, 0), ...stats },
      { kind: 'drink', id: 'tea', sunny }), /bad_consumable/);
  }
  for (const id of ['tea', 'tra_da']) {
    const before = { ...initialNeeds(table, 0), ...stats };
    const after = consumeNeeds({ ...tables, needs: table }, before, { kind: 'drink', id, sunny: true });
    assert.equal(after.energy, table.teaEnergy * proposal.sunnyTeaEnergyMul);
    assert.deepEqual(Object.keys(after), Object.keys(before));
  }
  const before = { ...initialNeeds(table, 0), ...stats };
  assert.deepEqual(consumeNeeds({ ...tables, needs: table }, before, { kind: 'drink', id: 'milk', sunny: true }), before);
});

test('NX216: flags normalize known weather and use the half-open daylight window', () => {
  assert.equal(needsMath.NEEDS_WEATHER_VERSION, 1);
  for (const [hour, sunny] of [[0, false], [5.99, false], [6, true], [17.99, true], [18, false], [24, false]]) {
    assert.deepEqual(flags({ kind: 'clear' }, hour), { rain: false, sunny });
  }
  assert.deepEqual(flags({ state: 'clear' }, 12), { rain: false, sunny: true });
  for (const kind of ['drizzle', 'showers', 'thunderstorm']) assert.deepEqual(flags({ kind }, 12), { rain: true, sunny: false });
  for (const kind of ['cloudy', 'overcast', 'fog', 'cold', 'humid']) assert.deepEqual(flags({ kind }, 12), { rain: false, sunny: false });
  for (const weather of [null, undefined, {}, [], 'clear', { kind: 'unknown', rain: true }, { rain: true }]) {
    assert.deepEqual(flags(weather, 12), { rain: false, sunny: false });
  }
  for (const hour of [undefined, NaN, Infinity, -Infinity, '12']) {
    assert.deepEqual(flags({ kind: 'showers' }, hour), { rain: false, sunny: false });
  }
  const missing = { ...table }; delete missing.weather;
  assert.deepEqual(flags({ kind: 'showers' }, 12, missing), { rain: false, sunny: false });
  assert.deepEqual(flags({ kind: 'clear' }, 12, missing), { rain: false, sunny: false });
  const custom = { ...table, weather: { ...proposal, sunnyKinds: ['cloudy'], sunnyHours: [8, 10] } };
  assert.deepEqual(flags({ kind: 'cloudy' }, 8, custom), { rain: false, sunny: true });
  assert.deepEqual(flags({ kind: 'clear' }, 8, custom), { rain: false, sunny: false });
  assert.equal(Object.isFrozen(needsMath.needsWeatherFlags), true);
  assert.equal(Object.isFrozen(flags({ kind: 'clear' }, 12)), true);
});

test('NX216: night, cloudy and unknown tea retain base gain; no weather block is bit-for-bit legacy', () => {
  for (const [weather, hour, gain] of [[{ kind: 'clear' }, 12, 22.5], [{ kind: 'clear' }, 0, 15],
    [{ kind: 'cloudy' }, 12, 15], [{ kind: 'unknown' }, 12, 15]]) {
    assert.equal(needsMath.drinkTea(table, stats, flags(weather, hour)).energy, gain);
  }
  const legacy = { ...table }; delete legacy.weather;
  const clamp = n => Math.max(0, Math.min(100, n));
  for (const mode of ['active', 'idle', 'heavy', 'running', 'bench', 'sleep']) for (const online of [true, false]) {
    const input = { hunger: 80, energy: 40 }, seconds = 123.456, dt = online ? seconds : 0;
    const hungerRate = -100 / (legacy.hungerGameDays * GAME_DAY_S) * (mode === 'idle' ? legacy.idleHungerMul : 1);
    const energyRate = mode === 'sleep' ? 100 / legacy.sleepFullSeconds : (legacy.energyPerMinute[mode] || 0) / 60;
    const expected = { hunger: clamp(input.hunger + hungerRate * dt), energy: clamp(input.energy + energyRate * dt) };
    assert.deepEqual(needsMath.evaluateNeeds(legacy, input, { seconds, mode, online, rain: true }), expected);
  }
  assert.deepEqual(needsMath.drinkTea(legacy, stats, { sunny: true }), { hunger: stats.hunger, energy: legacy.teaEnergy });
});

test('NX216: observation intervals use their starting rain, including persisted previous samples', () => {
  const seed = { ...initialNeeds(table, 0), ...stats, mode: 'bench' };
  const observations = [{ at: 0, mode: 'bench', rain: false }, { at: 60_000, mode: 'bench', rain: true },
    { at: 120_000, mode: 'bench', rain: false }];
  const actual = evaluateObservedNeeds(table, seed, observations, 180_000);
  assert.equal(actual.energy, 5 + 4 + 5);
  const dry = evaluateObservedNeeds(table, seed, observations.map(o => ({ ...o, rain: false })), 180_000);
  assert.equal(actual.hunger, dry.hunger);
  assert.deepEqual(Object.keys(actual), Object.keys(seed));
  const saved = evaluateObservedNeeds(table, seed, observations, 90_000);
  assert.equal(saved.energy, 7);
  assert.equal(evaluateObservedNeeds(table, saved, observations.slice(0, 2), 120_000).energy, 9);
  assert.equal(evaluateObservedNeeds(table, saved, observations, 180_000).energy, 14);
  assert.equal(advanceNeeds(table, seed, 60_000, 'bench', true).energy, 4);
  assert.equal(evaluateObservedNeeds(table, seed, [{ at: 0, mode: 'bench' }], 60_000).energy, 5);
  assert.equal(evaluateObservedNeeds(table, seed, [{ at: 30_000, mode: 'bench', rain: true }], 60_000).energy, 2);
  const offline = evaluateObservedNeeds(table, seed, [{ at: 0, mode: 'offline', rain: true }], 600_000);
  assert.equal(offline.energy, stats.energy); assert.equal(offline.hunger, stats.hunger);
});

test('NX216: solo raw weather context equals server flags for the same weather trace and tea', async t => {
  let at = atHour(12), weather = { kind: 'clear' }, online = true;
  const fixedTables = { ...tables, needs: table }, p = memoryPersistence(), store = createMemorySoloStore();
  const seed = { ...initialNeeds(table, at), ...stats, mode: 'bench' };
  p.db.data.needs.set('a', seed); store.set('v2needs:solo:state', seed);
  const ctx = () => ({ online, bench: true, jobIdleMs: 0, weather });
  const server = createNeeds({ ...p, tables: fixedTables, now: () => at,
    context: () => ({ ...ctx(), ...flags(weather, gameHourFloat(at)) }) });
  t.after(() => server.stop());
  const solo = createSoloNeeds({ store, tables: fixedTables, now: () => at, context: ctx });
  assert.deepEqual(await server.state('a'), solo.state());
  let expected = stats;
  for (const [kind, seconds, rain] of [['showers', 30, false], ['clear', 60, true], ['cloudy', 30, false]]) {
    at += seconds * 1000; weather = { kind };
    expected = needsMath.evaluateNeeds(table, expected, { seconds, mode: 'bench', rain });
    const actual = await server.state('a');
    assert.deepEqual(actual, solo.state());
    assert.deepEqual(actual, needsView({ ...seed, ...expected }));
  }
  weather = { kind: 'clear' };
  const tea = { kind: 'drink', id: 'tea', key: 'sunny', sunny: false };
  const consumed = await p.db.tx(q => server.consumeTx(q, 'a', tea));
  assert.deepEqual(consumed, solo.consume(tea));
  assert.equal(consumed.suc, expected.energy + table.teaEnergy * proposal.sunnyTeaEnergyMul);
  assert.deepEqual(await server.state('a'), solo.state());
  assert.deepEqual(Object.keys(p.db.data.needs.get('a')).sort(), Object.keys(seed).sort());
  assert.deepEqual(Object.keys(store.get('v2needs:solo:state')).sort(), Object.keys(seed).sort());
  assert.deepEqual(Object.keys(store.get('v2needs:solo:receipt:sunny').intent).sort(), ['action', 'id', 'kind', 'tasty']);
  online = false;
  await server.state('a'); const frozen = solo.state();
  at += 36_000_000;
  assert.deepEqual(await server.state('a'), frozen); assert.deepEqual(solo.state(), frozen);
  online = true; weather = { kind: 'showers' };
  assert.deepEqual(await server.state('a'), solo.state());
  at += 30_000;
  assert.deepEqual(await server.state('a'), solo.state());
});
