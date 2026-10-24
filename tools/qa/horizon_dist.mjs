// Check the actual stripped Pages payload, including gzip tiles and multipart GLB.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const rows=[];
for(const quality of ['lite','full']){
  const g=await openGame({port:9796,quality,software:true,extra:`&qaTier=${quality==='lite'?1:3}&assetsrc=pages&weather=clear&timefreeze=1`});
  try{
    assert.ok(g.hpReadyMs);await g.pg.waitForFunction(()=>window.__hp.horizonCity.ready||window.__hp.horizonCity.stats().state==='error',{},{timeout:120000});
    await g.pg.waitForFunction(()=>{const s=window.__hp.horizonCity.stats();return (s.resident>0&&s.pending===0)||s.state==='error';},{},{timeout:120000});
    const state=await g.pg.evaluate(()=>window.__hp.horizonCity.stats());assert.equal(state.errors.length,0);assert.ok(state.resident>0);assert.equal(g.errors.length,0);
    rows.push({quality,tier:g.tier,gpu:g.gpu,hardware:false,hlod:state,errors:g.errors});
  }finally{await g.close();fs.writeFileSync(new URL('../../../horizon-dist-check.json',import.meta.url),JSON.stringify(rows,null,2));}
}
console.log('Pages runtime full/lite: 0 JS errors, terrain and gzip tiles loaded');
