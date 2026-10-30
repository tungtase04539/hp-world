// Pure road rules, shared by simulation, signal lamps and Node tests. x east, z south.
let clock = () => Date.now();
export const setTrafficClock = fn => { clock = fn; };
export const trafficNow = () => clock() / 1000;
const mod = (n, d) => ((n % d) + d) % d;
const hashOffset = (x = 0, z = 0, C = 60) => mod(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453, 1) * C;
export const DEFAULT_PLAN = Object.freeze({ C: 60, off: 0, amber: 3, allRed: 2,
  phases: Object.freeze([{ g0: 0, g: 25, arms: [0] }, { g0: 30, g: 25, arms: [1] }]),
  walk: Object.freeze([]) });
export const CYCLE = DEFAULT_PLAN.C;
function planFor(s) {
  const p = s?.plan || DEFAULT_PLAN;
  if (!p.phases?.length) return DEFAULT_PLAN;
  return p;
}
export function signalState(s, seconds = trafficNow()) {
  const plan = planFor(s), C = plan.C || DEFAULT_PLAN.C;
  const t = mod(seconds + (plan.off ?? hashOffset(s?.jx, s?.jz, C)), C);
  const phase = plan.phases[s?.phase ?? 0] || plan.phases[0];
  const g0 = mod(phase.g0 || 0, C), g = Math.max(0, phase.g || 0), u = mod(t - g0, C);
  const amber = plan.amber ?? 3;
  let vehicle = 0, remaining = C - u;
  if (u < g) { vehicle = 2; remaining = g - u; }
  else if (u < g + amber) { vehicle = 1; remaining = g + amber - u; }
  let walk = false, walkRemaining = 0;
  const w = plan.walk?.[s?.phase ?? 0];
  if (w) {
    const start = mod(w[0], C), end = mod(w[1], C), inside = start <= end ? t >= start && t < end : t >= start || t < end;
    walk = inside; walkRemaining = inside ? (start <= end ? end - t : (t >= start ? C - t + end : end - t)) : 0;
  }
  return { vehicle, remaining: Math.max(0, remaining), walk, pedestrian: walk, walkRemaining, t, plan };
}
export function signalPhase(s, seconds = trafficNow()) {
  const st = signalState(s, seconds);
  return { vehicle: st.vehicle, pedestrian: st.walk, t: st.t, remaining: st.remaining };
}
export function poleAspects(s, seconds = trafficNow()) {
  const st = signalState(s, seconds), digits = Math.ceil(st.remaining);
  return { hi: st.vehicle, lo: st.vehicle, cd: st.vehicle, digits, ...st };
}
// The renderer must tick at an aspect/walk boundary even between its 4 Hz ticks.
export function nextSignalTick(signals, seconds) {
  let next=seconds+.25;
  for(const s of signals){const plan=planFor(s),C=plan.C,t=mod(seconds+(plan.off??hashOffset(s.jx,s.jz,C)),C);
    const boundary=b=>{const d=mod(b-t,C);if(d>1e-7)next=Math.min(next,seconds+d);};
    for(const p of plan.phases){boundary(p.g0);boundary(p.g0+p.g);boundary(p.g0+p.g+(plan.amber??3));}
    for(const w of plan.walk||[])if(w){boundary(w[0]);boundary(w[1]);}
  }return next;
}
export function osmTraffic(tags = {}) {
  const v = tags.oneway;
  const oneway = v === '-1' ? 2 : ['yes','1','true'].includes(v) ? 1 :
    ['no','0','false'].includes(v) ? 0 : tags.junction === 'roundabout' ? 1 : 0;
  const number = v => /^\d+$/.test(v || '') && +v > 0 ? +v : undefined;
  return { oneway, explicit: v !== undefined || tags.junction === 'roundabout',
    roundabout: tags.junction === 'roundabout', lanes: number(tags.lanes),
    forward: number(tags['lanes:forward']), backward: number(tags['lanes:backward']),
    turns: tags['turn:lanes'], turnsForward: tags['turn:lanes:forward'], turnsBackward: tags['turn:lanes:backward'] };
}
export const directionAllowed = (e, dir) => !e.oneway || e.oneway === (dir ? 2 : 1);
export function mustStop(colour, speed, distance) {
  return colour === 0 || colour === 1 && distance >= speed * .5 + speed * speed / 7;
}
export function followingSpeed(v, desired, leaderV, gap, dt = .1) {
  const safe = 1.5 + Math.max(0, v * 1.3 + v * (v - leaderV) / (2 * Math.sqrt(3 * 3.5)));
  const acc = 3 * (1 - (v / Math.max(.1, desired)) ** 4 - (safe / Math.max(.1, gap)) ** 2);
  return Math.max(0, Math.min(desired, v + Math.max(-6, acc) * dt, Math.max(0, gap - .5) / dt));
}
export function turnAllowed(e, dir, lane, turn) {
  const t = e.traffic;
  const raw = dir ? t?.turnsBackward : t?.turnsForward;
  const lanes = (raw || (e.oneway ? t?.turns : null))?.split('|');
  if (!lanes) return true;
  const options = lanes[Math.min(lanes.length - 1, Math.max(0, lane))].split(';');
  return options.includes('') || options.includes('none') || options.includes(turn);
}

