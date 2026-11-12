import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import * as THREE from 'three';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';
import {placeStreet} from '../js/gfx/street/place.js';

const root=new URL('../',import.meta.url),target=new URL('../js/gfx/street/index.js?xb5bpln-witness',import.meta.url).href;
const imported="import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';";
const hook=registerHooks({load(url,ctx,next){
 if(url!==target)return next(url,ctx);
 const source=fs.readFileSync(new URL(url),'utf8');assert.equal(source.split(imported).length,2);
 return {format:'module',shortCircuit:true,source:source.replace(imported,
  "import {placeStreet,STREET_PASS_IDS} from './place.js';\nexport const liveStarts=[];const placeStreetAsync=async(input,options)=>{liveStarts.push(input.preparedStreetInput);return placeStreet(input,options);};")};
}});
const {buildStreetDressing,adaptInput,liveStarts}=await import(target);hook.deregister();
const sha=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const K=f=>({hour:Number.isFinite(f?.hour)?Math.round(f.hour*1e6)/1e6:null,state:f?.weather?.state??null,wet:(f?.weather?.wet??f?.weather?.rain??0)>0,events:f?.events??null,lunar:f?.lunar??null});
const key=(profile,facts,origin=null)=>sha(canonical({schema:'hp-street-plans/1',profile,facts:K(facts),origin:origin===null?null:K(origin)}));
const initial={hour:17+20/60,date:{year:2026,month:10,day:4},weather:{state:'clear',wet:0,transitionStart:123,holdUntil:456},events:[],lunar:null};
const input=frontageInput({count:257}).input;
const adapted=adaptInput(input),seed=placeStreet(adapted,{profile:'T1',legacyOnly:true});
const fixturePlan=f=>placeStreet({...adapted,preparedStreetInput:Object.freeze({...adapted.preparedStreetInput,...f})},{profile:'T1',legacyState:seed});
let paths;
async function fixture(f=initial,origin=null){
 // Base-red remains a behavioral test: absence of the new helper cannot fail setup.
 if(!paths){const file=new URL('js/gfx/street_qa/plans.js',root);paths=fs.existsSync(file)?(await import(file)).STREET_PLAN_SOURCE_PATHS:['js/gfx/street/place.js'];}
 const plan=fixturePlan(f),json=JSON.stringify(plan),gz=gzipSync(json),id=key('T1',f,origin);
 const entry={profile:'T1',key:id,facts:f,origin,K:K(f),path:`T1/${id}.plan.json.gz`,planSha256:sha(json),gzSha256:sha(gz),bytes:gz.length};
 const manifest={schema:'hp-street-plans/1',complete:true,profiles:['T1'],sourceHashes:Object.fromEntries(paths.map(p=>[p,fs.existsSync(new URL(p,root))?sha(fs.readFileSync(new URL(p,root))):null])),entries:[entry]};
 return {plan,json,gz,entry,manifest};
}
function environment(t,{facts=structuredClone(initial),hostname='localhost',query='?streetplans=/qa-plans',respond}={}){
 const saved={location:globalThis.location,fetch:globalThis.fetch},requests=[],events=[];
 globalThis.location={hostname,search:query,origin:'http://localhost',href:'http://localhost/'+query};
 globalThis.fetch=async(url,opts={})=>{requests.push(String(url));if(opts.signal?.aborted)throw Error('aborted');return respond(String(url),opts);};
 const factory=()=>({meshes:[],ready:Promise.resolve(),update(){},frameStats:()=>({ready:true}),dispose(){events.push('dispose');}});
 const camera=new THREE.PerspectiveCamera(),api=buildStreetDressing(input,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},streetProfile:'T1',streetFacts:()=>facts,streetVisualsFactory:factory});
 t.after(()=>{api.dispose();Object.assign(globalThis,saved);});
 const start=()=>{api.update(camera);api.update(camera);};
 return {api,facts,requests,camera,start,events};
}
function responseFor(x,{manifest=x.manifest,gz=x.gz,missing=false}={}){
 return async url=>{
  const p=new URL(url,'http://localhost').pathname;
  if(p==='/qa-plans/manifest.json')return new Response(JSON.stringify(manifest),{headers:{'content-type':'application/json'}});
  if(p.startsWith('/qa-plans/'))return missing?new Response('',{status:404}):new Response(gz);
  const file=new URL(p.slice(1),root);return fs.existsSync(file)?new Response(fs.readFileSync(file)):new Response('',{status:404});
 };
}
async function until(predicate,ms=4000){const end=Date.now()+ms;while(!predicate()&&Date.now()<end)await sleep(10);}

