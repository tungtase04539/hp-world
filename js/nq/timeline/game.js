import {exhibitEntries, panelGroups} from '../tex/exhibit.js';

export function timelinePool(history, table) {
  return Object.freeze((history?.milestones ?? []).filter(row => row.approved === true
    && (row.conf === 'H' || row.conf === 'M') && Number.isFinite(row.year)
    && typeof table?.cards?.[row.id]?.vi === 'string' && table.cards[row.id].vi.trim()
    && typeof table.cards[row.id].en === 'string' && table.cards[row.id].en.trim()));
}

// Strings (including the VN day and attempt index) use the same stable hash as numbers.
export function seededRng(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.codePointAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function dealRound(pool, spec, rng) {
  const {cards: count, minGap, closePairs = 0, closeGap = 0} = spec ?? {};
  if (!Array.isArray(pool) || !Number.isInteger(count) || count < 1 || count > pool.length
    || !Number.isFinite(minGap) || minGap < 0 || !Number.isInteger(closePairs) || closePairs < 0
    || !Number.isFinite(closeGap) || closeGap < 0 || typeof rng !== 'function') throw new RangeError('nq_timeline_spec');
  const rows = pool.slice().sort((a,b) => a.year - b.year || a.id.localeCompare(b.id));
  const choices = [], picked = [];
  function visit(start, pairs) {
    if (picked.length === count) {
      if (pairs >= closePairs) choices.push(picked.slice());
      return;
    }
    for (let i = start; i <= rows.length - (count - picked.length); i++) {
      const gap = picked.length ? rows[i].year - picked.at(-1).year : Infinity;
      if (gap === 0 || gap < minGap) continue;
      picked.push(rows[i]); visit(i + 1, pairs + Number(gap <= closeGap)); picked.pop();
    }
  }
  visit(0, 0);
  if (!choices.length) throw new RangeError('nq_timeline_infeasible');
  const index = length => {
    const value = rng();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('nq_timeline_rng');
    return Math.floor(value * length);
  };
  const result = choices[index(choices.length)].slice();
  for (let i = result.length - 1; i > 0; i--) {const j = index(i + 1); [result[i], result[j]] = [result[j], result[i]];}
  return Object.freeze(result);
}

// order is a permutation of the dealt milestone ids; wrong indices refer to displayed slots.
export function checkOrder(cards, order) {
  const sorted = cards.slice().sort((a,b) => a.year - b.year).map(row => row.id);
  const wrong = Array.from({length:Math.max(sorted.length, order.length)}, (_,i) => i)
    .filter(i => i >= sorted.length || i >= order.length || sorted[i] !== order[i]);
  return {ok:wrong.length === 0, wrong};
}

export function panelFor(milestoneId, history, strings, lang = 'vi') {
  const index = panelGroups(exhibitEntries(history, strings, lang)).findIndex(rows => rows.some(row => row.id === milestoneId));
  return index < 0 ? null : index + 1;
}
