await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const { loadSimTables } = await import('../../tools/economy_sim_v2.mjs');
const { runGroupScenarios } = await import('../../tools/v2/b1pre_sim.mjs');
const { groupMoneyBonus, shiftPay, jobXp } = await import('../../js/shared/v2/econ.js');
const { validateRuleTable } = await import('../../js/shared/v2/index.js');
const { jobWage } = await import('../../js/shared/jobs3.js');
const tables = loadSimTables(), economy = tables.economy;
const bonuses = [0, 0, .08, .10, .12, .12, .12];
const members = n => Array.from({ length: n }, (_, i) => ({
  accountId: `player.${i}`, deviceId: `device.${i}`, verified: true, npc: false
}));
const historical = JSON.parse(fs.readFileSync(new URL('../../docs/v2/b1pre_sim.json', import.meta.url), 'utf8'));

test('ECONGRP1 owner Q8(B): exact money table remains schema-valid', () => {
  assert.deepEqual(economy.groupMoney, [0, 0, .08, .10, .12]);
  assert.equal(validateRuleTable('economy', economy), true);
});

for (let n = 1; n <= 6; n++) test(`ECONGRP1 ${n} real players: money and NPC fill preserve min(4,n) mapping`, () => {
  const real = members(n), before = structuredClone(real);
  const filled = [...real, ...members(8).map(m => ({
    ...m, accountId: `npc.${m.accountId}`, deviceId: `npc.${m.deviceId}`, npc: true
  }))];
  for (const m of real) {
    assert.equal(groupMoneyBonus(economy, real, m.accountId), bonuses[n]);
    assert.equal(groupMoneyBonus(economy, filled, m.accountId), bonuses[n], 'NPCs never increase the group');
  }
  assert.equal(groupMoneyBonus(economy, filled, 'npc.player.0'), 0, 'NPC self never receives a bonus');
  for (const [rank, rate] of Object.entries(economy.rates)) for (const seconds of [60, 240, 3600]) {
    const args = { rank, seconds, quality: 1, dailyCap: 3500000, groupRealPlayers: n };
    assert.equal(shiftPay(economy, args), Math.floor(rate * seconds / 3600 * (1 + bonuses[n])));
    assert.equal(shiftPay(economy, { ...args, quality: 1.25, modifiers: [.1, .15, .25] }),
      Math.floor(rate * seconds / 3600 * 1.25 * 1.35 * (1 + bonuses[n])), 'group money stays outside modifier cap');
  }
  assert.deepEqual(real, before, 'member evidence is immutable');
});

test('ECONGRP1 duplicate accounts/devices, unverified players and missing devices do not inflate money', () => {
  const real = members(4);
  real[1].deviceId = real[0].deviceId;
  assert.equal(groupMoneyBonus(economy, real, real[0].accountId), .10);
  real[2].npc = true;
  real[3].verified = false;
  assert.equal(groupMoneyBonus(economy, real, real[0].accountId), 0);
  const pair = members(2);
  const evidence = [...pair, { ...pair[0] }, { ...members(3)[2], deviceId: '' },
    { accountId: 'unverified', deviceId: 'extra', verified: false }];
  assert.equal(groupMoneyBonus(economy, evidence, pair[0].accountId), .08);
  for (const accountId of ['missing', 'unverified', 'player.2']) assert.equal(groupMoneyBonus(economy, evidence, accountId), 0);
});

test('ECONGRP1 all economy fields except groupMoney, solo wages and XP retain the B1PRE baseline', () => {
  const original = structuredClone(economy);
  original.groupMoney = [0, 0, .1, .15, .2];
  assert.equal(createHash('sha256').update(JSON.stringify(original, null, 2) + '\n').digest('hex'),
    'd4f3c8c9ce69bf292e46f18a461e8c18c77c33375c574d9be92f5ab3757bab4a');
  for (const [rank, rate] of Object.entries(economy.rates)) {
    for (const minutesWorked of [0, 149.999, 150, 239.999, 240, 300]) {
      for (const earnedToday of [0, 1499999, 1500000, 3500000]) for (const afkMs of [0, 299999, 300000]) {
        assert.equal(shiftPay(economy, { rank, seconds: 3600, quality: 1, groupRealPlayers: 1,
          minutesWorkedToday: minutesWorked, earnedToday, dailyCap: 1500000, afkMs }),
        jobWage({ base: rate, minutesWorked, earnedToday, dailyCap: 1500000, afkMs }));
      }
    }
  }
  for (const u18Minute of [null, 0, 29, 30]) for (const originBonus of [false, true]) {
    const args = { minutes: 2, quality: 1, u18Minute, originBonus };
    assert.equal(jobXp(economy, args), jobXp(original, args));
  }
});

test('ECONGRP1 B1PRE clone measurement: gate c passes every group, profile and ladder; solo is unchanged', () => {
  const before = structuredClone(tables), scenarios = runGroupScenarios(tables, { seed: 20261105 });
  assert.deepEqual(tables, before);
  assert.deepEqual(scenarios.map(s => s.n), [1, 2, 3, 4, 5]);
  assert.deepEqual(JSON.parse(JSON.stringify(scenarios[0].result)), historical.groupScenarios[0].result);
  for (const scenario of scenarios) {
    assert.equal(scenario.moneyBonus, bonuses[scenario.n]);
    assert.equal(scenario.result.gates.find(g => g.id === 'c').status, 'PASS', `gate c, n=${scenario.n}`);
    for (const [profile, result] of Object.entries(scenario.result.results)) for (const ladder of ['front', 'queued']) {
      const ratio = result[ladder].livingRatio;
      assert.ok(ratio >= .15 && ratio <= .25, `n=${scenario.n} ${profile}/${ladder}: ${ratio}`);
    }
    for (const id of ['b', 'd']) assert.equal(scenario.result.gates.find(g => g.id === id).status, 'PASS');
    assert.ok(scenario.cloneChecks.every(c => c.clonePay === c.directPay));
  }
  // Q8(B)'s exact table also changes pairs: the existing mapping uses slot 2.
  assert.equal(historical.groupScenarios[1].moneyBonus, .10);
  assert.equal(scenarios[1].moneyBonus, .08);
  assert.ok(scenarios[1].result.results.cham.front.totals.active < historical.groupScenarios[1].result.results.cham.front.totals.active);
});
