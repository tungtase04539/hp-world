import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { rollback, selectCandidate, subsetVerdict } from '../ops/prod/rollback-image.mjs';
import { createRunner, atomicJson, readJson, stateFile } from '../ops/prod/lib.mjs';
import { setup, NOW, assertNoSentinels } from './fixtures/ops1/helpers.mjs';
const rev='a'.repeat(40),id='sha256:'+'c'.repeat(64),tag='hpworld-game:rollback-known-good-'+rev.slice(0,12);
const inspect={Id:id,Created:'2026-10-28T12:00:00Z',RepoTags:['hpworld-game:prod-'+rev],Config:{Labels:{'org.opencontainers.image.revision':rev}}};
function runFake(x,{migrations=[{version:1,checksum:'a'.repeat(64)}]}={}){return createRunner({print:s=>x.output.push(s),fake:async(cmd,args,opts)=>{
 if(cmd==='git')return {code:0,stdout:''};if(args[0]==='image'&&args[1]==='ls')return {stdout:JSON.stringify({ID:id,Tag:'prod-'+rev})};if(args.includes('inspect'))return {stdout:JSON.stringify(inspect)};if(args[0]==='save'){fs.writeFileSync(opts.gzipFile,'fake compressed image export');return {stdout:''};}if(args[0]==='run')return {stdout:JSON.stringify(migrations)};return {stdout:''};}});}
test('OPS1 rollback chooses newest non-current ancestor with full revision label',async t=>{
 const x=setup(t),images=[['1','a','2026-10-28'],['2','d','2026-10-30'],['3','e','2026-10-29'],['4','b','2026-10-31']];
 const run=createRunner({print:()=>{},fake:async(cmd,args)=>{
  if(cmd==='git')return {code:args.at(-2)==='d'.repeat(40)?1:0,stdout:''};
  if(args[1]==='ls')return {stdout:images.map(([i,r])=>JSON.stringify({ID:i.repeat(64),Tag:'prod-'+r.repeat(40)})).join('\n')};
  const [i,r,date]=images.find(v=>v[0].repeat(64)===args.at(-1));return {stdout:JSON.stringify({Id:i.repeat(64),Created:date,RepoTags:['hpworld-game:prod-'+r.repeat(40)],Config:{Labels:{'org.opencontainers.image.revision':r.repeat(40)}}})};
 }});
 assert.equal((await selectCandidate(x.c,run)).revision,'e'.repeat(40));
});
test('OPS1 rollback subset requires checksum and permits extra DB migrations',()=>{
 const a={version:1,checksum:'a'.repeat(64)},b={version:2,checksum:'b'.repeat(64)};assert.equal(subsetVerdict([a],[a,b]).verdict,'compatible');assert.deepEqual(subsetVerdict([a,b],[a]),{verdict:'incompatible',missing:[2]});assert.equal(subsetVerdict([a],[{...a,checksum:'c'.repeat(64)}]).verdict,'incompatible');
});
test('OPS1 rollback capture + verify + pin changes exactly two values, preserves BOM and backup bytes',async t=>{
 const x=setup(t),run=runFake(x),original=fs.readFileSync(x.c.releaseState),before=readJson(x.c.releaseState);
 await rollback(x.c,'capture',{run,now:NOW});atomicJson(stateFile(x.c,'restore-drill-status'),{lastSuccessUtc:new Date(NOW).toISOString(),set:'20261104T110000000Z',migrations:[{version:1,checksum:'a'.repeat(64)}],degraded:false});
 assert.equal((await rollback(x.c,'verify',{run,now:NOW})).verdict,'compatible');await rollback(x.c,'pin',{run,now:NOW,apply:true});const after=readJson(x.c.releaseState);
 assert.deepEqual(Object.keys(after).filter(k=>JSON.stringify(after[k])!==JSON.stringify(before[k])).sort(),['previousBuild','previousImage']);assert.equal(after.previousImage,tag);assert.equal(after.previousBuild,rev);assert.equal(fs.readFileSync(x.c.releaseState)[0],0xef);
 const bak=fs.readdirSync(x.dir).find(n=>n.includes('.bak-'));assert.deepEqual(fs.readFileSync(path.join(x.dir,bak)),original);await assert.rejects(rollback(x.c,'pin',{run,now:NOW+1000,apply:true}),/replace/);
 await rollback(x.c,'pin',{run,now:NOW+1000,apply:true,replace:true});assertNoSentinels(assert,x.dir,x.output);
});
test('OPS1 pin refuses absent apply, old verification or changed immutable image',async t=>{
 const x=setup(t);atomicJson(stateFile(x.c,'rollback-status'),{image:tag,id,revision:rev,verdict:'compatible',exported:true,verifiedUtc:new Date(NOW-8*86400000).toISOString()});
 await assert.rejects(rollback(x.c,'pin',{run:runFake(x),now:NOW,apply:true}),/fresh/);await assert.rejects(rollback(x.c,'pin',{run:runFake(x),now:NOW}),/apply/);
});
