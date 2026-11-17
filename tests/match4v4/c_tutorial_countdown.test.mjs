await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createClient}=await import('../../js/match4v4/client.js');
const {makeDocument,El}=await import('../net/dom_stub.mjs');
const THREE=await import('three');
const {FIELD}=await import('../../js/shared/match4v4/field.js');
const {seatWord}=await import('../../js/shared/match4v4/wire.js');
const {M4_OUT:O}=await import('../../js/shared/match4v4/consts.js');

test('A then B practice belongs to COUNTDOWN, never a merely seated lobby; repeat packets do not restart it',async()=>{
 const doc=makeDocument();doc.head=new El('head');doc.documentElement.lang='vi';
 let now=10000;const calls=[],match={supported:()=>true,on:()=>()=>{},serverNow:()=>now,send(...args){calls.push(args);return true;}};
 const ctx={net:{match,social:{myNetId:()=>17}},tier:1,pState:{pos:new THREE.Vector3(FIELD.x,2,FIELD.z)},scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),player:{sit(){}}};
 const hints=new Map(),c=await createClient(ctx,{document:doc,search:'?lt4v4=1',tutorialOptions:{clock:()=>now,storage:{getItem:key=>hints.get(key),setItem:(key,value)=>hints.set(key,value)}}});
 const seats=[seatWord(17,1|32),0,0,0,0,0,0,0];
 const lobby=(phase,left)=>c.receive({kind:O.LOBBY,vals:[phase,1,0,left,0,0,...seats],serverMs:now,matchRef:0});
 try{
  lobby(0,0);assert.equal(c.tutorial.current(),null,'seating must not start table A');assert.equal(c.view.root.querySelector('.m4-tutorial').hidden,true);
  lobby(2,15000);assert.equal(c.view.modalKind,null);assert.equal(c.tutorial.current(),'A-T1');
  const sent=calls.length;
  for(const key of ['A-T1','A-T2','A-T3','B-T1','B-T2','B-T3']){
   assert.equal(c.tutorial.current(),key);assert.equal(c.model.countdown(),true);
   assert.equal(c.view.root.querySelector('.m4-tutorial').parentNode,c.view.root);
   now+=500;lobby(2,15000-(now-10000));assert.equal(c.tutorial.current(),key,'LOBBY heartbeat must not reset progress');
   if(key==='A-T2')c.action('chat');else if(key==='A-T3')c.action('rules');else c.tutorial.advance();
  }
  assert.equal(c.tutorial.current(),null);assert.equal(calls.length,sent,'practice must remain local-only');
  lobby(0,0);assert.equal(c.tutorial.current(),null);
  lobby(2,15000);assert.equal(c.tutorial.current(),'B-T1','mode newcomer bit overrides its completion hint; common introduction already completed');
  lobby(0,0);assert.equal(c.tutorial.current(),null,'cancelled countdown clears the overlay');
  lobby(2,15000);c.tutorial.skip();lobby(2,14000);assert.equal(c.tutorial.current(),null,'Skip lasts through this countdown');
  lobby(0,0);lobby(2,15000);now+=4999;c.frame(.016);assert.equal(c.tutorial.current(),'B-T1');now++;c.frame(.016);assert.equal(c.tutorial.current(),'B-T2','five-second auto-advance is unchanged');
  c.receive({kind:O.START,vals:[1,0,171,17,0,0,0,0,0,0,0,254,1],serverMs:now,matchRef:43});assert.equal(c.tutorial.current(),null,'START always stops local practice');
 }finally{c.dispose();}
});
