import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {pathHas} from './helpers/env_gate.mjs';

const root=process.env.MIG2_TEST_ROOT??path.resolve(import.meta.dirname,'..');
// Windows paths below are synthetic ownership data. The optional source-tree
// override is the only external input and must exist; absent feature code fails.
assert(pathHas(root),'MIG2_TEST_ROOT must name an existing source tree');
const {collect,excluded,hasSecret,delta,commitManifest}=await import(pathToFileURL(path.join(root,'phaseD/mig_sync.mjs')));
const {install}=await import(pathToFileURL(path.join(root,'phaseD/mig_install_mac.mjs')));
const {assertReady,runningRecords,validateRestartPlan}=await import(pathToFileURL(path.join(root,'phaseD/mig_cutover.mjs')));
const {identify,sameIdentity}=await import(pathToFileURL(path.join(root,'phaseD/mig_processes.mjs')));
const fixture=()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'MIG2-test-'));return {dir,write:(name,data='ok')=>{const target=path.join(dir,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);return target;},close:()=>fs.rmSync(dir,{recursive:true,force:true})};};

test('incremental queue suffix changes remove stale pending entries and preserve Mac-owned files',()=>{
 const f=fixture();try{
  f.write('phaseD/jobs/queue/001-X.job');f.write('phaseD/jobs/queue/001-X.running');f.write('mac-owned.txt','keep');
  f.write('.mig-manifest.json',JSON.stringify({files:[{path:'phaseD/jobs/queue/001-X.job'}]}));
  f.write('.mig-manifest.next.json',JSON.stringify({files:[{path:'phaseD/jobs/queue/001-X.running'}]}));
  assert.deepEqual(commitManifest(f.dir),{deleted:1});
  assert.equal(fs.existsSync(path.join(f.dir,'phaseD/jobs/queue/001-X.job')),false);
  assert.equal(fs.readFileSync(path.join(f.dir,'mac-owned.txt'),'utf8'),'keep');
  assert.equal(fs.existsSync(path.join(f.dir,'phaseD/jobs/queue/001-X.running')),true);
 }finally{f.close();}
});
test('manifest traversal is rejected before changing owned state',()=>{
 const f=fixture();try{f.write('.mig-manifest.json',JSON.stringify({files:[{path:'../outside'}]}));f.write('.mig-manifest.next.json','{"files":[]}');assert.throws(()=>commitManifest(f.dir),/unsafe/);assert.equal(fs.existsSync(path.join(f.dir,'.mig-manifest.json')),true);}finally{f.close();}
});
test('copy inventory excludes auth material, archived worktrees and dependencies; includes cursors and phaseE',()=>{
 const f=fixture();try{
  for(const name of ['phaseD/final_gate.log','phaseD/waker.seen','phaseD/deps.json','phaseD/jobs/queue/001-X.job','phaseD/jobs/phaseE/NEXT.md','phaseE/NEXT.md','advreview/state/X.json','box-attach/primer/test_select.mjs','claude-api/tasks/X.md','claude-api/spend.jsonl'])f.write(name);
  for(const name of ['phaseD/jobs/wt/X/file','phaseD/noibo/state.json','phaseD/archive/a.log','advreview/node_modules/pkg/index.js','advreview/.env','box-attach/a.bundle','mac-kit/state/_mirror.git/object','claude-api/keys.json','claude-api/runs/should-not-copy.json'])f.write(name);
  const names=collect(f.dir).files.map(f=>f.path);
  assert.equal(names.length,10);assert(names.includes('phaseD/waker.seen'));assert(names.includes('phaseD/jobs/phaseE/NEXT.md'));
  assert(excluded('advreview/state/provider.key'));assert(excluded('box-attach/X-basetar/a'));assert(hasSecret(Buffer.from('sk-ant-'+ 'x'.repeat(40))));assert(!hasSecret(Buffer.from('API_KEY=$(cat provisioned_path)')));
 }finally{f.close();}
});
test('mtime/size changes transfer once and unchanged records stay out of the delta',()=>{
 const files=[{path:'a',size:3,mtimeMs:1},{path:'b',size:2,mtimeMs:2}];
 assert.deepEqual(delta(files,{files:[files[0],{path:'b',size:2,mtimeMs:1}]}),[files[1]]);
 assert.deepEqual(delta(files,{files}),[]);
});
test('state install preserves existing Mac reports/state and removes only managed final queue entries',()=>{
 const f=fixture();try{
  const work=path.join(f.dir,'work'),port=path.join(f.dir,'port'),stage=path.join(f.dir,'stage');
  f.write('port/phaseD/runtime-files.list','phaseD/env.mjs\n');f.write('port/phaseD/env.mjs','ported');
  const entries=['phaseD/jobs/queue/001-X.job','jobs-out/X/X_REPORT.md','jobs-out/Y/Y_REPORT.md','mac-kit/state/X.json','phaseD/deps.json'];
  for(const name of entries)f.write('stage/'+name,'laptop');f.write('stage/.mig-manifest.json',JSON.stringify({files:entries.map(path=>({path}))}));
  f.write('work/jobs-out/X/X_REPORT.md','mac-report');f.write('work/mac-kit/state/X.json','mac-state');
  install({work,port,stage});assert.equal(fs.readFileSync(path.join(work,'jobs-out/X/X_REPORT.md'),'utf8'),'mac-report');
  assert.equal(fs.readFileSync(path.join(work,'mac-kit/state/X.json'),'utf8'),'mac-state');
  f.write('stage/jobs-out/Y/Y_REPORT.md','laptop-completed');
  f.write('stage/.mig-manifest.json',JSON.stringify({files:entries.filter(x=>!x.endsWith('.job')).map(path=>({path}))}));
  install({work,port,stage}); // An intermediate preparation must retain stale ownership.
  assert.equal(fs.readFileSync(path.join(work,'jobs-out/Y/Y_REPORT.md'),'utf8'),'laptop-completed');
  const hold=fs.readFileSync(path.join(work,'phaseD/jobs/queue/PAUSE'),'utf8');
  install({work,port,stage,final:true});assert.equal(fs.existsSync(path.join(work,'phaseD/jobs/queue/001-X.job')),false);
  assert.equal(fs.readFileSync(path.join(work,'phaseD/jobs/queue/PAUSE'),'utf8'),hold);
 }finally{f.close();}
});
test('active job and remote sent states block handoff; historical sent+done does not',()=>{
 const f=fixture();try{f.write('phaseD/jobs/queue/1-X.running');f.write('phaseD/box/queue-vps2/2-Y.sent');f.write('phaseD/box/queue-vps2/2-Y.done');f.write('phaseD/box/queue-vps2/3-Z.sent');f.write('advreview/state/REVIEW.running');assert.deepEqual(runningRecords(f.dir),['advreview/state/REVIEW.running','phaseD/box/queue-vps2/3-Z.sent','phaseD/jobs/queue/1-X.running']);}finally{f.close();}
});
test('NO-GO and missing reviewed restart configuration fail before any mutation',()=>{
 assert.throws(()=>assertReady({go:false,blockers:['pending']}),/NO-GO/);
 assert.throws(()=>assertReady({go:true,blockers:[],checks:{}}),/Readiness check/);
 assert.throws(()=>validateRestartPlan({processes:[{pid:1,parentPid:0,name:'hostq.sh'}]}),/restartPlan/);
});
test('PID identity changes are refused and GPU/Windows tools are never candidate daemons',()=>{
 const p={ProcessId:44,ParentProcessId:2,CreationDate:'t',ExecutablePath:'node.exe',Name:'node.exe',CommandLine:'node C:/work/phaseD/depsd.mjs'};
 const observed=identify(p,'C:/work');assert.equal(observed.pid,44);assert.equal(sameIdentity(observed,{...observed,started:'later'}),false);
 assert.equal(identify({...p,Name:'powershell.exe',CommandLine:'powershell C:/work/phaseD/gpuguard.ps1'},'C:/work'),null);
 assert.equal(identify({...p,CommandLine:'node C:/other/phaseD/depsd.mjs'},'C:/work'),null);
 assert.equal(identify({...p,CommandLine:'node C:/other/depsd.mjs --input C:/work/report.json'},'C:/work'),null);
 assert.equal(identify({...p,CommandLine:'node C:/work-other/phaseD/depsd.mjs'},'C:/work'),null);
 assert.equal(identify({...p,CommandLine:'node depsd.mjs'},'C:/work',{cwd:'C:/work/phaseD'}).pid,44);
});
test('UTF-16 and unquoted credential assignments are withheld, and credential directories stay out',()=>{
 const value='api_key='+String.fromCharCode(81).repeat(40);
 assert(hasSecret(Buffer.from(value)));assert(hasSecret(Buffer.from(value,'utf16le')));
 assert(hasSecret(Buffer.from('OPENAI_API_KEY='+String.fromCharCode(81).repeat(40))));
 assert(excluded('advreview/.npmrc'));
 assert(excluded('design/.aws/config'));assert(excluded('design/.azure/session.json'));
});
test('missing source and oversized essential state fail before replacing a snapshot',()=>{
 const f=fixture();try{assert.throws(()=>collect(path.join(f.dir,'missing')),/existing workspace/);f.write('phaseD/final_gate.log','long');assert.throws(()=>collect(f.dir,{maxBytes:2}),/essential state/);}finally{f.close();}
});
test('every independent daemon root needs its own reviewed rollback entry',()=>{
 const processes=[{pid:1,parentPid:0,name:'boxq.sh'},{pid:2,parentPid:0,name:'boxq.sh'}];
 const restartPlan=[{sourcePid:1,name:'boxq.sh',command:'bash',args:['C:/work/phaseD/box/boxq.sh'],cwd:'C:/work'}];
 assert.throws(()=>validateRestartPlan({processes,restartPlan}),/root PID 2/);
});
test('future readiness timestamps cannot extend the handoff window',()=>{
 const checks=Object.fromEntries(['thinBundle','runtimeInstalled','imagesNativeOrApproved','daemonDryRuns','claudeCanary','codexCanary','selectedTests','ciHostVps2','restartPlanReviewed','restartSourcesFenced'].map(k=>[k,true]));
 assert.throws(()=>assertReady({go:true,blockers:[],checks,created:new Date(Date.now()+7200000).toISOString()}),/within one hour/);
});
