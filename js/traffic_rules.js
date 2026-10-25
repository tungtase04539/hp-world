// Pure road rules, shared by simulation, signal lamps and Node tests. x east, z south.
let clock = () => Date.now();
export const setTrafficClock = fn => { clock = fn; };
export const trafficNow = () => clock() / 1000;
export const CYCLE = 102; // 35 green + 3 amber + 2 clearance per axis; 20 pedestrian + 2 clearance.
export function signalPhase(s, seconds = trafficNow()) {
  const offset = ((Math.sin(Math.round(s.jx/256)*256 * .0123 + Math.round(s.jz/256)*256 * .0371) * 43758.5453) % 1 + 1) % 1 * CYCLE;
  const t = ((seconds + offset) % CYCLE + CYCLE) % CYCLE;
  const u = t - s.phase * 40;
  return { vehicle: u >= 0 && u < 35 ? 2 : u >= 35 && u < 38 ? 1 : 0,
    pedestrian: t >= 80 && t < 100, t };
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
export function vehicleOverlap(a,b,x=a.x,z=a.z,h=a.h) {
  const dx=b.x-x,dz=b.z-z;if(Math.abs(dx)>8 || Math.abs(dz)>8)return false;
  if(a._bodyL==null){a._bodyL=vehicleHalfLength(a);a._bodyW=a.type==='car'?1:.48;a._bodyR=Math.hypot(a._bodyL,a._bodyW);}
  if(b._bodyL==null){b._bodyL=vehicleHalfLength(b);b._bodyW=b.type==='car'?1:.48;b._bodyR=Math.hypot(b._bodyL,b._bodyW);}
  if(dx*dx+dz*dz>(a._bodyR+b._bodyR)**2)return false;
  if(a._bodyAngle!==h){a._bodyAngle=h;a._bodyX=Math.sin(h);a._bodyZ=Math.cos(h);}
  if(b._bodyAngle!==b.h){b._bodyAngle=b.h;b._bodyX=Math.sin(b.h);b._bodyZ=Math.cos(b.h);}
  const al=a._bodyL,bl=b._bodyL,aw=a._bodyW,bw=b._bodyW;
  const ax=a._bodyX,az=a._bodyZ,bx=b._bodyX,bz=b._bodyZ;
  const parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx),margin=.05;
  return Math.abs(dx*ax+dz*az)<al+bl*parallel+bw*cross-margin &&
    Math.abs(-dx*az+dz*ax)<aw+bl*cross+bw*parallel-margin &&
    Math.abs(dx*bx+dz*bz)<bl+al*parallel+aw*cross-margin &&
    Math.abs(-dx*bz+dz*bx)<bw+al*cross+aw*parallel-margin;
}
