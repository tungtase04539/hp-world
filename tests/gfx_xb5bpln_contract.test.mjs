import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {streetPlanKey,streetPlanFacts,STREET_PLAN_SOURCE_PATHS} from '../js/gfx/street_qa/plans.js';
import {streetPlanIdentity,streetPlanTasks,streetPlanManifestIssues} from '../tools/gfx/street_bake.mjs';
import {treeIdentity} from '../tools/qa/gfx/xb10_perf_golden.mjs';
import {placeStreet} from '../js/gfx/street/place.js';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const sha=(algorithm,b)=>createHash(algorithm).update(b).digest('hex');

test('hour quantization preserves the planner schedule at a rounding boundary',()=>{
 const input=frontageInput({count:12,frame:'lightbox'}).input,facts=hour=>({hour,date:null,weather:{state:'clear',wet:0},events:null,lunar:null});
 const before=facts(17.9999999),after=facts(18.0000001),a=placeStreet({...input,...before},{profile:'T1'}),b=placeStreet({...input,...after},{profile:'T1'});
 assert.notDeepEqual(a.passCounts,b.passCounts,'this fixture must witness a real schedule change');
 assert.equal(Math.round(before.hour*1e6),Math.round(after.hour*1e6));
 assert.notEqual(streetPlanKey('T1',before),streetPlanKey('T1',after));
 assert.equal(streetPlanFacts(before).hourFloor,17);assert.equal(Object.hasOwn(streetPlanFacts(after),'hourFloor'),false);
 assert.equal(streetPlanKey('T1',facts(18)),streetPlanKey('T1',facts(18.0000001)));
 assert.notEqual(streetPlanKey('T1',after,before),streetPlanKey('T1',after,after),'the origin also carries the schedule guard');
});
test('source identity contains treeIdentity plus all declared actual-byte sources',()=>{
 const identity=streetPlanIdentity(),tree=treeIdentity(fileURLToPath(new URL('../',import.meta.url)));
 assert.equal(new Set(STREET_PLAN_SOURCE_PATHS).size,STREET_PLAN_SOURCE_PATHS.length);
 for(const [p,hash]of Object.entries(tree.sourceHashes))assert.equal(identity.sourceHashes[p],hash,p);
 for(const p of ['js/world.js','js/props.js','js/mapdata.js','js/buildings_real.js','js/gfx/street/place.js','js/gfx/street/input.js','js/gfx/street/street_data.js','js/gfx/street/profile.js','js/gfx/street_qa/plans.js'])assert.match(identity.sourceHashes[p],/^[a-f0-9]{64}$/);
 assert.equal(identity.sourceHashes['js/gfx/street/place.js'],sha('sha256',fs.readFileSync(new URL('js/gfx/street/place.js',root))));
});
test('capture jobs deduplicate keys and prioritize equivalence origins/cells',()=>{
 const origin={hour:17+20/60,weather:null},facts={hour:17+20/60,weather:{state:'clear',wet:0}};
 const capture={schema:'hp-street-plan-capture/1',sessions:[{tool:'probe',profiles:['T1','T3'],origin,steps:[{cell:'C1/main',facts}]},{tool:'golden',profiles:['T1','T3'],origin:{...origin,date:{month:10,day:4}},steps:[{cell:'C1/main',facts},{cell:'C1/main',facts}]}]};
 const jobs=streetPlanTasks(capture,['T1','T3']);assert.equal(jobs.length,4);assert.equal(jobs[0].profile,'T1');assert.equal(jobs[0].origin,null);assert.equal(jobs[1].profile,'T1');assert.equal(jobs[1].priority,1);
 assert.throws(()=>streetPlanTasks({sessions:[]},['T1']),/capture/);
});
test('baker seeds with construction clearance, then releases before origin and cell', {timeout:30000}, async t=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'xb5bpln-order-'));t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
 const module=new URL('../tools/gfx/street_bake.mjs',import.meta.url).href;
 // Replace only the expensive world assembly with the established frontage
 // fixture. The worker protocol and all three planner calls remain real.
 const script=`
  const {registerHooks}=await import('node:module'),fs=await import('node:fs');
  await import(${JSON.stringify(new URL('./net/register.mjs',import.meta.url).href)});
  const clearance=await import(${JSON.stringify(new URL('../js/clearance.js',import.meta.url).href)});
  globalThis.__bakeTrace=[];
  globalThis.__bakeFixture=async()=>{
   const {frontageInput}=await import(${JSON.stringify(new URL('./fixtures/gfx_xb5b2/frontages.mjs',import.meta.url).href)});
   const {input}=frontageInput({count:12,callbacks:{clearDisc:clearance.clearDisc}});
   clearance.initClearance({ROADS_DT:[],surfaceAt:()=>.1});
   return {adapted:{preparedStreetInput:input,legacyInput:{}},input,facts:{fixture:true}};
  };
  registerHooks({load(url,ctx,next){
   if(url===${JSON.stringify(module)}){
    let source=fs.readFileSync(process.env.GBRBF_BAKE_SOURCE??new URL(url),'utf8');
    const call='await streetPlanWorld(workerData.task.profile,workerData.task.origin??workerData.task.facts)';
    if(source.split(call).length!==2)throw Error('Worker world seam changed');
    source=source.replace(call,'await globalThis.__bakeFixture()').replace('parentPort.postMessage({entry:','parentPort.postMessage({trace:globalThis.__bakeTrace,entry:');
    return {format:'module',shortCircuit:true,source};
   }
   const result=next(url,ctx);
   if(url.endsWith('/js/gfx/street/place.js'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL(url),'utf8').replace('export function placeStreet(input,options={})','function originalPlaceStreet(input,options={})')+
    '\\nexport function placeStreet(input,options={}){globalThis.__bakeTrace.push({phase:options.legacyOnly?"seed":options.staticPlan?"cell":"origin",clearance:globalThis.__bakeClearance()});return originalPlaceStreet(input,options);}'};
   return result;
  }});
  globalThis.__bakeClearance=clearance.clearanceReady;
  await import(${JSON.stringify(module)});
 `;
 const origin={hour:10,date:{year:2026,month:10,day:4},weather:null,events:null,lunar:null},facts={...origin,hour:17.5,weather:{state:'clear',wet:0}},task={profile:'T1',key:streetPlanKey('T1',facts,origin),facts,origin,K:streetPlanFacts(facts)};
 const worker=new Worker(script,{eval:true,workerData:{streetBake:true,out,task}});t.after(()=>worker.terminate());
 const result=await new Promise((resolve,reject)=>{
  worker.on('error',reject);worker.on('exit',code=>reject(Error('Worker exited before result: '+code)));
  worker.on('message',m=>{if(m.ready)worker.postMessage(task);else if(m.error)reject(Error(m.error));else resolve(m);});
 });
 assert.deepEqual(result.trace,[{phase:'seed',clearance:true},{phase:'origin',clearance:false},{phase:'cell',clearance:false}]);
 assert.equal(result.entry.key,task.key);assert.equal(result.entry.profile,'T1');
});
test('baker import performs no CLI work or output writes',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb5bpln-inert-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const module=new URL('../tools/gfx/street_bake.mjs',import.meta.url).href;
 const result=spawnSync(process.execPath,['--input-type=module','-e',`process.argv.push('--out',${JSON.stringify(dir)});await import(${JSON.stringify(module)});`],{encoding:'utf8',timeout:30000});
 assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'');assert.equal(result.stderr,'');assert.deepEqual(fs.readdirSync(dir),[]);
});
test('manifest semantics reject a changed actual source identity',()=>{
 const sourceHashes=streetPlanIdentity().sourceHashes,facts={hour:10,weather:null},key=streetPlanKey('T1',facts),entry={profile:'T1',key,facts,origin:null,K:streetPlanFacts(facts),path:`T1/${key}.plan.json.gz`,planSha256:'1'.repeat(64),gzSha256:'2'.repeat(64),bytes:100};
 const manifest={schema:'hp-street-plans/1',complete:true,profiles:['T1'],sourceHashes,entries:[entry]};assert.deepEqual(streetPlanManifestIssues(manifest,{sourceHashes}),[]);
 assert.ok(streetPlanManifestIssues(manifest,{sourceHashes:{...sourceHashes,'js/world.js':'0'.repeat(64)}}).some(s=>s.includes('source mismatch')));
 for(const profiles of [{},null,'T1',1]){
  let issues;assert.doesNotThrow(()=>issues=streetPlanManifestIssues({...manifest,profiles},{sourceHashes}));assert.ok(issues.length);
 }
 assert.ok(streetPlanManifestIssues({...manifest,total:2},{sourceHashes}).includes('entry total mismatch'));
});
test('required production contracts, query gate and immutable planner remain intact',()=>{
 const contracts={
  'js/gfx/street/index.js':[/export function buildStreetDressing\(input,ctx\)/,/function refresh\(f\)/,/function acceptPlan\(next\)/,/staticPlan\?\?=next/,/\bwhenSettled\b/,/\blastPlanMs\b/,/\bcancelledPlans\b/,/\bcoalescedRefreshes\b/,/\bbootFactChanges\b/,/\bstreetplans\b/,/\bplanSource\b/,/\bplanKey\b/,/['"]injected['"]/],
  'js/gfx/street/place.js':[/const saved=staticByPlan\.get\(staticPlan\)/],
  'js/gfx/street/parked.js':[/const wet=\(input\.weather\?\.wet\?\?input\.weather\?\.rain\?\?0\)>0/],
  'js/gfx/veg/season.js':[/export function createSeason\(\{now=Date\.now/],
  'tests/gfx_street_flag.test.mjs':[/const root=new URL\('\.\.\/js\/gfx\/street\/',import\.meta\.url\)/],
  'tests/gfx_bench.test.mjs':[/readdirSync\(new URL\('\.\.\/js\/gfx\/',import\.meta\.url\)\)\.filter\(f=>f\.endsWith\('\.js'\)\)/],
  'tools/gfx/street_oracle.mjs':[/import \{worldSource\} from '\.\/street_budget\.mjs'/,/--facts/],
  'tools/qa/gfx/xb10_perf_golden.mjs':[/export function treeIdentity\(root\)/,/export async function applyGoldenCell\(/],
  'tools/qa/gfx/golden_lib.mjs':[/export function conditionToHook\(c\)/],
  'tools/qa/gfx/golden_scenes.json':[/"schema"\s*:\s*"hp-golden-scenes\/1"/],
  'js/gfx/street_qa/plans.js':[/export function streetPlanKey\(/,/QA plan missing/],
  'tools/gfx/street_bake.mjs':[/export const STREET_PLAN_SCHEMA\s*=\s*['"]hp-street-plans\/1['"]/,/export function streetPlanManifestIssues\(/,/\bsourceHashes\b/,/\bplanSha256\b/]
 };
 for(const [file,res]of Object.entries(contracts))for(const re of res)assert.match(read(file),re,file);
 const index=read('js/gfx/street/index.js');assert.ok(index.includes("import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';"));
 assert.match(index,/const streetplans=qaAllowed\(\)\?new URLSearchParams/);assert.match(index,/import\('\.\.\/street_qa\/plans.js'\)/);
 const props=read('js/props.js');assert.match(props,/const GS = STREET_ON \? buildStreetDressing/,'gfx2=0 keeps the existing owner gate');
 const bytes=fs.readFileSync(new URL('js/gfx/street/place.js',root));assert.equal(sha('sha1',Buffer.concat([Buffer.from(`blob ${bytes.length}\0`),bytes])),'999995dda7bf51ed88203227cf298920986b0de3');
});
test('handoff report provides the required directory, checksum and terminal status',()=>{
 const report=read('docs/XB5bPLN_REPORT.md');
 assert.match(report,/^STREET_PLANS_DIR:\s*\S+/m);assert.match(report,/^STREET_PLANS_MANIFEST_SHA256:\s*[a-f0-9]{64}\s*$/m);
 assert.match(report.trimEnd().split('\n').at(-1),/^STATUS: (?:GO|NO-GO: .+)$/);
});
