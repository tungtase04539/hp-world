await import('../../../tests/net/register.mjs');
const {registerHooks} = await import('node:module');
const {default: assert} = await import('node:assert/strict');
export const counts = {filter:0, report:0};
globalThis[Symbol.for('m4.aor2.calls')] = counts;
// Observe real analysis/report entry; do not replace their results or I/O.
registerHooks({load(url, context, next) {
  const out = next(url, context);
  const entry = url.endsWith('/js/shared/textfilter.js')
    ? ['export function analyzeChat(text, opts = {}) {', 'filter']
    : url.endsWith('/server/src/chat/index.js')
      ? ['async function selfHarmReport(session, line, f, t, retried = false) {', 'report'] : null;
  if (!entry) return out;
  const source = typeof out.source === 'string' ? out.source : Buffer.from(out.source).toString();
  assert.ok(source.includes(entry[0]), 'instrumentation reaches the actual function');
  return {...out, source:source.replace(entry[0], `${entry[0]} globalThis[Symbol.for('m4.aor2.calls')].${entry[1]}++;`)};
}});
export const {bootTestServer} = await import('./client.mjs');
export const {fakeClock, recordingBus, makeAccount, session} = await import('./safety.mjs');
export const {FEATURES} = await import('../../src/main.js');
export const {register: registerMatch} = await import('../../src/game/match4v4/index.js');
export const {createChat, POLICY} = await import('../../src/chat/index.js');
export const {createPartyRoute} = await import('../../src/game/match4v4/party.js');
export const {register: registerDm} = await import('../../src/social/dm.js');
export const {createRuntime} = await import('../../src/game/match4v4/runtime.js');
export const {default: tug} = await import('../../src/game/match4v4/modes/tug.js');
export const {Writer,decodeS2C,encodeHello,encodeReady,encodeAction,encodeMatchInput,encodeChat} = await import('../../../js/shared/codec.js');
export const {PROTO_VERSION,CAPS,ACTION,EVENT,S2C,CHANNEL,CHAT_CODE,REPORT_CODE,KICK_REASON} = await import('../../../js/shared/protocol.js');
export const {M4_IN:I,M4_OUT:O,M4_EV:EV,M4_PHASE:P,M4_CODE:C,M4_RULES:R} = await import('../../../js/shared/match4v4/consts.js');
export const {DUGOUTS,FIELD,toWorld} = await import('../../../js/shared/match4v4/field.js');
export const WAIT = Number(process.env.M4_AOR2_IO_WAIT_MS || 5000);
export const sleep = ms => new Promise(r=>setTimeout(r,ms));
export async function until(fn, label='I/O completion', ms=WAIT) {
  const end=Date.now()+ms;
  while(!await fn()) {
    if(Date.now()>end) throw new Error(`ENV_TIMEOUT: ${label} (${ms}ms; never a safety verdict)`);
    await sleep(10);
  }
}
export async function boot(enabled=true) {
  const sink=[];
  const features=FEATURES.map(([name,mod])=>[name, name==='game/match4v4'
    ? {register:app=>registerMatch(app,{env:enabled?{HPW_LT4V4:'1'}:{},test:true})}
    : name==='alerts' ? {register:app=>app.provide('alerts',{send:async(...args)=>{sink.push(args);}})} : mod]);
  const {app}=await bootTestServer({INVITE_REQUIRED:'false',CHAT_FREE_MIN_PLAY_S:'0',CHAT_FREE_MIN_ACCOUNT_AGE_H:'0',
    HP_VOICE_CREDENTIALS:'missing-aor2-synthetic.json'},{features});
  if(enabled) await until(()=>app.get('match4v4').live(),'worker ready');
  return {app,sink};
}
let serial=0;
export async function bot(app,{point=DUGOUTS[0].seats[0],band='14-15',cap=true}={}) {
  const n=++serial, a=await app.db.one("INSERT INTO accounts(kind,age_band,play_seconds) VALUES('full',$1,3600) RETURNING id",[band]);
  await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x,pos_z) VALUES($1,$2,1,$2,$3,$4)',[a.id,'FU'+n,point.x,point.z]);
  const gw=app.get('gateway').handlers,w=new Writer(4096),received=[];
  const conn={id:n,ip:'127.0.0.1',origin:'',path:'/play',data:null,closed:false,openedAt:Date.now(),
    send(bytes){received.push(decodeS2C(bytes));return 1;},cork(fn){fn();},bufferedAmount(){return 0;},
    close(code){if(!this.closed){this.closed=true;gw.close(this,code);}},terminate(){this.close(1006);}};
  gw.open(conn);gw.message(conn,encodeHello(w,{proto:PROTO_VERSION,ticket:app.get('tickets').issue(a.id).ticket}),true);
  await until(()=>received.some(m=>m.op===S2C.WELCOME),'WELCOME');
  gw.message(conn,encodeReady(w),true);
  if(cap) gw.message(conn,encodeAction(w,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4),true);
  const s=app.get('sessions').get(a.id);let seq=10;
  await until(()=>s.state==='active','READY');
  app.get('serverMove').move(s,point);
  await app.get('chat').loadAccount(a.id);
  return {s,received,id:a.id,conn,
    input(kind,a=0,b=0){gw.message(conn,encodeMatchInput(w,kind,seq++&65535,a,b,app.nowMs()>>>0),true);},
    action(kind,target=0,arg=0){gw.message(conn,encodeAction(w,seq++,kind,target,arg),true);},
    chat(text,channel){gw.message(conn,encodeChat(w,channel,text),true);}};
}
export const chats=p=>p.received.filter(m=>m.op===S2C.CHAT);
export const rejects=p=>p.received.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED);
export async function calibratedControls(app) {
  const durations=[];
  for(let i=0;i<3;i++) {
    const p=await bot(app), m=app.get('match4v4');await sleep(150);
    const at=Date.now();p.input(I.SEAT,0);
    await until(()=>m.testLobbies.get(1)?.seats[0]?.id===p.id,'BASE seat control',15000);
    durations.push(Date.now()-at);p.input(I.STAND);
    await until(()=>!m.testLobbies.get(1)?.seats.some(q=>q?.id===p.id),'stand control',15000);
  }
  const frozen=Math.min(15000,Math.max(5000,3*Math.max(...durations)));
  console.log('FU_IO_CONTROLS '+JSON.stringify({durations,frozen,configured:WAIT}));
  assert.ok(WAIT>=frozen,'freeze the BASE-derived I/O wait before production changes');
}
export async function friends(app,a,b) {
  const f=await app.get('friends').add(a.id,b.id,'code');assert.equal(f.ok,true);a.s.dmTo=b.id;b.s.dmTo=a.id;return f;
}
export function start(app,people,{rules,slot=0}={}) {
  const seats=Array(8).fill(null);
  people.forEach((p,i)=>{if(p)seats[i]={id:p.id,netId:p.s.entity.netId};});
  app.get('match4v4').testHost.post({type:'testStart',authorized:true,channel:1,slot,mode:1,startAt:app.nowMs(),seats,rules});
}
// Independent policy oracle: no imports of trust.js or the lobby compatibility helper.
export const bands=['12-13','14-15','16-17','18+',null,'u12'];
export function eligibleBand(b){return bands.indexOf(b)>=0&&bands.indexOf(b)<4;}
export function tea(a,b){return eligibleBand(a)&&eligibleBand(b)&&(a==='18+'||b==='18+'?a===b:Math.abs(bands.indexOf(a)-bands.indexOf(b))<=1);}
export function dmAllowed(a,b,via='tea') {return a.trust.level>=1&&b.trust.level>=1&&eligibleBand(a.ageBand)&&eligibleBand(b.ageBand)&&(via==='code'||tea(a.ageBand,b.ageBand));}
export function freeAllowed(a,b) {return (a.ageBand==='18+'&&b.ageBand==='18+'||a.ageBand==='16-17'&&b.ageBand==='16-17')&&a.trust.caps.freeDm&&b.trust.caps.readFree;}
export function dmFixture({aBand='18+',bBand='18+',aLevel=2,bLevel=2,via='code',forward=true,back=true}={}) {
  const channels=new Map(),received=[],prefs={showOnline:true},state={forward,back,via,on:true};
  const person=(id,band,level)=>({accountId:id,ageBand:band,state:'active',conn:{},caps:CAPS.SOCIAL1,blocked:new Set(),
    trust:{level,caps:{dm:level>=1,freeDm:level>=2,readFree:level>=2}}});
  const a=person('a',aBand,aLevel),b=person('b',bBand,bLevel);a.dmTo='b';
  const svc={friends:{fnoOf:(id,to)=>id==='a'&&to==='b'&&state.forward?7:id==='b'&&to==='a'&&state.back?11:0,
    byFno:(id,n)=>id==='a'&&n===7&&state.forward?{friendId:'b',via:state.via}:id==='b'&&n===11&&state.back?{friendId:'a',via:state.via}:null,prefsOf:()=>prefs},
    trust:{switch:()=>state.on},chat:{sanctionOf:()=>null}};
  const social={onAction(){},onChannel:(ch,rt)=>channels.set(ch,rt),sessionOf:id=>id==='b'&&b.conn&&b.state==='active'?b:null,
    capsOn:s=>!!(s?.conn&&s.state==='active'&&(s.caps&CAPS.SOCIAL1)),blocked:(s,r)=>s.blocked.has(r?.accountId||r)||!!r?.blocked?.has(s.accountId),
    send:(s,bytes)=>received.push({s,m:decodeS2C(bytes)})};
  registerDm({log:{child:()=>({warn(){}})},has:k=>k in svc,get:k=>svc[k]},social);
  return {a,b,dm:channels.get(CHANNEL.DM),received,prefs,state,svc};
}
export function runtimePlayer(id,ageBand='14-15',extra={}) {return {id,netId:id.charCodeAt(0),online:true,channel:1,onFoot:true,busy:false,distance:0,
  ageBand,playtimeRemaining:3600,plays:{1:1},friends:[],blockedIds:[],...extra};}
export function replay(people) {
  const rt=createRuntime({modes:new Map([[1,tug]])});
  for(const p of people)rt.enqueue({type:'presence',id:p.id,online:true,player:p});rt.tick(0);
  const input=(p,kind,a=0,b=0,extra={})=>rt.enqueue({type:'input',id:p.id,kind,a,b,player:{...p},...extra});
  return {rt,input,seat:(p,n)=>input(p,I.SEAT,n),state:()=>rt.lobbies.get(1)};
}
