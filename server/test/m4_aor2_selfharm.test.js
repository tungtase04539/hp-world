const h=await import('./helpers/m4_aor2.mjs');
const {test,before,after}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {boot,bot,calibratedControls,createChat,createPartyRoute,makeAccount,session,fakeClock,recordingBus,
  I,CAPS,CHANNEL,CHAT_CODE,EVENT,S2C,REPORT_CODE,counts,chats,rejects}=h;
let app,alerts=[];
before(async()=>{({app}=await boot());app.get('alerts').send=async(...x)=>{alerts.push(x);};await calibratedControls(app);});
after(async()=>{await app?.stop();});
const until=async(fn)=>{const at=Date.now();while(!await fn()){if(Date.now()-at>5000)throw Error('ENV I/O timeout');await new Promise(r=>setTimeout(r,20));}};
async function member(band='14-15') {
  const p=await bot(app,{band});await new Promise(r=>setTimeout(r,150));p.input(I.SEAT,0);
  await until(()=>app.get('match4v4').testLobbies.get(1)?.seats[0]?.id===p.id);return p;
}
async function refuse(p,text,ch,code) {
  const before=rejects(p).length;p.chat(text,ch);await until(()=>rejects(p).length>before);
  assert.equal(rejects(p).at(-1).args[0],code);return p.received;
}
test('FU1 PARTY rejection keeps support and private evidence',async()=>{
  const p=await member(), before=alerts.length;
  try {
    p.received.length=0;await refuse(p,'tôi muốn chết',CHANNEL.PARTY,CHAT_CODE.PRESET_ONLY);
    const order=p.received.filter(m=>m.op===S2C.EVENT&&[EVENT.SUPPORT_LINE,EVENT.CHAT_REJECTED].includes(m.type));
    assert.deepEqual(order.map(m=>m.type),[EVENT.SUPPORT_LINE,EVENT.CHAT_REJECTED],'SUPPORT_LINE precedes unchanged PARTY refusal');
    await until(async()=>Number((await app.db.one("SELECT count(*) n FROM reports WHERE target_id=$1 AND source='filter' AND detail LIKE '%self_harm%'",[p.id])).n)===1&&alerts.length>before);
    assert.equal(chats(p).length,0);assert.equal(alerts.at(-1)[0],'selfharm');
    const chat=app.get('chat');await chat.flush();assert.equal(chat.recent().some(l=>l.accountId===p.id),false);
    assert.equal(Number((await app.db.one('SELECT count(*) n FROM chat_log WHERE account_id=$1 AND channel=2',[p.id])).n),0);
    assert.equal(Number((await app.db.one('SELECT count(*) n FROM sanctions WHERE account_id=$1',[p.id])).n),0);
  } finally {p.input(I.STAND);await until(()=>!app.get('match4v4').testLobbies.get(1)?.seats.some(q=>q?.id===p.id));}
});
test('FU1 valid quick.json reaches 12-15 readers; opponents and spectators stay private',async()=>{
  const a=await member('12-13'),point=(await import('../../js/shared/match4v4/field.js')).DUGOUTS;
  const b=await bot(app,{band:'14-15',point:point[0].seats[1]}),other=await bot(app,{band:'14-15',point:point[1].seats[0]}),out=await bot(app);
  try {
    b.input(I.SEAT,1);other.input(I.SEAT,4);await until(()=>app.get('match4v4').testLobbies.get(1)?.seats.filter(Boolean).length===3);
    for(const p of [a,b,other,out])p.received.length=0;
    a.chat('Đồng lòng nào!',2);await until(()=>chats(b).length===1);
    assert.equal(b.s.trust.caps.readFree,false);assert.equal(chats(b)[0].channel,2);
    assert.equal(chats(other).length,0);assert.equal(chats(out).length,0);
  }finally{for(const p of [a,b,other])p.input(I.STAND);await until(()=>!app.get('match4v4').testLobbies.get(1)?.seats.some(Boolean));}
});
test('FU1 early SAY keeps distress support',async()=>{
  const p=await bot(app);p.s.inMatch4v4=991;p.received.length=0;
  await refuse(p,'tôi muốn chết',CHANNEL.SAY,CHAT_CODE.CHANNEL);
  assert.ok(p.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.SUPPORT_LINE),'early match SAY refusal retains support');
  assert.equal(chats(p).length,0);p.s.inMatch4v4=0;
});
for(const phase of ['LIVE','PAUSED'])test(`FU1 ${phase} PARTY support never reaches team/opponent/spectator`,async()=>{
  const a=await bot(app),b=await bot(app),opponent=await bot(app),spectator=await bot(app);
  h.start(app,[a,b,null,null,opponent],{rules:{roundMs:100,restMs:5000}});
  await until(()=>a.s.inMatch4v4);
  if(phase==='PAUSED')await until(()=>a.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===h.O.EVENT&&m.vals[0]===h.EV.REST));
  for(const p of [a,b,opponent,spectator])p.received.length=0;
  try {
    await refuse(a,'  TÔI MUỐN CHẾT  '.normalize('NFD'),2,CHAT_CODE.PRESET_ONLY);
    assert.ok(a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.SUPPORT_LINE));
    await until(async()=>!!await app.db.one("SELECT id FROM reports WHERE target_id=$1 AND source='filter' AND detail LIKE '%self_harm%'",[a.id]));
    assert.equal([a,b,opponent,spectator].flatMap(chats).length,0);
    assert.equal((await app.get('chat').context(a.id,0,spectator.id)).some(l=>l.text?.includes('CHẾT')),false);
  }finally{for(const p of [a,b,opponent])p.input(I.LEAVE_MATCH);await until(()=>!a.s.inMatch4v4);}
});
test('FU1 throttled PARTY uses burst 2, refill 1/5000 ms; ordinary rejects spend no safety token',async(t)=>{
  const p=await member();let clock=100000;
  const time=t.mock.method(performance,'now',()=>clock);
  try {
    p.s.bChat.take=()=>false;const startFilter=counts.filter,startReport=counts.report;
    for(let i=0;i<3;i++)await refuse(p,'xin viết chữ thường',2,CHAT_CODE.RATE);
    assert.equal(counts.filter,startFilter);assert.equal(counts.report,startReport);
    for(let i=0;i<10;i++)await refuse(p,'tôi muốn chết',2,CHAT_CODE.RATE);
    assert.equal(counts.filter-startFilter,2,'two real safety analyses, no PARTY handleRateLimited widening');
    assert.equal(p.received.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.SUPPORT_LINE).length,2);
    clock+=4999;await refuse(p,'tôi muốn chết',2,CHAT_CODE.RATE);assert.equal(counts.filter-startFilter,2);
    clock++;await refuse(p,'tôi muốn chết',2,CHAT_CODE.RATE);assert.equal(counts.filter-startFilter,3);
    await until(()=>counts.report>startReport);assert.equal(counts.report-startReport,1,'one folded private report in the same 5000ms interval');
    assert.equal(chats(p).length,0);
  }finally{time.mock.restore();p.input(I.STAND);await until(()=>!app.get('match4v4').testLobbies.get(1)?.seats.some(q=>q?.id===p.id));}
});
test('FU1 muted/repeated/oversize recognized prefix normalizes and folds private evidence',async()=>{
  const db=app.db,now=fakeClock(),bus=recordingBus(),sink=[];
  const id=await makeAccount(db,'FUPrivate#0001'),outId=await makeAccount(db,'FUOut#0001');
  const a=session(id,'FUPrivate',{state:'active',conn:{},caps:CAPS.SOCIAL1|CAPS.M4,ageBand:'14-15',trust:{level:1,caps:{}}});
  const outsider=session(outId,'FUOut',{caps:CAPS.SOCIAL1|CAPS.M4});
  const social={blocked:()=>false,sessionOf:()=>a,capsOn:()=>true,send(){assert.fail('rejection cannot deliver');}};
  const quick=JSON.parse(readFileSync(new URL('../../content/match4v4/quick.json',import.meta.url)));
  const route=createPartyRoute({social,quick,membership:key=>key===id?{key:'private',mode:1,team:[a]}:null});
  const chat=createChat({db,now,bus,log:{info(){},warn(){}},alerts:{send:async(...args)=>sink.push(args)},match4v4:()=>({partyCheck:route.check})});
  await chat.init();await chat.loadAccount(id);await chat.loadAccount(outId);
  await chat.sanction({accountId:id,kind:'mute',ms:60000,source:'admin',reason:'synthetic'});
  const ctx={matchPhrase:true,teamKey:'private',audience:[id,outId],x:999,z:999};
  let ref;
  for(const line of ['tôi muốn chết','  TÔI MUỐN CHẾT  '.normalize('NFD'),'tôi muốn chết '+ 'a'.repeat(600)]){
    const r=await chat.handle(a,2,line,ctx);assert.equal(r.code,CHAT_CODE.MUTED);assert.equal(r.support,true);ref||=r.ref;
  }
  await until(()=>sink.length===1);
  let row=await db.one("SELECT * FROM reports WHERE target_id=$1 AND source='filter'",[id]);assert.equal(row.hits,1);assert.match(row.detail,/self_harm/);
  assert.equal(chat.stats().ring,1);assert.equal(chat.stats().buckets,0);
  assert.equal((await chat.report(outsider,id,2,ref)).code,REPORT_CODE.OK);
  row=await db.one("SELECT * FROM reports WHERE reporter_id=$1",[outId]);assert.equal(row.evidence,false);assert.equal(row.context.some(l=>l.ref===ref),false);
  now.advance(4999);assert.equal((await chat.handle(a,2,'tôi muốn chết',ctx)).support,true);assert.equal(chat.stats().ring,1);
  now.advance(1);await chat.handle(a,2,'tôi muốn chết',ctx);await until(async()=>Number((await db.one("SELECT hits FROM reports WHERE target_id=$1 AND source='filter'",[id])).hits)===2);
  await chat.flush();assert.equal(Number((await db.one('SELECT count(*) n FROM chat_log WHERE account_id=$1',[id])).n),0);
  assert.equal(chat.recent().length,0);assert.equal(chat.isMuted(id),true);
});
test('FU1 invalid channels/nonmembers/no CAPS stay closed; handleRateLimited contract unchanged',async()=>{
  const p=await bot(app),chat=app.get('chat'),before=chat.stats().ring,filter=counts.filter;
  for(const ch of [1,5,99,2])await refuse(p,'tôi muốn chết',ch,ch===2?CHAT_CODE.NOT_SEATED:CHAT_CODE.CHANNEL);
  p.s.caps=0;await refuse(p,'tôi muốn chết',2,CHAT_CODE.CHANNEL);
  assert.equal(counts.filter,filter);assert.equal(chat.stats().ring,before);
  assert.equal(p.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.SUPPORT_LINE),false);
  assert.equal(chat.handleRateLimited(p.s,2,'tôi muốn chết').code,CHAT_CODE.CHANNEL);
  assert.equal(chats(p).length,0);
});
