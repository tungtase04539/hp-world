// Pure policy shared by QA and the local crowd. Never awards quest progress.
export const NPC4_BUDGETS = Object.freeze([
  { total: 24, near: 2, mid: 6, far: 16 }, { total: 56, near: 6, mid: 18, far: 32 },
  { total: 112, near: 12, mid: 36, far: 64 }, { total: 176, near: 20, mid: 60, far: 96 },
]);
export function npc4Budget(tier, named = 0) {
  const b = NPC4_BUDGETS[Math.max(0, Math.min(3, tier | 0))];
  return { ...b, ambient: Math.max(0, b.total - named) };
}
export function shiftOpen(ranges, hour, gate, features = {}) {
  if (!Number.isFinite(hour) || hour < 0 || hour >= 24 || gate && features[gate] !== true) return false;
  return (ranges ?? [[0, 24]]).some(([a, b]) => a <= b ? hour >= a && hour < b : hour >= a || hour < b);
}
export function chooseLOD(distance, previous, tier) {
  const [near, mid, far] = tier === 0 ? [12, 30, 80] : tier === 1 ? [22, 45, 110] : [28, 55, 140];
  const h = 4;
  if (distance > far + (previous === 'far' ? h : 0)) return 'hidden';
  if (distance < near + (previous === 'near' ? h : -h)) return 'near';
  if (distance < mid + (previous === 'mid' ? h : -h)) return 'mid';
  return 'far';
}
export function safeNpcPoint(x, z, { radius = Infinity, ground, water, blocked, road, forbidden, occupied = [] }) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) >= radius - 4) return false;
  if (!Number.isFinite(ground(x, z)) || water?.(x, z) < 1.2 || blocked?.(x, z)) return false;
  if (forbidden?.(x, z)) return false;
  const surface = road?.(x, z) ?? 0;
  if (surface > .05 && surface < .2) return false; // carriageway, never a crossing fallback
  return !occupied.some(p => Math.hypot(x - p.x, z - p.z) < (p.clearance ?? 1.8));
}
export function npc4Phase(role, hour, elapsed, distance, lastGreet = -Infinity, features = {}) {
  if (!shiftOpen(role.schedule, hour, role.featureGate, features)) return 'OFF_SHIFT';
  if (distance < 2) return 'YIELD';
  if (distance <= 4 && elapsed - lastGreet >= 30) return 'GREET';
  const period = Math.max(8, role.loopSeconds ?? 24), phase = elapsed % period;
  if (phase < period * .1) return 'COMMUTE';
  if (phase < period * .16) return 'RESERVE_SLOT';
  if (phase >= period * .92) return 'LEAVE';
  return phase < period * .78 ? 'WORK' : 'BREAK';
}
export function identityKey(role, index) { return `${role.base}:${index % 3}:${index % 2}:${index % 4}`; }

// Stable per-resident timetable. Crowds change with local time without
// rerolling a person's face or outfit as the player walks between districts.
export function authoredShift(kind, hour, seed) {
  if (!Number.isFinite(hour)) return true;
  const h = ((hour % 24) + 24) % 24;
  const morning = h >= 5 && h < 9, evening = h >= 17 && h < 23, overnight = h >= 23 || h < 5;
  const density = kind === 'walk' ? morning ? .82 : evening ? .88 : overnight ? .25 : .68
    : kind === 'sit' ? morning ? .5 : evening ? .83 : overnight ? .2 : .67
    : morning ? .72 : evening ? .78 : overnight ? .32 : .75;
  return ((Math.imul(seed | 0, 2654435761) >>> 0) / 4294967296) < density;
}

export function storyBase(data = {}, seed = 0) {
  const age = String(data.ageBand ?? data.age ?? '').toLowerCase();
  const gender = String(data.gender ?? data.sex ?? '').toLowerCase();
  const female = /female|woman|girl|nữ|nu\b/.test(gender);
  const male = !female && /male|man|boy|nam/.test(gender);
  if (/teen|youth|student|adolesc|thiếu niên|học sinh/.test(age)) return female ? 'P8' : 'P5';
  if (/elder|senior|old|cao tuổi|lớn tuổi/.test(age)) return female ? 'P7' : 'P4';
  const work = String(data.role ?? data.occupation ?? data.job ?? '').toLowerCase();
  if (/fisher|porter|dock|worker|thợ|cảng|ngư dân/.test(work)) return 'P3';
  if (data.scheme?.hat === 'nonla') return female ? 'P1' : 'P3';
  const choices = female ? ['P1','P2','P6'] : male ? ['P3','P4'] : ['P1','P2','P3','P6'];
  return choices[(seed >>> 0) % choices.length];
}

// Indexed physical carriageways and rail corridors also cover gaps in rendered surface queries.
export function makeCorridorGuard(roads, rails, halfWidth) {
  const grid = new Map(), cell = 32;
  const add = (pts, width) => { for (let i=1;i<pts.length;i++) {
    const [ax,az]=pts[i-1], [bx,bz]=pts[i], dx=bx-ax,dz=bz-az,ll=dx*dx+dz*dz;
    if(!ll)continue;const segment={ax,az,dx,dz,ll,width};
    for(let x=Math.floor((Math.min(ax,bx)-width)/cell);x<=Math.floor((Math.max(ax,bx)+width)/cell);x++)
      for(let z=Math.floor((Math.min(az,bz)-width)/cell);z<=Math.floor((Math.max(az,bz)+width)/cell);z++){
        const key=x+':'+z,list=grid.get(key)||[];list.push(segment);grid.set(key,list);
      }
  }};
  for(const road of roads)if(!['w','h'].includes(road.c))add(road.pts,halfWidth(road)+.5);
  for(const rail of rails)add(rail.pts,3.2);
  return (x,z)=>(grid.get(Math.floor(x/cell)+':'+Math.floor(z/cell))||[]).some(s=>{
    const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.ll));
    return Math.hypot(x-s.ax-t*s.dx,z-s.az-t*s.dz)<s.width;
  });
}

// Short connected work routes are certified against the same slot safety query, including every segment.
export function activityLoop(home,angle,isSafe) {
  const points=[{x:home.x,z:home.z}];
  const clear=(a,b)=>{const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.35);for(let i=0;i<=n;i++)if(!isSafe(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true;};
  for(const distance of [4,2])for(let k=0;k<8&&points.length<3;k++){
    const a=angle+k*Math.PI/4,p={x:home.x+Math.cos(a)*distance,z:home.z+Math.sin(a)*distance};
    if(points.every(v=>Math.hypot(v.x-p.x,v.z-p.z)>1.5)&&clear(points.at(-1),p)&&clear(p,home))points.push(p);
  }
  if(points.length<2)return null;
  points.push(points[0]);const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.z-points[i].z));
  return {points,lengths,total:lengths.reduce((n,v)=>n+v,0)};
}
export function activityPoint(route,distance,out={}) {
  let d=((distance%route.total)+route.total)%route.total;
  for(let i=0;i<route.lengths.length;i++){
    const length=route.lengths[i];if(d<=length||i===route.lengths.length-1){const a=route.points[i],b=route.points[i+1],t=d/length;out.x=a.x+(b.x-a.x)*t;out.z=a.z+(b.z-a.z)*t;out.yaw=Math.atan2(b.x-a.x,b.z-a.z);return out;}d-=length;
  }
  return out;
}
