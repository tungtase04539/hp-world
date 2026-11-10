import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const out=path.resolve('jobs-out/GBG2'),read=n=>JSON.parse(fs.readFileSync(path.join(out,n))),sha=b=>createHash('sha256').update(b).digest('hex');
const provenance=read('provenance.json'),summary=read('summary.json'),checks=[];
for(const [file,expected] of Object.entries(provenance.files))assert.equal(sha(fs.readFileSync(file)),expected,'Protected source changed: '+file);
assert.equal(execFileSync('git',['diff','--numstat',provenance.head,'--','js/gfx','js/assets.js','tools/qa/cityx_flagoff_expected.json'],{timeout:30000,encoding:'utf8'}).trim(),'');
checks.push('protected source hashes, runtime/threshold/asset/pin diff unchanged');
for(const tier of [3,1])for(const repeat of [1,2,3]){
 const dir=path.join(out,'aa-native-t'+tier,'base-r'+repeat),r=JSON.parse(fs.readFileSync(path.join(dir,'result.json')));
 assert.equal(r.phase,'complete');assert.equal(r.views.length,16);assert.equal(r.browserAudit.launchAttempts,1);assert.equal(r.browserAudit.allBrowsersClosed,true);
 for(const v of r.views){
  assert.equal(sha(fs.readFileSync(path.join(dir,v.id+'.png'))),v.sha256);assert.equal(v.aa.rendered,8);assert.equal(v.aa.after.held,true);
  assert.equal(v.samples.length,8);assert.ok(v.samples.every(s=>s.steps===1));assert.equal(v.prepared.ready,true);assert.equal(v.settle.ready,true);assert.equal(v.drawSettle.ready,true);
 }
 assert.equal(fs.existsSync(path.join(out,'aa-native-t'+tier,'candidate-r'+repeat)),false,'failed BASE must block candidate');
}
assert.equal(summary.aa.length,2);assert.ok(summary.aa.every(a=>a.contract.status==='FAIL'&&!a.candidateCaptured));
checks.push('six complete BASE boots, 96 hash-verified PNGs, eight renders/shot, blocked candidates preserved');
assert.equal(summary.planning.length,4);
for(const r of summary.planning){
 assert.equal(r.status,'FAIL');assert.equal(r.readiness.hasPlan,true);assert.ok(r.maxSliceMs>300);assert.deepEqual(r.completedPasses,[4]);assert.equal(r.browserAudit.allBrowsersClosed,true);
 const frame=r.readiness.frame;assert.equal(frame.ready,false);assert.equal(frame.needsInitialPlan,true);assert.equal(frame.builds,0);assert.equal(frame.failure.phase,'planning');
 assert.match(r.readiness.error,/Street planning slice .* exceeds 300ms/);for(const id of [3,4,5,6,7,8])assert.equal(frame.passCounts[id],0);
}
assert.equal(summary.offline.complete,true);assert.equal(summary.offline.passes.length,8);assert.equal(summary.offline.limitMs,300);assert.ok(summary.offline.maxSliceMs>300);
assert.equal(read('cpu-commands.json').find(r=>r.name==='planner-timing').status,1);assert.equal(summary.injected.plannerPass,false);
checks.push('four diagnostic rejections in kerb/pass4; original full-world final assertion fails after all eight passes');
assert.equal(summary.night.pass,true);assert.equal(summary.night.rows.length,4);assert.ok(summary.night.rows.every(r=>r.pass));
for(const side of ['off','on'])assert.equal(read('night-t1-'+side+'/result.json').browserAudit.status,'PASS');
checks.push('original T1 night ROIs pass with both input audits PASS');
assert.match(summary.selector,/^TEST_SELECT pass=/);assert.equal(summary.selectedCommand.full,false);
assert.equal(summary.selector,'TEST_SELECT pass=218 fail=38 files=28 ms=1209084 skip=3');assert.equal(summary.selectedCommand.code,1);
const baseline=read('baseline-comparison.json');
assert.equal(baseline.complete,true);assert.equal(baseline.base,summary.selectedCommand.base);
assert.deepEqual([...baseline.files].sort(),[...summary.selectorFailedFiles].sort());
assert.equal(baseline.rows.length,8);assert.ok(baseline.rows.every(r=>r.sameTestSource));
for(const r of baseline.rows){
 if(r.file==='tests/pages/build_pages.test.mjs'){
  assert.equal(r.timedOut,true);assert.equal(r.baseCode,124);assert.equal(r.namedFailures.length,0);assert.equal(r.allNamesAlsoFailCandidate,false);
 }else assert.equal(r.allNamesAlsoFailCandidate,true);
}
const cleanup=baseline.rows.find(r=>r.file==='tests/v2/i1e_activation.test.mjs');
assert.equal(cleanup.timedOut,true);assert.equal(cleanup.baseCode,124);assert.match(cleanup.limitation,/single failing cleanup case only/);
assert.deepEqual(summary.selectedCommand.interventions.map(r=>r.kill),[0,255]);
const closure=read('final-process-check.json');assert.equal(closure.status,'PASS');assert.equal(closure.liveRecorded.length,0);assert.equal(closure.liveMarked.length,0);
checks.push('eight targeted exact-BASE comparisons; named failures and timeout limits retained without green relabelling');
assert.equal(read('new-test-on-base.log.command.json').code,1);assert.equal(read('new-test-on-selector-base.log.command.json').code,1);assert.equal(read('new-test-green.log.command.json').code,0);
const report=fs.readFileSync('docs/GBG2_REPORT.md','utf8');assert.match(report.trim().split('\n').at(-1),/^STATUS: NO-GO:/);assert.ok(!report.includes('PENDING'));
for(const file of ['docs/XB5b_REPORT.md','docs/XB2c_REPORT.md'])assert.match(fs.readFileSync(file,'utf8').trim().split('\n').at(-1),/^STATUS: NO-GO: GBG2/);
checks.push('required selected run, new red/green evidence and all final NO-GO status lines present');
const files={};let bytes=0;
function walk(dir,depth=0){
 assert.ok(depth<=4,'Evidence walk is bounded to GBG2 depth 4');
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(['assets-cache','test-base','node_modules'].includes(entry.name))continue;
  const file=path.join(dir,entry.name),relative=path.relative(out,file).replaceAll('\\','/');
  if(entry.isDirectory())walk(file,depth+1);
  else if(entry.isFile()&&!['manifest.json','self-review.json'].includes(relative)){
   const data=fs.readFileSync(file);files[relative]={bytes:data.length,sha256:sha(data),localOnly:/\.png$|\.trace\.json\.gz$/.test(relative)};bytes+=data.length;
  }
 }
}
walk(out);
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({schema:'hp.gbg2.manifest/1',bytes,files,pinnedAssetFiles:provenance.pinnedAssets.length,
 pinnedAssetBytes:provenance.pinnedAssets.reduce((n,r)=>n+r.bytes,0)},null,2)+'\n');
fs.writeFileSync(path.join(out,'self-review.json'),JSON.stringify({evidenceIntegrity:'PASS',acceptance:'NO-GO',checks,bytes,selector:summary.selector,
 limits:['candidate/identity blocked by BASE failures','native planner records are diagnostic with profiling overhead','no 240-cell rerun or broader Gate B certification'],at:new Date().toISOString()},null,2)+'\n');
console.log(JSON.stringify({checks:checks.length,evidenceMiB:bytes/1048576,acceptance:'NO-GO',selector:summary.selector}));
