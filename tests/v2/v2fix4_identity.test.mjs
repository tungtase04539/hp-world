await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {registrationFixture}=await import('./fixtures/v2fix4/game.mjs');
const {startI1Client}=await import('../../js/v2/integration/boot.js');
const {whenV2Ready}=await import('../../js/v2/registry.js');
const {v2Binding,v2NpcAccount}=await import('../../js/v2/net_binding.js');
const {createSoloNpcIdentity}=await import('../../js/v2/solo/npc_identity.js');
const {emit}=await import('../../js/gamehooks.js');

function usable(f,client,account){
  assert.equal(client.current(),true);assert.equal(client.solo.current(),true);
  assert.equal(f.registry.solo('npc').accountId,account);
  assert.equal(f.registry.solo('npc').current(),true);
  assert.doesNotThrow(()=>f.registry.solo('jobs4').state());
  assert.ok(f.registry.solo('jobs4').offers().length>0);
  const shop=f.registry.solo('shop4').state();
  assert.notEqual(shop.code,'session_unavailable');assert.ok(Array.isArray(shop.places));
  assert.notEqual(f.registry.solo('origin').choose('sinh_vien').code,'session_unavailable');
  assert.equal(f.game.v2Origin.state().origin,'sinh_vien');
  assert.equal(f.game.npc80.slots[0].assigned,true);
}

for(const trigger of ['frame','current'])test('V2FIX4 registration before goOnline regenerates once via '+trigger,async t=>{
  const f=registrationFixture();t.after(()=>f.close());
  const first=await startI1Client(f.game,f.deps),old={...first.solo.adapters},goals=f.game.goals;
  assert.equal(f.registry.solo('npc').accountId,'solo');
  f.setHud('guest-x');assert.equal(f.game.net.online,false);
  if(trigger==='frame')emit('frame');else assert.equal(first.current(),false);
  const next=await whenV2Ready(f.game);
  assert.notEqual(next,first);usable(f,next,'guest-x');
  assert.notEqual(f.game.goals,goals);
  for(const name of ['npc','shop4','origin'])assert.notEqual(f.registry.solo(name),old[name]);
  assert.equal(old.npc.current(),false);assert.equal(first.current(),false);
  assert.equal(old.origin.choose('sinh_vien').code,'session_unavailable');
  assert.deepEqual(f.generationCounts(),{starts:2,stops:1,npcStops:0,resets:1,rebinds:2});
  for(let i=0;i<3;i++){emit('frame');assert.equal(await whenV2Ready(f.game),next);}
  f.join();assert.equal(await whenV2Ready(f.game),next);usable(f,next,'guest-x');
  f.setHud('other-account');f.join('other-account');assert.equal(await whenV2Ready(f.game),next);
  assert.equal(v2NpcAccount(f.game),'guest-x');
  f.join('server-account',{declared:true});
  const server=await whenV2Ready(f.game);assert.equal(server.binding.kind,'server');assert.equal(server.current(),true);
  assert.deepEqual(f.generationCounts(),{starts:3,stops:2,npcStops:0,resets:2,rebinds:3});
});

test('V2FIX4 a published pre-join NPC identity survives immediate Online before the next frame',async t=>{
  const f=registrationFixture();t.after(()=>f.close());
  const first=await startI1Client(f.game,f.deps);
  f.setHud('guest-x');
  // The identity reader may publish the new receipt lease before the title
  // poll runs, as in the attached registration-identity-flip reproduction.
  assert.equal(v2NpcAccount(f.game),'guest-x');
  f.join('guest-x',{emit:false});
  emit('frame');const next=await whenV2Ready(f.game);
  assert.notEqual(next,first);usable(f,next,'guest-x');
  assert.deepEqual(f.generationCounts(),{starts:2,stops:1,npcStops:0,resets:1,rebinds:2});
});

test('V2FIX4 offline A to B retires every captured owner and binds the replacement to B',async t=>{
  const f=registrationFixture('A');t.after(()=>f.close());
  const a=await startI1Client(f.game,f.deps),npc=f.registry.solo('npc'),jobs=a.jobs;
  f.setHud('B');assert.equal(a.current(),false);
  const b=await whenV2Ready(f.game);usable(f,b,'B');
  assert.equal(a.solo.current(),false);assert.equal(npc.current(),false);assert.equal(jobs.current(),false);
  assert.throws(()=>jobs.state(),/session_unavailable/);
  assert.deepEqual(f.generationCounts(),{starts:2,stops:1,npcStops:0,resets:1,rebinds:2});
  f.setHud('A');assert.equal(npc.current(),false);assert.equal(b.current(),false);
  const fresh=await whenV2Ready(f.game);usable(f,fresh,'A');
  assert.notEqual(fresh,a);assert.equal(a.current(),false);
});

test('V2FIX4 readiness settling during registration publishes only the latest identity generation',async t=>{
  const f=registrationFixture();t.after(()=>f.close());let release,entered,hold=true;
  const gate=new Promise(resolve=>entered=resolve),fetch=f.deps.fetch;
  f.deps.fetch=async url=>{if(hold&&String(url).endsWith('/economy.json')){hold=false;entered();await new Promise(resolve=>release=resolve);}return fetch(url);};
  const pending=startI1Client(f.game,f.deps);await gate;
  f.setHud('guest-x');release();const current=await pending;usable(f,current,'guest-x');
  assert.deepEqual(f.generationCounts(),{starts:1,stops:0,npcStops:0,resets:1,rebinds:1});
});

test('V2FIX4 an open phone re-resolves retired adapters once without Retry',async()=>{
  const {withTestDOM,turn}=await import('../../tools/qa/i1d_test_support.mjs');
  const {mountI1Phone}=await import('../../js/v2/phone/lifecycle.js');
  await withTestDOM(async({host})=>{
    const f=registrationFixture();let mounts=0,cleanups=0,adapter;
    await startI1Client(f.game,f.deps);
    const stop=mountI1Phone(host,{game:f.game},{},{app:'jobs4',initialize(view){mounts++;adapter=view.adapter('jobs4');assert.doesNotThrow(()=>adapter.state());return()=>cleanups++;}});
    try{await stop.ready;const old=adapter,root=host.children[0];f.setHud('guest-x');emit('frame');await whenV2Ready(f.game);
      for(let i=0;i<8;i++)await turn();
      assert.equal(mounts,2);assert.equal(cleanups,1);assert.notEqual(adapter,old);
      assert.equal(host.children[0],root);assert.doesNotThrow(()=>adapter.state());
    }finally{stop();f.close();}
  });
});

test('V2FIX4 v2 off retains the BASE HUD/terminal NPC identity table and frozen public binding',()=>{
  let account='A';const game={v2:{search:'?v2=0'},net:{online:false,hudIdentity:()=>({playerId:account})}};
  const a=createSoloNpcIdentity(game);assert.equal(v2NpcAccount(game),'A');assert.equal(a.current(),true);
  account='B';assert.equal(v2NpcAccount(game),'B');assert.equal(a.current(),false);
  account='A';assert.equal(a.current(),false);
  const b=createSoloNpcIdentity(game);assert.equal(b.current(),true);
  game.net.online=true;assert.equal(createSoloNpcIdentity(game),null);assert.equal(b.current(),false);
  game.net.online=false;assert.equal(b.current(),false);
  for(const id of [null,undefined,'',0,false,'C']){account=id;assert.equal(v2NpcAccount(game),id??'solo');}
  assert.deepEqual(v2Binding(game),{kind:'device',account:'solo'});assert.ok(Object.isFrozen(v2Binding(game)));
});
