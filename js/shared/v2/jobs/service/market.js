import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from './common.js';
import { customerMood } from './market_sim.js';

const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const roles = ['bay', 'chao'];
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const positive = x => Number.isFinite(x) && x > 0;
const bandsValid = bands => ['perfect', 'good'].every(grade => Array.isArray(bands?.[grade]?.predicates) && bands[grade].predicates.length && bands[grade].predicates.every(p =>
  p && typeof p.metric === 'string' && (p.op === 'truthy' || ['eq', 'abs_lte', 'gte', 'lte'].includes(p.op) && Number.isFinite(p.value) && p.value >= 0 || p.op === 'enum_gte' && Array.isArray(p.order) && new Set(p.order).size === p.order.length && p.order.includes(p.value))));
const owner = kind => ['greet', 'offer', 'deal'].includes(kind) ? 'chao' : 'bay';
const GOODS = freezeData([
  { id: 'rau', label: 'Rau', seafood: false }, { id: 'cu', label: 'Củ', seafood: false },
  { id: 'qua', label: 'Quả', seafood: false }, { id: 'kho', label: 'Hàng khô', seafood: false },
  { id: 'ca', label: 'Cá', seafood: true }, { id: 'tom', label: 'Tôm', seafood: true },
]);

function ordinary(t) {
  try {
    return t.version === 1 && t.kind === 'service_task' && t.jobId === 'ban_hang_cho' && ranks.includes(t.rank) && roles.includes(t.role) && ['solo', 'stall_pair'].includes(t.mode) &&
      t.activeRank === (t.rank === 'chu' ? 'tho_ca' : t.rank) && t.haggle === (t.rank !== 'hoc_viec') && t.seafood === ['tho_ca', 'chu'].includes(t.rank) &&
      t.slots.length === SERVICE_DESIGN.parameters.marketSlots.slots && new Set(t.slots.map(s => s.id)).size === t.slots.length &&
      t.slots.every((s, i) => s.id === i && t.goods.some(g => g.id === s.goodId) && Number.isFinite(s.scheduledMs) && s.scheduledMs >= 0) &&
      t.goods.length === t.slots.length && new Set(t.goods.map(g => g.id)).size === t.goods.length &&
      t.customers.length > 0 && new Set(t.customers.map(c => c.id)).size === t.customers.length && t.customers.every((c, i) =>
        typeof c.id === 'string' && positive(c.targetG) && Number.isSafeInteger(c.targetG) && positive(c.patienceMs) && Number.isInteger(c.baseMood) && c.baseMood >= 0 && c.baseMood < t.moodSteps &&
        Number.isFinite(c.maxBand) && c.maxBand >= 0 && c.maxBand <= 1 && Number.isInteger(c.maxRounds) && c.maxRounds >= t.rounds.minRounds && c.maxRounds <= t.rounds.maxRounds &&
        [c.arrivalMs, c.offerMs, c.scaleMs, c.weighMs, c.wrapMs].every(Number.isFinite) && c.arrivalMs >= 0 && c.arrivalMs < c.offerMs && c.offerMs < c.scaleMs && c.scaleMs < c.weighMs && c.weighMs < c.wrapMs && c.wrapMs < t.durationMs && (!i || c.arrivalMs > t.customers[i - 1].wrapMs)) &&
      [t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.stimulusToleranceMs].every(Number.isFinite) && positive(t.minimumDurationMs) && t.durationMs >= t.minimumDurationMs && t.durationMs <= t.maxDurationMs && t.stimulusToleranceMs >= 0 &&
      positive(t.retryDelayMs) && positive(t.freshnessMs) && positive(t.validation.minReactionMs) && t.appealSegments === SERVICE_DESIGN.parameters.appeal.segments && t.moodSteps === SERVICE_DESIGN.parameters.marketMood.steps && positive(t.scaleCueG) &&
      Array.isArray(t.normalizedBand) && t.normalizedBand.length === 2 && t.normalizedBand.every(n => Number.isFinite(n) && n >= 0 && n <= 1) && t.normalizedBand[1] > t.normalizedBand[0] &&
      t.money?.displayOnly === true && (t.money.available === false && t.money.band === null && t.money.currency === null || t.money.available === true && t.money.currency === 'đ' && t.money.source && t.money.band.length === 2 && t.money.band.every(n => Number.isFinite(n) && n >= 0) && t.money.band[1] > t.money.band[0]) &&
      t.completion.scheduledMs < t.durationMs && t.completion.targetAtMs === t.durationMs &&
      t.portions.length > 0 && new Set(t.portions.map(p => p.id)).size === t.portions.length && t.portions.every(p => typeof p.id === 'string' && Number.isSafeInteger(p.grams) && p.grams > 0) &&
      ['deal', 'weigh'].every(k => positive(t.weights[k]) && bandsValid(t.tolerances[k])) &&
      t.script.length > 0 && t.script.every(a => Number.isFinite(a.atMs) && Number.isFinite(a.reactionMs) && roles.includes(a.role) && a.payload?.role === a.role) &&
      exact(t.grades, Object.keys(SERVICE_DESIGN.scoring.grades)) && Object.values(t.grades).every(Number.isFinite) &&
      ['maxEvents', 'maxBytes', 'eventBytes'].every(k => Number.isSafeInteger(t.logLimits[k]) && t.logLimits[k] > 0) && t.logLimits.eventBytes <= SERVICE_DESIGN.logEventBytes;
  } catch { return false; }
}

