await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fixture}=await import('./fixtures/v2fix1/game.mjs');
const {startI1Client}=await import('../../js/v2/integration/boot.js');

test('V2FIX1 v2 survives Online after title-screen boot',async t=>{
  const f=fixture();t.after(()=>f.close());
  const client=await startI1Client(f.game,f.deps);
  assert.equal(client.current(),true);
  f.mode('online','guest-one');
  assert.equal(client.current(),true,'title-screen device composition survives Online and sign-in');
  assert.equal(await startI1Client(f.game,f.deps),client);
  assert.deepEqual(f.counts(),{starts:1,stops:0,npcStops:0});
});

test('V2FIX1 binding table is frozen, declared and QA gated; v2 off retains legacy transport',async()=>{
  const {v2Binding,v2Online,v2Account}=await import('../../js/v2/net_binding.js');
  const game={v2:{search:'?v2=1'},net:null};
  for(const net of [null,{online:false,mode:'idle'},{online:false,mode:'solo'},{online:true,economyAccountId:()=>null},{online:true,economyAccountId:()=> 'a'}]){
    game.net=net;assert.deepEqual(v2Binding(game),{kind:'device',account:'solo'});assert.ok(Object.isFrozen(v2Binding(game)));
    assert.equal(v2Online(game),false);assert.equal(v2Account(game),'solo');
  }
  game.net={online:true,economyAccountId:()=> 'a',cfg:{v2:true}};
  assert.deepEqual(v2Binding(game),{kind:'server',account:'a'});
  game.net.cfg.v2=false;game.v2.search='?v2=1&qa=1&v2server=1';
  const old=globalThis.location;
  try{
    globalThis.location={hostname:'127.0.0.1',search:game.v2.search};
    assert.equal(v2Binding(game).kind,'server');
    globalThis.location={hostname:'public.invalid',search:game.v2.search};assert.equal(v2Binding(game).kind,'device');
    game.v2.search='?v2=1&v2server=1';globalThis.location={hostname:'localhost'};assert.equal(v2Binding(game).kind,'device');
    game.v2.search='?v2=0';assert.equal(v2Online(game),true);assert.equal(v2Account(game),'a');
  }finally{if(old===undefined)delete globalThis.location;else globalThis.location=old;}
});

test('V2FIX1 binding import is inert with forbidden browser and network globals',async()=>{
  const {execFileSync}=await import('node:child_process');
  const url=new URL('../../js/v2/net_binding.js',import.meta.url).href;
  const script=`for(const key of ['window','document','location','localStorage','fetch','setTimeout','setInterval'])Object.defineProperty(globalThis,key,{get(){throw Error('import touched '+key)}});await import(${JSON.stringify(url)});`;
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--input-type=module','-e',script],{timeout:10000,stdio:'pipe'}));
});

test('V2FIX1 device has zero disposals across idle, online, sign-in, account switch and solo',async t=>{
  const f=fixture();t.after(()=>f.close());const client=await startI1Client(f.game,f.deps);
  for(const [mode,id] of [['online',null],['online','guest-a'],['online','guest-b'],['solo',null],['online','guest-c']]){
    f.mode(mode,id);assert.equal(client.current(),true);assert.equal(await startI1Client(f.game,f.deps),client);
    assert.equal(client.solo.current(),true);assert.equal(client.ports.current(),true);
  }
  assert.deepEqual(f.counts(),{starts:1,stops:0,npcStops:0});
  assert.deepEqual(f.requests,[]);assert.equal(f.game.npc80.slots[0].assigned,true);
});

test('V2FIX1 declared server changes one generation and readiness follows account and disconnect',async t=>{
  const f=fixture();t.after(()=>f.close());const registry=await import('../../js/v2/registry.js');
  const first=await startI1Client(f.game,f.deps);f.game.net.cfg.v2=true;
  f.mode('online',null);assert.equal(first.current(),true);
  f.mode('online','guest-a');assert.equal(first.current(),false);
  const next=await registry.whenV2Ready(f.game);
  assert.notEqual(next,first);assert.equal(next.current(),true);assert.equal(next.ports.account,'guest-a');
  assert.equal(await registry.whenV2Ready(f.game),next);
  first.dispose();assert.equal(next.current(),true,'a retired client cannot dispose its successor');
  assert.deepEqual(f.counts(),{starts:2,stops:1,npcStops:0});assert.equal(f.game.npc80.slots[0].assigned,true);
  f.mode('online','guest-b',{emit:false});const switched=await registry.whenV2Ready(f.game);
  assert.equal(switched.ports.account,'guest-b');assert.equal(switched.current(),true);
  f.mode('solo');const device=await registry.whenV2Ready(f.game);
  assert.equal(device.ports.account,'solo');assert.ok(device.solo);assert.equal(device.current(),true);
  assert.deepEqual(f.counts(),{starts:4,stops:3,npcStops:0});assert.equal(f.game.npc80.slots[0].assigned,true);
});

