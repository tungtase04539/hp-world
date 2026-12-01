import test from 'node:test';
import assert from 'node:assert/strict';
import { planMixedSettlement, planShipSettlement, SHIP_ROLE_JOBS } from '../../js/shared/v2/jobs/port/ship_settle.js';
import { settle } from '../../js/shared/v2/jobs/host.js';
import { jobRankState } from '../../js/shared/v2/jobs/rank.js';
import { groupMoneyBonus } from '../../js/shared/v2/econ.js';
import { loadTables } from './harness.mjs';
const tables = loadTables();
const makeMember = (role, index, extra = {}) => ({ role, accountId: `person_${index}`, deviceId: `known_${index}`, npc: false, verified: true,
  evaluation: { valid: true, quality: index % 2 ? 1.25 : .8, verifiedMinutes: 6 }, xp: role === 'lai_cau' ? 800 : role === 'xe_tai' ? 3500 : [0, 500, 2500, 7000][index % 4],
  hasVenue: false, afkMs: 0, earnedToday: 0, minutesWorkedToday: 0, accountAgeMs: 7 * 86400000, playedMinutesToday: 0, isMinor: false, ...extra });

test('G3f mixed planner calls real G2 for 1–4 members, own ranks, two stevedores and only truck XP', () => {
  const roles = Object.keys(SHIP_ROLE_JOBS);
  for (let n = 1; n <= 4; n++) {
    const members = roles.map((r, i) => makeMember(r, i, i >= n ? { npc: true } : {}));
    const plan = planShipSettlement({ members, tables });
    assert.equal(plan.valid, true); assert.ok(Object.isFrozen(plan.members[0]));
    for (let i = 0; i < roles.length; i++) {
      const m = members[i], p = plan.members[i], jobId = SHIP_ROLE_JOBS[m.role];
      assert.equal(p.jobId, jobId);
      if (m.npc) { assert.equal(p.money, 0); assert.equal(p.jobXp, 0); continue; }
      const rank = jobRankState(tables, { jobId, xp: m.xp }).rank;
      const expected = settle(tables, { evaluation: { ...m.evaluation, quality: plan.quality }, rank, jobId, modifiers: [], groupRealPlayers: n,
        minutesWorkedToday: m.minutesWorkedToday, earnedToday: m.earnedToday, accountAgeMs: m.accountAgeMs,
        afkMs: m.afkMs, playedMinutesToday: m.playedMinutesToday, isMinor: m.isMinor });
      assert.equal(p.rank, rank); assert.equal(p.money, expected.money); assert.equal(p.jobXp, expected.jobXp);
      assert.equal(p.groupRealPlayers, n); assert.equal('fuel' in p, false);
    }
  }
});

test('G3f G0 per-member device bonus: unknown, duplicate, invalid, AFK, withdrawn and solo', () => {
  for (const devices of [['a', 'b', 'c', 'd'], ['a', 'a', 'b', null], ['', null, undefined, 'a'], ['a', 'a', 'a', 'a']]) {
    const members = Object.keys(SHIP_ROLE_JOBS).map((role, i) => makeMember(role, i, { deviceId: devices[i] }));
    const plan = planShipSettlement({ tables, members });
    const evidence = members.map(m => ({ ...m, verified: true }));
    for (const p of plan.members) {
      assert.equal(p.groupBonus, groupMoneyBonus(tables.economy, evidence, p.accountId));
      assert.equal(tables.economy.groupMoney[Math.min(4, p.groupRealPlayers)], p.groupBonus);
    }
  }
  for (const extra of [{ npc: true }, { verified: false }, { evaluation: { valid: false, quality: 1, verifiedMinutes: 6 } }, { afk: true }, { withdrawn: true }, { afkMs: tables.economy.afkMs }]) {
    const p = planShipSettlement({ tables, members: [makeMember('ra_hieu', 0, extra)] });
    assert.equal(p.valid, false); assert.ok(Number.isFinite(p.quality)); assert.equal(p.money, 0); assert.equal(p.jobXp, 0);
  }
  const empty = planMixedSettlement({ tables, roleJobs: { guide: 'huong_dan' }, members: [] });
  assert.equal(empty.valid, false); assert.ok(Number.isFinite(empty.quality)); assert.equal(empty.money, 0);
});

test('G3f generic G6g roleJobs are caller supplied; exact account fields preserve G0 caps and minor XP only', () => {
  const job = tables.jobs.rows.find(row => row.group === 'service')?.id ?? 'boc_xep';
  const a = makeMember('guide', 1), adult = planMixedSettlement({ tables, roleJobs: { guide: job }, members: [a] });
  const minor = planMixedSettlement({ tables, roleJobs: { guide: job }, members: [{ ...a, isMinor: true }] });
  assert.equal(adult.members[0].jobId, job); assert.equal(adult.money, minor.money); assert.ok(minor.jobXp > adult.jobXp);
  const capped = planMixedSettlement({ tables, roleJobs: { guide: job }, members: [{ ...a, earnedToday: 10000000 }] });
  const expectedCap = settle(tables, { evaluation: { ...a.evaluation, quality: capped.quality },
    rank: adult.members[0].rank, jobId: job, groupRealPlayers: 1, earnedToday: 10000000,
    accountAgeMs: a.accountAgeMs, minutesWorkedToday: 0, afkMs: 0, playedMinutesToday: 0, isMinor: false });
  assert.equal(capped.money, expectedCap.money); assert.equal(capped.jobXp, adult.jobXp);
  const aliases = { ...a, accountAge: a.accountAgeMs, u18: true }; delete aliases.accountAgeMs;
  assert.equal(planMixedSettlement({ tables, roleJobs: { guide: job }, members: [aliases] }).valid, false);
  assert.equal(planMixedSettlement({ tables, members: [a] }).code, 'invalid_settlement');
});
