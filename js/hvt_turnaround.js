// HVT1: one authored connection before the playable bridge boundary. All heights
// and lateral edges follow the two existing surveyed span profiles.
export const HVT_END = Object.freeze({ south: -1536, north: -1575, barrier: -1573, turn: -1556, crossing: -1568 });
const EAST = 738297304, WEST = 930885732;

export function hvtTurnaround(ways) {
  const east = ways.find(w => w.id === EAST && w.kind === 'span');
  const west = ways.find(w => w.id === WEST && w.kind === 'span');
  if (!east || !west) return null;
  const profiles=new WeakMap();
  const at = (w,z) => {
    let pts=profiles.get(w);if(!pts){pts=w.pts.slice().sort((a,b)=>a[1]-b[1]);profiles.set(w,pts);}
    if(z<pts[0][1]||z>pts.at(-1)[1])return null;
    let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m][1]<=z)lo=m;else hi=m;}
    const a=pts[lo],b=pts[hi],t=(z-a[1])/(b[1]-a[1]||1);
    return {x:a[0]+(b[0]-a[0])*t,y:a[2]+(b[2]-a[2])*t+.02};
  };
  if (![east, west].every(w => at(w, HVT_END.south) && at(w, HVT_END.north))) return null;
  // HVTTURN2: exact edges of the rendered ribbons; no overlapping asphalt.
  const edge=(way,side)=>({pts:hvtFrames(way).map(f=>[f.x+f.nx*side*way.w/2,f.z+f.nz*side*way.w/2,f.y])});
  const el=edge(east,-1),er=edge(east,1),wl=edge(west,1),wr=edge(west,-1);
  const section = z => {
    const e = at(east, z), w = at(west, z);
    if (!e || !w) return null; // HVTTURN2: guard endpoints outside the surveyed span.
    const l=at(wl,z),r=at(er,z),gl=at(wr,z),gr=at(el,z);
    return { east:e.x,west:w.x,y:(e.y+w.y)/2,left:l?.x??w.x-west.w/2,right:r?.x??e.x+east.w/2,
      gapLeft:gl?.x??w.x+west.w/2,gapRight:gr?.x??e.x-east.w/2,gapLeftY:gl?.y??w.y,gapRightY:gr?.y??e.y };
  };
  const points = [];
  for (let z = HVT_END.south; z >= HVT_END.north; z--) {
    const s = section(z); points.push([(s.gapLeft + s.gapRight) / 2, z, s.y - .02]);
  }
  const width = Math.max(...points.map(p => { const s = section(p[1]); return s.gapRight - s.gapLeft; }));
  const near = (x, z) => z >= HVT_END.north && z <= HVT_END.south && x >= section(z).left && x <= section(z).right;
  const plan = { ...HVT_END, east, west, section, near, entry: HVT_END.south+300, way: { id: 'hvt1-gap', kind: 'turnaround', w: width, pts: points } };
  hvtWalls(plan); // HVTTURN2: all existing HVT parapets, including the whole median.
  return plan;
}

export function hvtEndBlock(plan, x0, z0, x1, z1, y) {
  if (!plan || !Number.isFinite(y)) return false;
  if (hvtSweep(plan,x0,z0,x1,z1,y)) return true; // HVTTURN2: swept edges, not just a change of way.
  const s = plan.section(plan.barrier);
  return Math.max(x0, x1) >= s.left - 1 && Math.min(x0, x1) <= s.right + 1 &&
    Math.abs(y - s.y) < 3 && Math.min(z0, z1) < plan.barrier && Math.max(z0, z1) >= plan.barrier;
}

export function hvtMedianOpen(plan, x0, z0, x1, z1, y) {
  return !!plan && plan.near(x0, z0) && plan.near(x1, z1) && Math.abs(y - plan.section(z0).y) < 2;
}

export function hvtRescue(plan, p) {
  if (!plan || p.z >= plan.barrier || p.z < plan.barrier - 70 || !Number.isFinite(p.y)) return false;
  const edge = plan.section(plan.barrier), height = edge.y + (p.z - plan.barrier) * .04;
  if (p.x < edge.left - 2 || p.x > edge.right + 2 || Math.abs(p.y - height) > 2) return false;
  const z = plan.turn + 5, safe = plan.section(z);
  Object.assign(p, { x: safe.west, y: safe.y, z });
  return true;
}

