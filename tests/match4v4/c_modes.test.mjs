await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createClient}=await import('../../js/match4v4/client.js');
const {makeDocument,El}=await import('../net/dom_stub.mjs');
const THREE=await import('three');
const {FIELD}=await import('../../js/shared/match4v4/field.js');
const {M4_OUT:O,M4_EV:E}=await import('../../js/shared/match4v4/consts.js');
const {pose}=await import('../../js/gamehooks.js');

test('a participant in a non-tug registry mode owns placement, freeze, keys, HUD, labels and stage lifetime',async()=>{
 const doc=makeDocument();doc.head=new El('head');doc.documentElement.lang='vi';
 const sent=[],keys=[],place={x:FIELD.x+11,y:2.4,z:FIELD.z+13,yaw:1.2,sit:false};
 let installs=0,uninstalls=0,disposed=0,frozen=true;
 const descriptor={mode:'fake',r:3,b:2,remaining:9,statusKey:'pk.order',timeKey:'pk.timer',vars:{s:9},controls:[{key:'pk.shoot.touch',action:'shot'}]};
 const fake={id:'fake',modeId:9,install(env){installs++;assert.equal(env.scene,ctx.scene);return {participant:(start,seat)=>seat===0?(frozen?place:null):{x:FIELD.x+seat,y:2,z:FIELD.z+seat,yaw:0,sit:false}};},uninstall(){uninstalls++;},
  create(){return {tick(){},event(){},frame(){},hud:()=>descriptor,tutorialSteps:()=>[],input:(kind)=>{keys.push(kind);return true;},key(e){keys.push(e.code);return ['KeyQ','Space','ShiftLeft'].includes(e.code);},dispose(){disposed++;}};}};
 const ctx={net:{match:{supported:()=>true,on:()=>()=>{},serverNow:()=>10000,send(...args){sent.push(args);return true;}},social:{myNetId:()=>17}},tier:1,pState:{pos:new THREE.Vector3(FIELD.x,2,FIELD.z)},scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),player:{sit(){}}};
 const c=await createClient(ctx,{document:doc,search:'?lt4v4=1',registry:[fake]});
 try{
  c.receive({kind:O.START,vals:[9,0,171,17,0,0,0,0,0,0,0,254,1],serverMs:9000,matchRef:43});
  assert.deepEqual(pose(ctx),place,'freeze must use the installed mode placement');assert.equal(installs,1);
  const labels=c.view.root.querySelectorAll('.m4-npc-label');assert.equal(labels.length,7,'mode participant anchors drive Neighbour labels');
  for(const code of ['Space','ShiftLeft','KeyQ']){let handled=false;c.key({type:'keydown',code,preventDefault(){handled=true;}});assert.equal(handled,true);}
  assert.deepEqual(keys,['Space','ShiftLeft','KeyQ'],'Space and Shift must reach mode.key');assert.deepEqual(sent,[],'no tug input leaks');
  c.frame(.016);assert.ok(c.view.root.textContent.includes('Xếp thứ tự'));assert.equal(c.view.root.querySelector('.m4-rhythm').hidden,true);assert.equal(c.view.root.querySelector('progress').hidden,true);
  const controls=c.view.root.querySelector('.m4-controls');assert.equal(controls.textContent.includes('Ghì'),false);assert.ok(controls.textContent.includes('sút'));
  const shoot=[...controls.querySelectorAll('button')].find(n=>n.textContent.includes('sút'));shoot.click();assert.equal(keys.at(-1),'shot');
  const rope=[];c.stage.root.traverse(n=>{if(n.geometry?.type==='CylinderGeometry')rope.push(n);});assert.equal(rope.length,0,'shared client must not build a tug rope');
  frozen=false;c.frame(.016);assert.equal(pose(ctx),null,'the mode may release its participant freeze');
  c.receive({kind:O.EVENT,vals:[E.MATE_LOST,1],serverMs:10001,matchRef:43});assert.equal(c.view.root.querySelectorAll('.m4-npc-label').length,7);
  c.stage.frame({x:FIELD.x+261,z:FIELD.z},10001);assert.equal(uninstalls,1);
  c.stage.frame(FIELD,10002);assert.equal(installs,2);
 }finally{c.dispose();}
 assert.equal(disposed,1);assert.equal(uninstalls,2);assert.equal(pose(ctx),null);
});
