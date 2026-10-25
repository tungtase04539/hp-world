export function horizonBudget(tier) {
  const lite=tier<=1;
  return {limit:lite?24:64,radius:lite?3200:5200,step:lite?400:200,variant:lite?'assets_lite':'assets'};
}
// Deterministic residency policy shared by runtime and CPU acceptance tests.
export function horizonTiles(tiles,x,z,altitude,tier) {
  const budget=horizonBudget(tier),limit=budget.limit,radius=budget.radius+Math.min(1500,Math.max(0,altitude)*2);
  return tiles.map(t=>({...t,key:`${t.x}_${t.z}`,d:Math.hypot(t.x*1000+500-x,t.z*1000+500-z)}))
    .filter(t=>t.d<radius).sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z).slice(0,limit);
}
export function horizonAssetURL(path,source,sha,pageURL) {
  return new URL(source==='cdn'?`https://cdn.jsdelivr.net/gh/tungtase04539/hp-world@${sha}/${path}`:`${path}?v=${sha}`,pageURL).href;
}
