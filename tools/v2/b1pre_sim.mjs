import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { loadSimTables, runSim } from '../economy_sim_v2.mjs';
import { shiftPay, dailyCap, clampQuality, talentXpMul } from '../../js/shared/v2/econ.js';
import { BRANCHES, groupBonusPct } from '../../js/shared/talent/core.js';

const SEED = 20261105;
const GROUPS = [1, 2, 3, 4, 5];
const RANKS = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const MILESTONES = ['outfit', 'basic', 'kha', 'vip', 'dai_gia'];
// u18_noboost has the same fixed-rank money as u18; the requested grid has
// five distinct money profiles plus the two long-day probes.
const PROFILES = [
  { id: 'it', minutes: 30 },
  { id: 'vua', minutes: 120 },
  { id: 'cham', minutes: 240, rotate: true },
  { id: 'cham_decay', minutes: 240 },
  { id: 'u18', minutes: 60, u18: true },
  { id: 'long6h', minutes: 360 },
  { id: 'long8h', minutes: 480, rotate: true }
];
const PINNED = [
  ['content/v2/economy.json', 'd4f3c8c9ce69bf29'],
  ['docs/v2/ECONOMY_SIM.md', 'bd89bbd7a6d10d34'],
  ['docs/v2/economy_sim_v2.json', '1c918e744253c270'],
  ['tools/economy_sim_v2.mjs', '08d2ebe4e3bef5d0'],
  ['js/shared/jobs3.js', 'c75f839bd54a6026']
];
const round = n => Math.round(n * 1e6) / 1e6;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceURL = file => new URL('../../' + file, import.meta.url);
const groupClone = (tables, n) => {
  const clone = structuredClone(tables);
  clone.economy.groupMoney.fill(tables.economy.groupMoney[Math.min(4, n)]);
  return clone;
};

export function runGroupScenarios(tables = loadSimTables(), { seed = SEED } = {}) {
  const before = structuredClone(tables);
  const scenarios = GROUPS.map(n => {
    const clone = groupClone(tables, n);
    const cloneChecks = [
      { rank: 'hoc_viec', minute: 0, earnedToday: 0 },
      { rank: 'tho_ca', minute: 150, earnedToday: 1499999 },
      { rank: 'chu', minute: 240, earnedToday: 1500000 }
    ].map(point => {
      const args = { rank: point.rank, seconds: 60, quality: 1,
        minutesWorkedToday: point.minute, earnedToday: point.earnedToday,
        dailyCap: dailyCap(tables.economy, 0) };
      const clonePay = shiftPay(clone.economy, args);
      const directPay = shiftPay(tables.economy, { ...args, groupRealPlayers: n });
      assert.equal(clonePay, directPay, `group clone n=${n} ${point.rank}`);
      return { ...point, clonePay, directPay };
    });
    const result = runSim(clone, { seed });
    return { n, moneyBonus: tables.economy.groupMoney[Math.min(4, n)], cloneChecks,
      gateClassification: Object.fromEntries(result.gates.map(g => [g.id,
        ['a', 'a2', 'e'].includes(g.id) ? 'solo target, advisory under group' :
          ['b', 'c', 'd'].includes(g.id) ? 'real gate per group' : 'runtime invariant'])),
      result };
  });
  assert.deepEqual(tables, before, 'runGroupScenarios mutated input tables');
  return scenarios;
}

// Only proposals use this substituted model. Ordinary probes call shiftPay
// directly, preserving runtime multiplication order and flooring.
function modelPay(economy, args, model) {
  const base = economy.rates[args.rank] * args.seconds / 3600 * clampQuality(economy, args.quality) *
    (1 + Math.min(args.modifiers.reduce((s, m) => s + m, 0), economy.modifierCap)) *
    (1 + economy.groupMoney[Math.min(4, args.groupRealPlayers)]);
  let factor = 1;
  for (const row of model.decay ?? economy.decay) {
    if (args.minutesWorkedToday >= row.minutes) factor = row.factor;
  }
  if (args.earnedToday >= args.dailyCap) factor *= model.softCapFactor ?? economy.softCapFactor;
  return Math.floor(base * factor);
}

