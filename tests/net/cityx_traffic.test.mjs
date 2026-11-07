import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {coreWorld} from '../../tools/qa/cityx_traffic/world.mjs';
import {createCityxLoader} from '../../js/cityx_loader.js';
const runtime=new URL('../../js/cityx_traffic.js',import.meta.url);
const bytes=fs.readFileSync(new URL('../../content/cityx/traffic.json.gz',import.meta.url));
const data=JSON.parse(gunzipSync(bytes));
function cellStub(){let dead=false;return {stats:()=>({keys:Object.keys(data.cellEdges),retiringKeys:[],disposed:dead}),collide(){},dispose(){dead=true;}};}
function fixture(opts={}){const scene=new Scene(),world=coreWorld(),traffic=createTraffic(scene,world,opts),cityx=cellStub();return {scene,world,traffic,cityx,tier:3};}
const snapshot=a=>a.map(v=>({id:v.audioId,object:v,grp:v.grp,x:v.x,y:v.y,z:v.z,h:v.h,paint:v.paint,shirt:v.shirt,opt:v.opt}));
const load=()=>import(runtime);

test('E5b provides the missing installCityxTraffic feature, inert on import',async()=>{
 assert.ok(fs.existsSync(runtime),'missing feature: js/cityx_traffic.js / installCityxTraffic');
 const old=globalThis.fetch;let calls=0;globalThis.fetch=()=>{calls++;throw Error('import fetched');};
 try{const m=await load();assert.equal(typeof m.installCityxTraffic,'function');assert.equal(calls,0);}finally{globalThis.fetch=old;}
});
test('E5b atomically migrates a real nonempty prefill without replacing fleet or poses',async()=>{
 const {installCityxTraffic}=await load(),f=fixture({riderSkin:true,walkCap:22}),array=f.traffic.agents,old=snapshot(array),oldGraph=f.traffic.graph;
 const {advanceTrafficPose}=await import('../../js/traffic_pose.js');
 for(const a of array)if(a.type!=='walk')advanceTrafficPose(a,0);
 const renderBefore=array.map(a=>a.renderPose?[a.renderPose.x,a.renderPose.z,a.renderPose.h]:null);
 assert.ok(old.length>20);let requests=0;
 const result=await installCityxTraffic({...f,fetchImpl:async()=>{requests++;return new Response(bytes);}});
 assert.equal(result.enabled,true,result.reason);assert.equal(f.world.cityxTraffic,result);assert.equal(f.traffic.agents,array);
 assert.notEqual(f.traffic.graph,oldGraph);assert.equal(f.traffic.graph.edges.length,data.graph.edges.length);
 assert.deepEqual(snapshot(array),old);assert.equal(requests,1);
 assert.deepEqual(array.map(a=>a.renderPose?[a.renderPose.x,a.renderPose.z,a.renderPose.h]:null),renderBefore);
 for(const a of array)if(a.renderPose)assert.equal(a.renderPose.ref,a.e*2+a.dir,'presentation and shadow directed reference remapped');
 const again=await installCityxTraffic({...f,fetchImpl:()=>{throw Error('duplicate fetch');}});assert.equal(again,result);
 assert.equal(typeof f.traffic.installCityx,'function');assert.equal(result.stats().budgets.walkCap,22);
 f.cityx.dispose();assert.equal(result.stats().lifecycle,'disposed');assert.equal(result.stats().signalCalls,0);
});
test('E5b failed remap leaves original graph, controller, agents and scene intact',async()=>{
 const {installCityxTraffic}=await load(),f=fixture(),graph=f.traffic.graph,control=f.traffic.junctionControl,old=snapshot(f.traffic.agents),children=[...f.scene.children];
 f.traffic.agents[0].e=graph.edges.length+1;
 const result=await installCityxTraffic({...f,fetchImpl:async()=>new Response(bytes)});
 assert.equal(result.enabled,false);assert.match(result.reason,/remap|edge/i);assert.equal(f.traffic.graph,graph);assert.equal(f.traffic.junctionControl,control);
 assert.deepEqual(snapshot(f.traffic.agents),old);assert.deepEqual(f.scene.children,children);
});

