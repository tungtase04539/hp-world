import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {EventEmitter} from 'node:events';
import {execFileSync} from 'node:child_process';
import {fixture,catalog as materials} from './fixtures/gfx_xb2a/inputs.mjs';
import {cardSurfaces} from '../js/gfx/kits/cards.js';
import {bakeCards} from '../tools/gfx/bake_kit_cards.mjs';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import * as probe from '../tools/qa/gfx/xb2b_probe.mjs';

const defaults=['tube_old','tube_90s','fr_shop'];
const evidence=process.env.XB2BK_EVIDENCE;
async function directory(t,name){
 if(evidence)await fs.mkdir(evidence,{recursive:true});
 const out=await fs.mkdtemp(path.join(evidence??os.tmpdir(),'xb2bk-'+name+'-'));
 if(!evidence)t.after(()=>fs.rm(out,{recursive:true,force:true}));
 return out;
}
function noLaunch(t){
 const saved=process.env.PW_PATH,calls={launch:0};
 globalThis.__xb2bkLaunch=()=>{calls.launch++;throw Error('Unexpected chromium.launch for a caller page');};
 process.env.PW_PATH='data:text/javascript,export const chromium={launch:()=>globalThis.__xb2bkLaunch()}';
 t.after(()=>{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;delete globalThis.__xb2bkLaunch;});
 return calls;
}
class FakePage extends EventEmitter{
 tasks=[];catalogs=[];closes={page:0,context:0,browser:0};
 async goto(url){
  const response=await fetch(new URL('/content/gfx/materials.json',url));
  assert.equal(response.status,200);this.catalogs.push(await response.json());
 }
 async waitForFunction(){}
 async evaluate(fn,task){
  this.tasks.push(task);
  const maps={};
  for(const [name,rgba]of Object.entries({albedoA:[172,153,128,128],nrao:[128,128,0,255]})){
   const data=new Uint8Array(task.w*task.h*4);
   for(let i=0;i<data.length;i+=4)data.set(rgba,i);
   maps[name]=maps['repeat_'+name]=Array.from(data);
  }
  return {pass:true,layers:[{key:task.surface.key,w:task.w,h:task.h,maps,windowRects:[],detailRows:[],bakeMs:0,totalMs:0}]};
 }
 async close(){this.closes.page++;throw Error('Caller page closed');}
 context(){return {close:()=>{this.closes.context++;throw Error('Caller context closed');},browser:()=>({close:()=>{this.closes.browser++;throw Error('Caller browser closed');}})};}
}
function blankKeys(input,catalog=materials){return [...new Set(cardSurfaces(input,{catalog}).filter(s=>s.window==='none').map(s=>s.key))];}
function taskDescription(task){return {id:task.input.rec.id,surface:task.surface,name:task.name,w:task.w,h:task.h,insetScaleM:task.insetScaleM};}
async function assertBaked(out,keys){
 const c=JSON.parse(await fs.readFile(path.join(out,'catalog.json'),'utf8'));
 assert.deepEqual(c.sets.flatMap(s=>s.layers.map(l=>l.key)).sort(),[...new Set(keys)].sort());
 assert.deepEqual(c.bake.records.map(r=>r.key).sort(),[...new Set(keys)].sort());
 assert.equal(c.published,false);assert.equal(c.bake.sample,true);
 assert.ok(c.bake.encode.length>0);assert.ok(c.bake.encode.every(e=>e.pass&&e.deterministic));
 for(const set of c.sets)assert.deepEqual(set.layers.map(l=>l.layer),set.layers.map((_,i)=>i));
 return c;
}

test('XB2bK withPage reuse preserves caller ownership and listeners on success and failure',async t=>{
 const calls=noLaunch(t),page=new FakePage(),out=await directory(t,'session');
 const listener=()=>{};page.on('console',listener);
 const counts=()=>['console','pageerror','response','requestfailed'].map(n=>page.listenerCount(n));
 const before=counts();
 const result=await probe.withPage({out,bake:true,reuse:page},async borrowed=>{assert.equal(borrowed,page);return {pass:true};});
 assert.equal(result.pass,true);assert.deepEqual(counts(),before);
 await assert.rejects(probe.withPage({out,bake:true,reuse:page},async()=>{throw Error('callback failure');}),/callback failure/);
 assert.deepEqual(counts(),before);
 page.goto=async()=>{throw Error('navigation failure');};
 await assert.rejects(probe.withPage({out,bake:true,reuse:page},()=>assert.fail('not ready')),/navigation failure/);
 assert.deepEqual(counts(),before);assert.equal(calls.launch,0);
 assert.deepEqual(page.closes,{page:0,context:0,browser:0});
});

