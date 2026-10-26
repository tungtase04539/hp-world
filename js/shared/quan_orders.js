// P04b/P05 street-stall order loop. Pure state transitions keep the server/client
// adapters deterministic and make retries safe without trusting presentation data.
export const QUAN_ORDER_VERSION = 1;
export const QUAN_ORDER_WINDOW_MS = 12_000;
export const QUAN_ORDER_HANDOFF_MS = 3_000;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export const ORDER_VARIANTS = Object.freeze([
  { id: 'mild-greens', spice: 'mild', greens: 'extra', vi: 'Ít cay, nhiều rau', en: 'Mild, extra greens' },
  { id: 'hot-balanced', spice: 'hot', greens: 'regular', vi: 'Cay vừa, đủ rau', en: 'Hot, regular greens' },
  { id: 'no-chilli', spice: 'none', greens: 'regular', vi: 'Không cay, đủ rau', en: 'No chilli, regular greens' },
]);

function rng(seed) {
  let x = (Number(seed) >>> 0) || 1;
  return () => ((x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296);
}

export function createQuanOrder(seed = 1, now = Date.now()) {
  const r = rng(seed);
  const variant = ORDER_VARIANTS[Math.floor(r() * ORDER_VARIANTS.length)];
  return { version: QUAN_ORDER_VERSION, id: `order-${(seed >>> 0).toString(36)}`, variant: variant.id,
    state: 'triage', createdAt: now, expiresAt: now + QUAN_ORDER_WINDOW_MS,
    handoffUntil: 0, selected: null, attempts: 0, cues: ['bell', 'subtitle', 'choice'] };
}

export function orderVariant(order) { return ORDER_VARIANTS.find(v => v.id === order?.variant) || null; }

export function chooseQuanOrder(order, choice, now = Date.now()) {
  if (!order || order.state !== 'triage') return { ok: false, error: 'order_not_ready', order };
  if (now > order.expiresAt) return { ok: false, error: 'order_expired', order: { ...order, state: 'expired' } };
  const selected = ORDER_VARIANTS.find(v => v.id === choice);
  if (!selected) return { ok: false, error: 'invalid_choice', order };
  const target = orderVariant(order);
  const exact = selected.id === target.id;
  const partial = selected.spice === target.spice || selected.greens === target.greens;
  const score = exact ? 1 : partial ? 0.55 : 0;
  const next = { ...order, selected: selected.id, score, attempts: order.attempts + 1,
    state: 'cooking', handoffUntil: now + QUAN_ORDER_HANDOFF_MS, cues: ['sizzle', exact ? 'warm' : 'nudge'] };
  return { ok: true, exact, score, order: next };
}

export function completeQuanOrder(order, now = Date.now(), handoff = 'hot') {
  if (!order || order.state !== 'cooking') return { ok: false, error: 'order_not_cooking', order };
  if (now < order.handoffUntil) return { ok: false, error: 'handoff_early', remainingMs: order.handoffUntil - now, order };
  if (!['hot', 'takeaway'].includes(handoff)) return { ok: false, error: 'invalid_handoff', order };
  const timing = clamp(1 - Math.max(0, now - order.handoffUntil) / QUAN_ORDER_WINDOW_MS, 0, 1);
  const reward = Math.round(100 * (0.5 + (order.score || 0) * 0.5) * (0.75 + timing * 0.25));
  return { ok: true, reward, feedback: order.score === 1 ? 'perfect' : order.score > 0 ? 'adjusted' : 'missed',
    order: { ...order, state: 'complete', completedAt: now, handoff, cues: ['ding', 'receipt'] } };
}