// Cue origin: stored phase lower bound plus the preceding verified action.
// The hold/target distinction in the mechanic is unrelated to these controls.
export const marketCue = Object.freeze((task, event, previousAtMs = -1) => {
  let scheduledMs;
  if (event.kind === 'place') scheduledMs = task.slots[event.payload.slot]?.scheduledMs;
  else if (event.kind === 'complete') scheduledMs = task.completion.scheduledMs;
  else {
    const c = task.customers.find(c => c.id === event.payload.customerId);
    if (!c) return NaN;
    scheduledMs = c[event.kind === 'greet' ? 'arrivalMs' : ['offer', 'deal'].includes(event.kind) ? 'offerMs' : event.kind === 'scale' ? 'scaleMs' : event.kind === 'weigh' ? 'weighMs' : 'wrapMs'];
  }
  return Math.max(scheduledMs, previousAtMs < 0 ? 0 : previousAtMs + task.retryDelayMs);
});

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || (ctx.role !== undefined && !roles.includes(ctx.role))) return ruleError('invalid_role');
  if (ctx.groupTask !== undefined && ctx.groupTask !== 'stall_pair') return ruleError('invalid_group');
  const design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'ban_hang_cho'), random = serviceRandom(seed);
  if (!row) return ruleError('invalid_design');
  const role = ctx.role ?? 'bay', mode = ctx.groupTask === 'stall_pair' ? 'stall_pair' : 'solo';
  const minimumDurationMs = row.shiftMinutes[0] * 60000, maxDurationMs = row.shiftMinutes[1] * 60000;
  const cueLeadMs = 700, retryDelayMs = 180, durationMs = minimumDurationMs + cueLeadMs;
  const goods = structuredClone(GOODS);
  const order = goods.map(g => g.id);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const slots = order.map((goodId, id) => ({ id, goodId, scheduledMs: 1200 + id * 3800 + Math.floor(random() * 200) - cueLeadMs }));
  const haggle = rank !== 'hoc_viec', seafood = ['tho_ca', 'chu'].includes(rank);
  const customers = Array.from({ length: 3 }, (_, i) => {
    const arrivalMs = 30000 + i * 65000 + Math.floor(random() * 500);
    return { id: 'customer_' + i, arrivalMs, offerMs: arrivalMs + 4300, scaleMs: arrivalMs + 11300, weighMs: arrivalMs + 59300, wrapMs: arrivalMs + 61300,
      targetG: [500, 1000, 1500][Math.floor(random() * 3)], maxBand: .9 + random() * .1, baseMood: Math.floor(random() * 2), patienceMs: 90000 + Math.floor(random() * 30000),
      maxRounds: Math.floor(random() * (design.parameters.marketRounds.maxRounds - design.parameters.marketRounds.minRounds + 1)) + design.parameters.marketRounds.minRounds };
  });
  const marketGoods = design.marketGoods;
  // Only a source-backed explicitly supplied band can produce display currency.
  const moneyAvailable = marketGoods.displayOnly === true && marketGoods.currency === 'đ' && Array.isArray(marketGoods.band) && marketGoods.band.length === 2 && marketGoods.band.every(Number.isFinite) && marketGoods.band[0] >= 0 && marketGoods.band[1] > marketGoods.band[0] && Boolean(marketGoods.source);
  const task = { version: 1, kind: 'service_task', jobId: 'ban_hang_cho', seed, rank, activeRank: rank === 'chu' ? 'tho_ca' : rank, role, mode, haggle, seafood,
    goods, slots, customers, appealSegments: design.parameters.appeal.segments, moodSteps: design.parameters.marketMood.steps,
    rounds: structuredClone(design.parameters.marketRounds), normalizedBand: [...marketGoods.normalizedBand],
    money: { available: moneyAvailable, band: moneyAvailable ? [...marketGoods.band] : null, currency: moneyAvailable ? marketGoods.currency : null, displayOnly: true, source: moneyAvailable ? structuredClone(marketGoods.source) : null },
    portions: [{ id: 'grain', label: '1 g', grams: 1 }, { id: 'scoop', label: '100 g', grams: 100 }], scaleCueG: design.parameters.scale.targetG,
    minimumDurationMs, maxDurationMs, durationMs, cueLeadMs, retryDelayMs, freshnessMs: seafood ? 300000 : 900000,
    completion: { scheduledMs: minimumDurationMs, targetAtMs: durationMs }, stimulusToleranceMs: design.stimulusToleranceMs,
    tolerances: Object.fromEntries(row.beats.map(b => [b.id, structuredClone(b.tolerances)])), weights: Object.fromEntries(row.beats.map(b => [b.id, b.weight])),
    validation: structuredClone(design.validation), grades: structuredClone(design.scoring.grades), frame: structuredClone(design.frame),
    props: row.props.map(id => ({ id, ...structuredClone(design.props[id]) })), cameraPreset: row.camera.default,
    stall: { widthM: 2.4, depthM: 2.4, material: 'green_steel', source: design.props.stall_kit_d3.ref },
    proposal: { goodsVocabulary: true, arrivals: true, moodModel: true, targetGrams: true, freshness: true, cueLeadMs, retryDelayMs,
      npc: 'complementary role follows seeded script only; real member authority belongs to G2/G6f' },
    shared: { slots: structuredClone(slots), customers: structuredClone(customers), duties: { bay: ['place', 'scale', 'weigh', 'wrap'], chao: ['greet', 'offer', 'deal'] } },
    script: [], stimuli: [], logLimits: { maxEvents: 768, eventBytes: design.logEventBytes, maxBytes: 768 * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true } };
  let previous = -1;
  const add = (kind, payload, atMs) => {
    const assigned = kind === 'complete' ? role : owner(kind), event = { kind, payload: { ...payload, role: assigned } };
    const scheduledMs = marketCue(task, event, previous);
    const actualMs = Math.max(atMs, scheduledMs + design.validation.minReactionMs + 80);
    task.script.push({ ...event, role: assigned, atMs: actualMs, reactionMs: actualMs - scheduledMs });
    task.stimuli.push({ id: 'market_' + task.script.length, action: kind, scheduledMs, targetAtMs: actualMs });
    previous = actualMs;
  };
  for (const slot of slots) add('place', { slot: slot.id, goodId: slot.goodId }, slot.scheduledMs + cueLeadMs);
  for (const c of customers) {
    add('greet', { customerId: c.id }, c.arrivalMs + cueLeadMs);
    if (haggle) { add('offer', { customerId: c.id, band: .85 }, c.offerMs + cueLeadMs); add('deal', { customerId: c.id }, c.offerMs + cueLeadMs * 3); }
    for (let n = 0; n < c.targetG / 100; n++) add('scale', { customerId: c.id, portionId: 'scoop', direction: 1 }, c.scaleMs + cueLeadMs + n * 400);
    add('weigh', { customerId: c.id }, c.weighMs + cueLeadMs);
    add('wrap', { customerId: c.id }, c.wrapMs + cueLeadMs);
  }
  add('complete', {}, durationMs);
  return ordinary(task) ? freezeData(task) : ruleError('invalid_design');
});

