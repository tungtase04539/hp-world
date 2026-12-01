import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registrationBoundary,startServer,FEATURES} from './fixtures/nx74/nx74_boundary.mjs';
import {v2bus} from '../../server/src/game/v2/bus.js';

// This is an initialization failure in the real service, not a failing nested test.
// A bootstrap decorator only schedules the failure; no target result is fabricated.
test('NX74 actual registration boot: failed initialization releases singleton before clean second fixture',async t=>{
 const held=[],events=[];
 const boundary=await registrationBoundary(async options=>startServer({...options,features:[
  ['nx74_capture',{register(app){
   const hooks=[];held.push({app,hooks});const onStop=app.onStop;
   app.onStop=fn=>{hooks.push(fn);onStop(fn);};
  }}],...(options.features??FEATURES),
  ['nx74_fail',{register(){events.push({at:'after-v2',listeners:v2bus.size()});throw Error('nx74_initialization_failure');}}]
 ]}));
 t.diagnostic('actual consumer SHA256 '+boundary.sourceSha);
 try {
  // Final adapter accepts the same decorator; legacy helper closes over it above.
  await assert.rejects(boundary.boot(true,false,{start:async options=>startServer({...options,features:[
   ['nx74_capture',{register(app){const hooks=[];held.push({app,hooks});const onStop=app.onStop;app.onStop=fn=>{hooks.push(fn);onStop(fn);};}}],
   ...(options.features??FEATURES),['nx74_fail',{register(){events.push({at:'after-v2',listeners:v2bus.size()});throw Error('nx74_initialization_failure');}}]
  ]})}),/nx74_initialization_failure/);
  events.push({at:'failed-boot-returned',listeners:v2bus.size(),timers:held[0].app.timers.count});
  assert.equal(events[0].at,'after-v2');assert.ok(events[0].listeners>0);
  const clean=await registrationBoundary();
  let second;
  try {second=await clean.boot(true);assert.equal((await fetch(second.url+'/v1/npc')).status,401);}
  finally {await second?.app.stop('nx74-second');}
  assert.equal(v2bus.size(),0);
  assert.equal(held[0].app.timers.count,0);
 } finally {
  // Emergency cleanup makes the intentionally RED attempt safe, even on old code.
  for(const {app,hooks} of held.reverse())for(const hook of [...hooks].reverse())await hook();
  const state={sourceSha:boundary.sourceSha,events,finalListeners:v2bus.size(),timers:held.map(h=>h.app.timers.count)};
  t.diagnostic('NX74 fixture state '+JSON.stringify(state));
  if(process.env.NX74_STATE_OUT)fs.writeFileSync(process.env.NX74_STATE_OUT,JSON.stringify(state,null,2)+'\n');
 }
});

test('NX74 actual host awaits all cleanup after an async stop fault and concurrent stop calls',async()=>{
 const {host}=await registrationBoundary(),app=host(),hooks=[];
 const onStop=app.onStop;app.onStop=fn=>{hooks.push(fn);onStop(fn);};
 const registry=await import('../../server/src/game/v2/registry.js');
 const npc80=await import('../../server/src/game/v2/features/npc80.js');
 const shop4=await import('../../server/src/game/v2/features/shop4.js');
 let enter,release,calls=0;const entered=new Promise(r=>{enter=r;}),gate=new Promise(r=>{release=r;});
 try {
  await registry.register(app,{features:[['npc80',npc80],['shop4',shop4]]});
  assert.ok(app.timersLive.size>0);assert.ok(v2bus.size()>0);
  onStop(async()=>{calls++;enter();await gate;throw Error('nx74_stop_fault');});
  const first=app.stop();await entered;const second=app.stop();release();
  const fault=e=>e.message==='nx74_stop_fault'||e instanceof AggregateError&&e.errors.some(fault);
  await assert.rejects(first,fault);await assert.rejects(second,fault);
  assert.equal(calls,1);assert.equal(v2bus.size(),0);assert.equal(app.timersLive.size,0);
  const later=host();try{await registry.register(later,{features:[['npc80',npc80]]});}finally{await later.stop();}
 } finally {release?.();for(const hook of hooks.reverse())await hook();}
});

test('NX74 real server/schedule content boundaries isolate mutable arrays while retaining frozen records',async()=>{
 const {consumedContent}=await import('./fixtures/nx74/nx74_boundary.mjs');
 for(const entry of ['g12_server.test.mjs','g12_schedule.test.mjs']){
  const first=await consumedContent(entry),saved=[...first.records];
  try {
   assert.equal(first.records.length,80);assert.ok(Object.isFrozen(first.records[0]));
   first.records.pop();const second=await consumedContent(entry);
   assert.equal(second.records.length,80);assert.notEqual(first.records,second.records);
   assert.equal(first.records[0],second.records[0]);assert.notEqual(first.anchors,second.anchors);assert.notEqual(first.paths,second.paths);
  } finally {first.records.splice(0,first.records.length,...saved);}
 }
});

test('NX74 database initialization failure, cleanup fault and cancellation close owners before next fixture',async()=>{
 const {database}=await import('./fixtures/nx74/nx74_database.mjs');
 const {migrate}=await import('../../server/src/db/migrate.js');
 let failedDb,failedDir;
 const failure=await database(undefined,{pre227:true,initialize:async(db,dir)=>{
  failedDb=db;failedDir=dir;await db.ping();const close=db.close;
  db.close=async()=>{await close();throw Error('nx74_db_cleanup_fault');};
  throw Error('nx74_db_initialization_failure');
 }}).then(()=>assert.fail('initialization must reject'),error=>error);
 assert.ok(failure instanceof AggregateError);assert.match(failure.errors[0].message,/nx74_db_initialization_failure/);
 assert.match(failure.errors[1].errors[0].message,/nx74_db_cleanup_fault/);
 assert.equal(fs.existsSync(failedDir),false);await assert.rejects(failedDb.ping(),/closed/i);
 const controller=new AbortController(),next=await database(undefined,{pre227:true,signal:controller.signal});
 try {
  await migrate(next.db);assert.equal((await next.db.one('SELECT count(*)::int AS n FROM v2_npc_rel_receipts')).n,0);
  controller.abort(Error('nx74_cancelled'));await next.owner.close();
  await assert.rejects(next.db.ping(),/closed/i);assert.equal(fs.existsSync(next.dir),false);
 } finally {await next.owner.close();}
});
