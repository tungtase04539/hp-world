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
const quantize = (value, spec) => +Math.max(spec.min, Math.min(spec.max, q(value, spec.q || 0.01))).toFixed(6);
function gamma(r, shape) {
  if (!(shape > 0)) throw new Error('beta shape must be positive');
  if (shape < 1) return gamma(r, shape + 1) * Math.pow(Math.max(Number.MIN_VALUE, r()), 1 / shape);
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { const x = Math.sqrt(-2 * Math.log(Math.max(Number.MIN_VALUE, r()))) * Math.cos(2 * Math.PI * r()); let v = 1 + c * x; if (v <= 0) continue; v *= v * v; const u = r(); if (u < 1 - .0331 * x ** 4 || Math.log(u) < .5 * x*x + d * (1-v+Math.log(v))) return d*v; }
}
function draw(r, spec, P) {
  if (spec.ctxOnly) { r(); return spec.default; }
  if (spec.type === 'perFloor') {
    const n = spec.countKey ? Math.max(0, P[spec.countKey] ?? spec.defaultCount ?? 0) : Math.max(0, (P.floors || 1) - (spec.grid?.includeGround ? 0 : 1));
    if (spec.grid?.pattern === 'doors') {
      if(P[spec.grid.openKey]===spec.grid.openValue)return Array(n).fill('O');
      const count=Math.max(1,Math.min(n-1,Math.round(n*P[spec.grid.ratioKey]))),doors=new Set();let attempts=0;
      while(doors.size<count){const i=Math.floor(r()*n);if(P[spec.grid.adjacentKey]||(!doors.has(i-1)&&!doors.has(i+1))||++attempts>40)doors.add(i);}
      return Array.from({length:n},(_,i)=>doors.has(i)?'D':'W');
    }
    if(spec.grid?.pattern === 'stacks') {
      const rows=[];
      for(let i=0;i<n;i++){const kind=draw(r,spec.of,P),height=draw(r,spec.grid.heightSpec,P),colours=[];let last=null;
        for(let j=0;j<height;j++){let c=draw(r,spec.grid.colourSpec,P);if(c===last)c=draw(r,spec.grid.colourSpec,P);last=c;colours.push(r()<spec.grid.rustP?'rust':c);}
        rows.push([kind,height,...colours].join('/'));
      }return rows;
    }
    const columns = spec.grid ? Math.max(1, P[spec.grid.columnsKey] ?? spec.grid.defaultColumns ?? 1) : 1, arr = [];
    for (let i=0; i<n; i++) for (let j=0; j<columns; j++) arr.push(i>(spec.grid?.includeGround?1:0) && r()<spec.keep ? arr[(i-1)*columns+j] : draw(r,i===0&&spec.grid?.groundOf?spec.grid.groundOf:spec.of,P));
    return arr;
  }
  if (spec.type === 'choice') { const w = spec.weightsBy ? (spec.weightsBy[String(P[spec.weightsKey])] || spec.weights) : spec.weights; return pick(r, spec.values, w); }
  if (spec.type === 'range') return +q(spec.mode != null ? tri(r, spec.min, spec.max, spec.mode) : spec.min + r() * (spec.max - spec.min), spec.q || 0.05).toFixed(3);
  if (spec.type === 'bool') { const e = spec.pExpr; const p = e ? e.base + Object.entries(e.coef).reduce((sum, [k,v]) => sum + v * (Number(P[k]) || 0), 0) : spec.p; return r() < Math.max(0, Math.min(1, p)); }
  if (spec.type === 'int') return spec.min + Math.floor(r() * (spec.max - spec.min + 1));
  if (spec.type === 'normal') { const z = Math.sqrt(-2 * Math.log(Math.max(Number.MIN_VALUE, r()))) * Math.cos(2 * Math.PI * r()); return quantize(Math.min(spec.max, Math.max(spec.min, spec.mu + spec.sd * z)), spec); }
  if (spec.type === 'beta') { const a = gamma(r, spec.a), b = gamma(r, spec.b); return quantize(spec.min + (spec.max - spec.min) * a / (a + b), spec); }
  if (spec.type === 'switch') return draw(r, spec.cases[String(P[spec.key])] || spec.cases.default || {type:'choice',values:[null],weights:[1]}, P);
  throw new Error('spec type ' + spec.type);
}
export function sampleOnce(kit, seed, ctx = {}) {
  const sequential = rng(seed), P = {};
  for (const [name, spec] of Object.entries(kit.params)) {
    const r = kit.rngMode === 'salted' ? rng(hash32(seed + ':' + name)) : sequential;
    if (name in ctx) { P[name] = ctx[name]; r(); continue; }
    if (!okWhen(spec.when, P)) { P[name] = null; r(); continue; }
    if (spec.type === 'perFloor' && !spec.grid && !spec.countKey) {
      const n = Math.max(0, (P.floors || 1) - 1), arr = [];
      for (let i = 0; i < n; i++) arr.push(i > 0 && r() < spec.keep ? arr[i - 1] : draw(r, spec.of, P));
      P[name] = arr;
    } else P[name] = draw(r, spec, P);
  }
  return P;
}
export function signature(kit, P) {
  const keys = kit.sigKeys || Object.entries(kit.params).filter(([, s]) => s.sig !== false).map(([k]) => k);
  const parts = keys.map((k) => { const v = P[k]; if (typeof v === 'number') { const b = kit.params[k].sigBucket; return b ? Math.round(v / b) : v; } return Array.isArray(v) ? v.join('.') : String(v); });
  return kit.family + ':' + hash32(parts.join('|')).toString(36);
}
// "looks different" between two neighbours: count differing KEY params (kit.neighbourKeys)
export function visualDistance(kit, A, B) { let d = 0; for (const k of (kit.neighbour?.keys || kit.neighbourKeys)) { const a = JSON.stringify(A[k]), b = JSON.stringify(B[k]); if (a !== b) d++; } return d; }
// Neighbour-constrained sample: redraw (seed, k) up to `tries` until sig not in `avoidSigs` and distance to each immediate neighbour ≥ kit.minNeighbourDistance
export function sample(kit, seed, ctx = {}, near = { sigs: new Set(), adj: [] }, tries = 12) {
  if (arguments.length < 5 && kit.neighbour?.tries) tries = kit.neighbour.tries;
  let best = null, bestD = -1;
  for (let k = 0; k < tries; k++) {
    const P = sampleOnce(kit, hash32(seed + ':' + k), ctx), sig = signature(kit, P);
    if (near.sigs.has(sig)) continue;
    const d = near.adj.length ? Math.min(...near.adj.map((A) => visualDistance(kit, A, P))) : 99;
    if (d >= (kit.neighbour?.minDistance ?? kit.minNeighbourDistance)) return { params: P, sig, tries: k + 1, dist: d };
    if (d > bestD) { best = { params: P, sig, tries: k + 1, dist: d }; bestD = d; }
  }
  if (kit.neighbour?.force?.length) {
    if (!best) { const P = sampleOnce(kit, hash32(seed + ':x'), ctx); best = {params:P,sig:signature(kit,P),tries,dist:0,forced:true}; }
    let changed = false;
    for (const key of kit.neighbour.force) {
      if (key in ctx) continue;
      let spec = kit.params[key]; while (spec?.type === 'switch') spec = spec.cases[String(best.params[spec.key])] || spec.cases.default;
      const values = spec?.type === 'bool' ? [false,true] : spec?.values;
      if (!values?.length) continue;
      const index=values.indexOf(best.params[key]);
      for (let j=1;j<=values.length;j++) { const value=values[(index+j)%values.length]; if (near.adj.every(a=>JSON.stringify(a[key])!==JSON.stringify(value))) { changed ||= value!==best.params[key]; best.params[key]=value; break; } }
    }
    if(changed) { best.sig=signature(kit,best.params); best.dist=near.adj.length?Math.min(...near.adj.map(a=>visualDistance(kit,a,best.params))):99; }
    best.forced=true;
    return best;
  }
  return best || (() => { const P = sampleOnce(kit, hash32(seed + ':x'), ctx); return { params: P, sig: signature(kit, P), tries, dist: 0, forced: true }; })();
}

// k = 'x' reproduces the reference exhaustion draw. Numeric k is an unbounded retry index.
export function variantOf(kit, seed, k, ctx = {}) { return sampleOnce(kit, hash32(seed + ':' + k), ctx); }