test('E5b a controller staging failure rolls back every prefilled agent descriptor',async()=>{
 const {installCityxTraffic}=await load(),f=fixture(),graph=f.traffic.graph,control=f.traffic.junctionControl,agents=f.traffic.agents;
 const before=agents.map(a=>Object.getOwnPropertyDescriptors(a)),children=[...f.scene.children];
 const install=f.traffic.installCityx;let stagedSpawns=0;
 f.traffic.installCityx=function(context){
  const stage=context.stage;context.stage=function(info){const s=stage.call(this,info),note=s.junctionControl.noteSpawn;s.junctionControl.noteSpawn=function(a){note.call(this,a);if(++stagedSpawns===2)throw Error('injected occupancy migration failure');};return s;};
  return install.call(this,context);
 };
 const result=await installCityxTraffic({...f,fetchImpl:async()=>new Response(bytes)});
 assert.equal(result.enabled,false);assert.match(result.reason,/injected occupancy/);assert.equal(stagedSpawns,2);
 assert.equal(f.traffic.graph,graph);assert.equal(f.traffic.junctionControl,control);assert.equal(f.traffic.agents,agents);
 assert.deepEqual(agents.map(a=>Object.getOwnPropertyDescriptors(a)),before);assert.deepEqual(f.scene.children,children);
 f.traffic.update(.05,0,{x:-5,y:100,z:72});assert.ok(f.traffic.agents.length);
});
test('E5b accepts browser-inflated gzip responses and rejects corrupted or unsupported data',async()=>{
 const {installCityxTraffic}=await load();
 const cases=[[gunzipSync(bytes),true],[Buffer.from('{bad'),false],[Buffer.from(JSON.stringify({...data,schema:'hp.cityx.traffic/999'})),false]];
 for(const [payload,shouldEnable] of cases){
  const f=fixture(),g=f.traffic.graph;const r=await installCityxTraffic({...f,fetchImpl:async()=>new Response(payload)});
  assert.equal(r.enabled,shouldEnable,r.reason);
  if(shouldEnable)f.cityx.dispose();else assert.equal(f.traffic.graph,g);
 }
});
test('E5bF core control fingerprint tolerates only sub-nanometre metric drift',async()=>{
 const {installCityxTraffic}=await load();
 for(const [field,delta,enabled] of [['stop',2.3e-13,true],['jx',5e-10,true],['jz',-5e-10,true],['stop',2e-9,false],['jx',-2e-9,false],['jz',2e-9,false],['phase',1,false]]){
  const f=fixture(),graph=f.traffic.graph,control=f.traffic.junctionControl.controls.get(data.core.controls[0].ref),old=control[field];
  control[field]+=delta;
  try{const r=await installCityxTraffic({...f,fetchImpl:async()=>new Response(bytes)});
   assert.equal(r.enabled,enabled,`${field} ${delta}: ${r.reason}`);
   if(enabled)r.dispose();else {assert.equal(f.traffic.graph,graph);assert.match(r.reason,/core control fingerprint/);}
  }finally{control[field]=old;}
 }
});
test('E5b stalled fetch is bounded, aborted, and leaves a usable core',async()=>{
 const {installCityxTraffic}=await load(),f=fixture();let signal;
 const start=Date.now(),r=await installCityxTraffic({...f,timeoutMs:35,fetchImpl:(_u,o)=>{signal=o.signal;return new Promise(()=>{});}});
 assert.equal(r.enabled,false);assert.ok(Date.now()-start<2000);assert.equal(signal.aborted,true);
 f.traffic.update(.05,0,{x:-5,y:100,z:72});assert.ok(f.traffic.agents.length);
});
test('E5b dispose during fetch cancels installation, and advanced traffic rejects late install',async()=>{
 const {installCityxTraffic}=await load(),f=fixture();let finish;
 const p=installCityxTraffic({...f,fetchImpl:()=>new Promise(r=>finish=r)});f.cityx.dispose();finish?.(new Response(bytes));
 assert.equal((await p).enabled,false);assert.equal(f.world.updaters.length,0);
 const g=fixture();g.traffic.update(.05,0,{x:-5,y:100,z:72});const original=g.traffic.graph;
 const r=await installCityxTraffic({...g,fetchImpl:async()=>new Response(bytes)});
 assert.equal(r.enabled,false);assert.match(r.reason,/advanced|update/i);assert.equal(g.traffic.graph,original);
});
test('E5b loader published and retiring keys are independent snapshots',()=>{
 const loader=createCityxLoader({tier:1,tiles:[],load:async()=>null,build:()=>null,publish(){},remove(){}});
 const a=loader.stats();assert.ok(Array.isArray(a.keys));assert.ok(Array.isArray(a.retiringKeys));
 a.keys.push('fake');a.retiringKeys.push('fake');assert.deepEqual(loader.stats().keys,[]);assert.deepEqual(loader.stats().retiringKeys,[]);loader.dispose();
});

