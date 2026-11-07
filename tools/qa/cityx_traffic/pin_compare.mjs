// Only E14 may review/install the emitted candidate. Never writes the real pin.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf('--'+k);if(i<0)throw Error('--'+k+' required');return args[i+1];};
const out=path.resolve(opt('out')),before=JSON.parse(fs.readFileSync(opt('before'))),after=JSON.parse(fs.readFileSync(opt('after')));
const sha=b=>createHash('sha256').update(b).digest('hex'),audit={pass:false,rows:[],sourceCommit:after.sourceCommit};
try{
  for(const doc of [before,after]){assert.match(doc.sourceCommit,/^[0-9a-f]{40}$/);assert.equal(doc.runs.length,2);assert.deepEqual(doc.runs.map(r=>r.tier).sort(),[2,3]);}
  let common;
  for(const tier of [2,3]){
    const a=before.runs.find(r=>r.tier===tier),b=after.runs.find(r=>r.tier===tier);
    for(const row of [a,b]){
      assert.match(row.gpu,/RTX 4060/);assert.ok(row.geometry.meshes>0);assert.equal(row.geometry.rows.length,row.geometry.meshes);
      assert.equal(Object.keys(row.geometry.table).length,row.geometry.meshes);
      for(const mesh of row.geometry.rows)assert.equal(row.geometry.table[mesh[0]],sha(JSON.stringify(mesh)));
      assert.equal(row.geometry.sha256,sha(JSON.stringify(row.geometry.rows)));
      assert.ok(!row.runtime?.cityx);assert.ok(!row.cityxRequests.some(p=>/cityx_traffic|traffic\.json\.gz/.test(p)));
    }
    assert.deepEqual(b.geometry,a.geometry,`T${tier} mesh differences`);assert.deepEqual(b.camera,a.camera,`T${tier} camera differences`);
    assert.deepEqual(b.errors,a.errors);assert.deepEqual(b.failedResponses,a.failedResponses);assert.deepEqual(b.cityxRequests,a.cityxRequests);
    audit.rows.push({tier,meshes:b.geometry.meshes,sha256:b.geometry.sha256,inheritedRequests:b.cityxRequests,errors:b.errors,failedResponses:b.failedResponses});
    if(common)assert.deepEqual(b.geometry,common,'T2/T3 geometry disagreement');common=b.geometry;
  }
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({sourceCommit:after.sourceCommit,...common,hostReviewRequired:true,inheritedJ10Failures:audit.rows},null,2));audit.pass=true;
}catch(error){audit.error=String(error.stack);process.exitCode=1;}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out+'.audit.json',JSON.stringify(audit,null,2));console.log(JSON.stringify(audit));
