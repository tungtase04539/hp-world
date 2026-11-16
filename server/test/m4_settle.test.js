import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {createSettlement} from '../src/game/match4v4/settle.js';
import {registerHistory} from '../src/game/match4v4/http.js';
import {eraseAccount} from '../src/admin/erase.js';
import {voicePolicy,createVoice} from '../src/game/voice.js';
const baseTime=Date.parse('2026-11-17T10:00:00+07:00');
async function fixture(){
  const s=await bootTestServer({INVITE_REQUIRED:'false',HP_VOICE_CREDENTIALS:'does-not-exist-m4-test.json'}),ids=[];
  for(let i=0;i<8;i++)ids.push((await s.app.db.one("INSERT INTO accounts(kind,age_band) VALUES('full','18+') RETURNING id")).id);
  let now=baseTime;const store=createSettlement({db:s.app.db,economy:s.app.get('economy'),now:()=>now});
  const match=(options={})=>({id:randomUUID(),channel:1,slot:0,mode:1,startedAt:now-60000,endedAt:now,winner:0,score:[2,1],aborted:false,
    players:ids.map((id,seat)=>({seat,accountId:id,team:Math.floor(seat/4),npc:false,outcome:seat<4?'win':'loss',leftEarly:false,flagged:null,net:{lagMedian:90,lagP90:130,jitter:20}})),...options});
  return {...s,ids,store,match,setNow:t=>now=t};
}
test('2k/1k rewards, shared mode cap, settle twice, minimum two real per team, left/AFK/flagged/aborted no pay',async()=>{
  const f=await fixture();try{
    const m=f.match(),a=await f.store.settle(m);assert.equal(a[0].reward===2000||a[0].reward===1000,true);
    const rows=(await f.app.db.query('SELECT seat,reward FROM match4v4_players WHERE match_id=$1 ORDER BY seat',[m.id])).rows;
    assert.deepEqual(rows.map(p=>p.reward),[2000,2000,2000,2000,1000,1000,1000,1000]);
    await f.store.settle(m);assert.equal(Number((await f.app.db.one("SELECT sum(amount) n FROM wallet_ledger WHERE source='match4v4'")).n),12000);
    assert.equal((await f.store.profile(f.ids[0])).plays.tug,1);
    for(let i=0;i<5;i++)await f.store.settle(f.match({mode:i%2?2:1}));
    assert.equal(Number((await f.app.db.one("SELECT sum(amount) n FROM wallet_ledger WHERE account_id=$1 AND source='match4v4'",[f.ids[0]])).n),10000);
    const no=f.match();no.players[0].leftEarly=true;no.players[1].flagged='autotap';no.players[2].outcome='afk';no.players[3].outcome='playtime';
    await f.store.settle(no);assert.ok((await f.app.db.query('SELECT reward FROM match4v4_players WHERE match_id=$1 AND seat<4',[no.id])).rows.every(p=>p.reward===0));
    const aborted=f.match({aborted:true});await f.store.settle(aborted);assert.ok((await f.app.db.query('SELECT reward FROM match4v4_players WHERE match_id=$1',[aborted.id])).rows.every(p=>p.reward===0));
    const solo=f.match();for(let i=1;i<8;i++){solo.players[i].accountId=null;solo.players[i].npc=true;}
    await f.store.settle(solo);assert.equal((await f.app.db.one('SELECT reward FROM match4v4_players WHERE match_id=$1 AND seat=0',[solo.id])).reward,0);
  }finally{await f.app.stop();}
});
test('VN midnight is a shared cap boundary; calibration persists per device; praise guards and erase anonymize',async()=>{
  const f=await fixture();try{
    const before=Date.parse('2026-11-17T23:59:59+07:00'),after=Date.parse('2026-11-18T00:00:00+07:00');
    f.setNow(before);const first=f.match();await f.store.settle(first);
    // Test ledger timestamps reflect the DB commit day; the injected clock only
    // supplies the cap query boundary. Move this fixture's row to that VN day.
    await f.app.db.query("UPDATE wallet_ledger SET created_at=$1 WHERE source='match4v4'",[new Date(before)]);
    const second=await f.store.settle(f.match());assert.equal(second.find(p=>p.id===f.ids[0]).todayTotal,4000);
    await f.app.db.query("UPDATE wallet_ledger SET created_at=$1 WHERE source='match4v4'",[new Date(before)]);
    f.setNow(after);const third=await f.store.settle(f.match());assert.equal(third.find(p=>p.id===f.ids[0]).todayTotal,2000);
    await f.store.calibrate({id:f.ids[0],device:'touch',calibMs:200});await f.store.calibrate({id:f.ids[0],device:'keys',calibMs:-140});
    const profile=await f.store.profile(f.ids[0]);assert.equal(profile.calib_touch_ms,120);assert.equal(profile.calib_key_ms,-120);
    const latest=f.match();await f.store.settle(latest);
    assert.equal(await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[0],kind:1}),null);
    assert.equal(await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[1],kind:1,blocked:true}),null);
    assert.equal(await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[1],kind:1}),1);
    assert.equal(await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[1],kind:2}),null);
    await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[2],kind:2});await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[3],kind:3});
    assert.equal(await f.store.praise({id:latest.id,from:f.ids[0],to:f.ids[4],kind:1}),null);
    await eraseAccount(f.app,f.ids[0]);assert.equal(await f.store.profile(f.ids[0]),null);
    assert.equal(Number((await f.app.db.one('SELECT count(*) n FROM match4v4_praise WHERE from_account=$1 OR to_account=$1',[f.ids[0]])).n),0);
    assert.equal(Number((await f.app.db.one('SELECT count(*) n FROM match4v4_players WHERE account_id=$1',[f.ids[0]])).n),0);
  }finally{await f.app.stop();}
});
test('history authenticates like life, returns only own last 20; voice ends active calls and proximity in matches',async()=>{
  const f=await fixture();try{
    registerHistory(f.app);const m=f.match();await f.store.settle(m);
    const own=[m.id];
    for(let i=1;i<=20;i++){
      f.setNow(baseTime+i*1000);const next=f.match();own.push(next.id);await f.store.settle(next);
    }
    const other=(await f.app.db.one("INSERT INTO accounts(kind,age_band) VALUES('full','18+') RETURNING id")).id;
    const privateMatch=f.match({id:randomUUID(),endedAt:baseTime+30000});
    privateMatch.players=privateMatch.players.map((p,i)=>({...p,accountId:i===0?other:null,npc:i!==0}));
    await f.store.settle(privateMatch);
    const unauthorized=await getJson(f.game+'/v1/match4v4/history');assert.equal(unauthorized.status,401);
    const token=await f.app.get('auth').issueAccess({id:f.ids[0],kind:'full'});
    const value=typeof token==='string'?token:token.token||token.accessToken;
    const history=await getJson(f.game+'/v1/match4v4/history?account='+f.ids[7],{headers:{authorization:'Bearer '+value}});
    assert.equal(history.status,200);assert.equal(history.body.matches.length,20);
    assert.deepEqual(history.body.matches.map(m=>m.id),own.slice(1).reverse());
    assert.ok(history.body.matches.every(m=>m.team===0));assert.equal(history.body.matches.some(m=>m.id===privateMatch.id),false);
    const sent=[],a={state:'active',kind:'full',ageBand:'18+',trust:{level:2},lastSanctionMs:0,conn:{send:b=>sent.push(JSON.parse(new TextDecoder().decode(b)))},entity:{x:0,z:0,channel:1},accountId:'a'},b={...a,accountId:'b',entity:{x:1,z:0,channel:1}};
    assert.equal(voicePolicy(a).enabled,true);a.inMatch4v4=1;assert.equal(voicePolicy(a).enabled,false);
    const voice=createVoice({sessions:{active:[a,b]},social:{blocked:()=>false},friends:{fnoOf:()=>1},provider:{mode:'local-direct'},enabled:true});
    await voice.handle(a,{type:'voice.config',proximity:true});assert.equal(voice.peers(a).length,0);voice.leave(a);assert.equal(voice.size(),0);
  }finally{await f.app.stop();}
});
test('in-flight worker receipts and calibration cannot restore erased account data',async()=>{
  const f=await fixture();try{
    const receipt=f.match(),erased=f.ids[0];
    await eraseAccount(f.app,erased);
    await f.store.settle(receipt);
    await f.store.calibrate({id:erased,device:'touch',calibMs:75});
    const row=await f.app.db.one('SELECT account_id,net,reward FROM match4v4_players WHERE match_id=$1 AND seat=0',[receipt.id]);
    assert.deepEqual({accountId:row.account_id,net:row.net,reward:row.reward,profile:await f.store.profile(erased)},
      {accountId:null,net:{},reward:0,profile:null});
  }finally{await f.app.stop();}
});
test('4v4 has no money-out or talent hooks and worker boundary has no database/socket imports',async()=>{
  const {readdirSync}=await import('node:fs');
  const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(e.name+'/',dir)):[new URL(e.name,dir)]);
  const files=[...walk(new URL('../src/game/match4v4/',import.meta.url)),...walk(new URL('../../js/shared/match4v4/',import.meta.url))].filter(f=>f.pathname.endsWith('.js'));
  for(const f of files){const s=readFileSync(f,'utf8');assert.doesNotMatch(s,/\.debitTx\(|talentHooks|lifeParameters|lifeAction|from ['"][^'"]*talent/);}
  for(const path of ['worker.js','runtime.js'])assert.doesNotMatch(readFileSync(new URL('../src/game/match4v4/'+path,import.meta.url),'utf8'),/from ['"][^'"]*(?:\/db\/|\/net\/|\/main\.js)|\.query\(|\.send\(/);
});

test('AOR reward decisions: uncapped left_early/AFK/playtime pay zero; exactly two real per team is the boundary',async()=>{
  const f=await fixture();try{
    const absent=f.match();
    absent.players[0].outcome='left_early';absent.players[1].outcome='afk';absent.players[2].outcome='playtime';
    await f.store.settle(absent);
    assert.deepEqual((await f.app.db.query('SELECT reward FROM match4v4_players WHERE match_id=$1 ORDER BY seat',[absent.id])).rows.map(p=>p.reward),[0,0,0,2000,1000,1000,1000,1000]);
    const boundary=f.match();for(const seat of [2,3,6,7])Object.assign(boundary.players[seat],{accountId:null,npc:true});
    await f.store.settle(boundary);
    assert.deepEqual((await f.app.db.query('SELECT reward FROM match4v4_players WHERE match_id=$1 ORDER BY seat',[boundary.id])).rows.map(p=>p.reward),[2000,2000,0,0,1000,1000,0,0]);
    const short=f.match();for(const seat of [1,2,3,6,7])Object.assign(short.players[seat],{accountId:null,npc:true});
    await f.store.settle(short);
    assert.ok((await f.app.db.query('SELECT reward FROM match4v4_players WHERE match_id=$1',[short.id])).rows.every(p=>p.reward===0));
    assert.equal(Number((await f.app.db.one("SELECT count(*) n FROM wallet_ledger WHERE source='match4v4' AND amount<0")).n),0);
  }finally{await f.app.stop();}
});