export const marketProgress = Object.freeze((events, task, nowMs = events?.at?.(-1)?.atMs ?? 0) => {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code] });
  if (!ordinary(task)) return invalid('invalid_task');
  if (!Array.isArray(events) || events.length > task.logLimits.maxEvents || !Number.isFinite(nowMs) || nowMs < 0 || nowMs > task.maxDurationMs) return invalid('invalid_events');
  const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  try { if (bytes(events) > task.logLimits.maxBytes) return invalid('log_limit'); } catch { return invalid('invalid_events'); }
  let lastUserAtMs = -1;
  for (const e of events) {
    if (!exact(e, ['atMs', 'reactionMs', 'kind', 'payload']) || !Number.isFinite(e.atMs) || !Number.isFinite(e.reactionMs) || e.atMs < 0 || e.reactionMs < 0 || e.atMs <= lastUserAtMs || e.atMs > nowMs || !e.payload || (task.mode === 'stall_pair' && e.payload.role !== task.role)) return invalid('invalid_envelope');
    try { if (bytes(e) > task.logLimits.eventBytes) return invalid('event_limit'); } catch { return invalid('invalid_envelope'); }
    lastUserAtMs = e.atMs;
  }
  const npc = task.mode === 'stall_pair' ? task.script.filter(a => a.role !== task.role && a.kind !== 'complete' && a.atMs <= nowMs).map(a => ({ atMs: a.atMs, reactionMs: a.reactionMs, kind: a.kind, payload: a.payload })) : [];
  const all = [...events, ...npc].sort((a, b) => a.atMs - b.atMs), placed = new Map(), used = new Set(), history = [];
  let previous = -1, current = 0, completed = false, appeal = 0;
  const states = task.customers.map(c => ({ id: c.id, greeted: false, rounds: 0, band: null, deal: !task.haggle, decided: !task.haggle, grams: 0, portions: 0, weighed: false, wrapped: false, dealGrade: 'miss', weighGrade: 'miss', mood: null }));
  const freshnessAt = atMs => {
    const seafood = [...placed.values()].filter(p => task.goods.find(g => g.id === p.goodId)?.seafood);
    return task.seafood && seafood.length ? Math.min(...seafood.map(p => Math.max(0, 1 - (atMs - p.atMs) / task.freshnessMs))) : 1;
  };
  for (const e of all) {
    if (completed || e.atMs <= previous || e.atMs > task.maxDurationMs) return invalid('invalid_chain');
    const c = task.customers[current], s = states[current];
    const cueMs = marketCue(task, e, previous);
    if (!checkStimulus(e, { scheduledMs: cueMs }, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
    if (e.payload.role !== (e.kind === 'complete' ? task.role : owner(e.kind))) return invalid('role_mismatch');
    const actionKeys = e.kind === 'place' ? ['slot', 'goodId', 'role'] : e.kind === 'offer' ? ['customerId', 'band', 'role'] : e.kind === 'scale' ? ['customerId', 'portionId', 'direction', 'role'] : e.kind === 'complete' ? ['role'] : ['customerId', 'role'];
    if (!exact(e.payload, actionKeys)) return invalid('invalid_action');
    if (e.kind === 'place') {
      const { slot, goodId } = e.payload;
      if (current !== 0 || s.greeted || !Number.isInteger(slot) || !task.slots[slot] || !task.goods.some(g => g.id === goodId) || placed.has(slot) || used.has(goodId)) return invalid('invalid_placement');
      placed.set(slot, { goodId, atMs: e.atMs }); used.add(goodId);
      const matches = [...placed].filter(([slot, p]) => task.slots[slot].goodId === p.goodId).length;
      appeal = Math.round(task.appealSegments * matches / task.slots.length);
    } else if (e.kind === 'complete') {
      if (current !== task.customers.length || e.atMs < task.durationMs) return invalid('missing_steps');
      completed = true;
    } else {
      if (!c || e.payload.customerId !== c.id || placed.size !== task.slots.length) return invalid('invalid_customer');
      if (e.kind === 'greet') {
        if (s.greeted) return invalid('duplicate_greet'); s.greeted = true;
      } else if (!s.greeted) return invalid('missing_greet');
      else if (e.kind === 'offer') {
        if (!task.haggle || s.decided || s.rounds >= c.maxRounds || !Number.isFinite(e.payload.band) || e.payload.band < task.normalizedBand[0] || e.payload.band > task.normalizedBand[1]) return invalid('invalid_offer');
        s.band = e.payload.band; s.rounds++;
      } else if (e.kind === 'deal') {
        if (!task.haggle || s.decided || s.rounds < task.rounds.minRounds) return invalid('invalid_deal');
        const mood = customerMood(c, [...history, e], { appeal, appealSegments: task.appealSegments, freshness: freshnessAt(e.atMs), nowMs: e.atMs });
        if (!mood.id) return invalid('invalid_mood');
        s.mood = mood; s.deal = s.band <= c.maxBand && mood.id !== 'bo_di'; s.decided = true;
        s.dealGrade = s.deal ? gradeBeat({ priceBand: (s.band - task.normalizedBand[0]) / (task.normalizedBand[1] - task.normalizedBand[0]), mood: mood.id, dealMade: true }, task.tolerances.deal) : 'miss';
      } else if (e.kind === 'scale') {
        const portion = task.portions.find(p => p.id === e.payload.portionId);
        if (!s.decided || s.weighed || !portion || ![1, -1].includes(e.payload.direction)) return invalid('invalid_scale');
        const grams = s.grams + portion.grams * e.payload.direction;
        if (!Number.isSafeInteger(grams) || grams < 0 || grams > c.targetG * 2) return invalid('invalid_scale');
        s.grams = grams; s.portions++;
      } else if (e.kind === 'weigh') {
        if (!s.decided || s.weighed || !s.portions) return invalid('missing_scale');
        s.weighed = true; s.weighGrade = gradeBeat({ relativeWeightError: (s.grams - c.targetG) / c.targetG }, task.tolerances.weigh);
      } else if (e.kind === 'wrap') {
        if (!s.weighed || s.wrapped) return invalid('invalid_wrap');
        s.wrapped = true; current++;
      } else return invalid('unknown_event');
    }
    previous = e.atMs; history.push(e);
  }
  const beats = states.flatMap(s => [
    ...(task.haggle ? [{ id: s.id + ':deal', grade: s.dealGrade, weight: task.weights.deal }] : []),
    { id: s.id + ':weigh', grade: s.weighGrade, weight: task.weights.weigh },
  ]);
  const quality = beatQuality(beats, task.grades);
  if (!Number.isFinite(quality)) return invalid('invalid_grades');
  const freshness = task.slots.map(slot => ({ slot: slot.id, value: placed.has(slot.id) ? Math.max(0, 1 - (nowMs - placed.get(slot.id).atMs) / task.freshnessMs) : 1 }));
  const c = task.customers[current], mood = c ? customerMood(c, history, { appeal, appealSegments: task.appealSegments, freshness: freshnessAt(nowMs), nowMs }) : null;
  return freezeData({ quality, valid: completed, flags: completed ? [] : ['missing_completion'], beats,
    state: { completed, current, previousAtMs: previous, appeal, placed: [...placed].map(([slot, v]) => ({ slot, ...v })), customers: states, freshness, mood, npcRole: task.mode === 'stall_pair' ? roles.find(r => r !== task.role) : null } });
});

export const marketPlugin = definePlugin({ id: 'ban_hang_cho', group: 'service', roles, makeTask, score: (events, task) => marketProgress(events, task),
  minDurationS: task => ordinary(task) ? Math.max(task.minimumDurationMs, task.durationMs) / 1000 : 0 });
