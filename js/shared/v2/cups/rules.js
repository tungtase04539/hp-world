import {freezeData, ruleError, ruleFunction} from '../econ.js';
import {cupForDay, cupReward, weekKey} from '../rep.js';
import {vnWeekday} from '../clock.js';
import {weekAt, WEEK} from '../../club.js';
import {abnormalFlags} from '../receipt_flags.js';

const DAY = WEEK / 7, OFFSET = 7 * 3600000;
const kinds = ['job', 'fishing', 'chess', 'delivery_relay'];
const time = n => Number.isSafeInteger(n) && n >= 0 && n < 8e15;
const id = s => typeof s === 'string' && s.length > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const range = o => o && time(o.fromMs) && time(o.toMs) && time(o.sinceMs) && o.toMs > o.fromMs;
const shift = s => s?.status === 'done' && s.valid === true && Array.isArray(s.flags) && !abnormalFlags(s.flags).length &&
  Number.isFinite(s.quality) && s.quality >= .8 && s.quality <= 1.25 && time(s.acceptedAtMs) &&
  time(s.finishedAtMs) && s.finishedAtMs > s.acceptedAtMs && id(s.id);

// G17 proposals; the existing talent engine remains the bracket authority.
export const CUP_DISCIPLINE = freezeData({job: {banh_da_cua: 'cooking', giao_hang: 'relay', chup_anh: 'photo', lai_cau: 'club_mixed'},
  fishing: 'club_mixed', chess: 'chess', delivery_relay: 'relay'});

export const jobRotation = ruleFunction((table, weekStartMs) => {
  const rotation = table?.rows?.find(r => r.kind === 'job')?.rotation;
  if (!time(weekStartMs) || !Array.isArray(rotation) || !rotation.length || rotation.some(v => !id(v))) return ruleError('invalid_rotation');
  return rotation[((weekAt(weekStartMs) % rotation.length) + rotation.length) % rotation.length];
});

export const cupWeek = ruleFunction((table, nowMs) => {
  if (!time(nowMs)) return ruleError('invalid_cup_time');
  const key = weekKey(nowMs), start = Date.parse(`${key}T00:00:00Z`) - OFFSET, jobId = jobRotation(table, start);
  if (!time(start) || typeof jobId !== 'string') return ruleError('invalid_cup_table');
  const days = [], windows = {};
  for (let offset = 0; offset < 7; offset++) {
    const day = (offset + 1) % 7, row = cupForDay(table, day);
    if (!kinds.includes(row?.kind)) return ruleError('invalid_cup_table');
    const extra = row.kind === 'job' ? {jobId} : {};
    days.push({vnWeekday: day, kind: row.kind, ...extra});
    const a = start + offset * DAY, b = a + DAY;
    if (windows[row.kind] && windows[row.kind].endMs !== a) return ruleError('invalid_cup_window');
    windows[row.kind] ??= {startMs: a, endMs: b}; windows[row.kind].endMs = b;
  }
  const today = days.find(d => d.vnWeekday === vnWeekday(nowMs)), w = windows[today.kind];
  return freezeData({weekKey: key, weekStartMs: start, days, windows,
    current: {kind: today.kind, windowStartMs: w.startMs, windowEndMs: w.endMs, ...(today.jobId ? {jobId} : {})}});
});

export const jobScore = ruleFunction((shifts, options) => {
  if (!Array.isArray(shifts) || !range(options) || !id(options.jobId)) return ruleError('invalid_job_score');
  const {jobId, fromMs, toMs, sinceMs} = options;
  const best = shifts.filter(s => shift(s) && s.jobId === jobId && s.acceptedAtMs >= sinceMs && s.finishedAtMs >= fromMs && s.finishedAtMs < toMs)
    .sort((a, b) => b.quality - a.quality || a.finishedAtMs - b.finishedAtMs || compare(a.id, b.id))[0];
  return best ? freezeData({score: best.quality, atMs: best.finishedAtMs, shiftId: best.id}) : null;
});

// A partial bag counts; only the heaviest `count` catches contribute. Mass is integer grams.
export const fishScore = ruleFunction((catches, options) => {
  if (!Array.isArray(catches) || !range(options) || !Number.isSafeInteger(options.count) || options.count < 1) return ruleError('invalid_fish_score');
  const {fromMs, toMs, sinceMs, count} = options, seen = new Set();
  const bag = catches.filter(c => {
    if (!c || !Number.isSafeInteger(c.massG) || c.massG <= 0 || !time(c.atMs) || c.atMs < Math.max(fromMs, sinceMs) || c.atMs >= toMs || c.valid === false || c.flags !== undefined && (!Array.isArray(c.flags) || c.flags.length)) return false;
    if (c.id && seen.has(c.id)) return false; if (c.id) seen.add(c.id); return true;
  }).sort((a, b) => b.massG - a.massG || a.atMs - b.atMs).slice(0, count);
  if (!bag.length) return null;
  const score = bag.reduce((n, c) => n + c.massG, 0);
  return Number.isSafeInteger(score) ? freezeData({score, atMs: Math.max(...bag.map(c => c.atMs))}) : ruleError('invalid_fish_score');
});