function probeDay(economy, config, stepMinutes, model) {
  const pay = args => model ? modelPay(economy, args, model) : shiftPay(economy, args);
  let total = 0, noCapTotal = 0, hardTotal = 0, paidAfterCrossing = 0;
  let crossingMinute = null, crossingIntervalStartMinute = null, crossingOverrun = 0;
  for (let m = 0; m < config.minutes; m += stepMinutes) {
    const span = Math.min(stepMinutes, config.minutes - m);
    const args = { rank: config.rank, seconds: span * 60, quality: config.quality,
      modifiers: config.modifiers, groupRealPlayers: config.n,
      minutesWorkedToday: config.rotate ? 0 : m, earnedToday: total, dailyCap: config.dailyCap };
    const wage = pay(args);
    const uncapped = pay({ ...args, earnedToday: noCapTotal, dailyCap: Number.MAX_SAFE_INTEGER });
    assert.ok(Number.isSafeInteger(wage) && Number.isSafeInteger(uncapped));
    if (total >= config.dailyCap) paidAfterCrossing += wage;
    const before = total;
    total += wage;
    noCapTotal += uncapped;
    hardTotal += Math.min(uncapped, Math.max(0, config.dailyCap - hardTotal));
    if (crossingMinute === null && before < config.dailyCap && total >= config.dailyCap) {
      crossingMinute = m + span;
      crossingIntervalStartMinute = m;
      crossingOverrun = total - config.dailyCap;
    }
  }
  return { soft: { total, reachedCap: crossingMinute !== null, crossingMinute,
    crossingIntervalStartMinute, crossingOverrun, paidAfterCrossing,
    aboveCap: Math.max(0, total - config.dailyCap) },
  hard: { total: hardTotal }, noCap: { total: noCapTotal } };
}

export function capProbe(tables = loadSimTables(), {
  n = 1, profile = 'cham', stack = 'standard', age = 'later', rank = 'chu', model = null
} = {}) {
  assert.ok(GROUPS.includes(n), 'group n must be 1..5');
  assert.ok(RANKS.includes(rank), 'unknown rank');
  assert.ok(['standard', 'max_stack'].includes(stack), 'unknown stack');
  assert.ok(['first72h', 'later'].includes(age), 'unknown account age');
  const p = PROFILES.find(p => p.id === profile);
  assert.ok(p, 'unknown money profile');
  const economy = tables.economy;
  const accountAgeMs = age === 'first72h' ? 0 : economy.dailyCaps.firstAgeHours * 3600000;
  const config = { n, rank, minutes: p.u18 ? Math.min(p.minutes, economy.u18.dailyLimitMinutes) : p.minutes,
    rotate: !!p.rotate, quality: stack === 'max_stack' ? economy.quality.max : 1,
    modifiers: stack === 'max_stack' ? [economy.modifierCap] : [], dailyCap: dailyCap(economy, accountAgeMs) };
  const result = probeDay(economy, config, 1, model);
  let shift6 = null;
  if (result.soft.reachedCap) {
    const shifted = probeDay(economy, config, 6, model);
    const deltaDong = shifted.soft.total - result.soft.total;
    const noCapDeltaDong = shifted.noCap.total - result.noCap.total;
    shift6 = { ...shifted.soft, hardTotal: shifted.hard.total, noCapTotal: shifted.noCap.total,
      deltaDong, deltaPct: round(100 * deltaDong / result.soft.total),
      noCapDeltaDong, capSpecificDeltaDong: deltaDong - noCapDeltaDong };
  }
  return { id: [n, profile, stack, age, rank].join('/'), n, profile, stack, age, rank,
    input: { n, profile, stack, age, rank }, accountAgeMs, minutes: config.minutes,
    rotate: config.rotate, u18: !!p.u18, quality: config.quality,
    modifiers: config.modifiers, dailyCap: config.dailyCap, ...result, shift6 };
}

