import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import * as health from '../tools/qa/gfx/xb2chfu_health.mjs';

const worldLoad=['renderer','kits_ready','start_click','title_hidden','teleport','lod0_cell','post_frames','snapshot'];
// Reserve one diagnostic snapshot on the world failure path, too.
const phasesFor=(world,profiles=['T1','T3'])=>['launch',...profiles.flatMap(()=>['goto',...(world?worldLoad:['snapshot']),'reload',...(world?worldLoad:['snapshot']),...(world?['profile_close']:[])]),...(world?['snapshot']:[]),'close'];

test('NX192 exports frozen phase ids and a deadline for every phase',()=>{
 assert.ok(Array.isArray(health.XB2C_HEALTH_PHASES),'missing XB2C_HEALTH_PHASES export');
 assert.ok(health.XB2C_HEALTH_BUDGET_MS,'missing XB2C_HEALTH_BUDGET_MS export');
 assert.ok(Object.isFrozen(health.XB2C_HEALTH_PHASES));
 assert.ok(Object.isFrozen(health.XB2C_HEALTH_BUDGET_MS));
 assert.equal(new Set(health.XB2C_HEALTH_PHASES).size,health.XB2C_HEALTH_PHASES.length);
 assert.deepEqual([...health.XB2C_HEALTH_PHASES].sort(),Object.keys(health.XB2C_HEALTH_BUDGET_MS).sort());
 for(const phase of new Set([...phasesFor(false),...phasesFor(true)])){
  assert.ok(health.XB2C_HEALTH_PHASES.includes(phase),phase);
  assert.ok(Number.isSafeInteger(health.XB2C_HEALTH_BUDGET_MS[phase])&&health.XB2C_HEALTH_BUDGET_MS[phase]>0,phase);
 }
});

test('NX192 every health file sums all phase deadlines plus the 60 second margin',async()=>{
 assert.ok(health.XB2C_HEALTH_BUDGET_MS,'missing XB2C_HEALTH_BUDGET_MS export');
 assert.equal(typeof health.healthPhaseDeadlineMs,'function','missing per-profile healthPhaseDeadlineMs export');
 const sum=(world,profiles)=>phasesFor(world,profiles).reduce((ms,phase)=>ms+health.healthPhaseDeadlineMs(phase,profiles?.[0]),0);
 const workerBudgetMs=sum(false),marginMs=60_000,envBudgetMs=5000;
 const source=await fs.readFile(new URL('./gfx_xb2c_health.test.mjs',import.meta.url),'utf8');
 const worldSources=await Promise.all(['t1','t3'].map(profile=>fs.readFile(new URL('./gfx_xb2c_health_world_'+profile+'.test.mjs',import.meta.url),'utf8')));
 const fileBudgets=[envBudgetMs+workerBudgetMs,...['T1','T3'].map(profile=>sum(true,[profile]))];
 for(const budget of fileBudgets)assert.ok(budget+marginMs<=840_000,JSON.stringify({fileBudgets,marginMs}));
 assert.match(source,/timeout:\s*WORKER_BUDGET_MS/);
 for(const [index,worldSource]of worldSources.entries()){
  assert.match(worldSource,/timeout:\s*WORLD_BUDGET_MS/);
  // Evaluate the file's actual budget declarations, without registering tests
  // or launching a browser, against an independent enumeration of its phases.
  const declarations=worldSource.slice(worldSource.indexOf('const PROFILE='),worldSource.indexOf('\ntest('));
  const budget=vm.runInNewContext(declarations+'\nWORLD_BUDGET_MS',{B:health.XB2C_HEALTH_BUDGET_MS,healthPhaseDeadlineMs:health.healthPhaseDeadlineMs,assert});
  assert.equal(budget,fileBudgets[index+1]);
  assert.match(worldSource,/profiles:\[PROFILE\]/);
 }
 assert.equal(worldSources[0].replaceAll("'T1'","'PROFILE'"),worldSources[1].replaceAll("'T3'","'PROFILE'"),'both world files must keep identical assertions');
 assert.doesNotMatch(source+worldSources.join(''),/timeout:\s*2400000/);
 await assert.rejects(fs.access(new URL('./gfx_xb2c_health_world.test.mjs',import.meta.url)),{code:'ENOENT'});
});

