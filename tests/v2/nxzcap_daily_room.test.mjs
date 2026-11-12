import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTables } from './harness.mjs';
import { dailyCap, shiftPay, jobXp } from '../../js/shared/v2/econ.js';
import { JOB_XP_THRESHOLDS } from '../../js/shared/jobs3.js';
import { settle } from '../../js/shared/v2/jobs/host.js';
import { planShipSettlement } from '../../js/shared/v2/jobs/port/ship_settle.js';

// OWNER_DAYCAP_RULE SOFT: the crossing shift is paid in full; later shifts
// keep the existing soft factor. Expected integers are observed G0 outputs.
const tables = loadTables(), cap = dailyCap(tables.economy, 0);
const roles = ['lai_cau', 'ra_hieu', 'chang_buoc', 'xe_tai'];
const pay = (earnedToday, groupRealPlayers = 1, extra = {}) => shiftPay(tables.economy, {
  rank: 'chu', seconds: 360, quality: 1, modifiers: [], groupRealPlayers,
  earnedToday, dailyCap: cap, minutesWorkedToday: 0, afkMs: 0, ...extra
});
const member = (i, earnedToday = 0, extra = {}) => ({
  accountId: `nxzcap:${i}`, deviceId: `nxzcap-device:${i}`, role: roles[i],
  xp: JOB_XP_THRESHOLDS[9], hasVenue: true, verified: true,
  evaluation: { valid: true, quality: 1, verifiedMinutes: 6, flags: [] },
  earnedToday, minutesWorkedToday: 0, accountAgeMs: 0, playedMinutesToday: 0,
  afkMs: 0, isMinor: false, ...extra
});
const hostArgs = earnedToday => ({ evaluation: member(0).evaluation, rank: 'chu', jobId: 'lai_cau',
  accountAgeMs: 0, earnedToday, afkMs: 0, modifiers: [], groupRealPlayers: 1 });

test('NXZCAP SOFT keeps the exact crossing and post-cap G0 integers for solo and 2/3/4 crews', t => {
  assert.equal(cap, 1500000);
  const measured = [];
  for (const [count, full, soft] of [[1,38000,19000], [2,41800,20900], [3,43700,21850], [4,45600,22800]]) {
    assert.equal(pay(0, count), full);
    assert.ok(full > 10, 'NXZb shape: the shift is much larger than the remaining room');
    for (const [earnedToday, money] of [[cap - 10, full], [cap, soft], [cap + 1, soft]]) {
      assert.equal(pay(earnedToday, count), money);
      const plan = planShipSettlement({ tables, members: Array.from({ length: count }, (_, i) => member(i, i ? 0 : earnedToday)) });
      assert.equal(plan.valid, true);
      const result = plan.members[0];
      assert.equal(result.rank, 'chu'); assert.equal(result.valid, true);
      assert.equal(result.groupRealPlayers, count);
      assert.equal(result.money, money);
      assert.equal(result.money, pay(earnedToday, count), 'planner uses the real G0 payout');
      assert.equal(result.jobXp, jobXp(tables.economy, { minutes: 6, quality: 1 }));
      assert.equal(result.jobXp, 15, 'money history never reduces XP');
      measured.push({ count, earnedToday, money, jobXp: result.jobXp });
    }
    assert.equal(pay(cap - 10 + full, count), soft, 'the next shift uses the existing soft factor');
  }
  t.diagnostic('NXZCAP_MONEY ' + JSON.stringify(measured));
});

test('NXZCAP SOFT records crossing/soft flags after eligibility and exposes integer room only on detail', () => {
  for (const count of [1,2,3,4]) for (const earnedToday of [cap - 10, cap, cap + 1]) {
    const plan = planShipSettlement({ tables, members: Array.from({ length: count }, (_, i) => member(i, i ? 0 : earnedToday)) });
    const result = plan.members[0];
    assert.deepEqual(result.flags, [earnedToday < cap ? 'daily_cap_crossed' : 'daily_soft_cap'],
      'receipt must explain the soft-cap payout without making a valid member ineligible');
    assert.equal(result.valid, true); assert.equal(result.groupRealPlayers, count);
    assert.equal(result.dailyCap, cap);
    assert.equal(result.dailyRoomBefore, earnedToday < cap ? 10 : 0);
    assert.equal(Number.isSafeInteger(result.dailyRoomBefore), true);
    assert.equal(Object.hasOwn(result, 'dailyCapClamped'), false);
    assert.ok(Object.isFrozen(result.flags));
    for (const peer of plan.members.slice(1)) {
      assert.deepEqual(peer.flags, []); assert.equal(peer.valid, true);
      assert.equal(peer.groupRealPlayers, count); assert.equal(peer.dailyRoomBefore, cap);
    }
  }
  const plain = settle(tables, hostArgs(cap - 10));
  assert.deepEqual(plain, { money: 38000, jobXp: 15, talentXpMul: 1, u18Active: false });
  assert.deepEqual(settle(tables, { ...hostArgs(cap - 10), detail: false }), plain);
  assert.deepEqual(settle(tables, { ...hostArgs(cap - 10), detail: 1 }), plain, 'only detail === true opts in');
  assert.deepEqual(settle(tables, { ...hostArgs(cap - 10), detail: true }),
    { ...plain, dailyCap: cap, dailyRoomBefore: 10 });
  const invalid = { ...hostArgs(cap), evaluation: { valid: false } };
  assert.deepEqual(settle(tables, invalid), { money: 0, jobXp: 0, talentXpMul: 1, u18Active: false });
  assert.deepEqual(settle(tables, { ...invalid, detail: true }),
    { money: 0, jobXp: 0, talentXpMul: 1, u18Active: false, dailyCap: cap, dailyRoomBefore: 0 });
  for (const earnedToday of [cap - 0.5, cap + 0.5, NaN, Infinity]) {
    const result = settle(tables, { ...hostArgs(earnedToday), detail: true });
    assert.equal(Number.isSafeInteger(result.dailyRoomBefore), true);
    assert.ok(result.dailyRoomBefore >= 0);
  }
});

test('NXZCAP SOFT crossing is inclusive, and invalid/NPC/withdrawn members never acquire pay flags', () => {
  const full = pay(0, 2);
  for (const [earnedToday, flags] of [[cap - full - 1, []], [cap - full, ['daily_cap_crossed']],
    [cap - full + 1, ['daily_cap_crossed']]]) {
    const result = planShipSettlement({ tables, members: [member(0, earnedToday), member(1)] }).members[0];
    assert.equal(result.money, full); assert.deepEqual(result.flags, flags); assert.equal(result.groupRealPlayers, 2);
  }
  for (const extra of [{ withdrawn: true }, { npc: true }, { afk: true }, { verified: false }]) {
    const plan = planShipSettlement({ tables, members: [member(0, cap, extra), member(1, cap - 10)] });
    assert.equal(plan.valid, true); assert.equal(plan.members[0].valid, false);
    assert.equal(plan.members[0].money, 0); assert.equal(plan.members[0].jobXp, 0);
    assert.equal(plan.members[0].flags.some(flag => flag.startsWith('daily_')), false);
    assert.equal(plan.members[1].groupRealPlayers, 1);
    assert.equal(plan.members[1].money, pay(cap - 10));
    assert.deepEqual(plan.members[1].flags, ['daily_cap_crossed']);
  }
});
