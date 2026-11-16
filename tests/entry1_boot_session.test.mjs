await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createBootSession, BOOTING_KEY } = await import('../js/boot_session.js');
const { NAV_INTENT_KEY } = await import('../js/reloadloop.js');
const setup=()=>{const mem=new Map();return {mem,storage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}};};
test('R3 iPhone: OAuth/home fail and pagehide navigation are not kills, real form kill still chooses Lite', () => {
  for(const navigation of ['oauth','pagehide','kill']) {
    const {mem,storage}=setup(); const first=createBootSession({storage,ios:true,now:()=>100000});
    first.begin(false,{entry2:true,entered:false});
    assert.deepEqual(JSON.parse(mem.get(BOOTING_KEY)),{at:100000,identity:false,entry2:true,entered:false});
    if(navigation==='oauth')first.fail();
    if(navigation==='pagehide')mem.set(NAV_INTENT_KEY,'100000');
    const next=createBootSession({storage,ios:true,now:()=>101000}).recover();
    assert.equal(next.killed,navigation==='kill'); assert.equal(next.lite,navigation==='kill');
    if(navigation!=='oauth'){assert.equal(next.entry2,true);assert.equal(next.entered,false);}
  }
});
test('R3 entered phase pulses and recovery returns it, legacy marker remains compatible',()=>{
 const {mem,storage}=setup(),s=createBootSession({storage,now:()=>200000});s.begin(true,{entry2:true});s.markEntered();
 assert.equal(JSON.parse(mem.get(BOOTING_KEY)).entered,true);
 assert.equal(createBootSession({storage,now:()=>201000}).recover().entered,true);
 s.begin(true);assert.equal(JSON.parse(mem.get(BOOTING_KEY)).entry2,undefined);
});