test('E5b route admission checks all arclength cells, including a non-midpoint negative cell',async()=>{
 const {installCityxTraffic}=await load(),f=fixture();let context;
 const original=f.traffic.installCityx;f.traffic.installCityx=function(c){context=c;return original.call(this,c);};
 let keys=Object.keys(data.cellEdges),retiringKeys=[];f.cityx.stats=()=>({keys:[...keys],retiringKeys:[...retiringKeys]});
 const r=await installCityxTraffic({...f,fetchImpl:async()=>new Response(bytes)});assert.ok(r.enabled,r.reason);
 const intervals=new Map();for(const [key,rows]of Object.entries(data.cellEdges))for(const row of rows)if(row.owner==='cityx'&&key.startsWith('-')){const ref=row.edge*2+row.dir;if(!intervals.has(ref))intervals.set(ref,[]);intervals.get(ref).push({...row,key});}
 const [ref,rows]=[...intervals].find(([,rs])=>new Set(rs.map(r=>r.key)).size>1);
 const edge=ref>>1,dir=ref&1,a=f.traffic.agents[0];assert.ok(context.routeAllowed(a,edge,dir));
 const missing=rows.find(row=>!(row.from<data.graph.edges[edge].L*.5&&row.to>data.graph.edges[edge].L*.5))||rows[0];
 keys=keys.filter(k=>k!==missing.key);context.beforeUpdate(f.traffic.agents,{removeAgent(){throw Error('unexpected removal')},canRemove:()=>false,junctionControl:f.traffic.junctionControl});
 assert.equal(context.routeAllowed(a,edge,dir),false,'non-midpoint unpublished interval must reject admission');
 keys=Object.keys(data.cellEdges);retiringKeys=[missing.key];context.beforeUpdate(f.traffic.agents,{removeAgent(){},canRemove:()=>false,junctionControl:f.traffic.junctionControl});
 assert.equal(context.routeAllowed(a,edge,dir),false,'retiring cell must reject new routes');
 retiringKeys=[];context.beforeUpdate(f.traffic.agents,{removeAgent(){},canRemove:()=>false,junctionControl:f.traffic.junctionControl});assert.ok(context.routeAllowed(a,edge,dir));r.dispose();
});

test('E5b an unpublished populated cell drains before movement and clears reservations',async()=>{
 const {installCityxTraffic}=await load(),f=fixture();let context;
 const original=f.traffic.installCityx;f.traffic.installCityx=function(c){context=c;return original.call(this,c);};
 let keys=Object.keys(data.cellEdges);f.cityx.stats=()=>({keys:[...keys],retiringKeys:[]});
 const r=await installCityxTraffic({...f,fetchImpl:async()=>new Response(bytes)});assert.ok(r.enabled,r.reason);
 const {edgePoint}=await import('../../js/roadgraph.js');
 const [key,rows]=Object.entries(data.cellEdges).find(([key,rows])=>rows.some(r=>r.owner==='cityx'&&r.to-r.from>50));
 const q=rows.find(r=>r.owner==='cityx'&&r.to-r.from>50),a=f.traffic.agents.find(a=>a.type==='car');
 Object.assign(a,{e:q.edge,dir:q.dir,s:(q.from+q.to)/2});const p=edgePoint(f.traffic.graph.edges[a.e],a.dir,a.s,{});Object.assign(a,{x:p.x,z:p.z,h:Math.atan2(p.tx,p.tz)});
 keys=keys.filter(k=>k!==key);const before=f.traffic.agents.length,pose=[a.x,a.z,a.s];let removals=0;
 context.beforeUpdate(f.traffic.agents,{removeAgent(){removals++;},canRemove:()=>false,junctionControl:f.traffic.junctionControl});
 assert.ok(context.isRetiring(a));assert.equal(context.routeAllowed(a,a.e,a.dir),false);
 context.step(a,.05,()=>{throw Error('retiring vehicle must not run normal step')},f.traffic.junctionControl);
 assert.deepEqual([a.x,a.z,a.s],pose);assert.equal(removals,0);assert.equal(f.traffic.agents.length,before);
 assert.equal(r.stats().residencyViolations,0);assert.ok(r.stats().retiring.car>0);
 assert.ok(!f.traffic.junctionControl.pending.has(a));for(const s of f.traffic.junctionControl.state.values()){assert.ok(!s.owners.has(a));assert.ok(!s.movements.has(a));}
 keys=Object.keys(data.cellEdges);context.beforeUpdate(f.traffic.agents,{removeAgent(){},canRemove:()=>false,junctionControl:f.traffic.junctionControl});assert.ok(context.isRetiring(a),'restoring a tile must not respawn its draining body');
 f.cityx.dispose();assert.equal(r.stats().lifecycle,'disposed');assert.equal(r.stats().signalCapacity,0);
});

