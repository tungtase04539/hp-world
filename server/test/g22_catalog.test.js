import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import { ALERT_CATALOG, alertDefinition } from '../src/alert-catalog.js';
import { V2_ABUSE_ALERT_KINDS } from '../src/game/v2/abuse.js';
import { register as alerts } from '../src/alerts.js';
import { fixture } from './fixtures/g22/harness.mjs';
test('G22 four authored alerts preserve every base entry and order',()=>{
 const base=JSON.parse(fs.readFileSync(new URL('./fixtures/g22/catalog_base.json',import.meta.url))),keys=JSON.parse(fs.readFileSync(new URL('./fixtures/g22/catalog_base_keys.json',import.meta.url)));
 assert.equal(Object.keys(V2_ABUSE_ALERT_KINDS).length,4);
 for(const [kind,triple]of Object.entries(V2_ABUSE_ALERT_KINDS)){assert.deepEqual(ALERT_CATALOG[kind],triple);assert.ok(Object.isFrozen(triple));}
 const remaining=Object.fromEntries(Object.entries(ALERT_CATALOG).filter(([k])=>!Object.hasOwn(V2_ABUSE_ALERT_KINDS,k)));assert.deepEqual(Object.keys(remaining),keys);assert.deepEqual(remaining,base);
 assert.notDeepEqual(alertDefinition('v2_vote_abuse'),ALERT_CATALOG.ops);
});
test('G22 alerts service journals authored text and ignores caller text',async t=>{
 const {app}=await fixture(t);alerts(app);const service=app.get('alerts');await service.ready();await service.send('v2_vote_abuse','x');await service.flush();const out=await service.list({limit:500});const row=out.rows.find(r=>r.kind==='v2_vote_abuse');assert.ok(row);assert.equal(row.text,V2_ABUSE_ALERT_KINDS.v2_vote_abuse[1]);assert.equal(row.suggestion,V2_ABUSE_ALERT_KINDS.v2_vote_abuse[2]);
});

test('G22 ops_journal: all four kinds survive fsync and reread',async t=>{
 const os=await import('node:os'),path=await import('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g22-ops-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {opsEvent,appendOpsEvent,readOpsEvents}=await import('../src/ops-journal.js');const file=path.join(dir,'events.jsonl');
 for(const kind of Object.keys(V2_ABUSE_ALERT_KINDS))appendOpsEvent(file,opsEvent(kind));appendOpsEvent(file,opsEvent('unknown_g22'));
 assert.deepEqual(readOpsEvents(file).map(r=>r.kind),[...Object.keys(V2_ABUSE_ALERT_KINDS),'ops']);
});
test('G22 alert_journal: imported kinds use catalog text and dedupe across restart',async t=>{
 const {db}=await fixture(t),os=await import('node:os'),path=await import('node:path');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g22-alert-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {opsEvent,appendOpsEvent}=await import('../src/ops-journal.js'),{createAlertJournal}=await import('../src/alert-journal.js');const file=path.join(dir,'events.jsonl');
 for(const kind of Object.keys(V2_ABUSE_ALERT_KINDS))appendOpsEvent(file,opsEvent(kind));const options={db,config:{env:'test',dataDir:dir,alertJournal:{opsLog:file}}};
 const journal=createAlertJournal(options);await journal.importEvents();const rows=(await journal.list()).rows;assert.equal(rows.length,4);for(const r of rows){assert.equal(r.text,V2_ABUSE_ALERT_KINDS[r.kind][1]);assert.equal(r.severity,'warning');assert.equal(r.repeatCount,1);}
 const restarted=createAlertJournal(options);await restarted.importEvents();assert.ok((await restarted.list()).rows.every(r=>r.repeatCount===1));
});
