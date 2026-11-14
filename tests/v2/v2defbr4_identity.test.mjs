await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {registrationFixture}=await import('./fixtures/v2fix4/game.mjs');
const {startI1Client}=await import('../../js/v2/integration/boot.js');
const {whenV2Ready}=await import('../../js/v2/registry.js');
const {v2Binding,v2NpcAccount}=await import('../../js/v2/net_binding.js');
const {createSoloNpcIdentity}=await import('../../js/v2/solo/npc_identity.js');
const {createNpcSolo}=await import('../../js/v2/solo/npc.js');
const {createI1Solo}=await import('../../js/v2/integration/solo.js');
const {createLocalSoloStore}=await import('../../js/v2/solo/store.js');
const {createI1Content}=await import('../../js/v2/integration/ports.js');
const {createV2Registry}=await import('../../js/v2/registry.js');
const {content}=await import('./fixtures/g12_content.mjs');
const {emit}=await import('../../js/gamehooks.js');
const {withTestDOM,turn}=await import('../../tools/qa/i1d_test_support.mjs');
const {mountI1Phone}=await import('../../js/v2/phone/lifecycle.js');

function usable(f,client,account){
  assert.equal(client.current(),true);assert.equal(client.solo.current(),true);
  assert.equal(f.registry.solo('npc').accountId,account);assert.equal(f.registry.solo('npc').current(),true);
  assert.ok(f.registry.solo('jobs4').offers().length);assert.doesNotThrow(()=>f.registry.solo('jobs4').state());
  assert.ok(Array.isArray(f.registry.solo('shop4').state().places));
  assert.notEqual(f.registry.solo('origin').choose('sinh_vien').code,'session_unavailable');
  assert.equal(f.game.v2Origin.state().origin,'sinh_vien');assert.equal(f.game.npc80.slots[0].assigned,true);
}
function seed(f,client){
  const data=content(),record=data.records[0],intent={source:'quest3',completionId:'r4-seeded',requestId:'00000000-0000-4000-8000-000000000004'};
  const npc=createNpcSolo({...data,store:client.solo.store,accountId:'solo',registry:f.registry,
    now:()=>Date.UTC(2026,10,11,3),position:()=>f.game.pState.pos,
    completions:{resolve:()=>({kind:'favour',npcId:record.id})}});
  const result=npc.trustedCompletion(intent);assert.equal(result.ok,true);
  const receipt=client.solo.store.get('npc80:solo');
  return {npc,intent,result,receipt};
}

for(const trigger of ['frame','current','immediate join'])test('V2DEFbR4 first solo receipt survives registration via '+trigger,async()=>{
  await withTestDOM(async({host})=>{
    const f=registrationFixture();let stop,seeded;
    try{
      const first=await startI1Client(f.game,f.deps),adapters={...first.solo.adapters},goals=f.game.goals;
      const lease=createSoloNpcIdentity(f.game);seeded=seed(f,first);let mounts=0,cleanups=0;
      stop=mountI1Phone(host,{game:f.game},{},{app:'jobs4',initialize(view){mounts++;assert.equal(view.adapter('jobs4'),f.registry.solo('jobs4'));return()=>cleanups++;}});
      await stop.ready;const root=host.children[0];
      f.setHud('guest-x');assert.equal(f.game.net.online,false);
      // This is the required BASE-red equality, before any liveness checks.
      assert.equal(v2NpcAccount(f.game),'solo','FIRST device identity must remain solo, not guest-x');
      if(trigger==='frame')emit('frame');
      if(trigger==='current')assert.equal(first.current(),true);
      if(trigger==='immediate join')f.join('guest-x',{emit:false});
      emit('frame');assert.equal(await whenV2Ready(f.game),first);usable(f,first,'solo');
      f.join();assert.equal(await whenV2Ready(f.game),first);assert.equal(lease.current(),true);
      assert.equal(f.game.goals,goals);for(const [name,adapter]of Object.entries(adapters))assert.equal(first.solo.adapters[name],adapter);
      for(let i=0;i<6;i++)await turn();
      assert.equal(mounts,1);assert.equal(cleanups,0);assert.equal(host.children[0],root);
      assert.deepEqual(f.generationCounts(),{starts:1,stops:0,npcStops:0,resets:0,rebinds:1});
      assert.deepEqual(seeded.npc.trustedCompletion(seeded.intent),seeded.result);
      assert.deepEqual(first.solo.store.get('npc80:solo'),seeded.receipt);assert.equal(first.solo.store.get('npc80:guest-x'),undefined);
    }finally{stop?.();seeded?.npc.dispose();f.close();}
  });
});