test('XB2bK all three APIs forward selected inputs, keys, catalog and the caller page',async t=>{
 const calls=noLaunch(t),page=new FakePage(),input=fixture('tube_new');
 const catalog=structuredClone(materials),wall=cardSurfaces(input,{catalog})[0].wallClass;
 catalog.tokens.find(t=>t.id===wall).roughness=[.12,.14];
 const keys=blankKeys(input,catalog).slice(0,2);
 assert.equal(keys.length,2);
 for(const [name,bake]of [['bakeCards',bakeCards],['runBake',probe.runBake],['bakeSample',probe.bakeSample]]){
  const out=await directory(t,name),from=page.tasks.length,snapshot=JSON.stringify({input,catalog,keys});
  const result=await bake({out,inputs:[input],keys,catalog,page,all:name==='runBake',families:[]});
  assert.equal(result.pass,true);assert.equal(result.cards,2);
  assert.equal(result.pngDeterminism,true);assert.equal(result.ktxDeterminism,true);
  assert.deepEqual(page.tasks.slice(from).map(t=>t.surface.key).sort(),keys.slice().sort());
  assert.ok(page.tasks.slice(from).every(t=>t.input.rec.id===input.rec.id&&t.surface.rough===.13));
  assert.deepEqual(page.catalogs.at(-1),catalog);
  const baked=await assertBaked(out,keys);
  assert.ok(baked.sets.every(s=>s.family==='tube_new'));
  assert.equal(JSON.stringify({input,catalog,keys}),snapshot,'caller data mutated');
  assert.equal(page.eventNames().length,0,'borrowed listeners leaked');
 }
 assert.equal(calls.launch,0);assert.deepEqual(page.closes,{page:0,context:0,browser:0});
});

test('XB2bK maxKeys rejects oversized/invalid selections before page work; exact limit and override work',async t=>{
 const calls=noLaunch(t),page=new FakePage(),input=fixture('tube_new'),key=blankKeys(input)[0],out=await directory(t,'limits');
 assert.equal(probe.maxKeys,40);
 for(const bake of [bakeCards,probe.runBake,probe.bakeSample]){
  await assert.rejects(bake({out,inputs:[input],keys:Array(41).fill(key),page}),/keys.*41.*maxKeys.*40/i);
  await assert.rejects(bake({out,inputs:[input],keys:[key],maxKeys:0,page}),/maxKeys.*positive.*integer/i);
  await assert.rejects(bake({out,inputs:[input],keys:'bad',page}),/keys.*array/i);
  await assert.rejects(bake({out,inputs:[input],keys:[null],page}),/keys.*string/i);
  await assert.rejects(bake({out,inputs:[input],keys:['missing-surface'],page}),/unknown.*surface.*key/i);
 }
 assert.equal(page.catalogs.length,0);assert.equal(page.tasks.length,0);
 for(const [count,limit]of [[40,undefined],[41,41]]){
  const dir=await directory(t,'limit-'+count),result=await bakeCards({out:dir,inputs:[input],keys:Array(count).fill(key),maxKeys:limit,page});
  assert.equal(result.cards,1);assert.equal(result.pass,true);await assertBaked(dir,[key]);
 }
 const empty=await bakeCards({out:await directory(t,'empty'),inputs:[],keys:[],page});
 assert.equal(empty.cards,0);assert.equal(empty.pass,true);assert.equal(calls.launch,0);
});