function talentRows(economy) {
  const rows = [];
  for (const n of GROUPS) for (const mode of ['plain', 'club', ...(n === 4 ? ['club_full_roles'] : [])]) {
    const members = Array.from({ length: n }, (_, i) => ({ accountId: `b1pre.${i}`,
      verified: true, npc: false, roleId: BRANCHES[i],
      ...(mode === 'plain' ? {} : { clubId: 'b1pre.club', clubJoinedAt: 0 }) }));
    const options = { fullRoles: mode === 'club_full_roles', startedAt: 1 };
    const pct = groupBonusPct(members, 'b1pre.0', options);
    const plain = groupBonusPct(members.map(({ clubId, ...m }) => m), 'b1pre.0');
    const rawGroupPct = plain + (n >= 2 && mode !== 'plain' ? 25 : 0) + (options.fullRoles ? 25 : 0);
    const multiplier = u18Active => ({ combinedPct: pct + (u18Active ? economy.u18.xpBonus * 100 : 0),
      clippedPct: Math.max(0, pct + (u18Active ? economy.u18.xpBonus * 100 : 0) - 100),
      multiplier: talentXpMul(economy, { groupBonusPct: pct, u18Active }) });
    rows.push({ n, mode, rawGroupPct, groupBonusPct: pct, groupClippedPct: rawGroupPct - pct,
      adult: multiplier(false), u18: multiplier(true) });
  }
  return rows;
}

function scenarioSummary(result) {
  const profile = p => ({ milestoneDays: MILESTONES.map(k => p.milestones[k]?.day ?? null),
    frontFinishDay: p.front.finishDay, queuedFinishDay: p.queued.finishDay,
    frontTotals: p.front.totals, queuedTotals: p.queued.totals,
    frontLivingRatio: p.front.livingRatio, queuedLivingRatio: p.queued.livingRatio });
  const ratios = Object.values(result.results).flatMap(p => [p.front.livingRatio, p.queued.livingRatio]);
  return { vua: profile(result.results.vua), cham: profile(result.results.cham),
    livingRatioRange: { min: Math.min(...ratios), max: Math.max(...ratios) },
    gates: Object.fromEntries(result.gates.map(g => [g.id, g.status])) };
}

function proposals(tables, scenarios, seed) {
  const specs = [
    { parameter: 'livingPerHour [hoc_viec,tho,tho_ca,chu]',
      current: RANKS.map(r => tables.economy.livingPerHour[r]), proposed: [40250, 51750, 63250, 74750],
      groups: [1, 5], apply: e => RANKS.forEach((r, i) => { e.livingPerHour[r] = [40250, 51750, 63250, 74750][i]; }),
      risk: 'Tăng chi phí cả solo; kiểm a/a2/e trước khi chọn, không ghép mặc định với giảm thưởng nhóm.' },
    { parameter: 'groupMoney [0,1,2,3,4]', current: tables.economy.groupMoney,
      proposed: [0, 0, 0.08, 0.10, 0.12], groups: [2, 3, 5],
      apply: e => { e.groupMoney = [0, 0, 0.08, 0.10, 0.12]; },
      risk: 'Giảm động lực lập nhóm; n=4 có cùng hệ số n=5, n=1 giữ nguyên; đây là phương án thay thế tăng living.' },
    { parameter: 'softCapFactor', current: tables.economy.softCapFactor, proposed: 0.4,
      groups: [5], apply: e => { e.softCapFactor = 0.4; }, needsCodeChange: true,
      probe: { n: 5, profile: 'long8h', stack: 'max_stack', age: 'later', rank: 'chu' },
      risk: 'needs code change; giảm thu nhập sau trần ở ngày dài/tài khoản mới; không cải thiện gate c khi chưa chạm trần.' },
    { parameter: 'decay[1].factor (từ phút 240)', current: tables.economy.decay[1].factor, proposed: 0.3,
      groups: [5], apply: e => { e.decay[1].factor = 0.3; }, needsCodeChange: true,
      probe: { n: 5, profile: 'long6h', stack: 'max_stack', age: 'later', rank: 'chu' },
      risk: 'needs code change; chỉ tác động một nghề sau phút 240, tạo thêm chênh lệch với xoay nghề.' }
  ];
  return specs.map(spec => {
    const changed = structuredClone(tables);
    spec.apply(changed.economy);
    const measurements = spec.groups.map(n => {
      const before = scenarios.find(s => s.n === n).result;
      const after = runSim(groupClone(changed, n), { seed });
      return { n, before: scenarioSummary(before), after: scenarioSummary(after),
        unchanged: isDeepStrictEqual(before, after) };
    });
    const model = spec.probe ? { label: 'model; needs code change',
      input: spec.probe,
      substituted: { softCapFactor: changed.economy.softCapFactor, decay: changed.economy.decay },
      before: capProbe(tables, spec.probe),
      runtimeClone: capProbe(changed, spec.probe),
      after: capProbe(changed, { ...spec.probe, model: {
        softCapFactor: changed.economy.softCapFactor, decay: changed.economy.decay } }) } : null;
    if (model) assert.deepEqual(model.runtimeClone, model.before, 'runtime unexpectedly reads ' + spec.parameter);
    return { parameter: spec.parameter, current: spec.current, proposed: spec.proposed,
      needsCodeChange: !!spec.needsCodeChange, measurements, model, risk: spec.risk };
  });
}

