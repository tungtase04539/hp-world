// Preserve the core's trimmed/deck roads; resident ground roads only extend it.
export function residentTrafficRoads(core, stores, coreRadius=1600) {
  const roads=core.filter(r=>r.pts.some(p=>Math.hypot(p[0],p[1])<=coreRadius+60));
  const ids=new Set(roads.map(r=>String(r.id).replace(/^osm:way:/,'')));
  for(const list of stores.roadnet.values())for(const r of list){
    const id=String(r.id).replace(/^osm:way:/,'');
    if(ids.has(id)||r.bridge||r.layer>0||r.layer<0)continue;
    ids.add(id);roads.push(r);
  }
  return roads;
}