test('E5b missing HTTP payload, stalled body stream, and aborted validation release staging',async()=>{
 const {installCityxTraffic}=await load();
 for(const mode of ['missing','body','abort']){
  const f=fixture(),graph=f.traffic.graph,controller=f.traffic.junctionControl,children=f.scene.children.length;let cancelled=false;
  const abort=new AbortController();if(mode==='abort')abort.abort(Error('fixture cancellation'));
  const payload=mode==='missing'?new Response('missing',{status:404}):new Response(new ReadableStream({start(){},cancel(){cancelled=true;}}));
  const r=await installCityxTraffic({...f,signal:abort.signal,timeoutMs:40,fetchImpl:async()=>payload});
  assert.equal(r.enabled,false);assert.equal(f.traffic.graph,graph);assert.equal(f.traffic.junctionControl,controller);assert.equal(f.scene.children.length,children);assert.equal(f.world.updaters.length,0);
  if(mode==='body')assert.equal(cancelled,true);
 }
});

test('E5b disposal during the body stream cancels the reader and keeps core usable',async()=>{
 const {installCityxTraffic}=await load(),f=fixture(),graph=f.traffic.graph;let cancelCount=0;
 const stream=new ReadableStream({start(controller){controller.enqueue(bytes.slice(0,128));},cancel(){cancelCount++;}});
 const pending=installCityxTraffic({...f,fetchImpl:async()=>new Response(stream)});
 await new Promise(r=>setTimeout(r,10));f.cityx.dispose();const result=await pending;
 assert.equal(result.enabled,false);assert.equal(cancelCount,1);assert.equal(f.traffic.graph,graph);assert.equal(f.world.updaters.length,0);
 f.traffic.update(.05,0,{x:-5,y:100,z:72});assert.ok(f.traffic.agents.length);
});

test('E5b disposal during asynchronous fingerprint validation prevents late publication',async()=>{
 const {installCityxTraffic}=await load(),f=fixture(),graph=f.traffic.graph,children=[...f.scene.children];
 const original=crypto.subtle.digest;let release,entered,first=true;
 const ready=new Promise(r=>entered=r),hold=new Promise(r=>release=r);
 crypto.subtle.digest=async function(...args){const value=await original.apply(this,args);if(first){first=false;entered();await hold;}return value;};
 try{
  const pending=installCityxTraffic({...f,fetchImpl:async()=>new Response(gunzipSync(bytes))});await ready;f.cityx.dispose();
  const result=await pending;assert.equal(result.enabled,false);assert.equal(result.stats().stage,'validate');release();
  await new Promise(r=>setTimeout(r,30));assert.equal(f.traffic.graph,graph);assert.deepEqual(f.scene.children,children);assert.equal(f.world.updaters.length,0);
 }finally{release();crypto.subtle.digest=original;}
});

test('E5b independent observer rejects a removed route gate and a forged red grant',async()=>{
 const {unpublishedBody,redEntry}=await import('../../tools/qa/cityx_traffic/checks.mjs');
 const {edgePoint}=await import('../../js/roadgraph.js');
 const [key,rows]=Object.entries(data.cellEdges).find(([,rows])=>rows.some(r=>r.owner==='cityx'&&r.to-r.from>50));
 const interval=rows.find(r=>r.owner==='cityx'&&r.to-r.from>50),s=(interval.from+interval.to)/2,p=edgePoint(data.graph.edges[interval.edge],interval.dir,s,{});
 const a={type:'car',kind:'sedan',e:interval.edge,dir:interval.dir,s,x:p.x,z:p.z,h:Math.atan2(p.tx,p.tz)};
 const resident=new Set(Object.keys(data.cellEdges));assert.equal(unpublishedBody(a,{resident,...data.parameters}),null);
 resident.delete(key);assert.ok(unpublishedBody(a,{resident,...data.parameters}),'observer must catch admission with the route gate removed');
 const control={j:{signal:true},stop:100},before={...a,s:97,controlPassed:false},forged={...a,s:99,controlPassed:true};
 assert.equal(redEntry(before,forged,control,{vehicle:0},2),true,'grant after entry cannot hide red entry');
 assert.equal(redEntry(before,forged,control,{vehicle:1},2),false);
});

