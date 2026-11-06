// Chạy nguyên diag trong cùng phiên, chỉ thêm đọc trạng thái RB trước khi đóng.
import fs from 'node:fs';
const file=new URL('../../diag.mjs',import.meta.url);
let source=fs.readFileSync(file,'utf8');
source=source.replace("'./qa/launch.mjs'",JSON.stringify(new URL('../../qa/launch.mjs',import.meta.url).href)).replace("'./check_herokit.mjs'",JSON.stringify(new URL('../../check_herokit.mjs',import.meta.url).href));
const probe=async()=>{
  const hp=window.__hp,D=hp.world.rbData,rows=[];
  for(const [osm,x,z]of [[1019670903,-945.4,469.1],[1019670902,-944.7,523.4],[1019670905,-982.8,402.9]]){
    let best=null;for(let b=0;b<D.nB;b++){let a=0,cx=0,cz=0;const s=D.vStart[b],e=D.vStart[b+1];for(let v=s;v<e;v++){const j=v+1<e?v+1:s,q=D.x[v]*D.z[j]-D.x[j]*D.z[v];a+=q;cx+=(D.x[v]+D.x[j])*q;cz+=(D.z[v]+D.z[j])*q;}cx/=3*a;cz/=3*a;const d=Math.hypot(cx-x,cz-z);if(!best||d<best.distance)best={b,centroid:[cx,cz],distance:d,dead:D.dead[b],floors:D.floors[b],flags:D.flags[b],fabricAt:hp.world.fabric.at(cx,cz)};}rows.push({osm,...best});
  }
  const claims=await import('/js/claims.js');
  for(const r of rows){const c=claims.claimAt(...r.centroid);r.claim=c?{type:c.type,kind:c.kind,cx:c.cx,cz:c.cz,hx:c.hx,hz:c.hz,rot:c.rot,pts:c.pts}:null;const P=[];for(let v=D.vStart[r.b];v<D.vStart[r.b+1];v++)P.push([D.x[v],D.z[v]]);r.claimOverlap=claims.claimOverlapFrac(P);r.cellKept=(hp.world.cellKept||[]).filter(c=>c.hull&&Math.hypot((c.cx??c.x??1e9)-r.centroid[0],(c.cz??c.z??1e9)-r.centroid[1])<60).map(c=>({kind:c.kind,hull:c.hull}));}
  return {handle:'window.__hp.world.rbData + world.fabric.at',hospitals:rows};
};
const injection=`const e3bProbe=await g.pg.evaluate(${probe.toString()});console.log('E3b runtime',JSON.stringify(e3bProbe));await (await import('node:fs')).promises.writeFile('/work/evidence/e3b/diag_runtime.json',JSON.stringify(e3bProbe,null,2));\n`;
if(!source.includes('await g.close();'))throw new Error('diag close hook changed');
source=source.replace('await g.close();',injection+'await g.close();');
await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
