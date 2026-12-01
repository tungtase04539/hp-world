// Box equivalent of tools/diag.mjs: same entity/traffic checks, reused browser.
// No GPU lock, timing gate, or game mutation. Run before QA hides traffic.
export async function collectDiagnostics(page, herokit) {
 const r=await page.evaluate(()=>{
  const hp=__hp;
  return {diag:hp.diag(),boats:hp.vehicles.map(v=>[v.type,v.pos.x,v.pos.z,hp.gh(v.pos.x,v.pos.z),v.land]),traffic:hp.traffic.check(),stats:hp.traffic.stats(),npc4:hp.npc4?.check(),questText:[...document.querySelectorAll('#questList .qprog')].map(e=>e.textContent),tier:hp.tier,gpu:hp.gpu};
 });
 const problems=[...herokit.problems,...r.diag.map(p=>'diag: '+p)];
 for(const [type,x,z,h,land]of r.boats){
  if(!land&&h>-.6)problems.push(`thuyền ${type} (${x},${z}) mắc cạn h=${h}`);
  if(land&&h<.3)problems.push(`xe ${type} (${x},${z}) dưới nước h=${h}`);
 }
 const t=r.traffic,tv=Math.max(1,t.vehicles),tw=Math.max(1,t.walkers);
 for(const [k,limit]of [['wrongSide',.01*tv],['offRoad',.01*tv],['overlap',.01*tv],['wrongWay',0],['walkInBuilding',.01*tw],['walkOnRoad',.03*tw],['outside',0]])if(t[k]>limit)problems.push(`traffic ${k}: ${t[k]} > ${limit}`);
 if(r.npc4&&(r.npc4.invalid.length||r.npc4.overCap))problems.push('NPC4 invalid/overCap');
 if(!r.stats.bikes||!r.stats.cars||!(r.stats.walkers||r.npc4?.active))problems.push('traffic thiếu xe máy/ô tô/người đi bộ');
 return {equivalent:'tools/diag.mjs gameplay assertions; perfstatic frozen simulation, not a motion/performance test',herokit,...r,problems,pass:problems.length===0};
}