export function runB1Pre(tables = loadSimTables(), { seed = SEED } = {}) {
  const before = structuredClone(tables);
  const groupScenarios = runGroupScenarios(tables, { seed });
  const capGrid = [];
  for (const n of GROUPS) for (const p of PROFILES) for (const stack of ['standard', 'max_stack']) {
    for (const age of ['first72h', 'later']) for (const rank of RANKS) {
      capGrid.push(capProbe(tables, { n, profile: p.id, stack, age, rank }));
    }
  }
  assert.equal(capGrid.length, 560);
  const hashes = PINNED.map(([file, prefix]) => {
    const sha256 = digest(fs.readFileSync(sourceURL(file)));
    return { file, prefix, sha256, matchesPrefix: sha256.startsWith(prefix) };
  });
  const originalSim = JSON.parse(fs.readFileSync(sourceURL('docs/v2/economy_sim_v2.json'), 'utf8'));
  const result = { version: 1, seed,
    assumptions: {
      moneyUnit: 'dong', realPlayers: GROUPS, groupMapping: 'groupMoney[min(4,n)]; every cloned slot flattened',
      simulator: 'Unchanged runSim; quality=1, modifiers=0; wrapper n overrides its group:0 assumption',
      capGrid: 'Fixed rank, daily gross active income only, earnedToday starts at zero; account age fixed for the day',
      capProfiles: PROFILES, duplicateMoneyProfile: 'u18_noboost omitted: fixed-rank money identical to u18',
      stack: { standard: { quality: 1, modifiers: [] }, max_stack: { quality: tables.economy.quality.max,
        modifiers: [tables.economy.modifierCap] } },
      soft: 'shiftPay/jobWage directly; shift starting below cap paid in full; later shifts x0.5',
      hard: 'Counterfactual only: each uncapped payment clamped to remaining daily room',
      noCap: 'shiftPay with Number.MAX_SAFE_INTEGER dailyCap; decay and integer floor retained',
      crossingMinute: '1-based end minute of the first paid interval reaching/exceeding cap',
      paidAfterCrossing: 'Payments of intervals starting at/above cap; excludes crossing interval and its overrun',
      shift6: '6-minute intervals; cap and decay sampled at interval start; delta includes flooring',
      capSpecificDeltaDong: 'shift6 SOFT delta minus shift6 NO-cap delta; separates the uncapped floor effect',
      u18: 'Max 60 minutes; talent U18-active only first 30 played minutes; no talent progression model',
      gates: 'a/a2/e solo target, advisory under group; b/c/d real gates per n; f/g/h runtime invariants',
      passive: 'b enforces Chăm/Chăm_decay and owner day only; other profile ratios disclosed, not a new gate',
      ownership: 'front/queued are separate purchase ladders; finish day is not a queue wait percentile',
      proposals: 'Independent numerical proposals on clones; no combined tuning or frozen-file edits'
    },
    baseline: { hashes, matchesSnapshot: isDeepStrictEqual(JSON.parse(JSON.stringify(groupScenarios[0].result)), originalSim),
      allGatesPass: groupScenarios[0].result.pass },
    groupScenarios, capGrid, talent: talentRows(tables.economy),
    proposals: proposals(tables, groupScenarios, seed) };
  assert.deepEqual(tables, before, 'runB1Pre mutated input tables');
  return result;
}

const pct = ratio => `${round(ratio * 100)}%`;
const mark = value => value === null ? '—' : String(value);
const days = p => MILESTONES.map(k => p.milestones[k]?.day ?? '>400').join('/');
const totals = p => [p.active, p.passive, p.living].join('/');
const ends = p => `${p.front.finishDay ?? '>400'}/${p.queued.finishDay ?? '>400'}`;
const gateById = (s, id) => s.result.gates.find(g => g.id === id);

