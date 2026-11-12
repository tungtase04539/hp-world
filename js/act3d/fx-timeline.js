import { FX_DATA } from './fx-data.js';
export const clamp01 = x => Math.max(0, Math.min(1, x));
export function bezier(x, x1, y1, x2, y2) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 18; i++) { const u = 1 - t, p = 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t; if (p < x) lo = t; else hi = t; t = (lo + hi) / 2; }
  const u = 1 - t; return 3*u*u*t*y1 + 3*u*t*t*y2 + t*t*t;
}
export function ease(name, x) {
  if (name === 'lift') return bezier(x,.2,.8,.2,1);
  if (name === 'slide') return bezier(x,.45,0,.2,1);
  if (name === 'stamp') return bezier(x,.2,1.4,.4,1);
  if (name === 'unfurl') return bezier(x,.3,1.25,.5,1);
  if (name === 'topple') return bezier(x,.55,0,.9,.4);
  return clamp01(x);
}
export function timeline(kind, tier = 1, reducedMotion = false, variant = 'xiangqi') {
  const data = FX_DATA.effects[kind]; if (!data) throw new Error('unknown_effect');
  const frames = reducedMotion && data.reducedMotion ? data.reducedMotion : data.frames;
  const particles = {};
  for (const [name,p] of Object.entries(data.particles || {})) particles[name] = reducedMotion ? name === 'confetti' && tier > 0 ? 14 : 0 : p.count[tier];
  const sounds=frames.filter(f=>f.sound).map(f=>({t:f.t,id:f.sound}));
  // Reduced motion changes visual cues, but preserves all audio. Explicit reduced
  // timings take precedence; cues omitted by those rows keep their normal timing.
  if(reducedMotion)for(const f of data.frames)if(f.sound&&!sounds.some(s=>s.id===f.sound))sounds.push({t:f.t,id:f.sound});
  sounds.sort((a,b)=>a.t-b.t);
  return { apiVersion: 1, kind, durationMs: data.durationMs, frames, particles, tier, reducedMotion, variant,
    dom: tier === 0, sounds,
    resultAt: kind === 'lose' ? 1600 : ['win','draw'].includes(kind) ? data.durationMs : null };
}
// The pop is a ballistic rise (apex 67.5 mm); the remaining time travels along the captured row.
export function popHeight(ms) { const t = Math.max(0, ms) / 1000; return Math.max(0, 1.15*t - 4.9*t*t); }
export function paperHeight(seconds,vy){const d=(1-Math.exp(-2.2*seconds))/2.2;return .006+vy*d-2.4*(seconds-d)/2.2;}
export function paperLanding(vy){let lo=0,hi=3;for(let i=0;i<24;i++){const t=(lo+hi)/2;if(paperHeight(t,vy)>0)lo=t;else hi=t;}return hi;}
export function paperOpacity(seconds,landing,reduced=false){return (reduced?clamp01(seconds/.15):1)*(1-clamp01((seconds-(reduced?0:landing)-4)/.6));}
export function toppleAngle(t, disc = false) {
  const x = clamp01(t), base = ease('topple',Math.min(1,x/.7)) * Math.PI/2;
  if (x < .7) return base;
  const q = (x-.7)/.3, bounce = q < .6 ? .060*Math.sin(q/.6*Math.PI) : .025*Math.sin((q-.6)/.4*Math.PI);
  return (disc ? Math.PI/2 + (Math.PI/15-Math.PI/2)*ease('slide',q) : Math.PI/2) - bounce;
}
export function createFxClock(now = () => performance.now()) {
  let origin = now(), frozen = null;
  return { apiVersion:1, start(){origin=now();}, freeze(ms){frozen=ms==null?null:Math.max(0,ms);}, time(){return frozen==null?now()-origin:frozen;}, get frozen(){return frozen;} };
}
// Numeric sampler used by the runner and by the allocation regression; caller owns out.
// @frame
export function sampleCapture(ms, reduced, out, lift = .018) {
  out[0] = reduced ? 1 : ease('slide',(ms-120)/180);
  out[1] = reduced ? 0 : ms < 60 ? lift*ease('lift',ms/60) : lift*(1-clamp01((ms-300)/90));
  out[2] = reduced ? 0 : popHeight(ms-300);
  out[3] = reduced ? 1 : clamp01((ms-300)/420);
}