export const relayChain = ruleFunction((shifts, options) => {
  if (!Array.isArray(shifts) || !range(options) || !Array.isArray(options.members) || !options.members.length ||
      options.members.some(m => !id(m)) || new Set(options.members).size !== options.members.length || !Number.isSafeInteger(options.legs) || options.legs < 1) return ruleError('invalid_relay');
  const {members, legs, sinceMs, fromMs, toMs} = options;
  const candidates = shifts.filter(s => shift(s) && s.jobId === 'giao_hang' && s.acceptedAtMs >= Math.max(sinceMs, fromMs) && s.finishedAtMs < toMs)
    .sort((a, b) => a.acceptedAtMs - b.acceptedAtMs || a.finishedAtMs - b.finishedAtMs || compare(a.id, b.id));
  const used = new Set(); let end = Math.max(sinceMs, fromMs), quality = 0, n = 0;
  for (let i = 0; i < legs; i++) {
    const leg = candidates.find(s => !used.has(s.id) && s.accountId === members[i % members.length] && s.acceptedAtMs >= end);
    if (!leg) break;
    used.add(leg.id); n++; quality += leg.quality; end = leg.finishedAtMs;
  }
  const complete = n === legs, totalS = n ? (end - sinceMs) / 1000 : 0, meanQuality = n ? quality / n : 0;
  return freezeData({complete, totalS, meanQuality, score: complete ? totalS / meanQuality : null, atMs: n ? end : null});
});

export const knockoutPlaces = ruleFunction(matches => {
  if (!Array.isArray(matches)) return ruleError('invalid_matches');
  const wins = new Map();
  for (const m of matches) {
    for (const entryId of [m?.a, m?.b]) if (id(entryId)) wins.set(entryId, wins.get(entryId) ?? 0);
    if (['bye', 'completed'].includes(m?.state) && id(m.winner) && [m.a, m.b].includes(m.winner)) wins.set(m.winner, (wins.get(m.winner) ?? 0) + 1);
  }
  const levels = [...new Set(wins.values())].sort((a, b) => b - a);
  return freezeData([...wins].map(([id, won]) => ({id, won, place: levels.indexOf(won) + 1})).filter(e => e.place <= 3)
    .sort((a, b) => a.place - b.place || compare(a.id, b.id)));
});

export const standings = ruleFunction((entries, kind) => {
  if (!Array.isArray(entries) || !kinds.includes(kind)) return ruleError('invalid_standings');
  const rows = entries.filter(e => e && id(e.id) && id(e.division) && Number.isFinite(e.score) && e.score >= 0 && time(e.atMs));
  rows.sort((a, b) => compare(a.division, b.division) || (kind === 'delivery_relay' ? a.score - b.score : b.score - a.score) || a.atMs - b.atMs || compare(a.id, b.id));
  const positions = new Map(), chessScores = new Map();
  return freezeData(rows.map(e => {
    const n = (positions.get(e.division) ?? 0) + 1; positions.set(e.division, n);
    if (kind === 'chess') { const scores = chessScores.get(e.division) ?? []; if (!scores.includes(e.score)) scores.push(e.score); chessScores.set(e.division, scores); return {...structuredClone(e), rank: scores.length, place: scores.length <= 3 ? scores.length : null}; }
    return {...structuredClone(e), rank: n, place: n <= 3 ? n : null};
  }));
});

export const clubStanding = ruleFunction((entries, kind) => {
  const ranked = standings(entries, kind); if (!Array.isArray(ranked)) return ranked;
  const best = new Map();
  for (const e of ranked) {
    if (!id(e.clubId)) continue;
    const prior = best.get(e.clubId);
    if (!prior || (kind === 'delivery_relay' ? e.score < prior.score : e.score > prior.score) || e.score === prior.score && (e.atMs < prior.atMs || e.atMs === prior.atMs && compare(e.id, prior.id) < 0)) best.set(e.clubId, e);
  }
  return freezeData([...best.values()].sort((a, b) => (kind === 'delivery_relay' ? a.score - b.score : b.score - a.score) || a.atMs - b.atMs || compare(a.clubId, b.clubId))
    .map((e, i) => ({clubId: e.clubId, rank: i + 1, value: e.score})));
});

export const awardsFor = ruleFunction((table, kind, placed) => {
  const reward = cupReward(table, kind);
  if (reward?.ok === false || !Array.isArray(placed)) return ruleError('invalid_awards');
  return freezeData(placed.filter(e => e && Number.isInteger(e.place) && e.place >= 1 && e.place <= 3 && id(e.accountId) && id(e.clubId) && id(e.division))
    .map(e => ({accountId: e.accountId, clubId: e.clubId, division: e.division, place: e.place, titleId: `cup-${kind}-${e.place}-title`, points: reward.reputationPoints, decoration: reward.decoration})));
});

export const formStartMs = ruleFunction((nowMs, formWeeks) => {
  if (!time(nowMs) || !Number.isSafeInteger(formWeeks) || formWeeks < 1) return ruleError('invalid_form');
  const start = Date.parse(`${weekKey(nowMs)}T00:00:00Z`) - OFFSET - (formWeeks - 1) * WEEK;
  return time(start) ? start : ruleError('invalid_form');
});
