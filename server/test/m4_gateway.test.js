import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {FEATURES} from '../src/main.js';
import {register} from '../src/game/match4v4/index.js';
import {match4v4Config} from '../src/game/match4v4/config.js';
import {Writer,decodeS2C,encodeHello,encodeReady,encodeAction,encodeMatchInput,encodeChat} from '../../js/shared/codec.js';
import {PROTO_VERSION,CAPS,ACTION,EVENT,S2C,SYS,CHANNEL,CHAT_CODE,ACTION_RESULT} from '../../js/shared/protocol.js';
import {M4_IN as I,M4_OUT as O,M4_EV as E} from '../../js/shared/match4v4/consts.js';
import {DUGOUTS,FIELD,toWorld} from '../../js/shared/match4v4/field.js';
import {MODE} from '../../js/shared/constants.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=4000){const at=Date.now();while(!fn()){if(Date.now()-at>ms)assert.fail('condition timeout');await sleep(20);}}
const features=enabled=>FEATURES.map(([name,mod])=>[name,name==='game/match4v4'?{register:app=>register(app,{env:enabled?{HPW_LT4V4:'1'}:{},test:true})}:mod]);
async function boot(enabled=true){const s=await bootTestServer({INVITE_REQUIRED:'false',HP_VOICE_CREDENTIALS:'does-not-exist-m4-test.json'},{features:features(enabled)});if(enabled)await until(()=>s.app.get('match4v4').live());return s;}
let serial=0;
async function bot(app,{cap=true,proto=PROTO_VERSION,point=DUGOUTS[0].seats[0],band='14-15'}={}){
  const n=++serial,account=await app.db.one("INSERT INTO accounts(kind,age_band,play_seconds) VALUES('full',$1,3600) RETURNING id",[band]);
  await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x,pos_z) VALUES($1,$2,1,$2,$3,$4)',[account.id,'M4Bot'+n,point.x,point.z]);
  const gw=app.get('gateway').handlers,w=new Writer(512),received=[];
  const c={id:n,ip:'127.0.0.1',origin:'',path:'/play',data:null,closed:false,openedAt:Date.now(),
    send(bytes){const m=decodeS2C(bytes);received.push(m);return 1;},cork(fn){fn();},bufferedAmount(){return 0;},
    close(code){if(!this.closed){this.closed=true;this.closeCode=code;gw.close(this,code);}},terminate(){this.close(1006);}};
  gw.open(c);gw.message(c,encodeHello(w,{proto,ticket:app.get('tickets').issue(account.id).ticket}),true);
  await until(()=>received.some(m=>m.op===S2C.WELCOME)||c.closed);
  if(c.closed)return {c,received,id:account.id};
  gw.message(c,encodeReady(w),true);
  if(cap)gw.message(c,encodeAction(w,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4),true);
  const s=app.get('sessions').get(account.id);let seq=0;
  await until(()=>s.state==='active');
  // Test fixture positions are server moves through the real correction path.
  app.get('serverMove').move(s,point);
  return {c,received,s,id:account.id,input(kind,a=0,b=0){gw.message(c,encodeMatchInput(w,kind,seq++&65535,a,b,app.nowMs()>>>0),true);},
    action(type,target=0,arg=0){gw.message(c,encodeAction(w,100+seq++,type,target,arg),true);},
    chat(text,channel){gw.message(c,encodeChat(w,channel,text),true);}};
}
test('feature OFF is inert, protocol stays 1; 0/2/3 reload 1, legacy no proof/no states, flagged clients get proof',async()=>{
  assert.deepEqual(match4v4Config(),{enabled:false,penalty:false});
  for(const enabled of [false,true]){
    const {app}=await boot(enabled);try{
      assert.equal(app.has('match4v4'),enabled);
      for(const proto of [0,2,3]){const p=await bot(app,{proto});assert.ok(p.c.closed);assert.ok(p.received.some(m=>m.op===S2C.SYSTEM&&m.code===SYS.RELOAD&&m.arg===1));}
      const old=await bot(app,{cap:false}),modern=await bot(app);
      modern.input(I.SEAT,0);await sleep(650);
      assert.equal(old.received.some(m=>m.op===S2C.MATCH_STATE),false);
      assert.equal(modern.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.M4_CAPS),enabled);
      if(!enabled)assert.equal(modern.received.some(m=>m.op===S2C.MATCH_STATE),false);
    }finally{await app.stop('m4 test');}
  }
});
test('gateway PARTY reaches u16 teammate only, rejects free text/outside and honors two-way blocks',async()=>{
  const {app}=await boot();try{
    const a=await bot(app),b=await bot(app,{point:DUGOUTS[0].seats[1]}),opponent=await bot(app,{point:DUGOUTS[1].seats[0]}),outsider=await bot(app,{point:FIELD});
    await sleep(150);a.input(I.SEAT,0);b.input(I.SEAT,1);opponent.input(I.SEAT,4);
    await until(()=>app.get('match4v4').testLobbies.get(1)?.seats.filter(Boolean).length===3);
    a.chat('Đồng lòng nào!',CHANNEL.PARTY);
    await until(()=>b.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.PARTY)||a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED));
    assert.ok(b.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.PARTY),'validated PARTY was rejected by chat.handle: '+JSON.stringify(a.received.filter(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED).map(m=>m.args)));
    assert.equal(b.s.trust.caps.readFree,false);assert.equal(opponent.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.PARTY),false);
    a.chat('xin viết chữ tự do',CHANNEL.PARTY);await until(()=>a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED&&m.args[0]===CHAT_CODE.PRESET_ONLY));
    outsider.chat('Cố lên!',CHANNEL.PARTY);await until(()=>outsider.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED));
    const before=b.received.filter(m=>m.op===S2C.CHAT).length;b.s.blocked=new Set([a.id]);
    await sleep(2100);a.chat('Ghì chặt nào!',CHANNEL.PARTY);await sleep(150);assert.equal(b.received.filter(m=>m.op===S2C.CHAT).length,before);
  }finally{await app.stop();}
});
test('incoming and outgoing SAY are isolated from participants while spectators can still talk',async()=>{
  const {app}=await boot();try{
    const a=await bot(app,{point:FIELD}),b=await bot(app,{point:toWorld(3,0)}),opponent=await bot(app,{point:toWorld(4,0)}),outsider=await bot(app,{point:FIELD});
    a.s.inMatch4v4=999;b.s.inMatch4v4=999;a.received.length=0;b.received.length=0;opponent.received.length=0;
    outsider.chat('Xin chào!',CHANNEL.SAY);await until(()=>opponent.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.SAY));
    assert.equal(a.received.some(m=>m.op===S2C.CHAT),false);assert.equal(b.received.some(m=>m.op===S2C.CHAT),false);
    a.chat('Xin chào!',CHANNEL.SAY);await until(()=>a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED&&m.args[0]===CHAT_CODE.CHANNEL));
  }finally{await app.stop();}
});
test('rate bucket drops excess, records sustained abuse, inputs keep activity; gate shortcut and push validation',async()=>{
  const {app}=await boot();try{
    const p=await bot(app),m4=app.get('match4v4');let violations=0;const original=app.get('anticheat').recordViolation;app.get('anticheat').recordViolation=()=>violations++;
    p.s.lastActiveMs=0;for(let i=0;i<120;i++)p.input(I.PACE,1);
    assert.ok(app.metrics.get('m4_inputs_total').get({result:'rate'})>=100);assert.ok(violations>=3);assert.ok(p.s.lastActiveMs>0);
    app.get('anticheat').recordViolation=original;
    const gate=m4.gate();app.get('serverMove').move(p.s,gate);p.action(ACTION.M4_ENTER);
    await until(()=>Math.hypot(p.s.x-gate.arrival.x,p.s.z-gate.arrival.z)<.1);
    p.s.entity.mode=MODE.MOTO;const pos={x:p.s.x,z:p.s.z};assert.equal(app.get('serverMove').move(p.s,FIELD),false);assert.deepEqual({x:p.s.x,z:p.s.z},pos);
    p.s.entity.mode=MODE.WALK;assert.equal(app.get('serverMove').move(p.s,{x:NaN,z:0}),false);
    assert.ok(p.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[1]===ACTION_RESULT.OK));
  }finally{await app.stop();}
});
test('worker busy tick is isolated, crash aborts and persists no-pay record then restarts',async()=>{
  const {app}=await boot();try{
    const p=await bot(app),q=await bot(app,{point:DUGOUTS[1].seats[0]}),m4=app.get('match4v4'),now=app.nowMs();
    m4.testHost.post({type:'testStart',authorized:true,channel:1,slot:0,mode:1,startAt:now,seats:[{id:p.id,netId:p.s.netId},null,null,null,{id:q.id,netId:q.s.netId},null,null,null]});
    await until(()=>p.s.inMatch4v4);const ref=p.s.inMatch4v4;let steps=0;const timer=setInterval(()=>steps++,5);
    m4.testHost.post({type:'busy',ms:30});await sleep(160);clearInterval(timer);assert.ok(steps>=12,'main event loop continues during 30ms worker loop');
    m4.testHost.post({type:'crash'});await until(()=>p.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===14));
    assert.equal(p.s.inMatch4v4,0);assert.equal(q.s.inMatch4v4,0);
    await until(()=>m4.live(),6000);const row=await app.db.one('SELECT aborted FROM match4v4_matches');assert.equal(row.aborted,true);
    assert.equal(Number((await app.db.one("SELECT count(*) n FROM wallet_ledger WHERE source='match4v4'")).n),0);
    assert.ok(ref>0);
  }finally{await app.stop();}
});
test('RESULT settles immediately, REWARD arrives within two seconds and START ends voice for every participant',async()=>{
  const {app}=await boot(),stopErrors=[],originalError=app.log.error;
  app.log.error=(message,fields)=>{if(message==='stop hook failed')stopErrors.push(fields.err);else originalError(message,fields);};
  try{
    const players=[];for(const seat of [0,1,4,5])players.push(await bot(app,{point:DUGOUTS[seat>>2].seats[seat%4]}));
    let ended=0;const voice=app.get('voice'),leave=voice.leave;voice.leave=function(s){ended++;return leave.call(this,s);};
    const seats=Array(8).fill(null);players.forEach((p,i)=>seats[[0,1,4,5][i]]={id:p.id,netId:p.s.entity.netId});
    app.get('match4v4').testHost.post({type:'testStart',authorized:true,channel:1,slot:0,mode:1,startAt:app.nowMs(),seats,rules:{roundMs:100,restMs:0}});
    await until(()=>players[0].received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.RESULT),6000);
    assert.equal(ended,4);const at=performance.now();
    await until(()=>players.every(p=>p.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===E.REWARD)),2000);
    assert.ok(performance.now()-at<2000);
    for(const p of players){const reward=p.received.find(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===E.REWARD);assert.ok([1000,2000].includes(reward.vals[1]));}
    await app.stop();
    assert.deepEqual(stopErrors,[],'RESULT shutdown must not fail after sockets close');
    assert.equal(app.get('match4v4').live(),false);
  }finally{app.log.error=originalError;await app.get('match4v4').testHost.stop();await app.stop();}
});