// Fixed synthetic inputs; the reference below retains the pre-XB2bK selection/planning
// algorithm, rather than pinning a hash of the mutable full-core dataset.
function legacyFixtureInputs(){
 return Array.from({length:28},(_,i)=>{
  const input=fixture(['tube_old','tube_90s','fr_shop','tube_new'][i%4],i+1);
  input.rec.cx=28-i;input.rec.cz=193;
  if(i===25)input.rec.floors=1;
  if(i===26)for(const e of input.lay.edges)e.role='rear';
  return input;
 });
}
async function baseFixtureTasks(){
 const inputs=legacyFixtureInputs().filter(i=>defaults.includes(i.kitRaw.family)&&i.rec.floors>=2&&i.lay.edges.some(e=>e.role==='front'&&e.bays.some(b=>!b.kind.startsWith('filler'))))
  .sort((a,b)=>Math.hypot(a.rec.cx,a.rec.cz-193)-Math.hypot(b.rec.cx,b.rec.cz-193)).slice(0,16).filter(i=>defaults.includes(i.kitRaw.family));
 // Snapshot of the base planner's task-affecting rules, independent of planCards.
 // Areas/profiles/source hashes are irrelevant to the task list and omitted.
 const byKey=new Map(),groups=new Map(),ceil4=x=>Math.max(KIT_RENDER.cardDimensionBlock,Math.ceil(x/KIT_RENDER.cardDimensionBlock)*KIT_RENDER.cardDimensionBlock);
 for(const input of inputs)for(const surface of cardSurfaces(input,{catalog:materials})){
  let row=byKey.get(surface.key);
  if(!row){row={input,surface,width:0,height:0};byKey.set(surface.key,row);}
  row.width=Math.max(row.width,surface.bayWidthM);row.height=Math.max(row.height,surface.storeyHeightM);
 }
 for(const row of [...byKey.values()].sort((a,b)=>a.surface.key.localeCompare(b.surface.key))){
  if(row.surface.window==='none')row.width=row.height=1;
  const bucket=row.surface.family+'_'+Math.ceil(ceil4(row.width*64)/64)+'x'+Math.ceil(ceil4(row.height*64)/64),layers=groups.get(bucket)??[];
  layers.push(row);groups.set(bucket,layers);
 }
 const tasks=[];
 for(const [bucket,layers]of groups)for(let i=0;i<layers.length;i+=KIT_RENDER.cardMaxLayers){
  const set=layers.slice(i,i+KIT_RENDER.cardMaxLayers),w=ceil4(Math.max(...set.map(l=>l.width))*64),h=ceil4(Math.max(...set.map(l=>l.height))*64);
  tasks.push(...set.map((row,layer)=>taskDescription({...row,name:bucket+'_'+i/KIT_RENDER.cardMaxLayers+'_'+layer,w,h,insetScaleM:KIT_RENDER.cardInsetM})));
 }
 return tasks;
}
test('XB2bK default call retains the base task list for all three default families from a fixture',async t=>{
 const expected=await baseFixtureTasks(),out=await directory(t,'default-fixture');
 assert.deepEqual([...new Set(expected.map(t=>t.surface.family))].sort(),defaults.slice().sort());
 assert.ok(expected.length>40,'legacy default bakes are not capped by the opt-in keys limit');
 const tool=new URL('../tools/gfx/bake_kit_cards.mjs',import.meta.url).href,probeURL=new URL('../tools/qa/gfx/xb2b_probe.mjs',import.meta.url).href,fixtures=new URL('./fixtures/gfx_xb2a/inputs.mjs',import.meta.url).href;
 const mockModule='export {planCards,catalogModule} from '+JSON.stringify(tool)+';import {fixture} from '+JSON.stringify(fixtures)+';export function coreInputs(){return {inputs:('+legacyFixtureInputs.toString()+')()};}';
 // Substitute only the data provider in a fresh process. The actual default runBake,
 // bakeSample, planner, PNG writer and session lifecycle execute unchanged.
 const source=`
  import assert from 'node:assert/strict';
  import {registerHooks} from 'node:module';
  import {EventEmitter} from 'node:events';
  const probeURL=${JSON.stringify(probeURL)},mockURL='data:text/javascript;base64,'+Buffer.from(${JSON.stringify(mockModule)}).toString('base64');
  registerHooks({resolve(spec,ctx,next){return ctx.parentURL===probeURL&&spec==='../../gfx/bake_kit_cards.mjs'?{url:mockURL,shortCircuit:true}:next(spec,ctx);}});
  const tasks=[],counts={launch:0,close:0},page=new EventEmitter();
  page.goto=async()=>{};page.waitForFunction=async()=>{};
  page.evaluate=async(fn,task)=>{
   tasks.push((${taskDescription.toString()})(task));
   if(tasks.length===${expected.length})throw Error('fixture tasks collected');
   return {pass:true,layers:[{key:task.surface.key,w:1,h:1,maps:{albedoA:[172,153,128,128],repeat_albedoA:[172,153,128,128],nrao:[128,128,0,255],repeat_nrao:[128,128,0,255]},windowRects:[]}]};
  };
  globalThis.__xb2bkChromium={launch:async()=>{counts.launch++;return {newContext:async()=>({newPage:async()=>page}),close:async()=>{counts.close++;}};}};
  process.env.PW_PATH='data:text/javascript,export const chromium=globalThis.__xb2bkChromium';
  const {runBake}=await import(probeURL);
  await assert.rejects(runBake({out:${JSON.stringify(out)}}),/fixture tasks collected/);
  assert.deepEqual(counts,{launch:1,close:1});
  process.stdout.write(JSON.stringify(tasks));
 `;
 const actual=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024}));
 assert.deepEqual(actual,expected);
 if(evidence)await fs.writeFile(path.join(out,'task_lists.json'),JSON.stringify({expected,actual},null,2)+'\n');
});

