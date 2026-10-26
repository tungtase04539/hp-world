import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {HISTORY_SHOTS,historyPose,createHistoryHold,cleanHistory} from '../js/shared/history7.js';
import {createHistoryProgress,HISTORY_KEY} from '../js/history7_progress.js';
const shot=HISTORY_SHOTS[0];
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test('mark and both axes give actionable cues at exact boundaries; reject invalid telemetry',()=>{
 assert.equal(historyPose(shot,{x:5,z:85},7,-7).kind,'aligned');
 assert.equal(historyPose(shot,{x:5.001,z:85}).kind,'position');
 for(const [y,p,want] of [[8,0,'left'],[-8,0,'right'],[0,8,'down'],[0,-8,'up'],[NaN,0,'invalid']])assert.equal(historyPose(shot,shot,y,p).kind,want);
 assert.equal(historyPose(shot,{x:0,z:Infinity}).kind,'invalid');
});
test('continuous hold resets on miss, tab gaps, time reversal; no frame delta shortcuts',()=>{
 const h=createHistoryHold(shot);h.sample(0,true);
 for(let i=100;i<=900;i+=100)assert.equal(h.sample(i,true).ready,false);
 assert.equal(h.sample(1000,true).ready,true);
 assert.equal(h.sample(1100,false).progress,0);
 assert.equal(h.sample(5000,true).progress,0);
 h.sample(5100,true);assert.equal(h.sample(7000,true).progress,0);
 assert.equal(h.sample(6000,true).progress,0);h.reset();assert.equal(h.sample(6100,true).progress,0);
});
test('legacy migration filters unrecognized receipts, future versions and duplicates',()=>{
 assert.deepEqual(cleanHistory(['opera-front','forged','opera-front']),['opera-front']);
 assert.deepEqual(cleanHistory({version:1,completed:['opera-side']}),['opera-side']);
 assert.deepEqual(cleanHistory({version:999,completed:['opera-time']}),[]);
});
test('solo persists only after successful storage; retry and reload preserve unique receipts',async()=>{
 const s=storage(),make=()=>createHistoryProgress({storage:s,owner:()=> 'solo'});
 s.setItem(HISTORY_KEY,JSON.stringify(['opera-front','unknown']));const m=make();assert.deepEqual(await m.read(),['opera-front']);
 await Promise.all([m.finish('opera-side'),m.finish('opera-side')]);assert.deepEqual(await make().read(),['opera-front','opera-side']);
 s.setItem=()=>{throw Error('quota');};await assert.rejects(m.finish('opera-time'),/quota/);
});
test('online ACK, lost response/retry and identity switch never write solo or leak receipts',async()=>{
 let who='A',fail=true,resolve;const s=storage(),remote=async body=>{if(fail)throw Error('offline');return {ok:true,data:body?.action==='begin'?{lease:'lease'}:{completed:['opera-front']}};};
 const m=createHistoryProgress({storage:s,owner:()=>who,remote});
 await assert.rejects(m.finish('opera-front','lease'),/offline/);fail=false;
 assert.deepEqual(await m.finish('opera-front','lease'),['opera-front']);assert.equal(s.getItem(HISTORY_KEY),undefined);
 const stale=createHistoryProgress({storage:s,owner:()=>who,remote:()=>new Promise(r=>resolve=r)});
 const p=stale.read();await Promise.resolve();who='B';resolve({ok:true,data:{completed:['opera-front']}});await assert.rejects(p,/account_changed/);
});
test('all three packaged postcards have public-domain evidence, exact byte hashes and bilingual clues',()=>{
 const records=JSON.parse(fs.readFileSync(new URL('../assets/history7/provenance.json',import.meta.url),'utf8'));
 assert.equal(records.length,3);
 for(const s of HISTORY_SHOTS){assert.ok(s.title.vi&&s.title.en&&s.hint.vi&&s.hint.en);const r=records.find(x=>x.id===s.image.replace('.webp',''));assert.match(r.license,/Public domain/);assert.match(r.source,/^https:\/\/commons.wikimedia.org/);assert.equal(r.metadata.Copyrighted.value,'False');assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../'+r.file,import.meta.url))).digest('hex'),r.sha256);}
});
