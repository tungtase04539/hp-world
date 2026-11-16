await import('./register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { makeDocument, makeStorage } = await import('./dom_stub.mjs');
const { t,tf,onLangChange } = await import('../../js/i18n.js');
const { createNet } = await import('../../js/net/net.js');
const { createSession } = await import('../../js/net/session.js');
const { resumeIdentity } = await import('../../js/entry.js');
const origin='http://test.local',account={id:'same',displayName:'An Cảng',ageBand:'18+',gender:0};
const tick=()=>new Promise(r=>setImmediate(r));
function setup(owner){
 let refreshes=0;const listeners=new Map();globalThis.document=makeDocument();globalThis.window={innerWidth:1280,innerHeight:800,addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener(){}};globalThis.location={search:'',hostname:'localhost',href:origin+'/',reload(){}};globalThis.localStorage=makeStorage();globalThis.sessionStorage=makeStorage();
 globalThis.Worker=class{postMessage(){}terminate(){}};
 localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'fixture-rt',account}}));
 globalThis.fetch=async url=>{if(url.endsWith('/refresh'))refreshes++;return {ok:true,status:200,headers:new Headers(),json:async()=>({accessToken:'fixture-at',refreshToken:'fixture-new',account})};};
 const cfg={http:origin,origin,ws:'ws://test.local/play',label:'test.local',untrusted:false};
 const net=()=>createNet({cfg,entryOwnsIdentity:owner,ui:{toast(){},notice(){},registerModal(){},isAnyModalOpen(){return false;}},tier:0,i18n:{t,tf,onLangChange},input:{input:{isTouch:false},releaseKeys(){},onChatKey(){}},audioGesture(){}});
 return {cfg,net,listeners,count:()=>refreshes};
}
test('R2 card owner suppresses net refresh/recovery UI and leaves store unchanged; legacy still refreshes',async()=>{
 for(const owner of [true,false]){const f=setup(owner),before=localStorage.getItem('hp3d.mp.v1');const n=f.net();await tick();await tick();assert.equal(f.count(),owner?0:1);assert.equal(document.getElementById('mpRecBox').classList.contains('hidden'),true);if(owner)assert.equal(localStorage.getItem('hp3d.mp.v1'),before);n.dispose?.();}
});
test('R2 both race orders: only the card refreshes once and keeps the same account',async()=>{
 for(const order of ['card-first','net-first']){const f=setup(true),session=createSession(f.cfg);let n;if(order==='net-first')n=f.net();const r=await resumeIdentity({session,client:{auth:{getSession:()=>assert.fail('valid game refresh needs no identity')}}});if(order==='card-first')n=f.net();await tick();await tick();assert.equal(r.status,'ok');assert.equal(f.count(),1);assert.equal(session.account.id,'same');session.dispose();n.dispose?.();}
});
test('R2/F11 untrusted prompt is deferred until entry-legacy, avoiding two modal overlays',async()=>{
 const f=setup(true);f.cfg.untrusted=true;const n=f.net();assert.equal(document.getElementById('mpTrust'),null);assert.equal(f.count(),0);assert.equal(typeof f.listeners.get('hp3d:entry-legacy'),'function');n.dispose?.();
});