test('XB2bK CPU Chromium: two selected keys, repeated bakes in one owned session', {timeout:240000},async t=>{
 const chrome=process.env.CHROME_PATH??'/usr/bin/chromium',playwright=process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs';
 if(!existsSync(chrome)||(!playwright.startsWith('file:')&&!existsSync(playwright))){t.skip('ENV: CPU Chromium/playwright-core unavailable');return;}
 const {chromium}=await import(playwright),launch=chromium.launch.bind(chromium),counts={launch:0,close:0};
 t.mock.method(chromium,'launch',async opts=>{
  counts.launch++;const browser=await launch(opts),close=browser.close.bind(browser);
  t.mock.method(browser,'close',async()=>{counts.close++;return close();});return browser;
 });
 const out=await directory(t,'cpu-smoke'),input=fixture('tube_new'),keys=blankKeys(input).slice(0,2);
 let first,second,renderer;
 const result=await probe.withPage({out,bake:true},async page=>{
  const listenerCounts=()=>['console','pageerror','response','requestfailed'].map(n=>page.listenerCount(n)),before=listenerCounts();
  first=await bakeCards({out:path.join(out,'two'),inputs:[input],keys,catalog:materials,page});
  assert.deepEqual(listenerCounts(),before);assert.equal(page.isClosed(),false);
  second=await probe.runBake({out:path.join(out,'again'),inputs:[input],keys:[keys[0]],catalog:materials,page});
  assert.deepEqual(listenerCounts(),before);assert.equal(page.isClosed(),false);
  assert.equal(counts.launch,1);assert.equal(counts.close,0);
  renderer=await page.evaluate(()=>{
   const doc=document.querySelector('iframe')?.contentDocument??document,gl=doc.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),version:gl.getParameter(gl.VERSION)};
  });
  return {pass:first.pass&&second.pass};
 });
 assert.deepEqual(counts,{launch:1,close:1});assert.equal(result.pass,true,JSON.stringify(result));
 const a=await assertBaked(path.join(out,'two'),keys),b=await assertBaked(path.join(out,'again'),[keys[0]]);
 const one=a.bake.records.find(r=>r.key===keys[0]),two=b.bake.records[0];
 for(const map of ['albedoA','nrao'])assert.equal(one.maps[map].sha256,two.maps[map].sha256,'repeat bake changed '+map);
 assert.equal(first.cards,2);assert.equal(second.cards,1);
 await fs.writeFile(path.join(out,'session.json'),JSON.stringify({counts,renderer,first,second,result},null,2)+'\n');
});
