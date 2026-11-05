// Source: Claude Design XD2 f1–3, 05/11/2026; verbatim reference below.
// XD2 variant sampler — pure, deterministic, worker-safe (reference implementation for js/gfx/kits/variant.js, XB1).
// sample(kit, seed, ctx) → {params, sig}. Distributions in kit.params:
//   {type:'choice', values:[...], weights:[...]}          discrete (enters the signature unless sig:false)
//   {type:'range', min, max, mode?}                       triangular if mode given, else uniform; quantised by q (default 0.05)
//   {type:'bool', p}                                       Bernoulli
//   {type:'perFloor', of:<param spec>, keep:p}             one draw per upper floor; with probability `keep` repeat the floor below
//   when: {param: [allowed values]} or {param: value}      conditional (param skipped → null) ; ctx overrides any param by name.
export function hash32(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, values, weights) => { const s = weights.reduce((a, b) => a + b, 0); let x = r() * s; for (let i = 0; i < values.length; i++) { x -= weights[i]; if (x <= 0) return values[i]; } return values[values.length - 1]; };
const tri = (r, a, b, c) => { const u = r(), f = (c - a) / (b - a); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); };
const q = (v, s = 0.05) => Math.round(v / s) * s;

function okWhen(when, P) {
  if (!when) return true;
  for (const [k, v] of Object.entries(when)) { const cur = P[k]; if (Array.isArray(v) ? !v.includes(cur) : typeof v === 'object' ? !(cur >= v.min && cur <= v.max) : cur !== v) return false; }
  return true;
}
function draw(r, spec, P) {
  if (spec.type === 'choice') { const w = spec.weightsBy ? (spec.weightsBy[String(P[spec.weightsKey])] || spec.weights) : spec.weights; return pick(r, spec.values, w); }
  if (spec.type === 'range') return +q(spec.mode != null ? tri(r, spec.min, spec.max, spec.mode) : spec.min + r() * (spec.max - spec.min), spec.q || 0.05).toFixed(3);
  if (spec.type === 'bool') return r() < spec.p;
  throw new Error('spec type ' + spec.type);
}
export function sampleOnce(kit, seed, ctx = {}) {
  const r = rng(seed), P = {};
  for (const [name, spec] of Object.entries(kit.params)) {
    if (name in ctx) { P[name] = ctx[name]; r(); continue; }
    if (!okWhen(spec.when, P)) { P[name] = null; r(); continue; }
    if (spec.type === 'perFloor') {
      const n = Math.max(0, (P.floors || 1) - 1), arr = [];
      for (let i = 0; i < n; i++) arr.push(i > 0 && r() < spec.keep ? arr[i - 1] : draw(r, spec.of, P));
      P[name] = arr;
    } else P[name] = draw(r, spec, P);
  }
  return P;
}
export function signature(kit, P) {
  const keys = Object.entries(kit.params).filter(([, s]) => s.sig !== false).map(([k]) => k);
  const parts = keys.map((k) => { const v = P[k]; if (typeof v === 'number') { const b = kit.params[k].sigBucket; return b ? Math.round(v / b) : v; } return Array.isArray(v) ? v.join('.') : String(v); });
  return kit.family + ':' + hash32(parts.join('|')).toString(36);
}
// "looks different" between two neighbours: count differing KEY params (kit.neighbourKeys)
export function visualDistance(kit, A, B) { let d = 0; for (const k of kit.neighbourKeys) { const a = JSON.stringify(A[k]), b = JSON.stringify(B[k]); if (a !== b) d++; } return d; }
// Neighbour-constrained sample: redraw (seed, k) up to `tries` until sig not in `avoidSigs` and distance to each immediate neighbour ≥ kit.minNeighbourDistance
export function sample(kit, seed, ctx = {}, near = { sigs: new Set(), adj: [] }, tries = 12) {
  let best = null, bestD = -1;
  for (let k = 0; k < tries; k++) {
    const P = sampleOnce(kit, hash32(seed + ':' + k), ctx), sig = signature(kit, P);
    if (near.sigs.has(sig)) continue;
    const d = near.adj.length ? Math.min(...near.adj.map((A) => visualDistance(kit, A, P))) : 99;
    if (d >= kit.minNeighbourDistance) return { params: P, sig, tries: k + 1, dist: d };
    if (d > bestD) { best = { params: P, sig, tries: k + 1, dist: d }; bestD = d; }
  }
  return best || (() => { const P = sampleOnce(kit, hash32(seed + ':x'), ctx); return { params: P, sig: signature(kit, P), tries, dist: 0, forced: true }; })();
}
