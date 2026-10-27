import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {settleClubRequest} from '../js/club_pending.js';

test('explicit voice refusal releases the pending command while an ambiguous debit keeps its UUID',async()=>{
 let cleared=0;const response={ok:false,status:503,error:'voice_unavailable'};
 assert.equal((await settleClubRequest({kind:'mic'},async()=>response,()=>cleared++)).uncertain,false);
 assert.equal(cleared,1);
 assert.equal((await settleClubRequest({kind:'donate'},async()=>response,()=>cleared++)).uncertain,true);
 assert.equal(cleared,1);
});
test('a committed club debit retried after HTTP 503 keeps its receipt and charges once',async()=>{
 const body={reqId:randomUUID(),kind:'donate',amount:1000};
 const receipts=new Set(),sent=[];let charges=0,cleared=0;
 const send=async command=>{sent.push(command.reqId);if(!receipts.has(command.reqId)){receipts.add(command.reqId);charges++;return {ok:false,status:503,error:'internal'};}return {ok:true,status:200};};
 const first=await settleClubRequest(body,send,()=>cleared++);
 assert.equal(first.uncertain,true);assert.equal(cleared,0);
 const retry=await settleClubRequest(body,send,()=>cleared++);
 assert.equal(retry.uncertain,false);assert.equal(cleared,1);assert.equal(charges,1);
 assert.deepEqual(sent,[body.reqId,body.reqId]);
});
test('club receipts survive transport ambiguity and clear on a definitive business refusal',async()=>{
 for(const response of [{ok:false,error:'network'},{ok:false,error:'service_unavailable'},{ok:false,status:502,error:'internal'},{ok:false,code:'offline',retryable:true}]){
  let cleared=false;assert.equal((await settleClubRequest({},async()=>response,()=>cleared=true)).uncertain,true);assert.equal(cleared,false);
 }
 let cleared=false;assert.equal((await settleClubRequest({},async()=>({ok:false,status:400,error:'funds'}),()=>cleared=true)).uncertain,false);assert.equal(cleared,true);
});
test('response lost: account-scoped UUID survives unmount/remount/reload and clears only after resolution',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const a=await import('../js/club_pending.js?first');
 const body={reqId:randomUUID(),kind:'donate',amount:1000,token:'never persist'};
 const sent=a.saveClubPending('one',body,storage);
 assert.equal(a.clubPending('one',storage).reqId,body.reqId);
 const b=await import('../js/club_pending.js?reload');
 assert.deepEqual(b.clubPending('one',storage),sent);assert.equal(b.clubPending('two',storage),null);
 assert.ok(![...data.values()][0].includes('token'));
 assert.throws(()=>b.saveClubPending('one',{...body,reqId:randomUUID()},storage));
 b.clearClubPending('one','other-uuid',storage);assert.equal(data.size,1);
 b.clearClubPending('one',body.reqId,storage);assert.equal(data.size,0);
 assert.throws(()=>b.saveClubPending('blocked',{reqId:randomUUID(),kind:'rent',front:'front-opera'},{getItem:()=>null,setItem:()=>{throw Error('quota');}}));
});
test('season rewards have Vietnamese and English labels',async()=>{
 const {clubItemLabel}=await import('../js/club_pending.js');
 assert.equal(clubItemLabel('season-2-title'),'Danh hiệu mùa 2');assert.equal(clubItemLabel('season-2-title',true),'Season 2 title');
});

test('destructive lifecycle commands retain exact confirmation and UUID after reload',async()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const first=await import('../js/club_pending.js?lifecycle-first');
 const body={kind:'disband',reqId:randomUUID(),token:randomUUID(),name:'Hoi Cang',accessToken:'never persist'};
 const saved=first.saveClubPending('lifecycle',body,storage);
 const reload=await import('../js/club_pending.js?lifecycle-reload');
 assert.deepEqual(reload.clubPending('lifecycle',storage),saved);assert.equal(saved.token,body.token);assert.equal(saved.reqId,body.reqId);
 assert.ok(![...data.values()][0].includes('accessToken'));
 reload.clearClubPending('lifecycle',body.reqId,storage);assert.equal(data.size,0);
});

test('badge paths retain geometry and pass Pages sign checking without exemptions',async()=>{
 const fs=await import('node:fs');
 const {badgeSVG}=await import('../js/club_badge.js');
 const {compileRules,signFindings}=await import('../tools/build_pages.mjs');
 const source=fs.readFileSync(new URL('../js/club_badge.js',import.meta.url),'utf8');
 const manifest=JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json',import.meta.url),'utf8'));
 assert.deepEqual(signFindings('js/club_badge.js',source,compileRules(manifest)).fresh,[]);
 for(const [part,original]of [['flower','M32 32C20 24 21 10 30 10C40 8 45 22 32 32Z'],['wave','M7 30Q20 10 32 30T57 30M7 43Q20 23 32 43T57 43']]){
  const d=/path d="([^"]+)"/.exec(badgeSVG({part}))[1];
  assert.equal(d.replaceAll(',',' '),original);
 }
});