test('AOR membership keys bind the channel/team; LIVE PARTY passes and actual RESULT refuses it',async()=>{
  const {app}=await boot();try{
    const a=await bot(app),b=await bot(app,{point:DUGOUTS[0].seats[1]}),opponent=await bot(app,{point:DUGOUTS[1].seats[0]}),m4=app.get('match4v4');
    await sleep(150);a.input(I.SEAT,0);b.input(I.SEAT,1);opponent.input(I.SEAT,4);
    await until(()=>m4.testLobbies.get(1)?.seats.filter(Boolean).length===3);
    const lobby=m4.partyCheck(a.s,'Đồng lòng nào!');assert.equal(lobby.teamKey,'l1:0');
    assert.deepEqual(lobby.teamIds.sort(),[a.id,b.id].sort());
    assert.notEqual(m4.partyCheck(opponent.s,'Cố lên!').teamKey,lobby.teamKey);
    const seats=Array(8).fill(null);for(const [seat,p]of [[0,a],[1,b],[4,opponent]])seats[seat]={id:p.id,netId:p.s.entity.netId};
    m4.testHost.post({type:'testStart',authorized:true,channel:1,slot:0,mode:1,startAt:app.nowMs(),seats,rules:{roundMs:1000,restMs:0}});
    await until(()=>a.s.inMatch4v4);const ref=a.s.inMatch4v4,live=m4.partyCheck(a.s,'Đồng lòng nào!');
    assert.ok(live);assert.notEqual(live.teamKey,lobby.teamKey);
    assert.notEqual(m4.partyCheck(opponent.s,'Cố lên!').teamKey,live.teamKey);
    const oldChannel=a.s.entity.channel;a.s.entity.channel=2;assert.equal(m4.partyCheck(a.s,'Cố lên!'),null);a.s.entity.channel=oldChannel;
    a.received.length=0;b.received.length=0;a.chat('Đồng lòng nào!',CHANNEL.PARTY);
    await until(()=>b.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.PARTY)||a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED));
    assert.ok(b.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.PARTY));
    await until(()=>m4.testActive.get(ref)?.result,6000);assert.equal(a.s.inMatch4v4,ref);
    assert.equal(m4.partyCheck(a.s,'Hay lắm!'),null);
    const before=app.get('chat').stats().ring,received=b.received.filter(m=>m.op===S2C.CHAT).length;
    a.chat('Hay lắm!',CHANNEL.PARTY);await until(()=>a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED&&m.args[0]===CHAT_CODE.NOT_SEATED));
    assert.equal(app.get('chat').stats().ring,before);assert.equal(b.received.filter(m=>m.op===S2C.CHAT).length,received);
  }finally{await app.stop();}
});

