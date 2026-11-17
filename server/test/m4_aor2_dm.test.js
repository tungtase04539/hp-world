const h=await import('./helpers/m4_aor2.mjs');
const {test,before,after}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {dmFixture,bands,dmAllowed,freeAllowed,boot,bot,friends,start,I,CHANNEL,CHAT_CODE,S2C,EVENT,chats,rejects}=h;
const PRESET='Xin chào!',FREE='Mình đang đứng ở sân';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn)=>{const at=Date.now();while(!await fn()){if(Date.now()-at>5000)throw Error('ENV I/O timeout');await sleep(20);}};
let app;
before(async()=>{({app}=await boot());});after(async()=>{await app?.stop();});
test('FU2 real dm.register lobby delivers two frames with correct fno/ref',()=>{
  const f=dmFixture(),rt=f.dm.route(f.a,{isPreset:false});assert.equal(rt.ok,true);
  assert.equal(f.dm.deliver(f.a,rt,{text:FREE,ref:321}),2);
  assert.deepEqual(f.received.map(x=>[x.s.accountId,x.m.channel,x.m.from,x.m.msgRef]),[['a',5,7,321],['b',3,11,321]]);
});
for(const phase of ['LIVE','PAUSED','RESULT'])for(const side of ['sender','recipient','both'])for(const text of [PRESET,FREE]){
  test(`FU2 match recipient cannot receive DM or stale self-copy: ${phase}/${side}/${text===PRESET?'preset':'free'}`,()=>{
    const f=dmFixture(),rt=f.dm.route(f.a,{isPreset:text===PRESET});assert.equal(rt.ok,true);
    if(side!=='recipient')f.a.inMatch4v4=81;if(side!=='sender')f.b.inMatch4v4=81;
    assert.equal(f.dm.deliver(f.a,rt,{text,ref:91}),0,'both copies must revalidate match isolation');
    assert.equal(f.received.length,0,'no deferred delivery or stale sender activity');
  });
}
for(const aBand of bands)for(const bBand of bands)for(const via of ['tea','code']){
  test(`FU2 delivery revalidates age trust friendship and blocks: ${aBand}/${bBand}/${via}`,async(t)=>{
    for(const aLevel of [0,1,2])for(const bLevel of [0,1,2])for(const text of [PRESET,FREE]){
      await t.test(`${aLevel}/${bLevel}/${text===PRESET?'preset':'free'}`,()=>{
        const f=dmFixture(),rt=f.dm.route(f.a,{isPreset:text===PRESET});assert.equal(rt.ok,true,'eligible pre-race control');
        f.a.ageBand=aBand;f.b.ageBand=bBand;f.a.trust.level=aLevel;f.b.trust.level=bLevel;f.state.via=via;
        f.a.trust.caps.dm=aLevel>=1;f.b.trust.caps.dm=bLevel>=1;
        f.a.trust.caps.freeDm=aLevel===2;f.b.trust.caps.readFree=bLevel===2;
        const allowed=dmAllowed(f.a,f.b,via)&&(text===PRESET||freeAllowed(f.a,f.b));
        assert.equal(f.dm.deliver(f.a,rt,{text,ref:901}),allowed?2:0,'independent 12+ age/trust/via oracle at delivery');
        assert.equal(f.received.length,allowed?2:0);
        const fresh=f.dm.route(f.a,{isPreset:text===PRESET});
        if(!dmAllowed(f.a,f.b,via))assert.equal(fresh.ok,false,'fresh route applies both trust levels and age/via policy');
      });
    }
  });
}
const changes={
  'unfriend sender':f=>{f.state.forward=false;},'one-way friendship':f=>{f.state.back=false;},
  'sender block':f=>f.a.blocked.add('b'),'recipient block':f=>f.b.blocked.add('a'),
  'hidden online':f=>{f.prefs.showOnline=false;},'recipient offline':f=>{f.b.conn=null;},
  'sender offline':f=>{f.a.conn=null;},'recipient CAPS lost':f=>{f.b.caps=0;},'sender CAPS lost':f=>{f.a.caps=0;},
  'recipient limbo':f=>{f.b.state='limbo';},'sender limbo':f=>{f.a.state='limbo';},
  'switch off':f=>{f.state.on=false;},'sender free grant lost':f=>{f.a.trust.caps.freeDm=false;},
  'recipient read grant lost':f=>{f.b.trust.caps.readFree=false;},
};
for(const [name,change]of Object.entries(changes))test(`FU2 route/deliver race ${name} sends neither copy`,()=>{
  const f=dmFixture(),rt=f.dm.route(f.a,{isPreset:false});assert.equal(rt.ok,true);change(f);
  assert.equal(f.dm.deliver(f.a,rt,{text:FREE,ref:2}),0);assert.equal(f.received.length,0);
});
for(const back of [false,true])test(`FU2 missing/one-way friends stays closed (${back})`,()=>{
  const f=dmFixture({forward:back,back:false});assert.equal(f.dm.route(f.a,{isPreset:true}).ok,false);
  assert.equal(f.dm.deliver(f.a,{to:'b'},{text:PRESET,ref:3}),0);
});
test('FU2 real gateway recipient match refusal records nothing; actual LEAVE_MATCH/CLOSED restores DM',async()=>{
  const a=await bot(app,{band:'18+'}),b=await bot(app,{band:'18+'}),f=await friends(app,a,b),m4=app.get('match4v4');
  start(app,[b],{rules:{roundMs:100,restMs:0}});await until(()=>b.s.inMatch4v4);
  for(const text of [PRESET,FREE]){
    a.received.length=0;b.received.length=0;const ring=app.get('chat').stats().ring;
    a.chat(text,3);await until(()=>rejects(a).length||chats(b).length);
    assert.equal(chats(a).length+chats(b).length,0,'wire: neither copy to match recipient');
    assert.equal(rejects(a).at(-1)?.args[0],CHAT_CODE.CHANNEL);
    assert.equal(app.get('chat').stats().ring,ring,'pre-route match refusal creates no evidence');
  }
  b.input(I.LEAVE_MATCH);await until(()=>!b.s.inMatch4v4);await sleep(100);
  a.received.length=0;b.received.length=0;a.chat(PRESET,3);await until(()=>chats(b).length===1);
  assert.deepEqual([chats(a)[0].channel,chats(b)[0].channel],[5,3]);
  assert.deepEqual([chats(a)[0].from,chats(b)[0].from],[f.fnoA,f.fnoB]);assert.equal(chats(a)[0].msgRef,chats(b)[0].msgRef);
  // A real CLOSED worker batch must also clear isolation.
  const c=await bot(app,{band:'18+'});await friends(app,a,c);start(app,[c],{slot:1,rules:{roundMs:100,restMs:0}});
  await until(()=>c.s.inMatch4v4);const ref=c.s.inMatch4v4;
  await until(()=>m4.testActive.get(ref)?.result);
  const active=m4.testActive.get(ref);assert.ok(active);assert.equal(c.s.inMatch4v4,ref,'RESULT remains isolated');
  await sleep(30000);await until(()=>!c.s.inMatch4v4);
  a.received.length=0;c.received.length=0;a.chat('Cảm ơn bạn!',3);await until(()=>chats(c).length===1);
  assert.deepEqual([chats(a)[0].channel,chats(c)[0].channel],[5,3]);
});
test('FU2 gateway route/await/deliver revalidates a match entry during chat.handle',async()=>{
  const a=await bot(app,{band:'18+'}),b=await bot(app,{band:'18+'});await friends(app,a,b);
  const chat=app.get('chat'),original=chat.handle;let entered=false;
  chat.handle=async(...args)=>{const r=await original.apply(chat,args);if(args[0]===a.s){b.s.inMatch4v4=600;entered=true;}return r;};
  try{
    a.received.length=0;b.received.length=0;a.chat(PRESET,3);await until(()=>entered);await sleep(30);
    assert.equal(chats(a).length+chats(b).length,0,'real await boundary leaks neither DM nor DM_SELF');
  }finally{chat.handle=original;b.s.inMatch4v4=0;}
});
test('FU2 RESULT/CLOSED and actual leave flag replay retain isolation until clear',()=>{
  const r=h.createRuntime({modes:new Map([[1,h.tug]])}),player={id:'a',netId:1,channel:1,online:true,ageBand:'18+'};
  r.enqueue({type:'presence',id:'a',online:true,player});r.enqueue({type:'testStart',authorized:true,mode:1,channel:1,slot:0,startAt:0,seats:[player,null,null,null,null,null,null,null],rules:{roundMs:100,restMs:0}});
  let b=r.tick(0);assert.ok(b.flags.some(x=>x.id==='a'&&x.ref>0));
  for(let t=100;t<=5000;t+=100)b=r.tick(t);
  assert.equal([...r.matches.values()][0].phase,5);
  assert.equal(b.flags.some(x=>x.ref===0),false);
  const m=[...r.matches.values()][0];b=r.tick(m.resultAt+30000);assert.ok(b.closed.includes(m.ref));assert.ok(b.flags.some(x=>x.id==='a'&&x.ref===0));
});
