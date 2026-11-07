import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {createServices} from '../src/app.js';
import {portPlugins} from '../../js/shared/v2/jobs/port/index.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
const now=Date.parse('2026-11-07T08:00:00Z');
function host(){const stops=[];return {...createServices(),nowMs:()=>now,config:{},onStop:fn=>stops.push(fn),db:{},stops};}
test('I1b composition has exactly the eligible ordinary plugin IDs and memoizes per app',async()=>{
 const app=host(),reads=new Map(),original=fs.readFileSync;let c;
 fs.readFileSync=(file,...rest)=>{const name=String(file);if(name.includes('/content/v2/'))reads.set(name,(reads.get(name)??0)+1);return original(file,...rest);};
 try{c=await createI1JobComposition(app);assert.strictEqual(await createI1JobComposition(app),c);}finally{fs.readFileSync=original;}
 assert.ok(reads.size>0);assert.ok([...reads.values()].every(n=>n===1),'composition reads each table once per app');
 assert.deepEqual(c.plugins.map(p=>p.id).sort(),c.tables.jobs.rows.filter(r=>!r.seaGated&&!['ca_tau','tour_photo'].includes(r.id)).map(r=>r.id).sort());
 assert.equal(c.plugins.length,20);for(const p of [...Object.values(portPlugins),...servicePlugins])assert.ok(c.plugins.includes(p));
 assert.equal(typeof c.counter.serveCustomer,'function');assert.equal(c.plugins.filter(p=>p.group==='food').length,6);
 assert.equal(app.stops.length,1);app.stops[0]();app.stops[0]();assert.equal(c.weather.diagnostics.bound,false);
});
test('I1b policies pass talent params and producer extras in same q; G19 slot refuses before rental',async()=>{
 const app=host(),q={one:async(sql)=>{assert.match(sql,/talent_work_slots/);return {active:true};}};
 const calls=[];app.provide('talentV2',{params:async(actual,id,job)=>{assert.strictEqual(actual,q);calls.push([id,job]);return {craneSwingMul:.9};}});
 const c=await createI1JobComposition(app),extra=await c.policies.boc_xep.offerContext(q,{account:'account',jobId:'boc_xep',at:now,ctx:{}});
 assert.deepEqual(extra.talent,{craneSwingMul:.9});assert.deepEqual(calls,[['account',{jobId:'boc_xep'}]]);
 await assert.rejects(c.policies.taxi.accept(q,{account:'account',acceptedAt:now}),/active_session/);
});