export function renderReport(data) {
  const grid = data.capGrid;
  const crossed = grid.filter(r => r.soft.reachedCap);
  const selected = grid.filter(r => r.rank === 'chu' || r.soft.reachedCap);
  const standardLater = grid.filter(r => r.age === 'later' && r.stack === 'standard' && !r.profile.startsWith('long'));
  const maximumFourHours = Math.max(...grid.filter(r => r.age === 'later' && r.profile === 'cham').map(r => r.soft.total));
  const maxDelta = crossed.reduce((a, r) => !a || r.shift6.deltaDong > a.shift6.deltaDong ? r : a, null);
  const lines = [
    '# B1PRE — kiểm lại kinh tế nhóm 1–5 và trần ngày SOFT', '',
    '## 1. Tóm tắt (5 dòng)', '',
    `1. n=1 ${data.baseline.matchesSnapshot ? 'tái hiện ECONOMY_SIM.md và economy_sim_v2.json 06/11 hoàn toàn' : 'khác tài liệu 06/11; xem baseline trong JSON'}; ${data.baseline.allGatesPass ? 'mọi gate solo PASS' : 'có gate solo FAIL'}; 5 hash nguồn ${data.baseline.hashes.every(h => h.matchesPrefix) ? 'khớp' : 'khác pin'}.`,
    '2. Tiền thưởng nhóm n=1/2/3/4/5 là +0/+10/+15/+20/+20%; thưởng +100% thuộc XP tài năng, không thuộc tiền hay jobXp.',
    `3. ${crossed.length}/560 ca chạm trần; ${standardLater.filter(r => r.soft.reachedCap).length}/${standardLater.length} ca chuẩn của 5 hồ sơ ngắn, tuổi tài khoản ≥72 giờ chạm trần; Chăm 4 giờ MAX-STACK cao nhất ${maximumFourHours} đ.`,
    `4. Gate c theo n=1..5: ${data.groupScenarios.map(s => gateById(s, 'c').status).join('/')}; b và d ${data.groupScenarios.every(s => ['b', 'd'].every(id => gateById(s, id).status === 'PASS')) ? 'đều PASS' : 'có FAIL'}; a/a2/e là mục tiêu solo, chỉ tham khảo dưới nhóm.`,
    '5. Bốn đề xuất số được đo riêng trên clone; softCapFactor và decay cần sửa code mới có hiệu lực; không áp dụng tham số và không thay đổi tệp phát hành.', '',
    '## 2. Nhịp tiến triển và gate theo số người thật', '',
    'Đơn vị tiền: đồng trong game (đ); ngày là ngày thật. Mốc theo thứ tự outfit/basic/Khá/VIP/Đại gia; F/Q là ladder mặt tiền/chờ mặt tiền. A/P/L là active/passive/living trong 120 ngày. Các mốc độc lập chưa mua đồ, chưa có passive hay hạng chủ; ladder mua tích lũy có hạng chủ khi có cơ sở. Bảng dưới chỉ dùng quality=1, modifiers=0. Không nhân jobXp theo nhóm.', '',
    '| n | Thưởng tiền | Mốc Vừa | Mốc Chăm | Kết thúc F/Q Vừa; Chăm | Vừa A/P/L F; Q (đ) | Chăm A/P/L F; Q (đ) | b/c/d |',
    '|---|---|---|---|---|---|---|---|'
  ];
  for (const s of data.groupScenarios) {
    const { vua, cham } = s.result.results;
    lines.push(`| ${s.n} | +${pct(s.moneyBonus)} | ${days(vua)} | ${days(cham)} | ${ends(vua)}; ${ends(cham)} | ${totals(vua.front.totals)}; ${totals(vua.queued.totals)} | ${totals(cham.front.totals)}; ${totals(cham.queued.totals)} | ${['b', 'c', 'd'].map(id => gateById(s, id).status).join('/')} |`);
  }
  lines.push('', 'Mọi gate a..h (gồm a2) giữ nguyên công thức, ngưỡng và số đo của runSim. Dữ liệu đầy đủ, gồm daily/purchased/queue, nằm trong `b1pre_sim.json`. Kết quả tổng hợp FAIL dưới nhóm không tự biến mục tiêu solo thành lỗi sản phẩm.', '',
    '| n | a (solo target, advisory under group) | a2 (solo target, advisory under group) | b (thật) | c (thật) | d (thật) | e (solo target, advisory under group) | f | g | h |',
    '|---|---|---|---|---|---|---|---|---|---|');
  for (const s of data.groupScenarios) lines.push(`| ${s.n} | ${s.result.gates.map(g => g.status).join(' | ')} |`);
  lines.push('', '| n | Gate | Loại | Ngưỡng | Số đo | Kết quả |', '|---|---|---|---|---|---|');
  for (const s of data.groupScenarios) for (const g of s.result.gates) {
    lines.push(`| ${s.n} | ${g.id} | ${s.gateClassification[g.id]} | ${g.target.replaceAll('|', '/')} | ${JSON.stringify(g.measured)} | ${g.status} |`);
  }
  lines.push('', '## 3. Trần ngày, đối chứng HARD/không trần và độ dài ca', '',
    'Lưới đủ 560 ca = 7 hồ sơ × 2 stack × 2 tuổi tài khoản × 4 hạng × 5 nhóm. Hồ sơ: Ít 30 phút; Vừa 120; Chăm 240 xoay nghề; Chăm_decay 240 một nghề; U18 tối đa 60; long6h 360 một nghề; long8h 480 xoay nghề, người lớn. u18_noboost không thêm một hàng tiền trùng vì hạng cố định cho cùng tiền với u18. Hạng cố định là phép dò khả năng chạm trần, không giả định tài khoản mới đã lên hạng chủ.', '',
    'S=quality 1, modifiers []; M=MAX-STACK quality 1.25, modifiers [0.35]. Trần tuổi tài khoản N (<72 giờ, lấy age=0) là 1500000 đ; L (≥72 giờ, lấy đúng 72 giờ) là 3500000 đ. earnedToday bắt đầu 0, không gồm tiền thụ động. SOFT gọi shiftPay thật mỗi phút, giữ decay; ca bắt đầu dưới trần trả đủ dù vượt trần, ca sau ×0.5. HARD là giả định kẹp mỗi khoản vào phần trần còn lại; không trần vẫn giữ decay và floor.', '',
    'Phút chạm tính từ 1, là phút cuối khoảng trả tiền lần đầu đạt/vượt trần. “Sau chạm” chỉ cộng các khoảng bắt đầu tại/trên trần, không gồm phần vượt của khoảng chạm; JSON ghi riêng crossingOverrun và aboveCap. Với ca 6 phút, earnedToday và decay đều kiểm đầu ca như runtime. Δ% = (SOFT 6 phút − SOFT 1 phút) / SOFT 1 phút. Δ bao gồm floor: JSON còn ghi noCapDeltaDong và capSpecificDeltaDong để tách hiệu ứng này.', '',
    '| n | Số ca chạm /112 | <72 giờ | ≥72 giờ |', '|---|---|---|---|');
  for (const n of GROUPS) {
    const rows = crossed.filter(r => r.n === n);
    lines.push(`| ${n} | ${rows.length} | ${rows.filter(r => r.age === 'first72h').length} | ${rows.filter(r => r.age === 'later').length} |`);
  }
  lines.push('', `Bảng dưới có ${selected.length} hàng: đủ 140 tổ hợp hạng chu và mọi hàng chạm trần ở hạng khác. “—” là không chạm/không cần tính lại; mọi hàng còn lại có trong JSON.`, '',
    '| n | Hồ sơ | Stack | Tuổi | Hạng | Trần đ | Chạm? | Phút | SOFT đ | Sau chạm đ | HARD đ | Không trần đ | Ca 6p: phút/tiền/sau chạm đ | Δ đ | Δ% |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of selected) {
    lines.push(`| ${r.n} | ${r.profile} | ${r.stack === 'standard' ? 'S' : 'M'} | ${r.age === 'first72h' ? 'N' : 'L'} | ${r.rank} | ${r.dailyCap} | ${r.soft.reachedCap ? 'có' : 'không'} | ${mark(r.soft.crossingMinute)} | ${r.soft.total} | ${r.soft.paidAfterCrossing} | ${r.hard.total} | ${r.noCap.total} | ${r.shift6 ? [r.shift6.crossingMinute, r.shift6.total, r.shift6.paidAfterCrossing].join('/') : '—'} | ${mark(r.shift6?.deltaDong ?? null)} | ${r.shift6 ? r.shift6.deltaPct + '%' : '—'} |`);
  }
  lines.push('', `Chênh lệch ca 6 phút lớn nhất trong các ca chạm: ${maxDelta?.shift6.deltaDong ?? 0} đ (${maxDelta?.shift6.deltaPct ?? 0}%) tại ${maxDelta?.id ?? '—'}. Đây là kiểm chức năng theo quy tắc trả tiền, không phải số đo hiệu năng.`, '',
    '## 4. XP tài năng và ngưỡng cộng tối đa 100%', '',
    'Số đo dùng groupBonusPct thật và talentXpMul thật. Club yêu cầu hai người đã cùng câu lạc bộ trước startedAt; bộ vai đầy đủ chỉ có tại đúng n=4 với bốn vai hợp lệ khác nhau. U18-active cộng thêm 50 điểm % trong 30 phút đầu; sau đó dùng cột người lớn. Không mô hình hóa tiến triển tài năng. Job XP không có tham số nhóm.', '',
    '| n | Bối cảnh | % nhóm thô → groupBonusPct | Nhóm bị cắt điểm % | Người lớn: tổng % / hệ số / cắt | U18-active: tổng % / hệ số / cắt |',
    '|---|---|---|---|---|---|');
  const modeNames = { plain: 'thường', club: '+club', club_full_roles: '+club +4 vai đầy đủ' };
  for (const r of data.talent) lines.push(`| ${r.n} | ${modeNames[r.mode]} | ${r.rawGroupPct}→${r.groupBonusPct} | ${r.groupClippedPct} | ${r.adult.combinedPct}% / ×${r.adult.multiplier} / ${r.adult.clippedPct} | ${r.u18.combinedPct}% / ×${r.u18.multiplier} / ${r.u18.clippedPct} |`);
  lines.push('', '## 5. Phát hiện và giới hạn', '',
    '- groupMoney dùng min(4,n): người thứ 5 không tăng tiền so với người thứ 4. 15 điểm kiểm tra clone (3 mỗi n) bằng direct shiftPay; loaded tables deep-equal trước/sau toàn bộ phép chạy.',
    '- jobWage hardcode softCapFactor=0.5 và decay ở 150/240 phút thành 0.7/0.4; không đọc economy.softCapFactor hay economy.decay. Sửa riêng JSON ở hai trường này có hiệu ứng bằng 0 trong runSim và runtime hiện tại.',
    '- Gate c kiểm living/active 15–25% ở tất cả 6 profile và cả hai ladder. Tiền nhóm tăng mà living không tăng làm tỷ lệ giảm; đây là lệch ngưỡng thật cần chủ dự án quyết định. Gate b vẫn chỉ kiểm Chăm/Chăm_decay và tỷ lệ trần passive/thu ngày chủ; tỷ lệ Ít có thể >30% được công khai, không đổi phạm vi gate.',
    `- MAX-STACK Chăm 4 giờ xoay nghề, n=4/5, chu, tuổi ≥72 giờ: ${maximumFourHours} đ <3500000 đ. Trần SOFT vẫn ảnh hưởng ngày dài và tài khoản mới; không kết luận “không ai chạm trần” từ cấu hình solo quality 1.`,
    '- Milestones không có hạng chu vì không mua cơ sở. Cap grid giữ từng hạng cố định; không ghép kết quả MAX-STACK vào lịch lên hạng quality 1 của runSim.',
    '- runSim vẫn ghi assumptions.group=0 trong kết quả gốc; wrapper ghi n và moneyBonus riêng. Nó hardcode quality=1, modifiers=0; MAX-STACK chỉ thuộc capProbe. Mô hình 120 ngày không phải bằng chứng cân bằng live hay phê duyệt phát hành.',
    '- Queue stats chỉ gồm người đã được phục vụ, còn right censoring; finish F/Q là ngày mua hết danh mục, không phải ngày chắc chắn có mặt tiền. Không có browser/GPU/network, không đo perf.', '',
    '## 6. De xuat chinh (cho chu du an duyet)', '',
    'Mỗi phương án được thử độc lập trên structuredClone, gọi lại runSim với seed 20261105. Giá trị hiện tại/đề xuất chỉ là số; không áp dụng vào content/v2/economy.json. Phạm vi n được đo ghi trong từng ô. Với trường runtime chưa đọc, clone xác nhận kết quả nguyên vẹn; hiệu ứng thay factor nằm trong capProbe mô hình riêng, không nhận là hiệu ứng runtime.', '',
    '| Tham số | Hiện tại | Đề xuất | Hiệu ứng đo trên clone | Rủi ro |', '|---|---|---|---|---|');
  for (const p of data.proposals) {
    const effects = p.measurements.map(m => {
      const b = m.before, a = m.after;
      return `n=${m.n}: c ${b.gates.c}→${a.gates.c}, living/active ${pct(b.livingRatioRange.min)}–${pct(b.livingRatioRange.max)}→${pct(a.livingRatioRange.min)}–${pct(a.livingRatioRange.max)}; Vừa F/Q ${b.vua.frontFinishDay}/${b.vua.queuedFinishDay}→${a.vua.frontFinishDay}/${a.vua.queuedFinishDay}, Chăm ${b.cham.frontFinishDay}/${b.cham.queuedFinishDay}→${a.cham.frontFinishDay}/${a.cham.queuedFinishDay}; Δ active/living Chăm F=${round(a.cham.frontTotals.active - b.cham.frontTotals.active)}/${round(a.cham.frontTotals.living - b.cham.frontTotals.living)} đ; b/d=${a.gates.b}/${a.gates.d}; a/a2/e=${a.gates.a}/${a.gates.a2}/${a.gates.e}${m.unchanged ? '; toàn bộ result byte-equivalent' : ''}`;
    });
    if (p.model) effects.push(`capProbe runtime trên clone: ${p.model.before.soft.total}→${p.model.runtimeClone.soft.total} đ (Δ=0); needs code change; model ${p.model.before.id}: SOFT ${p.model.before.soft.total}→${p.model.after.soft.total} đ, Δ=${p.model.after.soft.total - p.model.before.soft.total} đ; không trần ${p.model.before.noCap.total}→${p.model.after.noCap.total} đ`);
    lines.push(`| ${p.parameter} | ${JSON.stringify(p.current)} | ${JSON.stringify(p.proposed)} | ${effects.join('<br>')} | ${p.risk} |`);
  }
  lines.push('', '## 7. Tái lập và đối chiếu', '',
    'Lệnh sinh đúng hai tệp này (không chạy CLI gốc vì nó ghi đè tài liệu đóng băng):', '',
    '```sh', 'node tools/v2/b1pre_sim.mjs --write', 'node --test tests/v2/b1pre_sim.test.mjs', '```', '',
    'Import không đọc/ghi tệp và không chạy mô phỏng; API đọc bảng qua loadSimTables khi được gọi. CLI chỉ ghi docs/v2/B1PRE_REPORT.md và docs/v2/b1pre_sim.json khi có --write. JSON có thứ tự khóa ổn định, thụt 2 dấu cách, newline cuối, không clock hay RNG toàn cục. runSim dùng seed cố định cho mô hình hàng chờ.', '',
    '| Tệp đóng băng | SHA-256 | Khớp pin BASE |', '|---|---|---|');
  for (const h of data.baseline.hashes) lines.push(`| ${h.file} | ${h.sha256} | ${h.matchesPrefix ? 'có' : 'không'} |`);
  lines.push('', 'Bằng chứng test BASE/final, hai lần sinh cùng hash, phạm vi tệp và thời gian nằm tại docs/B1PRE_REPORT.md và bản sao /work/evidence/B1PRE_REPORT.md. GO dưới đây xác nhận gói phân tích đã hoàn tất; gate cân bằng FAIL vẫn được giữ nguyên để chủ dự án xem xét.', '', 'STATUS: GO');
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.some(a => a !== '--write') || args.length > 1) throw Error('usage: node tools/v2/b1pre_sim.mjs [--write]');
  const data = runB1Pre();
  if (args.includes('--write')) {
    for (const [file, bytes] of [
      ['docs/v2/B1PRE_REPORT.md', renderReport(data)],
      ['docs/v2/b1pre_sim.json', JSON.stringify(data, null, 2) + '\n']
    ]) {
      fs.writeFileSync(sourceURL(file), bytes);
      process.stdout.write(`${digest(bytes)}  ${file}\n`);
    }
  } else {
    process.stdout.write(JSON.stringify({ groups: data.groupScenarios.length,
      capRows: data.capGrid.length, crossingRows: data.capGrid.filter(r => r.soft.reachedCap).length,
      baselineMatches: data.baseline.matchesSnapshot }) + '\n');
  }
}