test('V2DEFbR4 held preflight retains the identity read before registration',async t=>{
  const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  const f=registrationFixture('solo',{storage});t.after(()=>f.close());let release,entered;
  const store=createLocalSoloStore({storage}),lease=createSoloNpcIdentity(f.game),registry=createV2Registry().init(f.game);
  registry.registerSolo('wallet',{store,wallet:{}});registry.registerSolo('npc',{store,accountId:'solo',current:lease.current});
  const saved=seed({...f,registry},{solo:{store}});saved.npc.dispose();
  const gate=new Promise(resolve=>entered=resolve),fetch=f.deps.fetch;let hold=true;
  f.deps.fetch=async url=>{if(hold&&String(url).endsWith('/economy.json')){hold=false;entered();await new Promise(resolve=>release=resolve);}return fetch(url);};
  const pending=startI1Client(f.game,f.deps);await gate;
  f.setHud('guest-x');const captured=v2NpcAccount(f.game);
  f.join('guest-x',{emit:false});release();const client=await pending;
  assert.equal(captured,'solo','FIRST device identity during held preflight');usable(f,client,'solo');
  assert.deepEqual(client.solo.store.get('npc80:solo'),saved.receipt);
  const replay=seed(f,client);t.after(()=>replay.npc.dispose());assert.deepEqual(replay.result,saved.result);
  assert.deepEqual(client.solo.store.get('npc80:solo'),saved.receipt);assert.equal(client.solo.store.get('npc80:guest-x'),undefined);
  assert.equal(await whenV2Ready(f.game),client);assert.deepEqual(f.generationCounts(),{starts:1,stops:0,npcStops:0,resets:0,rebinds:1});
});

test('V2DEFbR4 A to B to A, fresh B, and declared-server round trip preserve device scope',async t=>{
  const f=registrationFixture('A');t.after(()=>f.close());const a=await startI1Client(f.game,f.deps);
  for(const id of ['B','A']){f.setHud(id);emit('frame');assert.equal(await whenV2Ready(f.game),a);usable(f,a,'A');}
  const fresh=registrationFixture('B');t.after(()=>fresh.close());usable(fresh,await startI1Client(fresh.game,fresh.deps),'B');
  const npc=f.registry.solo('npc'),jobs=a.jobs,origin=f.registry.solo('origin');
  f.join('economy-S',{declared:true});const server=await whenV2Ready(f.game);
  assert.equal(v2NpcAccount(f.game),'economy-S');assert.deepEqual(v2Binding(f.game),{kind:'server',account:'economy-S'});
  assert.equal(a.current(),false);assert.equal(npc.current(),false);assert.equal(jobs.current(),false);
  assert.equal(origin.choose('sinh_vien').code,'session_unavailable');
  f.setHud('B');f.join('economy-S',{declared:false});const device=await whenV2Ready(f.game);usable(f,device,'A');
  assert.equal(server.current(),false);assert.equal(npc.current(),false);assert.ok(Object.isFrozen(v2Binding(f.game)));
});

for(const loss of ['abort','dispose','authority'])test('V2DEFbR4 '+loss+' retires owners and rejects late NPC callbacks',async t=>{
  const f=registrationFixture('A'),registry=createV2Registry().init(f.game),controller=new AbortController();
  const prepared=await createI1Content({fetch:f.deps.fetch}).preflight();
  const solo=await createI1Solo({game:f.game,registry,tables:prepared.tables,storage:null,signal:controller.signal,eventTarget:f.events});
  t.after(()=>{solo.dispose();f.close();});let delivery,notifications=0;
  f.game.npc80.subscribe=fn=>{delivery=fn;return()=>{};};
  const npc=registry.solo('npc'),off=npc.subscribe(()=>notifications++);t.after(off);
  delivery({status:'ready'});assert.equal(notifications,1);
  if(loss==='abort')controller.abort();if(loss==='dispose')solo.dispose();if(loss==='authority')f.join('server-A',{declared:true});
  assert.equal(solo.current(),false);delivery({status:'late'});assert.equal(notifications,1);assert.equal(npc.state(),null);
  f.join('A',{declared:false});assert.equal(npc.current(),false);
});

test('V2DEFbR4 legacy HUD lease remains terminal; invalid INITIAL enabled accounts never recover',()=>{
  let account='A';const legacy={v2:{search:'?v2=0'},net:{online:false,hudIdentity:()=>({playerId:account})}};
  const lease=createSoloNpcIdentity(legacy);account='B';assert.equal(lease.current(),false);account='A';assert.equal(lease.current(),false);
  for(const initial of ['',false,0,'A/B',' ',{},[],null,undefined]){
    let id=initial;const game={v2:{search:'?v2=1'},net:{online:false,hudIdentity:()=>({playerId:id})}};
    const first=createSoloNpcIdentity(game);id='valid-B';
    assert.equal(v2NpcAccount(game),initial??'solo');assert.equal(first.current(),initial==null);
  }
});