test('QA streetplans accepts the fixture without invoking live async planning',async t=>{
 const x=await fixture(),before=liveStarts.length,e=environment(t,{respond:responseFor(x)});e.start();
 await until(()=>!e.api.frameStats().needsInitialPlan);
 assert.equal(liveStarts.length,before,'injected refresh must bypass placeStreetAsync');
 assert.equal(e.api.frameStats().failure,null,JSON.stringify(e.api.frameStats().failure));
 assert.equal(e.api.frameStats().needsInitialPlan,false);assert.equal(e.api.plan.profile,'T1');
 assert.equal(e.api.frameStats().planSource,'injected');assert.equal(e.api.frameStats().planKey,x.entry.key);
 assert.equal((await e.api.whenSettled({timeoutMs:2000})).source,'injected');assert.equal(e.api.frameStats().ready,true);
});
test('mismatched fixture fails in planning and never falls back to live',async t=>{
 const x=await fixture();x.manifest.entries[0].profile='T3';
 const before=liveStarts.length,e=environment(t,{respond:responseFor(x)});e.start();await until(()=>e.api.frameStats().failure,350);
 assert.equal(e.api.frameStats().failure?.phase,'planning');assert.match(e.api.frameStats().failure.message,/QA plan missing/);
 assert.equal(liveStarts.length,before);
});
test('canonical key includes origin and only the declared fact components',async()=>{
 const {streetPlanKey,canonicalJSON}=await import('../js/gfx/street_qa/plans.js');
 assert.equal(canonicalJSON({z:1,a:{y:2,b:3}}),'{"a":{"b":3,"y":2},"z":1}');
 assert.equal(streetPlanKey('T1',initial,null),key('T1',initial));
 const f={...initial,date:{year:2040,month:1,day:2},hour:initial.hour+1e-8,weather:{...initial.weather,wind:90,transitionStart:999,holdUntil:777}};
 assert.equal(streetPlanKey('T1',f,null),key('T1',initial));
 for(const change of [{hour:18},{weather:{state:'fog',wet:0}},{weather:{state:'clear',wet:1}},{events:['event']},{lunar:{day:15}}])assert.notEqual(streetPlanKey('T1',{...initial,...change},null),key('T1',initial));
 assert.notEqual(streetPlanKey('T1',initial,initial),key('T1',initial));assert.notEqual(streetPlanKey('T3',initial,null),key('T1',initial));
 assert.equal(streetPlanKey('T1',{...initial,weather:{state:'clear',rain:0}},null),key('T1',initial));
});
test('excluded facts change only enumerated plan echo paths in cold and origin chains',()=>{
 const f={...initial,hour:initial.hour+1e-8,date:{year:2040,month:1,day:2},weather:{...initial.weather,wind:3,wetness:.3,rain:.4,transitionStart:999,holdUntil:888}};
 const cold=fixturePlan(initial),changed=fixturePlan(f),origin=fixturePlan({...initial,hour:10});
 const run=facts=>placeStreet({...adapted,preparedStreetInput:Object.freeze({...adapted.preparedStreetInput,...facts})},{profile:'T1',staticPlan:origin,legacyState:seed});
 const paths=new Set();
 function compare(a,b,p=''){if(Object.is(a,b))return;if(!a||!b||typeof a!=='object'||typeof b!=='object'){paths.add(p);return;}for(const k of new Set([...Object.keys(a),...Object.keys(b)]))compare(a[k],b[k],p+'/'+k);}
 for(const [a,b]of [[cold,changed],[run(initial),run(f)]])compare(a,b);
 assert.ok(paths.size>0);for(const p of paths)assert.match(p,/^(?:\/input\/(?:hour$|date(?:\/|$)|weather(?:\/|$))|\/choices\/.+\/hour$)/,p);
});
for(const kind of ['missing','gzip','json','manifest','source','profile','facts','origin','hash','gzHash','path','duplicate'])test(`injection rejects ${kind} with no live fallback`,async t=>{
 const x=await fixture();let gz=x.gz;
 if(kind==='gzip')gz=Buffer.from('bad gzip');if(kind==='json')gz=gzipSync('{');
 if(['gzip','json'].includes(kind)){x.manifest.entries[0].gzSha256=sha(gz);x.manifest.entries[0].bytes=gz.length;}
 if(kind==='manifest')x.manifest.schema='wrong';if(kind==='source')x.manifest.sourceHashes['js/gfx/street/place.js']='0'.repeat(64);
 if(kind==='profile')x.manifest.profiles=['T3'];if(kind==='facts')x.manifest.entries[0].facts={...initial,hour:1};
 if(kind==='origin')x.manifest.entries[0].origin={...initial,hour:1};if(kind==='hash')x.manifest.entries[0].planSha256='0'.repeat(64);
 if(kind==='gzHash')x.manifest.entries[0].gzSha256='0'.repeat(64);if(kind==='path')x.manifest.entries[0].path='../escape.gz';
 if(kind==='duplicate')x.manifest.entries.push(x.manifest.entries[0]);
 const before=liveStarts.length,e=environment(t,{respond:responseFor(x,{gz,missing:kind==='missing'})});e.start();await until(()=>e.api.frameStats().failure);
 assert.equal(e.api.frameStats().failure?.phase,'planning');assert.match(e.api.frameStats().failure.message,/QA plan missing/);assert.equal(liveStarts.length,before);
});
for(const query of ['?streetplans=../escape','?streetplans=https://other.invalid/plans','?streetplans=/qa-plans/%2e%2e/escape','?streetplans=/qa-plans?bad'])test(`directory validation rejects ${query}`,async t=>{
 const e=environment(t,{query,respond:async()=>{throw Error('unexpected request');}});e.start();await until(()=>e.api.frameStats().failure);assert.equal(e.api.frameStats().failure?.phase,'planning');assert.equal(e.requests.length,0);
});
test('non-QA query and normal live path make zero plan requests',async t=>{
 for(const [hostname,query]of [['public.invalid','?streetplans=/qa-plans'],['localhost','']]){
  const e=environment(t,{hostname,query,respond:async()=>{throw Error('unexpected request');}}),before=liveStarts.length;e.start();await until(()=>!e.api.frameStats().planning);assert.equal(liveStarts.length,before+1);assert.equal(e.requests.length,0);assert.equal(e.api.frameStats().planSource,'live');e.api.dispose();
 }
});
test('cancel during fetch aborts and discards stale completion',async t=>{
 const x=await fixture(),respond=responseFor(x);let release,signal;
 const e=environment(t,{respond:async(url,opts)=>{if(url.includes('.plan.json.gz')){signal=opts.signal;await new Promise(r=>release=r);}return respond(url,opts);}});e.start();await until(()=>release);
 assert.ok(release);e.api.contextLost();assert.equal(signal.aborted,true);release();await sleep(50);assert.equal(e.api.frameStats().needsInitialPlan,true);assert.equal(e.api.frameStats().cancelledPlans,1);assert.equal(e.api.frameStats().contextLost,true);
});
test('injection coalesces to the latest facts while retaining its initial origin',async t=>{
 const x=await fixture(),later={...initial,hour:19,weather:{state:'drizzle',wet:.5}},y=await fixture(later,initial);
 x.manifest.entries.push(y.entry);let release,first=true;const respond=responseFor(x);
 const e=environment(t,{respond:async(url,opts)=>{if(url.endsWith(x.entry.path)&&first){first=false;await new Promise(r=>release=r);}if(url.endsWith(y.entry.path))return new Response(y.gz);return respond(url,opts);}});e.start();await until(()=>release);assert.ok(release);
 e.facts.hour=18;e.api.update(e.camera);Object.assign(e.facts,later);e.api.update(e.camera);assert.deepEqual(e.api.frameStats().planFacts,later);release();
 await e.api.whenSettled({timeoutMs:4000});assert.equal(e.api.frameStats().coalescedRefreshes,1);assert.equal(e.api.plan.input.hour,19);assert.equal(e.api.frameStats().planKey,y.entry.key);assert.deepEqual(K(e.api.frameStats().planOriginFacts),K(initial));
});
test('manifest identity and entry semantics fail closed and baker import is inert',async()=>{
 const {streetPlanManifestIssues,STREET_PLAN_SCHEMA}=await import('../tools/gfx/street_bake.mjs'),x=await fixture();
 assert.equal(STREET_PLAN_SCHEMA,'hp-street-plans/1');assert.deepEqual(streetPlanManifestIssues(x.manifest,{sourceHashes:x.manifest.sourceHashes}),[]);
 for(const mutate of [m=>delete m.sourceHashes['js/gfx/street/place.js'],m=>m.entries[0].key='a'.repeat(64),m=>m.entries[0].K.hour=1,m=>m.entries[0].bytes=-1]){const m=structuredClone(x.manifest);mutate(m);assert.ok(streetPlanManifestIssues(m,{sourceHashes:x.manifest.sourceHashes}).length);}
});
test('source fetch concurrency is bounded and disposal discards an outstanding load',async t=>{
 const x=await fixture(),respond=responseFor(x);let active=0,peak=0,release,signal;
 const e=environment(t,{respond:async(url,opts)=>{
  if(!url.includes('/qa-plans/')){active++;peak=Math.max(peak,active);await sleep(2);active--;}
  if(url.includes('.plan.json.gz')){signal=opts.signal;await new Promise(r=>release=r);}
  return respond(url,opts);
 }});e.start();await until(()=>release);assert.ok(release);assert.ok(peak<=4);e.api.dispose();assert.equal(signal.aborted,true);release();await sleep(30);assert.equal(e.api.visualOwner,null);assert.equal(e.api.frameStats().cancelledPlans,1);
});
for(const kind of ['manifest-missing','manifest-json','decoded-profile','decoded-facts'])test(`injection rejects ${kind} bytes`,async t=>{
 const x=await fixture();
 if(kind.startsWith('decoded')){const plan=structuredClone(x.plan);if(kind==='decoded-profile')plan.profile='T3';else plan.input.hour=1;const json=JSON.stringify(plan);x.gz=gzipSync(json);Object.assign(x.manifest.entries[0],{planSha256:sha(json),gzSha256:sha(x.gz),bytes:x.gz.length});}
 const respond=responseFor(x),before=liveStarts.length,e=environment(t,{respond:async(url,opts)=>url.endsWith('manifest.json')&&kind.startsWith('manifest')?new Response(kind==='manifest-json'?'{':'',{status:kind==='manifest-missing'?404:200}):respond(url,opts)});
 e.start();await until(()=>e.api.frameStats().failure);assert.equal(e.api.frameStats().failure?.phase,'planning');assert.equal(liveStarts.length,before);assert.match(e.api.frameStats().failure.message,/QA plan missing/);
});