test('V2FIX1 online device origin settles without fetching an undeclared route',async()=>{
  const {onlineOrigin,firstHourStep}=await import('../../js/v2/origin.js');let calls=0;
  const old=globalThis.fetch;globalThis.fetch=async()=>{calls++;throw Error('must not probe');};
  try{
    const game={v2:{search:'?v2=1'},net:{online:true,economyAccountId:()=> 'guest'}};
    const origin=await onlineOrigin(game);assert.equal(origin.state().available,false);
    assert.equal(firstHourStep({v2:true,online:false,originState:origin.state()}),'none');assert.equal(calls,0);
  }finally{globalThis.fetch=old;}
});

test('V2FIX1 superseded preflight resolves the current generation without publishing stale producers',async t=>{
  const f=fixture();t.after(()=>f.close());let release,entered;
  const held=new Promise(resolve=>entered=resolve),fetch=f.deps.fetch;let first=true;
  f.deps.fetch=async url=>{if(first&&String(url).endsWith('/economy.json')){first=false;entered();await new Promise(resolve=>release=resolve);}return fetch(url);};
  const initial=startI1Client(f.game,f.deps);await held;
  f.game.net.cfg.v2=true;f.mode('online','new-owner');
  const {whenV2Ready}=await import('../../js/v2/registry.js');
  const current=await whenV2Ready(f.game);release();assert.equal(await initial,current);
  assert.equal(f.game.i1Client,current);assert.equal(current.current(),true);
  assert.deepEqual(f.counts(),{starts:1,stops:0,npcStops:0});
});

test('V2FIX1 pending readiness follows a binding change even before any social notification',async t=>{
  const f=fixture();t.after(()=>f.close());let release,entered;
  const held=new Promise(resolve=>entered=resolve),fetch=f.deps.fetch;let first=true;
  f.deps.fetch=async url=>{if(first&&String(url).endsWith('/economy.json')){first=false;entered();await new Promise(resolve=>release=resolve);}return fetch(url);};
  const initial=startI1Client(f.game,f.deps);await held;f.game.net.cfg.v2=true;f.mode('online','late-owner',{emit:false});release();
  const client=await initial;assert.equal(client.current(),true);assert.equal(client.ports.account,'late-owner');
  assert.deepEqual(f.counts(),{starts:1,stops:0,npcStops:0});
});

test('V2FIX1 a transient startup failure can retry the same binding without a dead readiness promise',async t=>{
  const f=fixture();t.after(()=>f.close());const fetch=f.deps.fetch;let fail=true;
  f.deps.fetch=async url=>{if(fail&&String(url).endsWith('/economy.json'))return new Response('',{status:503});return fetch(url);};
  await assert.rejects(startI1Client(f.game,f.deps),/i1_content_unavailable/);fail=false;
  const {whenV2Ready}=await import('../../js/v2/registry.js');const client=await whenV2Ready(f.game);
  assert.equal(client.current(),true);assert.equal(await whenV2Ready(f.game),client);
  assert.deepEqual(f.counts(),{starts:1,stops:0,npcStops:0});
});

test('V2FIX1 actual NPC80 story pool stays assigned and visible through a server generation rebind',async()=>{
  const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
  const {content}=await import('./fixtures/g12_content.mjs');
  const THREE=await import('three'),{buildNPCs}=await import('../../js/npcs.js');
  const {startNpc80}=await import('../../js/npc80/index.js');
  const {GAME_DAY_S,V2_CLOCK_EPOCH_MS}=await import('../../js/shared/v2/clock.js');
  const {whenV2Ready}=await import('../../js/v2/registry.js');
  await withTestDOM(async()=>{
    const f=fixture(),c=content(),p=c.anchors.points[c.anchors.npcs[c.records[0].id].work];
    f.game.scene=new THREE.Scene();f.game.tier=0;f.game.pState.pos={...p};
    const world={npcSpots:{},groundHeight:()=>0,footSurfaceY:()=>0,makeTextSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}))};
    const built=buildNPCs(f.game.scene,world,1588,[],{tier:0,v2Requested:true});let npc;
    try{
      await startI1Client(f.game,f.deps);
      f.game.npc80Options.now=()=>V2_CLOCK_EPOCH_MS+10*GAME_DAY_S*1000/24;
      npc=startNpc80({game:f.game,npcs:built.npcs,scene:f.game.scene,world,options:f.game.npc80Options});await npc.ready;
      assert.ok(npc.snapshot().stats.visible>0);const pool=[...built.npcs];
      f.game.net.cfg.v2=true;f.mode('online','server-owner');await whenV2Ready(f.game);npc.update(.1,2);
      assert.equal(f.game.npc80,npc);assert.equal(npc.snapshot().status,'ready');assert.ok(npc.snapshot().stats.visible>0);
      assert.ok(pool.some(slot=>slot.npc80Record&&slot.rig.group.visible));
      f.mode('solo');await whenV2Ready(f.game);npc.update(.1,4);
      assert.equal(npc.snapshot().status,'ready');assert.ok(npc.snapshot().stats.visible>0);
    }finally{f.close();npc?.dispose();built.npcs.npc80.dispose();}
  });
});

