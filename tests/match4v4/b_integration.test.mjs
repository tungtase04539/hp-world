await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {makeDocument,El}=await import('../net/dom_stub.mjs');
const {createClient}=await import('../../js/match4v4/client.js');
const {M4_OUT:O,M4_IN:I}=await import('../../js/shared/match4v4/consts.js');
const {PK,packOrder}=await import('../../js/shared/match4v4/penalty.js');
const {FIELD}=await import('../../js/shared/match4v4/field.js');
const {pose}=await import('../../js/gamehooks.js');
function fixture(){
 const doc=makeDocument();doc.head=new El('head');doc.documentElement.lang='vi';doc.activeElement=doc.body;
 const c2d=globalThis.document.createElement('canvas').getContext('2d'),create=doc.createElement;doc.createElement=tag=>{const n=create(tag);if(tag==='canvas')n.getContext=()=>c2d;return n;};
 const sent=[],listeners=new Set(),canvas=new El('canvas');canvas.ownerDocument=doc;
 let now=10000;const match={supported:()=>true,on:fn=>(listeners.add(fn),()=>listeners.delete(fn)),send:(...args)=>(sent.push(args),true),serverNow:()=>now};
 const ctx={net:{match,social:{myNetId:()=>17,nameOf:()=>''},voice:{leave(){}}},tier:1,isTouch:()=>false,pState:{pos:new THREE.Vector3(FIELD.x,2,FIELD.z)},scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),player:{sit(){}},renderer:{domElement:canvas}};
 return {ctx,doc,sent,listeners,time:t=>now=t};
}
const snap=overrides=>{const s={phase:PK.phase.ORDER,turn:-1,kicker:-1,keeper:-1,turnStartLo32:10000,turnEndLo32:30000,...overrides};return PK.snapshot.map(k=>s[k]??0);};
test('real registry penalty mode: ORDER controls, role freeze, needle/shot, result and disposal through the shared client',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1&lt4v4pk=1'});
 try{
  c.receive({kind:O.START,vals:[2,0,71,17,18,0,0,23,24,0,0,204,1],serverMs:10000,matchRef:43});
  c.receive({kind:O.TICK,vals:snap(),serverMs:10000,matchRef:43});c.frame(.016);
  const panel=f.doc.body.querySelector('.m4-penalty-panel');assert.ok(panel);assert.equal(panel.querySelectorAll('select').length,10);assert.ok(panel.textContent.includes('Chốt thứ tự'));
  assert.equal(c.action('order',{type:'click'}),true);assert.deepEqual(f.sent.at(-1).slice(0,3),[I.ORDER,packOrder([0,1,2,3,0]),packOrder([0,1,2,3,0])]);
  c.receive({kind:O.TICK,vals:snap({phase:1,turn:0,kicker:0,keeper:4,turnEndLo32:20000}),serverMs:11000,matchRef:43});c.frame(.016);
  assert.ok(pose(f.ctx));assert.equal(pose(f.ctx).sit,false);assert.equal(panel.dataset.role,'kicker');
  const e={type:'keydown',code:'Space',timeStamp:1234,preventDefault(){}};c.key(e);assert.equal(f.sent.at(-1)[0],I.SHOT);assert.equal(f.sent.at(-1)[3],e);
  c.receive({kind:O.EVENT,vals:[PK.event.REVEAL,0,1,2000,1200,0,0,11500,11350,0,1,1,0,12000,550],serverMs:12000,matchRef:43});f.time(12800);c.frame(.016);
  c.receive({kind:O.RESULT,vals:[0,1,0,0,1,0,0,0,3,0,0],serverMs:13500,matchRef:43});assert.equal(f.doc.body.querySelector('.m4-penalty-panel'),null);assert.equal(pose(f.ctx),null);
 }finally{c.dispose();}assert.equal(f.listeners.size,0);assert.equal(f.ctx.scene.children.length,0);
});
test('C-fix: C-T1 Space, C-T2 keypad and C-T3 Q practice advance locally without sending live inputs',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1&lt4v4pk=1'});
 try{
  c.tutorial.start('C',true);const n=f.sent.length;
  for(const [code,next]of [['Space','C-T2'],['Digit8','C-T3'],['KeyQ',null]]){
   c.frame(.016);c.key({type:'keydown',code,preventDefault(){}});assert.equal(c.tutorial.current(),next);
  }assert.equal(f.sent.length,n);
 }finally{c.dispose();}
});
test('penalty captions retain the revealed regular and sudden-death pair numbers',async()=>{
 const f=fixture(),c=await createClient(f.ctx,{document:f.doc,search:'?lt4v4=1&lt4v4pk=1'});
 try{
  c.receive({kind:O.START,vals:[2,0,71,17,18,0,0,23,24,0,0,204,1],serverMs:10000,matchRef:43});
  for(const [turn,kicks,sudden,caption]of [[1,1,0,'Lượt 1/5'],[9,5,0,'Lượt 5/5'],[11,6,1,'Luân lưu · lượt 1']]){
   c.receive({kind:O.TICK,vals:snap({phase:PK.phase.REVEAL,turn,kicker:4,keeper:0,kicksR:kicks,kicksB:kicks,sudden}),serverMs:12000,matchRef:43});
   c.frame(.016);assert.ok(f.doc.body.querySelector('.m4-penalty-panel').textContent.includes(caption),caption);
  }
 }finally{c.dispose();}
});