export const roadPriority = e => e.traffic?.roundabout ? 10 : ({p:5,s:4,t:3,r:2}[e.c] || 1);
export function yieldsTo(a, b, ea, eb) {
  const pa=roadPriority(ea),pb=roadPriority(eb);
  if(pa!==pb)return pa<pb;
  const cross=Math.sin(a.h)* (b.z-a.z)-Math.cos(a.h)*(b.x-a.x);
  return cross>0.2 || Math.abs(cross)<=.2 && a.audioId>b.audioId;
}

export const vehicleHalfLength = a => a._bodyL ?? (a.type==='car'?((a.kind==='van'||a.kind==='truck')?2.9:2.25):1.05);

// Oriented vehicle bodies, including long van/truck variants; no allocations in the spatial-grid hot path.
export function vehicleOverlap(a,b,x=a.x,z=a.z,h=a.h,clearance=0) {
  const dx=b.x-x,dz=b.z-z;if(Math.abs(dx)>8 || Math.abs(dz)>8)return false;
  if(a._bodyL==null){a._bodyL=vehicleHalfLength(a);a._bodyW=a.type==='car'?1:.48;a._bodyR=Math.hypot(a._bodyL,a._bodyW);}
  if(b._bodyL==null){b._bodyL=vehicleHalfLength(b);b._bodyW=b.type==='car'?1:.48;b._bodyR=Math.hypot(b._bodyL,b._bodyW);}
  if(dx*dx+dz*dz>(a._bodyR+b._bodyR)**2)return false;
  if(a._bodyAngle!==h){a._bodyAngle=h;a._bodyX=Math.sin(h);a._bodyZ=Math.cos(h);}
  if(b._bodyAngle!==b.h){b._bodyAngle=b.h;b._bodyX=Math.sin(b.h);b._bodyZ=Math.cos(b.h);}
  const al=a._bodyL,bl=b._bodyL,aw=a._bodyW,bw=b._bodyW;
  const ax=a._bodyX,az=a._bodyZ,bx=b._bodyX,bz=b._bodyZ;
  const parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx),margin=.05-clearance;
  return Math.abs(dx*ax+dz*az)<al+bl*parallel+bw*cross-margin &&
    Math.abs(-dx*az+dz*ax)<aw+bl*cross+bw*parallel-margin &&
    Math.abs(dx*bx+dz*bz)<bl+al*parallel+aw*cross-margin &&
    Math.abs(-dx*bz+dz*bx)<bw+al*cross+aw*parallel-margin;
}
