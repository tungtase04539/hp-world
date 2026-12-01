import fs from 'node:fs';
import { startWorldMeshes } from '../../../../js/v2/world_meshes.js';
import { fixture,tableNames } from './runtime.mjs';
import { signature,hash } from './signatures.mjs';
const tables=Object.fromEntries(tableNames.map(n=>[n,JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${n}.json`,import.meta.url)))]));
const output={schema:'nx05-base-signatures/1',base:process.env.NX05_BASE,tiers:{}};
for(const tier of [0,1,2,3]) {
  const f=fixture(tables,tier),w=startWorldMeshes(f.ctx,f.game,{document:globalThis.document});
  output.tiers[tier]=w.plan.map(row=>{
    Object.assign(f.pos,{x:row.pose.x,z:row.pose.z});w.update(true);
    const s=signature(w);
    return {id:row.id,digest:hash(s),cells:s.cells.length,calls:s.calls,triangles:s.triangles};
  });
  w.dispose();
}
fs.writeFileSync(process.argv[2],JSON.stringify(output)+'\n');
