await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createYardActs,yardActFor}=await import('../../js/nq/yard/acts.js');
const {SITE,inYard}=await import('../../js/nq/site.js');
const {createRoleTasks}=await import('../../js/nq/role/tasks.js');
const {createVisitTracker}=await import('../../js/nq/visit/tracker.js');
const {createNqEmitter}=await import('../../js/nq/glue/events.js');
const {default:visit}=await import('../../content/nq/visit.json',{with:{type:'json'}});

function harness() {
  const el=()=>({dataset:{},setAttribute(){},append(){},remove(){},addEventListener(){},textContent:''});
  const doc={body:el(),createElement:el,addEventListener(){},removeEventListener(){}};
  const win=new EventTarget();win.CustomEvent=CustomEvent;
  const {emit}=createNqEmitter(win,()=>{}),sent=[],clips=[],poses=[];
  let time=Date.UTC(2026,10,20,0,31),phase='flag',emote=0;
  const game={pState:{pos:{x:-220,y:2,z:280},yaw:0},player:{group:{rotation:{y:0}},n1Status:()=>({loaded:true,compatibility:false}),
    playClip(c){clips.push(c);emote=-1;return true;},emoteId:()=>emote,stopEmote(){emote=0;}},net:{social:{enabled:()=>true,emote:id=>sent.push(id)}}};
  const tasks=createRoleTasks({identity:{get:()=>({role:'student',at:time})},now:()=>time,storage:null,events:win,emit,getPos:()=>game.pState.pos});tasks.start();
  const tracker=createVisitTracker({content:visit,events:win,storage:null,now:()=>time});
  const acts=createYardActs({doc,win,game,hooks:{emit:(name,id)=>poses.push([name,id])},site:SITE,table:{phases:[],sessions:[]},getState:()=>({phase,day:'2026-11-20',session:'s0730'}),now:()=>time,emit});
  return {acts,game,tasks,tracker,sent,clips,poses,emit,phase:v=>phase=v,advance:v=>time+=v};
}
test('NQSYNC1 all yard bounds offer attention during flag, including the far side over 25 m away',()=>{
  let far=0;
  for(let x=-280;x<=-200;x+=2)for(let z=250;z<=316;z+=2){
    const inside=inYard(x,z);assert.equal(yardActFor('flag',{x,z},SITE),inside?'salute':null,`${x},${z}`);
    if(inside&&Math.hypot(x-SITE.flagpole.x,z-SITE.flagpole.z)>25)far++;
  }
  assert.ok(far>150,'covers the whole far side, not just one newly admitted point');
  for(const [x,z] of SITE.yard.poly)assert.equal(yardActFor('flag',{x,z},SITE),'salute','boundary included');
  assert.equal(yardActFor('speech',SITE.yard.centre,SITE),null);
});
test('NQSYNC1 distant uniformed salute completes both tasks, keeps facing and releases beyond .5 m/phase end',t=>{
  const h=harness();t.after(()=>{h.acts.dispose();h.tasks.stop();h.tracker.dispose?.();});h.emit('gate_enter',{gate:'gate_n'});
  h.acts.update(.016);assert.equal(h.acts.trigger(),true);
  assert.equal(h.clips.length,1);assert.equal(h.clips[0].nqAttention,true);
  assert.deepEqual(h.sent,[],'no occupied release-2 emote ID is reused for attention');
  assert.deepEqual(h.tasks.progress().done,['flag']);assert.equal(h.tracker.progress().steps.find(s=>s.id==='flag').done,true);
  h.game.pState.yaw=2;h.acts.update(.016);
  assert.equal(h.game.pState.yaw,Math.atan2(SITE.flagpole.x-h.game.pState.pos.x,SITE.flagpole.z-h.game.pState.pos.z));
  h.game.pState.pos.x+=.5;h.acts.update(.016);assert.equal(h.acts.state().saluting,true);
  h.game.pState.pos.x+=.001;h.acts.update(.016);assert.equal(h.acts.state().saluting,false);assert.equal(h.game.player.emoteId(),0);
  h.acts.trigger();h.phase('speech');h.acts.update(.016);assert.equal(h.acts.state().saluting,false);
});
test('NQSYNC1 uniformed applause sends exactly ID 3 at the existing three-second cadence; no particle messages',t=>{
  const h=harness();t.after(()=>{h.acts.dispose();h.tasks.stop();});h.phase('show');h.acts.update(.016);
  assert.equal(h.acts.trigger(),true);assert.deepEqual(h.sent,[3]);assert.deepEqual(h.poses,[['emote',3]]);
  h.advance(2999);assert.equal(h.acts.trigger(),false);h.advance(1);assert.equal(h.acts.trigger(),true);assert.deepEqual(h.sent,[3,3]);
});
test('NQSYNC1 attention keeps facing the flag when a stationary player turns',t=>{
  const h=harness();t.after(()=>{h.acts.dispose();h.tasks.stop();});
  h.game.pState.pos={x:SITE.flagpole.x+8,y:2,z:SITE.flagpole.z-2};h.acts.update(.016);assert.equal(h.acts.trigger(),true);
  const yaw=h.game.pState.yaw;h.game.pState.yaw+=1;h.game.player.group.rotation.y+=1;h.acts.update(.016);
  assert.equal(h.game.pState.yaw,yaw);assert.equal(h.game.player.group.rotation.y,yaw);
});
test('NQSYNC1 expanding ceremony participation does not complete an ordinary far flag visit or an indoor task',t=>{
  const h=harness();t.after(()=>{h.acts.dispose();h.tasks.stop();});
  h.emit('flag_visit',{phase:'speech'});assert.deepEqual(h.tasks.progress().done,[]);
  h.game.pState.pos.cell='nq_lop_hoc';h.emit('ceremony_phase',{phase:'flag'});assert.deepEqual(h.tasks.progress().done,[]);
  h.game.pState.pos.cell='world';h.emit('ceremony_phase',{phase:'flag'});assert.deepEqual(h.tasks.progress().done,['flag']);
});
