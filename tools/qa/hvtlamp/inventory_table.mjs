// Export the original read-only surveys without changing their timestamps/data.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {ROADS_DT}=await import('../../../js/mapdata.js');
const {roadHW}=await import('../../../js/xsection.js');
const dir='/Users/macstudio/hp-world-work/jobs-out/HVTLAMP1R';
function street(p){
 let best={d:Infinity};
 for(const [ri,r]of ROADS_DT.entries())for(let i=1;i<r.pts.length;i++){
  const a=r.pts[i-1],b=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],ll=dx*dx+dz*dz;
  const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(ll||1)));
  const d=Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);
  if(d<best.d)best={ri,name:r.name||'',d,kerb:d-roadHW(r),edge:d-roadHW(r)+.425};
 }
 return best;
}
const csv=x=>'"'+String(x??'').replaceAll('"','""')+'"';
for(const phase of ['before','after']){
 const data=JSON.parse(fs.readFileSync(`${dir}/inventory-${phase}.json`));
 const rows=[['id','system','x_m','y_m','z_m','height_m','collider','nearest_bridge','bridge_edge_delta_m','parapet_delta_m','crossed_ribbons','nearest_ground_road_index','ground_road_name','ground_kerb_delta_m','ground_white_edge_delta_if_marked_m']];
 for(const p of data.rows){const s=street(p);rows.push([p.id,p.system,p.x,p.y,p.z,p.height,p.collider,p.nearest.way,p.nearest.edge,p.nearest.parapet,p.hits.map(h=>h.way).join('|'),s.ri,s.name,s.kerb,s.edge]);}
 fs.writeFileSync(`${dir}/inventory-${phase}.csv`,rows.map(r=>r.map(csv).join(',')).join('\n')+'\n');
}
console.log('Ground street columns are plan distances, independently of elevated bridge height. Negative deltas mean inside. White-edge estimate uses roadtex.js hw - 0.5 + 0.15/2, only where that street has an edge marking. Bridge lane audit remains conservative at the kerb for unmarked flat streets.');
