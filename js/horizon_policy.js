// Four distance rings and eight compass sectors are the HLOD draw-call unit.
// The first three bounds are also the TIER 1 fog hand-off: its last resident
// ring ends at 2400 m, where the humid band hides the cut.
export const HORIZON_RING_BOUNDS=Object.freeze([0,800,1600,2400,5200]);
export const HORIZON_SECTOR_COUNT=8;
export const HORIZON_FOG_BAND=Object.freeze({start:1800,end:2400});

export function horizonBudget(tier) {
  const lite=tier<=1;
  // Keep the legacy fields stable for existing callers; ring selection below
  // is the stricter draw-call budget used by the merged renderer.
  return {limit:lite?24:64,radius:lite?3200:5200,step:lite?400:200,variant:lite?'assets_lite':'assets'};
}

export function horizonRingCount(tier){return tier<=0?1:tier===1?3:4;}
export function horizonSimplifyRings(tier,flags){
  return tier<=0?[0]:tier===1&&flags?.hz==='lite2'?[1,2]:[];
}
export function horizonRing(distance){
  for(let i=0;i<HORIZON_RING_BOUNDS.length-1;i++)if(distance<=HORIZON_RING_BOUNDS[i+1])return i;
  return HORIZON_RING_BOUNDS.length-2;
}
// Sectors run clockwise from north. A half-sector rotation puts cardinal
// directions in the middle of a sector, so a tile on an axis cannot flicker
// between two merged buffers as the camera moves a few centimetres.
export function horizonSector(x,z){
  const tau=Math.PI*2,a=(Math.atan2(x,z)+tau)%tau;
  return Math.floor((a+Math.PI/HORIZON_SECTOR_COUNT)/(tau/HORIZON_SECTOR_COUNT))%HORIZON_SECTOR_COUNT;
}
export function horizonGroupKey(ring,sector){return `r${ring}s${sector}`;}
export function horizonFogAlpha(distance,tier){
  if(tier!==1)return 1;
  const t=Math.max(0,Math.min(1,(distance-HORIZON_FOG_BAND.start)/(HORIZON_FOG_BAND.end-HORIZON_FOG_BAND.start)));
  return 1-t*t*(3-2*t);
}

// Deterministic residency policy shared by runtime and CPU acceptance tests.
// The ring-sector label is the merge bucket; optional footprint reduction
// happens after worker merging. This preserves the old 24/64-tile residency while the
// renderer turns those tiles into at most 4*8 draw calls.
// `horizonTiles` keeps the historical TIER 0 selection shape for older
// diagnostics. Runtime uses the strict helper below, where TIER 0 really is
// the lowest ring only.
export function horizonTiles(tiles,x,z,altitude,tier,strict=false) {
  const budget=horizonBudget(tier),limit=budget.limit,
    radius=budget.radius+Math.min(1500,Math.max(0,altitude)*2),
    rings=strict?horizonRingCount(tier):tier<=0?3:horizonRingCount(tier),selected=[];
  for(const source of tiles){
    const d=Math.hypot(source.x*1000+500-x,source.z*1000+500-z);
    if(d>radius)continue;
    const ring=horizonRing(d);if(ring>=rings)continue;
    const sector=horizonSector(source.x*1000+500-x,source.z*1000+500-z),
      group=horizonGroupKey(ring,sector),candidate={...source,key:`${source.x}_${source.z}`,d,ring,sector,group};
    selected.push(candidate);
  }
  return selected.sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z).slice(0,limit);
}
export function horizonResidentTiles(tiles,x,z,altitude,tier){
  return horizonTiles(tiles,x,z,altitude,tier,true);
}
// TIER 1 keeps sparse tall silhouettes outside its ordinary-building cut.
// Reuse spare slots in the existing 24-tile budget and the last resident ring's
// sectors: no fourth ring, extra material, or extra draw-call budget. The
// worker retains only complete triangles belonging to tall authored forms.
export function horizonLandmarkTiles(tiles,x,z,tier,resident){
  if(tier!==1)return [];
  const budget=horizonBudget(tier),used=new Set(resident.map(t=>t.key)),ring=horizonRingCount(tier)-1;
  return tiles.map(source=>{
    const dx=source.x*1000+500-x,dz=source.z*1000+500-z,d=Math.hypot(dx,dz),sector=horizonSector(dx,dz);
    return {...source,key:`${source.x}_${source.z}`,d,ring,sector,group:horizonGroupKey(ring,sector),landmarksOnly:true};
  }).filter(t=>!used.has(t.key)&&t.d<=budget.radius)
    .sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z).slice(0,Math.max(0,budget.limit-resident.length));
}
export function horizonAssetURL(path,source,sha,pageURL) {
  return new URL(source==='cdn'?`https://cdn.jsdelivr.net/gh/tungtase04539/hp-world@${sha}/${path}`:`${path}?v=${sha}`,pageURL).href;
}
// Keep the city gate a static dependency, including in in-memory QA harnesses.
export { qaAllowed } from './qagate.js';