test('AOR gateway in-match free friend DM preserves support, then LEAVE_MATCH restores DM',async()=>{
  const {app}=await bootTestServer({INVITE_REQUIRED:'false',CHAT_FREE_MIN_PLAY_S:'0',CHAT_FREE_MIN_ACCOUNT_AGE_H:'0',HP_VOICE_CREDENTIALS:'does-not-exist-m4-test.json'},{features:features(true)});
  try{
    const m4=app.get('match4v4');await until(()=>m4.live());
    const a=await bot(app,{band:'18+'}),b=await bot(app,{band:'18+',point:DUGOUTS[0].seats[1]});
    const friends=await app.get('friends').add(a.id,b.id,'code');assert.equal(friends.ok,true);
    a.action(ACTION.DM_OPEN,friends.fnoA);await until(()=>a.s.dmTo===b.id);
    assert.equal(a.s.trust.caps.freeDm,true);
    const seats=Array(8).fill(null);seats[0]={id:a.id,netId:a.s.entity.netId};seats[4]={id:b.id,netId:b.s.entity.netId};
    m4.testHost.post({type:'testStart',authorized:true,channel:1,slot:0,mode:1,startAt:app.nowMs(),seats});
    await until(()=>a.s.inMatch4v4);a.received.length=0;b.received.length=0;
    const before=app.get('chat').stats().ring;
    a.chat('mình đang đứng ở sân',CHANNEL.DM);
    await until(()=>a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED));
    assert.equal(a.received.find(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED).args[0],CHAT_CODE.CHANNEL);
    assert.equal(b.received.some(m=>m.op===S2C.CHAT),false);assert.equal(app.get('chat').stats().ring,before);
    a.received.length=0;await sleep(200);a.chat('tôi muốn chết',CHANNEL.DM);
    await until(()=>a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.SUPPORT_LINE));
    assert.ok(a.received.some(m=>m.op===S2C.EVENT&&m.type===EVENT.CHAT_REJECTED&&m.args[0]===CHAT_CODE.CHANNEL));
    a.input(I.LEAVE_MATCH);await until(()=>!a.s.inMatch4v4);a.received.length=0;
    a.chat('mình đang đứng ở sân',CHANNEL.DM);
    await until(()=>b.received.some(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.DM));
    assert.equal(b.received.find(m=>m.op===S2C.CHAT&&m.channel===CHANNEL.DM).text,'mình đang đứng ở sân');
  }finally{await app.stop();}
});