test('NX192F readiness has profile deadlines while the phase budget shape stays numeric',()=>{
 assert.equal(typeof health.healthPhaseDeadlineMs,'function','missing per-profile healthPhaseDeadlineMs export');
 assert.equal(health.healthPhaseDeadlineMs('kits_ready','T1'),150_000);
 assert.equal(health.healthPhaseDeadlineMs('kits_ready','T3'),240_000);
 assert.equal(health.XB2C_HEALTH_BUDGET_MS.kits_ready,240_000);
 for(const phase of health.XB2C_HEALTH_PHASES)if(phase!=='kits_ready')
  for(const profile of ['T1','T3'])assert.equal(health.healthPhaseDeadlineMs(phase,profile),health.XB2C_HEALTH_BUDGET_MS[phase]);
});

test('NX192 health tool has no literal wait timeout of 300 seconds or more',async()=>{
 const source=await fs.readFile(new URL('../tools/qa/gfx/xb2chfu_health.mjs',import.meta.url),'utf8');
 const oversized=[...source.matchAll(/\btimeout\s*:\s*([\d_]+)/g)].filter(m=>Number(m[1].replaceAll('_',''))>=300_000);
 assert.deepEqual(oversized.map(m=>m[0]),[]);
});

function stubEnvironment(stall){
 const calls=[],initScripts=[];
 const page={
  on(){},isClosed:()=>false,
  async goto(){calls.push('goto');if(stall==='goto')return new Promise(()=>{});},
  async reload(){calls.push('reload');},
  async waitForFunction(fn){
   const phase=fn.toString().includes('kits')?'kits_ready':'renderer';calls.push(phase);
   if(stall===phase)return new Promise(()=>{});
   if(stall==='kits_ready_timeout'&&phase==='kits_ready'){const error=Error('stub wait timeout');error.name='TimeoutError';throw error;}
  },
  async evaluate(){calls.push('evaluate');}
 };
 const browser={async newContext(){return {async newPage(){return page;},async addInitScript(fn,arg){initScripts.push({fn,arg});},async close(){calls.push('profile_close');}};},async close(){calls.push('close');}};
 return {calls,initScripts,environment:{chrome:'stub',chromium:{async launch(){calls.push('launch');return browser;}}}};
}

test('NX192 a stalled page wait names its phase and records failure within the deadline',{timeout:5000},async()=>{
 assert.ok(health.XB2C_HEALTH_BUDGET_MS,'missing XB2C_HEALTH_BUDGET_MS export');
 for(const phase of ['goto','renderer','kits_ready']){
  const {environment,calls}=stubEnvironment(phase),deadlineMs=40,began=performance.now();
  const result=await health.browserKitHealth({world:true,environment,testHooks:{deadlineMs},budgetMs:5000});
  assert.equal(result.pass,false);
  assert.match(result.error,new RegExp('xb2c_phase_timeout:'+phase+':'+deadlineMs));
  const row=result.phases.find(row=>row.phase===phase);
  assert.deepEqual({...row,ms:0},{profile:'T1',load:'first',phase,ms:0,deadlineMs,ok:false});
  assert.ok(row.ms>=deadlineMs-2,JSON.stringify(row));
  assert.ok(row.ms<deadlineMs+250,JSON.stringify(row));
  assert.ok(performance.now()-began<1500,JSON.stringify(result));
  assert.ok(result.totalMs>=row.ms);
  assert.equal(calls.at(-1),'close');
 }
});

test('NX192F browser waits use the requested profile readiness deadline',{timeout:5000},async()=>{
 for(const [profile,deadlineMs]of [['T1',150_000],['T3',240_000]]){
  const {environment}=stubEnvironment('kits_ready_timeout');
  const result=await health.browserKitHealth({world:true,profiles:[profile],environment});
  assert.equal(result.pass,false);
  assert.match(result.error,new RegExp('xb2c_phase_timeout:kits_ready:'+deadlineMs));
  const row=result.phases.find(row=>row.phase==='kits_ready');
  assert.equal(row.profile,profile);assert.equal(row.load,'first');assert.equal(row.deadlineMs,deadlineMs);assert.equal(row.ok,false);
 }
});

