// CITYX phase 1: pure policy; disabled unless explicitly selected in the URL.
export const CITYX_TILE = 450;
export const CITYX_FADE_SECONDS = .45;
export const CITYX_CORE = 1600;
export const CITYX_BOUNDS = Object.freeze({minX:-2250,maxX:4050,minZ:-900,maxZ:3150});
export function cityxEnabled(search = '') {
  return new URLSearchParams(search).get('cityx') === '1';
}
const LIMITS = [
  [4,80000,32,16,1,420], [6,140000,48,24,1,520],
  [12,300000,96,48,2,700], [20,500000,160,80,3,900],
];
// Props are authored at full density once, then thinned deterministically at
// the low tiers. Leaf cards dominate the heavy cells; retaining a sparse,
// stable subset keeps every cell selectable without changing building/road
// ownership or collision data.
const PROP_KEEP = Object.freeze([
  Object.freeze([0.10,0.30,0.65,1]), // trees
  Object.freeze([0.35,0.60,0.80,1]), // lamps (also drive the small glow pool)
  Object.freeze([0.35,0.60,0.80,1]), // street furniture
]);
// Runtime-only sparse props for the heavy input cells. Costs are audited by
// tools/qa/nightfix_budget.mjs; the payload hash prevents applying stale costs
// to regenerated content. The authored manifest and higher tiers stay intact.
const TIER0_THIN = Object.freeze({
  '4,2': Object.freeze({sha256:'1482ab5525d23711b52ff6bb7b50ff01578afb009e927096eddba6c8e662ff50',stride:4,cost:Object.freeze({triangles:42421,bytes:3214356,calls:9})}),
  '5,5': Object.freeze({sha256:'128cb8923fa3ef8fd05d3929ddc04f997e3dcbbc5478d888fabe03b2aa1aa0f8',stride:4,cost:Object.freeze({triangles:39387,bytes:3106025,calls:9})}),
});
const thinCell = tile => tile && TIER0_THIN[tile.key]?.sha256===tile.sha256 ? TIER0_THIN[tile.key] : null;
export function cityxTileCost(tile,tier) {
  const t=Math.max(0,Math.min(3,tier|0));
  return (t===0 && thinCell(tile)?.cost) || tile.tierCosts?.[t] || tile;
}
export function cityxLodRecords(records,tier,tile=null) {
  const t=Math.max(0,Math.min(3,tier|0)),thin=t===0&&thinCell(tile),counts=[0,0,0];
  return records.filter((p,i)=>{
    const k=p[2]|0,keep=PROP_KEEP[k]?.[t]??1;
    if(keep>=1)return true;
    // A cheap integer hash avoids clumping when adjacent cells have similar
    // record order while remaining identical in the build and runtime.
    let h=Math.imul((i+1)^Math.imul((p[0]|0)+31,374761393),668265263);h^=h>>>13;
    if((h>>>0)/4294967296>=keep)return false;
    return !thin || !(k in counts) || counts[k]++%4===0;
  });
}
export function cityxBudget(tier) {
  const [cells,triangles,calls,mib,sliceMs,radius] = LIMITS[Math.max(0,Math.min(3,tier|0))];
  return {cells,triangles,calls,bytes:mib*1048576,sliceMs,radius};
}
export function cityxKey(x,z) { return `${Math.floor(x/CITYX_TILE)},${Math.floor(z/CITYX_TILE)}`; }
export function cityxInBounds(x,z) {
  const b=CITYX_BOUNDS;
  return x>=b.minX && x<=b.maxX && z>=b.minZ && z<=b.maxZ;
}
export function cityxDistance(tile,p) {
  return Math.hypot(Math.max(tile.x*CITYX_TILE-p.x,0,p.x-(tile.x+1)*CITYX_TILE),
    Math.max(tile.z*CITYX_TILE-p.z,0,p.z-(tile.z+1)*CITYX_TILE));
}
export function cityxSelect(tiles,player,camera,tier,resident=new Set(),priorityKey=cityxKey(player.x,player.z)) {
  if(camera.y>1000)return [];
  const budget=cityxBudget(tier),used={cells:0,triangles:0,calls:0,bytes:0};
  return tiles.map(t=>{
    const pd=cityxDistance(t,player),cd=cityxDistance(t,camera);
    const own=t.key===priorityKey,bonus=resident.has(t.key)?CITYX_TILE*.1:0,base=Math.min(pd,cd+CITYX_TILE*.75);
    return {...t,d:Math.min(pd,cd),priority:own?-1e9:pd<60?pd-1e6:base-bonus};
  }).filter(t=>t.d<budget.radius+(resident.has(t.key)?CITYX_TILE*.35:0))
    .sort((a,b)=>a.priority-b.priority||a.x-b.x||a.z-b.z)
    .filter(t=>{
      const cost=cityxTileCost(t,tier);
      if(used.cells>=budget.cells||['triangles','calls','bytes'].some(k=>used[k]+cost[k]>budget[k]))return false;
      used.cells++;for(const k of ['triangles','calls','bytes'])used[k]+=cost[k];return true;
    });
}
// The same stochastic test is used in both shaders. Every pixel has one owner.
export function cityxOwnsDetail(fade,noise) { return noise < fade; }
