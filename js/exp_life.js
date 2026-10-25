// EXP-LIFE: CPU definitions and transactional tile ownership. Opt-in consumer API;
// no second core population, renderer, clock, timer or global clearance singleton.
import { buildRoadGraph, edgePoint } from './roadgraph.js';
import { createJunctionControl } from './traffic_control.js';
import { directionAllowed, osmTraffic, signalPhase, turnAllowed } from './traffic_rules.js';
import { npc4Budget, safeNpcPoint } from './npc4_policy.js';
import { propFitsCarriageway } from './clearance.js';
import { roadHW, SIDEWALK_TOP } from './xsection.js';

export const LIFE_BUDGETS = Object.freeze([
  { tiles: 4, vehicles: 24, trees: 64, props: 80 },
  { tiles: 9, vehicles: 56, trees: 160, props: 200 },
  { tiles: 16, vehicles: 112, trees: 320, props: 400 },
  { tiles: 25, vehicles: 176, trees: 560, props: 700 },
].map(Object.freeze));
const ROLES = { residential: ['24','26','32','36'], commercial: ['01','02','08','12','24','37'], park: ['26','33','37','38','39'] };
const tileAt = (x,z) => `${Math.floor(x/250)}_${Math.floor(z/250)}`;
const rank = id => { let h=2166136261; for(const c of String(id)) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; };
const order = (a,b) => rank(a.id)-rank(b.id) || String(a.id).localeCompare(String(b.id));
const inside = (p,x,z) => { let yes=false; for(let i=0,j=p.length-1;i<p.length;j=i++) {
  const a=p[i],b=p[j]; if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
} return yes; };
const inBuilding = (b,x,z) => inside(b.p||[],x,z) && !(b.holes||[]).some(p=>inside(p,x,z));
const groundRoad = r => !r.bridge && !(r.layer>0) && !(r.layer<0);
function segmentDistance(x,z,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
function normalizeRoad(r) {
  // HPDT preserves OSM -1 as 2; do not reverse points and reverse the rule twice.
  const traffic=r.traffic || (r.tags?osmTraffic(r.tags):{oneway:r.oneway??0,lanes:r.lanes});
  return {...r,traffic,pts:r.pts.map(p=>p.slice())};
}
function zoneAt(x,z,layers) {
  for(const b of layers.buildings) if(['retail','commercial','shop','mall'].includes(b.kind)) {
    if(b.p?.some(p=>Math.hypot(x-p[0],z-p[1])<45)) return 'commercial';
  }
  for(const l of layers.landuse) {
    if(l.p && inside(l.p,x,z) && ['park','recreation_ground','grass'].includes(l.kind||l.type)) return 'park';
    // ESA tree/grass cover is not evidence of a public park. No guessed park roles.
  }
  return 'residential';
}

/** Pure snapshot. Pass all resident layers, including the neighbour halo; adapters
 * must retain core ownership inside coreRadius and provide real ground/surface tests.
 * NPC budget is the remaining N4 budget after named + core ambient, never additive.
 */
export function planTileLife(tiles,{tier=1,coreRadius=1600,coreNpcCount=0,coreVehicleCount=0,
  ground=()=>2,surfaceAt=()=>0,water=()=>false,blocked=()=>false,
  footprints={},junctions=[]}={}) {
  tier=Math.max(0,Math.min(3,tier|0));
  const used=n=>Number.isFinite(n)?Math.max(0,Math.ceil(n)):0;
  const budget={...LIFE_BUDGETS[tier],vehicles:Math.max(0,LIFE_BUDGETS[tier].vehicles-used(coreVehicleCount)),
    npcs:npc4Budget(tier,used(coreNpcCount)).ambient};
  const layers=Object.fromEntries(['roads','sidewalks','junctions','buildings','water','landuse','trees','props'].map(k=>[k,[]]));
  const ids=new Set(tiles.map(t=>t.id));
  if(ids.size!==tiles.length || tiles.length>budget.tiles) throw Error('life_tile_budget_or_duplicate');
  for(const kind of Object.keys(layers)) {
    const seen=new Map();
    for(const t of [...tiles].sort((a,b)=>a.id.localeCompare(b.id))) for(const v of t.layers?.[kind]||[]) {
      if(v.id==null) throw Error(`life_missing_id:${kind}`);
      if(!seen.has(v.id)) seen.set(v.id,v);
    }
    layers[kind]=[...seen.values()].sort(order);
  }
  const roads=layers.roads.filter(groundRoad).map(normalizeRoad);
  const graph=buildRoadGraph(roads,{radius:Infinity,margin:0});
  // Only painted/engine-trimmed arms can define an authoritative stop line.
  // HPDT's {at,roadIds} junctions alone do not establish signals or stop stripes.
  const control=createJunctionControl(graph,{junctions:[...layers.junctions.filter(j=>j.arms),...junctions]});
  const lanes=[];
  graph.edges.forEach((e,ei)=>{ for(const dir of [0,1]) if(directionAllowed(e,dir)) {
    const t=e.traffic, count=Math.min(8,Math.max(1,(dir?t?.backward:t?.forward) ||
      (e.oneway?t?.lanes:Math.floor((t?.lanes||2)/2)) || 1));
    const geometryId=`${e.osmId}:${e.xs[0]},${e.zs[0]}:${e.xs.at(-1)},${e.zs.at(-1)}`;
    for(let lane=0;lane<count;lane++) lanes.push({id:`${geometryId}:${dir}:${lane}`,edge:ei,dir,lane,
      offset:e.oneway ? -e.hw+(lane+.5)*2*e.hw/count : (lane+.5)*e.hw/count,
      allows:turn=>turnAllowed(e,dir,lane,turn)});
  }});
  // Query complete resident roads as well as rendered junction asphalt. Checking
  // the seed alone misses crossing streets and wider model supports (fix-lamps).
  const carriage=(x,z,r=0)=> {
    const s=surfaceAt(x,z); if(s>.05&&s<.2) return true;
    return roads.some(way=>way.pts.some((p,i)=>i&&segmentDistance(x,z,way.pts[i-1],p)<=roadHW(way)+r));
  };
  const occupied=(x,z)=>blocked(x,z)||layers.buildings.some(b=>inBuilding(b,x,z));
  const wet=(x,z)=>water(x,z)||layers.water.some(w=>inside(w.p||[],x,z))||layers.landuse.some(l=>{
    if(!l.values)return false;
    const ix=Math.floor((x-l.origin[0])/l.step),iz=Math.floor((z-l.origin[1])/l.step);
    return ix>=0&&iz>=0&&ix<l.width&&iz<l.height&&[0,80,90,95].includes(l.values[iz*l.width+ix]);
  });
  const owned=(x,z)=>ids.has(tileAt(x,z)) && Math.hypot(x,z)>=coreRadius;
  const yAt=(x,z)=>{const y=ground(x,z),s=surfaceAt(x,z); return y+(s>.05?s:0);};
  const npc=[],trees=[],props=[],vehicles=[];
  for(const lane of lanes) {
    const e=graph.edges[lane.edge];
    for(let s=18;s<e.L-12;s+=35) {
      const p=edgePoint(e,lane.dir,s,{}),x=p.x-p.tz*lane.offset,z=p.z+p.tx*lane.offset;
      if(!owned(x,z))continue;
      const id=`vehicle:${lane.id}:${s}`;
      vehicles.push({id,tile:tileAt(x,z),edge:lane.edge,dir:lane.dir,lane:lane.lane,s,
        x,z,type:rank(id)%5?'bike':'car'});
    }
  }
  const safety={ground,water:(x,z)=>wet(x,z)?0:Infinity,blocked:occupied,forbidden:carriage,
    road:surfaceAt,occupied:[...layers.trees,...layers.props].filter(s=>s.at).map(s=>({x:s.at[0],z:s.at[1],clearance:1.8}))};
  for(const s of layers.sidewalks) for(let i=1;i<s.pts.length;i++) {
    const a=s.pts[i-1],b=s.pts[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(s.outer-s.inner<1.2)continue;
    for(let d=10;d<len-6;d+=18) {
      const offset=(s.inner+s.outer)/2,tx=(b[0]-a[0])/len,tz=(b[1]-a[1])/len;
      const x=a[0]+tx*d-tz*offset*s.side,z=a[1]+tz*d+tx*offset*s.side;
      if(!owned(x,z)||!safeNpcPoint(x,z,safety))continue;
      const id=`${s.id}:${i}:${d}`,zone=zoneAt(x,z,layers),roles=ROLES[zone];
      const n={id,x,z,y:ground(x,z)+SIDEWALK_TOP,tile:tileAt(x,z),zone,roleId:roles[rank(id)%roles.length],clearance:1.8};
      npc.push(n);safety.occupied.push(n);
    }
  }
  for(const kind of ['trees','props']) for(const s of layers[kind]) {
    const [x,z]=s.at||[]; if(!Number.isFinite(x)||!Number.isFinite(z)||!owned(x,z)||wet(x,z)||occupied(x,z))continue;
    const foot=footprints[s.kind];
    // Real kit footprints are required for furniture: never pretend the anchor
    // proves that a bench/low crossbar is clear. Trees use the planting disc.
    if(kind==='props'&&!foot)continue;
    if(carriage(x,z,s.radius??.3))continue;
    if(foot&&!propFitsCarriageway(foot,{x,z,heading:s.heading||0,sc:s.sc},carriage))continue;
    const y=yAt(x,z);if(!Number.isFinite(y))continue;
    (kind==='trees'?trees:props).push({...s,x,z,y,tile:tileAt(x,z)});
  }
  npc.sort(order);trees.sort(order);props.sort(order);vehicles.sort(order);
  npc.length=Math.min(npc.length,budget.npcs); trees.length=Math.min(trees.length,budget.trees); props.length=Math.min(props.length,budget.props);
  vehicles.length=Math.min(vehicles.length,budget.vehicles);
  return {graph,lanes,control,npc,trees,props,vehicles,budget,roads,
    signal:(approach,seconds)=>signalPhase(approach,seconds),
    lanePoint(lane,distance) { const p=edgePoint(graph.edges[lane.edge],lane.dir,distance,{});
      return {...p,x:p.x-p.tz*lane.offset,z:p.z+p.tx*lane.offset}; },
    counts:{tiles:tiles.length,npcs:npc.length,trees:trees.length,props:props.length,vehicles:vehicles.length}};
}

/** Consumer.prepare(next) creates detached kit/N4/traffic resources and returns
 * {commit(),dispose()}. commit switches populations atomically (a throw must leave
 * the old scene intact); dispose must not throw and only owns
 * this snapshot, never shared geometry/material. prepare/commit must be synchronous.
 * The engine's full tile registration (not its lossy npc/traffic registry slices)
 * is the integration point so landuse, water and seeds stay available.
 */
export function createTileLife(options={}) {
  const {consumer,onError=()=>{},...policy}=options;
  const resident=new Map();let current=null,resources=null,disposed=false;
  function replace(next,evict=false) {
    if(disposed)throw Error('life_disposed');
    const plan=planTileLife([...next.values()],policy);
    let prepared;
    try {prepared=consumer?.prepare(plan);prepared?.commit();}
    catch(e){
      prepared?.dispose();
      if(!evict)throw e;
      // Engine eviction cannot retain actors on an unloaded tile. On consumer
      // failure clear the whole extension population; next register rebuilds it.
      resources?.dispose();resources=null;current=plan;
      resident.clear();for(const [id,t]of next)resident.set(id,t);
      try{onError(e);}catch{}return plan;
    }
    const old=resources;resources=prepared;current=plan;
    resident.clear();for(const [id,t]of next)resident.set(id,t);
    old?.dispose();return plan;
  }
  return {
    register(id,data) {
      if(resident.has(id))throw Error('life_duplicate_owner');
      if(!/^-?\d+_-?\d+$/.test(id))throw Error('life_tile_id');
      const token={id,layers:data.layers};const next=new Map(resident);next.set(id,token);replace(next);
      let released=false;
      return ()=>{if(released||disposed)return;const n=new Map(resident);n.delete(id);replace(n,true);released=true;};
    },
    snapshot:()=>current,
    dispose(){if(disposed)return;disposed=true;resident.clear();current=null;const old=resources;resources=null;old?.dispose();},
  };
}