export function hvtBoundaryHit(plan, p, r = .45) {
  if (!plan || !Number.isFinite(p.y) || Math.abs(p.z - plan.barrier) > .3 + r) return false;
  const s = plan.section(plan.barrier);
  return p.x >= s.left - r && p.x <= s.right + r && Math.abs(p.y - s.y) < 2;
}

export function hvtRailRuns(frames, plan) {
  const out = []; let run = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i], cuts = [0, 1];
    for (const z of [plan.north, plan.south]) {
      const t = (z - a.z) / (b.z - a.z); if (t > 0 && t < 1) cuts.push(t);
    }
    cuts.sort((a, b) => a - b);
    const lerp = t => t === 0 ? a : t === 1 ? b : Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * t]));
    for (let j = 1; j < cuts.length; j++) {
      const p = lerp(cuts[j - 1]), q = lerp(cuts[j]), z = (p.z + q.z) / 2;
      if (z > plan.north && z < plan.south) { if (run.length > 1) out.push(run); run = []; }
      else { if (!run.length) run.push(p); run.push(q); }
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}

// HVTTURN2: colliders use the SAME sampled ribbon frames as the visible parapets.
// The 42 cm concrete foot and rail form a continuous capsule, including end caps.
export function hvtFrames(way) {
  return way.pts.map((p,i)=>{const a=way.pts[Math.max(0,i-1)],b=way.pts[Math.min(way.pts.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return {x:p[0],z:p[1],y:p[2],nx:-dz/l,nz:dx/l};});
}
function wallPoint(w,x,z){const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,t=Math.max(0,Math.min(1,((x-w.a.x)*dx+(z-w.a.z)*dz)/(dx*dx+dz*dz||1)));return {x:w.a.x+dx*t,z:w.a.z+dz*t,y:w.a.y+(w.b.y-w.a.y)*t};}
function wallDistance(w,x,z){const q=wallPoint(w,x,z);return Math.hypot(x-q.x,z-q.z);}
function candidates(plan,x0,z0,x1=x0,z1=z0,r=3){
  if(!plan?.wallGrid)return [];
  const out=new Set();for(let x=Math.floor((Math.min(x0,x1)-r)/16);x<=Math.floor((Math.max(x0,x1)+r)/16);x++)for(let z=Math.floor((Math.min(z0,z1)-r)/16);z<=Math.floor((Math.max(z0,z1)+r)/16);z++)for(const w of plan.wallGrid.get(x+','+z)??[])out.add(w);return out;
}
function sameLevel(w,x,z,y){const q=wallPoint(w,x,z);return Number.isFinite(y)&&y>=q.y-1.2&&y<=q.y+1.5;}
export function hvtWalls(plan){
  const walls=[],grid=new Map();
  for(const way of [plan.east,plan.west])for(const side of [-1,1]){
    const frames=hvtFrames(way),runs=side===-1?hvtRailRuns(frames,plan):[frames];
    for(const run of runs)for(let i=1;i<run.length;i++){
      const point=f=>({x:f.x+f.nx*side*(way.w/2-.21),z:f.z+f.nz*side*(way.w/2-.21),y:f.y+.02});
      walls.push({a:point(run[i-1]),b:point(run[i]),half:.21,kind:side===-1?'median':'outer'});
    }
  }
  for(const z of [plan.south,plan.north]){const s=plan.section(z);walls.push({a:{x:s.gapLeft,z,y:s.y},b:{x:s.gapRight,z,y:s.y},half:.25,kind:'median-tip'});}
  const s=plan.section(plan.barrier);
  walls.push({a:{x:s.left-.25,z:plan.barrier,y:s.y},b:{x:s.right+.25,z:plan.barrier,y:s.y},half:.3,kind:'end'});
  for(const w of walls)for(let x=Math.floor((Math.min(w.a.x,w.b.x)-.4)/16);x<=Math.floor((Math.max(w.a.x,w.b.x)+.4)/16);x++)for(let z=Math.floor((Math.min(w.a.z,w.b.z)-.4)/16);z<=Math.floor((Math.max(w.a.z,w.b.z)+.4)/16);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(w);}
  plan.walls=walls;plan.wallGrid=grid;
}
export function hvtSweep(plan,x0,z0,x1,z1,y,r=0){
  for(const w of candidates(plan,x0,z0,x1,z1)){
    if(!sameLevel(w,x0,z0,y))continue;
    const d0=wallDistance(w,x0,z0),d1=wallDistance(w,x1,z1),limit=w.half+r;
    if(d1<limit-1e-7&&d1<d0-1e-7)return true; // allow a body already touching a rail to back away
    const dx=x1-x0,dz=z1-z0,ex=w.b.x-w.a.x,ez=w.b.z-w.a.z,den=dx*ez-dz*ex;
    if(Math.abs(den)>1e-10){const ax=w.a.x-x0,az=w.a.z-z0,t=(ax*ez-az*ex)/den,u=(ax*dz-az*dx)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
    const move={a:{x:x0,z:z0,y},b:{x:x1,z:z1,y}};
    if(d0>=limit&&Math.min(wallDistance(move,w.a.x,w.a.z),wallDistance(move,w.b.x,w.b.z))<limit-1e-7)return true;
  }
  return false;
}
export function hvtPushOut(plan,p,r=.45){
  // The car's 2.6 m wheelbase and body corners must stay inside the visible rail.
  const radius=r>=1.2?2.35:r;let moved=false;
  for(let pass=0;pass<3;pass++)for(const w of candidates(plan,p.x,p.z)){
    if(!sameLevel(w,p.x,p.z,p.y))continue;
    const q=wallPoint(w,p.x,p.z),dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz),limit=w.half+radius+.002;
    if(d>=limit)continue;
    let nx=dx/(d||1),nz=dz/(d||1);
    if(d<1e-7){const s=plan.section(p.z);nx=p.x<(s.east+s.west)/2?1:-1;nz=0;if(w.kind==='end'||w.kind==='median-tip'){nx=0;nz=w.kind==='median-tip'&&w.a.z===plan.south?-1:1;}}
    p.x=q.x+nx*limit;p.z=q.z+nz*limit;moved=true;
  }
  return moved;
}

// HVTTURN2: remember deck membership per body, never lift ground-road users.
const deckStates=new WeakMap();
export function hvtRemember(plan,p){
  if(!plan||!Number.isFinite(p.y))return;
  const s=plan.section(p.z);
  if(!s||p.z<plan.barrier-70||p.x<s.left-3||p.x>s.right+3){deckStates.delete(p);return;}
  if(p.x>=s.left&&p.x<=s.right&&p.z>=plan.barrier&&Math.abs(p.y-s.y)<.35)deckStates.set(p,{x:p.x,z:p.z,y:p.y});
}
export function hvtRecoverBody(plan,p){
  const last=deckStates.get(p);if(!last||!plan)return false;
  const s=plan.section(p.z);if(!s||Math.hypot(p.x-last.x,p.z-last.z)>12){deckStates.delete(p);return false;}
  if(p.y>=s.y-.6&&p.x>=s.left-1&&p.x<=s.right+1&&p.z>=plan.barrier-.4)return false;
  const z=plan.south-5,q=plan.section(z);Object.assign(p,{x:q.west,z,y:q.y});deckStates.delete(p);return true;
}

export function hvtRescueFrame(plan,ctx){
  const state=ctx?.pState;if(!state)return false;
  const v=state.mounted,p=v?.pos??state.pos;
  const rescued=hvtRecoverBody(plan,p);
  if(rescued){
    state.pos.copy?state.pos.copy(p):Object.assign(state.pos,p);state.yaw=0;state.vy=0;state.onGround=true;
    if(v){v.heading=0;v.vel=0;v.heave=0;v.pitch=0;v.lean=0;for(const k of ['heave','heaveVel','pitch','pitchVel','lean','leanVel','yawRate','roll','slip','bump','_hF','_hR','_plane'])if(v.feel)v.feel[k]=0;if(v.feel){v.feel._hasRoad=false;v.feel._hasPlane=false;}v.mesh?.position.copy(p);v.mesh?.rotation.set(0,0,0);}
    ctx.player?.group.position.copy(p);if(ctx.cam){ctx.cam.yaw=Math.PI;ctx.cam.snap=true;}
  }
  hvtRemember(plan,p);return rescued;
}
