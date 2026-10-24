import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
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
