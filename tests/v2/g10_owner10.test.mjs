import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNeeds } from '../../server/src/game/needs.js';
import { createDailyCosts } from '../../server/src/game/v2/daily_costs.js';
import { createSoloNeeds } from '../../js/v2/solo/needs.js';
import { initialNeeds, dailyCostItems } from '../../js/shared/v2/needs/daily_costs.js';
import { effects } from '../../js/shared/v2/needs.js';
import { shiftPay, jobXp, clampQuality } from '../../js/shared/v2/econ.js';
import { GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { createMemorySoloStore } from './harness.mjs';
import { tables, memoryPersistence } from './fixtures/g10_memory.mjs';

test('G10 owner #10: 25 boundary pairs have only movement effects, same pay/XP and positive-only quality', async () => {
  const args = { rank: 'tho', seconds: 300, quality: 1, dailyCap: 1500000 };
  const pay = shiftPay(tables.economy, args), xp = jobXp(tables.economy, { minutes: 5 });
  for (const hunger of [0, 1, 29, 30, 100]) for (const energy of [0, 1, 29, 30, 100]) {
    const e = effects({ hunger, energy });
    assert.deepEqual(Object.keys(e).sort(), ['canRun', 'heavyTaskMul', 'moveMul']);
    assert.equal(e.canRun, hunger > 0); assert.equal(e.moveMul, hunger < 30 ? .9 : 1); assert.equal(e.heavyTaskMul, energy < 30 ? .9 : 1);
    assert.equal(shiftPay(tables.economy, { ...args, hunger, energy }), pay);
    assert.equal(jobXp(tables.economy, { minutes: 5, hunger, energy }), xp);
    const p = memoryPersistence(), at = 1000000;
    p.db.data.needs.set('a', { ...initialNeeds(tables.needs, at), hunger, energy });
    const needs = createNeeds({ ...p, tables, now: () => at });
    assert.deepEqual(Object.keys(needs).filter(k => /quality|pay|xp|wallet|inventory|kick|disconnect/i.test(k)), ['qualityMul']);
    const state = await needs.state('a'); assert.deepEqual(Object.keys(state).sort(), ['buffUntil', 'bungNo', 'effects', 'suc']);
    assert.equal(await needs.qualityMul('a'), 1);
    await p.db.tx(q => needs.consumeTx(q, 'a', { kind: 'food', id: 'banh_da_cua', tasty: true, key: 'buff' }));
    const mul = await needs.qualityMul('a'); assert.equal(mul, tables.needs.buff.qualityMul); assert.ok(mul >= 1);
    assert.equal(clampQuality(tables.economy, tables.economy.quality.max * mul), tables.economy.quality.max);
  }
});

test('G10 owner #10: 48 game hours at zero cannot debit, remove items or alter/disconnect a session', async () => {
  const p = memoryPersistence(); let at = Date.parse('2026-11-05T03:00:00Z');
  p.db.data.needs.set('a', { ...initialNeeds(tables.needs, at), hunger: 0, energy: 0 });
  p.db.data.balances.set('a', 42000); p.db.data.inventory = [{ item: 'coat', quantity: 1 }];
  const session = { age: '16-17', online: true, vehicle: 4, speed: 20, jobIdleMs: 0 };
  const original = structuredClone(session), inventory = structuredClone(p.db.data.inventory);
  const costs = createDailyCosts({ ...p, storage: p.costStorage, tables, now: () => at, playtime: { usedTodayS: () => 600 } });
  const needs = createNeeds({ ...p, tables, now: () => at, context: () => session, dailyCosts: costs });
  await needs.state('a'); at += 2 * GAME_DAY_S * 1000;
  const value = await needs.state('a'); assert.equal(value.bungNo, 0); assert.equal(value.suc, 0); assert.equal(value.effects.canRun, false);
  assert.equal(p.db.data.debits.size, 0); assert.equal(p.db.data.balances.get('a'), 42000);
  assert.deepEqual(p.db.data.inventory, inventory); assert.deepEqual(session, original);
  const source = fs.readFileSync(new URL('../../server/src/game/needs.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /wallet_ledger|economy_items|UPDATE\s+(?:accounts|characters)|\.(?:kick|disconnect|debit|shiftPay|jobXp)\s*\(/);
});

test('G10 owner #10: allowed age bands have identical server/solo needs and costs', async () => {
  const results = [];
  for (const age of ['16-17', '18+']) {
    const p = memoryPersistence(), store = createMemorySoloStore(); let at = 1000000;
    const ctx = { age, online: true, jobIdleMs: 0, vehicle: 0, speed: 7 };
    const needs = createNeeds({ ...p, tables, now: () => at, context: () => ctx });
    const solo = createSoloNeeds({ store, tables, now: () => at, context: () => ctx });
    await needs.state('a'); at += 600000;
    const online = await needs.state('a'); assert.deepEqual(online, solo.state());
    results.push({ online, cost: dailyCostItems(tables, [{ kind: 'home', ref: 'a:home', id: 'apartment', hold: 'buy' }], { minutes: 10, playedDays: 4, age }) });
  }
  assert.deepEqual(results[0], results[1]);
});

test('G10 no copied balance constants: source scan plus cloned-rate mutation through both adapters', async () => {
  const files = ['server/src/game/needs.js', 'server/src/game/v2/daily_costs.js', 'server/src/api/needs.js',
    'js/shared/v2/needs/daily_costs.js', 'js/v2/solo/needs.js', 'js/v2/needs_hud.js'];
  const values = new Set();
  const collect = value => { if (typeof value === 'number') values.add(value); else if (value && typeof value === 'object') Object.values(value).forEach(collect); };
  [tables.needs, tables.houses, tables.shops].forEach(collect);
  // 0/1/2 are arithmetic/index primitives; seconds/minutes and HTTP/limiter
  // configuration are dimensional/infrastructure constants, not game balance.
  for (const name of files) {
    let code = fs.readFileSync(new URL('../../' + name, import.meta.url), 'utf8');
    code = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
      .replace(/(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, '')
      .replace(/export const NEEDS_POLICY =[^;]+;/, '').replace(/export const (?:MINUTE_S|SECOND_MS) =[^;]+;/g, '')
      .replace(/const limiter = createKeyedLimiter\([^;]+;/, '')
      .replace(/const JOB_ACTIVITY_WINDOW_MS =[^;]+;/, '')
      .replace(/\b(?:400|401|403|409|429|503)\b/g, ''); // HTTP status codes.
    for (const match of code.matchAll(/(?<![\w$])(?:\d[\d_]*(?:\.\d+)?|\.\d+)(?![\w$])/g)) {
      const number = Number(match[0].replaceAll('_', ''));
      assert.ok(!values.has(number) || [0, 1, 2].includes(number), `${name} copies table literal ${number}`);
    }
  }
  const mutation = structuredClone(tables); mutation.needs.energyPerMinute.running *= 2;
  const results = [];
  for (const t of [tables, mutation]) {
    const p = memoryPersistence(), store = createMemorySoloStore(); let at = 1000000;
    const ctx = { vehicle: 0, speed: 7, jobIdleMs: 0 };
    const service = createNeeds({ ...p, tables: t, now: () => at, context: () => ctx });
    const solo = createSoloNeeds({ store, tables: t, now: () => at, context: () => ctx });
    await service.state('a'); at += 60000;
    const state = await service.state('a'); assert.deepEqual(state, solo.state()); results.push(state);
  }
  assert.equal(tables.needs.max - results[1].suc, 2 * (tables.needs.max - results[0].suc));
});
