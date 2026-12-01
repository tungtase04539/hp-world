import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';

const root=process.cwd(),prefix='jobs-out/GBG1/',out=path.resolve(prefix);
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024}).trim();
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const matrix=read('street/matrix.json'),summary=read('summary.json');
assert.equal(matrix.rows.length,240);
assert.equal(new Set(matrix.rows.map(r=>r.profile+'|'+r.pose)).size,240);
for(const spec of matrix.plan.on){
 const rows=matrix.rows.filter(r=>r.profile===spec.profile);
 assert.deepEqual(rows.map(r=>r.pose).sort(),spec.poses.map(r=>r.id).sort());
 const boot=JSON.parse(gunzipSync(fs.readFileSync(path.join(out,'street/boots/'+spec.id+'.json.gz'))));
 assert.equal(new URL(boot.url).searchParams.get('gfx2'),'street');
 assert.equal(boot.closed,true);
 for(const row of rows){
  assert.equal(row.completed,60);
  assert.ok(Number.isFinite(row.calls?.total)&&Number.isFinite(row.triangles?.total)&&Number.isFinite(row.frameP95));
  assert.match(row.gpu,/NVIDIA.*Direct3D11/);
  assert.ok(row.budget?.length>0);
 }
}
assert.equal(matrix.browserAudit.status,'PASS');
for(const probe of summary.probeAudits){
 assert.equal(probe.phase,'complete');
 assert.equal(probe.views,probe.dir==='on-final-t1'?1:16);
 assert.equal(probe.launchAttempts,1);
 assert.equal(probe.blockedLaunchAttempts,0);
 assert.equal(probe.allBrowsersClosed,true);
 assert.match(probe.renderer.gpu,/NVIDIA.*Direct3D11/);
 if(probe.status!=='PASS'||!probe.pass)assert.equal(summary.status,'NO-GO','Failed audit/capture must prevent GO');
}
assert.equal(summary.identity.length,8);
for(const r of summary.identity){
 assert.equal(r.views,16);
 assert.equal(r.mode,'strict');
 assert.ok(r.protocol&&r.renderer&&r.behavior&&r.defaultOff);
}
for(const group of summary.inherited)assert.ok(group.sameFailures&&group.sameDiagnostics,group.group+' differs');
for(const [name,pass,fail]of [['new-test-on-base-final.log',0,3],['new-test-green-final.log',3,0]]){
 const log=fs.readFileSync(path.join(out,name),'utf8');
 assert.match(log,new RegExp('(?:# |ℹ )tests 3'));
 assert.match(log,new RegExp('(?:# |ℹ )pass '+pass));
 assert.match(log,new RegExp('(?:# |ℹ )fail '+fail));
}
assert.match(summary.selector,/^TEST_SELECT pass=\d+ fail=\d+ files=\d+ ms=\d+/);
assert.equal(read('selector-final-plan.json').full,false);
assert.equal(read('test-select.log.command.json').timedOut,false);
assert.equal(summary.selectedComparison.results.length,2);
assert.equal(summary.selectedComparison.sameFailures,true);
assert.equal(summary.selectedComparison.sameDiagnostics,true);
assert.deepEqual(summary.selectedComparison.moduleTimeouts.map(r=>r.file),['tests/pages/build_pages.test.mjs']);
assert.ok(Object.values(summary.selectedComparison.sourceByteIdentical).every(Boolean));
const sources=read('capture-sources.json');
for(const [file,expected]of Object.entries(sources.files))assert.equal(hash(file),expected,file+' changed after capture freeze');
const runtimeDiff=git('diff',summary.base,'--','js','lib','content','assets','assets_lite','shared','css','index.html','package.json','package-lock.json','server/package.json','server/package-lock.json');
assert.equal(runtimeDiff,'');
sources.runtimeDiffEmpty=true;sources.verifiedAt=new Date().toISOString();
fs.writeFileSync(path.join(out,'capture-sources.json'),JSON.stringify(sources,null,2)+'\n');
const historicalAudit=path.join(out,'street-audit-attempt/browser-audit.json');
if(fs.existsSync(historicalAudit))fs.copyFileSync(historicalAudit,path.join(out,'prior-browser-audit.json'));
const files=git('ls-files','--cached','--others','--exclude-standard','--',prefix).split('\n').filter(Boolean);
const evidence={schema:'hp.gbg1.evidence/1',verifiedAt:new Date().toISOString(),base:summary.base,gateStatus:summary.status,reviewFiles:{},files:{},localPng:{}};
for(const rel of [...Object.keys(sources.files),'tools/qa/gfx/xb10_watchdog.mjs','tests/gfx_gbg1_gpu.test.mjs','KNOWLEDGE.md','docs/GBG1_REPORT.md','docs/XB5b_REPORT.md','docs/XB2c_REPORT.md']){
 evidence.reviewFiles[rel]={bytes:fs.statSync(rel).size,sha256:hash(rel)};
}
for(const rel of files.filter(f=>!f.endsWith('/manifest.json'))){
 const p=path.resolve(rel);evidence.files[rel.slice(prefix.length)]={bytes:fs.statSync(p).size,sha256:hash(p)};
}
const screenshotDirs=['street/on-pixels',...summary.probeAudits.map(r=>r.dir),...summary.auditRecaptures.attempts.map(r=>r.archived)];
for(const dir of screenshotDirs)for(const name of fs.readdirSync(path.join(out,dir))){
 if(!name.endsWith('.png'))continue;
 const rel=dir+'/'+name,p=path.join(out,rel);evidence.localPng[rel]={bytes:fs.statSync(p).size,sha256:hash(p)};
}
evidence.localPngNote='PNG files remain at these local paths and are excluded from Git; measured JSON, raw boot gzip and test logs are committed.';
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(evidence,null,2)+'\n');
console.log('GBG1_EVIDENCE integrity=PASS rows=240 unique=240 strictComparisons=8 browserAuditPass='+[matrix.browserAudit,...summary.probeAudits].filter(r=>r.status==='PASS').length+'/10 gate='+summary.status);