test('V2FIX1 an NPC80 content read in flight follows the new generation without hiding the story pool',async()=>{
  const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
  const {content}=await import('./fixtures/g12_content.mjs');
  const THREE=await import('three'),{buildNPCs}=await import('../../js/npcs.js');
  const {startNpc80}=await import('../../js/npc80/index.js');
  const {loadV2Story}=await import('../../js/v2/story_content.js');
  const {GAME_DAY_S,V2_CLOCK_EPOCH_MS}=await import('../../js/shared/v2/clock.js');
  await withTestDOM(async()=>{
    const f=fixture(),c=content(),p=c.anchors.points[c.anchors.npcs[c.records[0].id].work];
    f.game.scene=new THREE.Scene();f.game.tier=0;f.game.pState.pos={...p};f.game.quest3Content={};
    const world={npcSpots:{},groundHeight:()=>0,footSurfaceY:()=>0,makeTextSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}))};
    const built=buildNPCs(f.game.scene,world,1588,[],{tier:0,v2Requested:true});
    let release,entered,first=true,npc;const held=new Promise(resolve=>entered=resolve),fetch=f.deps.fetch;
    f.deps.fetch=async url=>{if(first&&String(url).endsWith('/economy.json')){first=false;entered();await new Promise(resolve=>release=resolve);}return fetch(url);};
    try{
      const initial=startI1Client(f.game,f.deps);await held;
      f.game.npc80Options.now=()=>V2_CLOCK_EPOCH_MS+10*GAME_DAY_S*1000/24;
      npc=startNpc80({game:f.game,npcs:built.npcs,scene:f.game.scene,world,options:f.game.npc80Options});
      f.game.net.cfg.v2=true;f.mode('online','server-owner');release();
      const current=await initial;await npc.ready;
      assert.equal(current.current(),true);assert.equal(npc.snapshot().status,'ready');assert.ok(npc.snapshot().stats.visible>0);
      assert.ok((await loadV2Story({content:f.game.quest3Content})).tables);
    }finally{release?.();f.close();npc?.dispose();built.npcs.npc80.dispose();}
  });
});

test('V2FIX1 mounted phone reinitializes once on binding change and survives device sign-in',async()=>{
  const {withTestDOM,turn}=await import('../../tools/qa/i1d_test_support.mjs');
  const {mountI1Phone}=await import('../../js/v2/phone/lifecycle.js');
  const {whenV2Ready}=await import('../../js/v2/registry.js');
  await withTestDOM(async({host})=>{
    const f=fixture();f.game.v2.whenV2Ready=whenV2Ready;let mounts=0,cleanups=0;
    await startI1Client(f.game,f.deps);
    const stop=mountI1Phone(host,{game:f.game},{},{app:'fleet',initialize(view){mounts++;view.node(view.content,'p',view.readyClient.binding.kind);return()=>cleanups++;}});
    try{
      await stop.ready;const root=host.children[0];f.mode('online','guest');await turn();
      assert.equal(mounts,1);assert.equal(cleanups,0);assert.equal(host.children[0],root);
      f.game.net.cfg.v2=true;f.mode('online','guest');await whenV2Ready(f.game);
      for(let i=0;i<5;i++)await turn();
      assert.equal(mounts,2);assert.equal(cleanups,1);assert.equal(host.children[0],root);assert.match(host.textContent,/server/);
    }finally{stop();f.close();}
  });
});

test('V2FIX1 a persistent device store and wallet are reused after returning from a server generation',async()=>{
  const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
  const {whenV2Ready}=await import('../../js/v2/registry.js');
  await withTestDOM(async({storage})=>{
    const f=fixture();f.deps.storage=storage;
    try{
      const first=await startI1Client(f.game,f.deps),store=first.solo.store,wallet=first.solo.wallet,balance=wallet.balance();
      f.game.net.cfg.v2=true;f.mode('online','server-owner');await whenV2Ready(f.game);
      f.mode('solo');const device=await whenV2Ready(f.game);
      assert.equal(device.solo.store,store);assert.equal(device.solo.wallet,wallet);assert.equal(wallet.balance(),balance);
      assert.equal(f.registry.solo('wallet').store,store);assert.equal(f.registry.solo('npc').accountId,'device-character');
    }finally{f.close();}
  });
});

test('V2FIX1 missing adapter is settled unavailable without an ErrorChip or retry',async()=>{
  const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
  const {mount}=await import('../../js/phone/jobs4.js');
  await withTestDOM(async({host})=>{
    const game={v2:{getV2Enabled:()=>true,search:'?v2=1',whenV2Ready:async()=>({enabled:true}),solo:()=>null},net:{online:true,economyAccountId:()=> 'guest'}};
    const stop=mount(host,{game,lang:'en',solo:false});try{await stop.ready;
      assert.equal(host.querySelector('.v2k-error-chip'),null);assert.equal(host.querySelector('[data-action="retry"]'),null);
      assert.match(host.textContent,/unavailable|not available/i);
    }finally{stop();}
  });
});