test('E5b real loader retire/restore/remove/dispose races preserve a visible draining body',async()=>{
 const {installCityxTraffic}=await load(),{PerspectiveCamera}=await import('three'),{edgePoint}=await import('../../js/roadgraph.js');
 const f=fixture(),entry=Object.entries(data.cellEdges).find(([,rows])=>rows.some(r=>r.owner==='cityx'&&r.to-r.from>60));
 const [key,rows]=entry,q=rows.find(r=>r.owner==='cityx'&&r.to-r.from>60),tile={key};let wanted=[tile],finishRetire,lateResolve,loadSignal,loads=0,publications=0,removals=0;
 const loader=createCityxLoader({tier:3,tiles:[tile],select:()=>wanted,load:(_tile,signal)=>{loadSignal=signal;return ++loads===1?{}:new Promise(r=>lateResolve=r);},
  build:function*(){return {value:{dispose(){}},cost:{triangles:0,calls:0,bytes:0}};},publish(){publications++;},remove(){removals++;},retire(_k,_v,finish){finishRetire=finish;}});
 const cityx={stats:()=>loader.stats(),collide(){},dispose:()=>loader.dispose()},observer={x:0,z:0,y:100};
 loader.update(observer,observer);await new Promise(r=>setImmediate(r));loader.pump();assert.deepEqual(loader.stats().keys,[key]);
 const result=await installCityxTraffic({...f,cityx,fetchImpl:async()=>new Response(bytes)});assert.ok(result.enabled,result.reason);
 const a=f.traffic.agents.find(a=>a.type==='car'),e=f.traffic.graph.edges[q.edge],s=(q.from+q.to)/2,p=edgePoint(e,q.dir,s,{});
 Object.assign(a,{e:q.edge,dir:q.dir,s,x:p.x,z:p.z,y:2.11,h:Math.atan2(p.tx,p.tz),next:null,prev:null,v:0,acc:0,renderPose:undefined});
 observer.x=a.x;observer.z=a.z;const camera=new PerspectiveCamera(55,16/9,.1,2000);camera.position.set(a.x,8.5,a.z+12);camera.lookAt(a.x,3,a.z);camera.updateMatrixWorld();
 wanted=[];loader.update(observer,camera);const snapshots=loader.stats();assert.deepEqual(snapshots.retiringKeys,[key]);snapshots.keys.length=0;snapshots.retiringKeys.length=0;assert.deepEqual(loader.stats().retiringKeys,[key]);
 const pose=[a.x,a.z,a.s],id=a.audioId;f.traffic.update(.05,0,observer,camera.position,camera);
 assert.ok(f.traffic.agents.includes(a));assert.deepEqual([a.x,a.z,a.s],pose);assert.equal(result.stats().agents.find(v=>v.id===id).state,'retiring');assert.equal(result.stats().residencyViolations,0);
 const staleFinish=finishRetire;wanted=[tile];loader.update(observer,camera);staleFinish();assert.deepEqual(loader.stats().keys,[key]);assert.deepEqual(loader.stats().retiringKeys,[]);
 f.traffic.update(.05,.05,observer,camera.position,camera);assert.ok(f.traffic.agents.includes(a));assert.equal(result.stats().agents.find(v=>v.id===id).state,'retiring');
 wanted=[];loader.update(observer,camera);finishRetire();assert.deepEqual(loader.stats().keys,[]);assert.equal(removals,1);
 f.traffic.update(.05,.1,observer,camera.position,camera);assert.ok(f.traffic.agents.includes(a));assert.deepEqual([a.x,a.z,a.s],pose);
 wanted=[tile];loader.update(observer,camera);await new Promise(r=>setImmediate(r));cityx.dispose();assert.equal(loadSignal.aborted,true);lateResolve({});await new Promise(r=>setImmediate(r));loader.pump();assert.equal(publications,1);assert.deepEqual(loader.stats().keys,[]);assert.equal(result.stats().signalCapacity,0);
 f.traffic.update(.05,.15,observer,camera.position,camera);assert.ok(f.traffic.agents.includes(a),'visible pose must survive disposal');
 camera.lookAt(a.x,8.5,a.z+100);camera.updateMatrixWorld();f.traffic.update(.05,.2,observer,camera.position,camera);
 assert.ok(!f.traffic.agents.includes(a));assert.ok(!f.traffic.junctionControl.pending.has(a));for(const state of f.traffic.junctionControl.state.values()){assert.ok(!state.owners.has(a));assert.ok(!state.movements.has(a));assert.ok(!state.pedestrians.has(a));}
});