test('NX192 insufficient remaining budget fails before starting the phase',{timeout:5000},async()=>{
 assert.ok(health.XB2C_HEALTH_BUDGET_MS,'missing XB2C_HEALTH_BUDGET_MS export');
 const {environment,calls}=stubEnvironment('goto');
 const result=await health.browserKitHealth({environment,budgetMs:1});
 assert.match(result.error,/xb2c_budget_exhausted:launch/);
 assert.deepEqual(calls,[]);
 assert.ok(result.phases.some(row=>row.phase==='launch'&&!row.ok));
});

test('NX192 title-frame hold keeps boot callbacks live and resumes native world frames',{timeout:5000},async()=>{
 assert.ok(health.XB2C_HEALTH_BUDGET_MS,'missing XB2C_HEALTH_BUDGET_MS export');
 const {environment,initScripts}=stubEnvironment('goto');
 await health.browserKitHealth({world:true,environment,budgetMs:5000,testHooks:{deadlineMs:40}});
 const init=initScripts.find(row=>typeof row.fn==='function');
 assert.ok(init);
 const pending=new Map();let serial=0,bootFrames=0,worldFrames=0;
 class GL{getError(){return 0;}texStorage2D(){}texSubImage2D(){}generateMipmap(){}}
 const sandbox={performance:{now:()=>0},setInterval:()=>0,WebGL2RenderingContext:GL,
  requestAnimationFrame:fn=>{pending.set(++serial,fn);return serial;},cancelAnimationFrame:id=>pending.delete(id)};
 vm.runInNewContext('('+init.fn.toString()+')('+JSON.stringify(init.arg)+')',sandbox);
 let disposed=0;const sceneRT={samples:4,dispose(){disposed++;}};
 sandbox.__hp={post:{scenePass:{sceneRT}},tier:3};
 assert.equal(sceneRT.samples,0);assert.equal(disposed,1);assert.equal(sandbox.__hp.tier,3);
 sandbox.requestAnimationFrame(function animate(){worldFrames++;});
 sandbox.requestAnimationFrame(()=>{bootFrames++;});
 const flush=()=>{const batch=[...pending.values()];pending.clear();for(const fn of batch)fn(10);};
 flush();assert.equal(bootFrames,1);assert.equal(worldFrames,0);
 sandbox.__xb2chfuFrames.resume();flush();assert.equal(worldFrames,1);
 sandbox.__xb2chfuFrames.hold();sandbox.requestAnimationFrame(()=>{worldFrames++;});
 flush();assert.equal(worldFrames,1);
 sandbox.__xb2chfuFrames.resume();flush();assert.equal(worldFrames,2);
});

test('NX192 indexed traversal preserves the original exact candidate and tie breaks',()=>{
 assert.equal(typeof health.selectHealthTraversal,'function','missing indexed traversal helper');
 const records=new Map(),cells=new Map();let seed=192;
 for(let i=0;i<800;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const cx=seed%6001-3000;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const cz=seed%6001-3000;
  const entry={rec:{index:i,cx,cz}},key=Math.floor(cx/300)+','+Math.floor(cz/300);
  records.set(i,entry);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(entry);
 }
 const bounds={minX:-2500,maxX:2500,minZ:-2500,maxZ:2500};
 for(const radius of [0,150,450,900]){
  const runtime={records,cells,radius:[0,radius],bootCell:cells.keys().next().value,loaded:new Set(['lod0:0,0'])};
  const expected=[...cells].filter(([key,list])=>key!==runtime.bootCell&&!runtime.loaded.has('lod0:'+key)&&
   list[0].rec.cx>bounds.minX+31&&list[0].rec.cx<bounds.maxX-31&&list[0].rec.cz>bounds.minZ+31&&list[0].rec.cz<bounds.maxZ-31)
   .map(([cell,entries])=>({cell,entries,rec:entries[0].rec,neighbours:[...records.values()].filter(e=>Math.hypot(e.rec.cx-entries[0].rec.cx,e.rec.cz-entries[0].rec.cz)<=radius+300).length}))
   .sort((a,b)=>a.neighbours-b.neighbours||a.entries.length-b.entries.length||a.cell.localeCompare(b.cell))[0];
  assert.deepEqual(health.selectHealthTraversal(runtime,bounds,300),expected);
 }
});
