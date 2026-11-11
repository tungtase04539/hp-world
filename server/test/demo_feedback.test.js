import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootTestServer } from './helpers/client.mjs';
import { cleanEvent, cleanFeedback, cleanText } from '../src/api/demo_feedback.js';
import { createChat } from '../src/chat/index.js';

test('D2 validates diagnostic bounds, strips secrets, accepts only event schemas',()=>{
  assert.throws(()=>cleanFeedback({kind:'bug',description:''}));
  assert.throws(()=>cleanFeedback({kind:'bug',description:'a',screenshot:'data:image/svg+xml;base64,PHN2Zz4='}));
  assert.throws(()=>cleanEvent({type:'chat',text:'private'}));
  assert.throws(()=>cleanEvent({type:'position',x:NaN,y:1,z:2,yaw:0}));
  assert.deepEqual(cleanEvent({type:'quest',id:'Q1',action:'accept',text:'secret'}),{type:'quest',id:'Q1',action:'accept'});
  assert.equal(cleanText('https://host/path?token=abc'),'https://host/path');
  const r=cleanFeedback({kind:'idea',description:'abc',diagnostics:{logs:Array(70).fill('Bearer secret'),chat:'private'}});
  assert.equal(r.diagnostics.logs.length,50);assert.equal(r.diagnostics.logs[0],'[redacted]');assert.equal(r.diagnostics.chat,undefined);
});

test('D2 HTTP consent, replay ownership, revoke, feedback payload, survey uniqueness, admin auth, purge and erase',async()=>{
  const s=await bootTestServer({DEMO_ZALO_URL:'https://zalo.me/example',DEMO_DISCORD_URL:'javascript:alert(1)'});
  try {
    const db=s.app.db, auth=s.app.get('auth');
    const a=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING *');
    const b=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING *');
    const token=await auth.issueAccess(a), other=await auth.issueAccess(b);
    // Supply isolated IP buckets in direct route tests below; HTTP test resets its limiter by sweeping time.
    const request=async(path,body,method='POST',tok=token)=>{
      const r=await fetch(s.game+'/v1/demo/'+path,{method,headers:{authorization:'Bearer '+tok,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
      return {status:r.status,json:await r.json()};
    };
    assert.equal((await request('feedback',{kind:'bug',description:'x'},'POST','invalid')).status,401);
    const config=await request('config',undefined,'GET');assert.equal(config.json.zalo,'https://zalo.me/example');assert.equal(config.json.discord,'');
    const sessionId=crypto.randomUUID(),event={type:'position',x:1,y:2,z:3,yaw:0};
    assert.equal((await request('events',{sessionId,events:[event]})).status,403);
    assert.equal((await request('consent',{enabled:true})).json.enabled,true);
    assert.equal((await request('events',{sessionId,events:[{...event,chat:'discarded'}]})).status,200);
    assert.equal((await request('consent',{enabled:true},'POST',other)).status,200);
    assert.equal((await request('events',{sessionId,events:[event]},'POST',other)).status,403);
    const shot='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(18000)]).toString('base64');
    const f=await request('feedback',{kind:'bug',description:'Keyboard stuck',screenshot:shot,diagnostics:{logs:['boot'],version:'v1'}});
    assert.equal(f.status,200);assert.ok(f.json.id);
    assert.equal((await request('survey',{score:4,favorite:'port',annoyance:'lag',returning:true})).json.saved,true);
    assert.equal((await request('survey',{score:2,returning:false})).json.saved,false);
    assert.equal((await request('consent',{enabled:false})).status,200);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_events')).n,0);
    const admin=async path=>{const r=await fetch(s.admin+path,{headers:{authorization:'Bearer '+s.config.secrets.adminToken}});return {status:r.status,json:await r.json()};};
    assert.equal((await fetch(s.admin+'/admin/api/demo')).status,401);
    const summary=await admin('/admin/api/demo');assert.equal(summary.status,200);assert.equal(summary.json.feedback.length,1);assert.equal(summary.json.survey[0].score,4);
    assert.equal((await admin('/admin/api/demo/feedback/'+f.json.id)).json.screenshot,shot);
    const triage=await fetch(s.admin+'/admin/api/demo/feedback/'+f.json.id,{method:'POST',headers:{authorization:'Bearer '+s.config.secrets.adminToken,'content-type':'application/json'},body:JSON.stringify({status:'reviewed'})});
    assert.equal(triage.status,200);
    assert.ok(await db.one("SELECT id FROM admin_audit WHERE action='demo_feedback_triage'"));
    assert.equal((await admin('/admin/api/demo/replay/'+sessionId)).json.length,0);
    await db.query("UPDATE demo_feedback SET at=now()-interval '31 days'");
    await s.app.get('demoFeedback').purge();
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_feedback')).n,0);
    await s.app.get('demoFeedback').erase(a.id);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_survey')).n,0);
    // Per-account budget applies even on loopback.
    let limited=false;for(let i=0;i<20;i++) if((await request('consent',undefined,'GET')).status===429) limited=true;
    assert.equal(limited,true);
    let ipLimited=false;for(let i=0;i<60;i++)if((await request('config',undefined,'GET')).status===429)ipLimited=true;
    assert.equal(ipLimited,true,'public config also has an IP budget without a loopback bypass');
  } finally {await s.app.stop();}
});

test('D2 voice report requires prior notice and proximity; only authenticated admin can read bounded evidence',async()=>{
  const s=await bootTestServer();const original=s.app.get('sessions'),originalChat=s.app.get('chat');
  try {
    const db=s.app.db,a=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING *'),b=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING *');
    const token=await s.app.get('auth').issueAccess(a);
    const reporter={accountId:a.id,channel:1,entity:{x:0,z:0}},target={accountId:b.id,channel:1,entity:{x:1,z:1}};
    s.app.replace('sessions',{get:()=>reporter,byNetId:()=>target});
    s.app.replace('chat',{...originalChat,report:async()=>({ok:true,reportId:(await db.one('INSERT INTO reports(reporter_id,target_id) VALUES($1,$2) RETURNING id',[a.id,b.id])).id})});
    const audio=[Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3,4]).toString('base64')];
    const post=async b=>{const r=await fetch(s.game+'/v1/demo/voice-report',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(b)});return{status:r.status,json:await r.json()};};
    const body={noticeAccepted:true,targetNetId:2,mime:'audio/webm;codecs=opus',audio};
    assert.equal((await post({...body,noticeAccepted:false})).status,400);
    assert.equal((await post({...body,audio:['a'.repeat(120001)]})).status,400);
    target.entity.x=100;assert.equal((await post(body)).status,403);target.entity.x=1;
    const result=await post(body);assert.equal(result.status,200);
    assert.equal((await fetch(s.admin+'/admin/api/demo/voice/'+result.json.reportId)).status,401);
    const evidence=await fetch(s.admin+'/admin/api/demo/voice/'+result.json.reportId,{headers:{authorization:'Bearer '+s.config.secrets.adminToken}});
    assert.deepEqual((await evidence.json()).audio,audio);
    await db.query("UPDATE demo_voice_evidence SET at=now()-interval '31 days'");await s.app.get('demoFeedback').purge();
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_voice_evidence')).n,0);
  }finally{s.app.replace('sessions',original);s.app.replace('chat',originalChat);await s.app.stop();}
});

test('D2 error fingerprint counts duplicates; data opt-out is enforced independently of client',async()=>{
  const s=await bootTestServer();
  try{
    const a=await s.app.db.one('INSERT INTO accounts DEFAULT VALUES RETURNING *');
    const token=await s.app.get('auth').issueAccess(a);
    const post=async body=>{const r=await fetch(s.game+'/v1/demo/errors',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});return r.status;};
    assert.equal(await post({message:'TypeError: undefined',version:'v2',occurrences:3}),200);
    assert.equal(await post({message:'TypeError: undefined',version:'v2'}),200);
    assert.equal(Number((await s.app.db.one('SELECT hits FROM demo_errors')).hits),4);
    assert.equal(await post({message:'bad count',occurrences:1001}),400);
    await s.app.db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[a.id]);
    s.app.get('auth').revoke(a.id);
    assert.equal(await post({message:'late'}),401);
  }finally{await s.app.stop();}
});

test('D2 three independent voice reporters in ten minutes get one temporary mute; missing evidence does not count',async()=>{
  const s=await bootTestServer();
  try{
    const db=s.app.db,chat=s.app.get('chat'),target=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    for(let i=0;i<3;i++){
      const a=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
      const report=await db.one('INSERT INTO reports(reporter_id,target_id) VALUES($1,$2) RETURNING id',[a.id,target.id]);
      await chat.countVoiceReport(report.id);assert.equal(chat.isMuted(target.id),false);
      await db.query("INSERT INTO demo_voice_evidence(report_id,mime,audio) VALUES($1,'audio/webm','[]')",[report.id]);
      await chat.countVoiceReport(report.id);
      assert.equal(chat.isMuted(target.id),i===2);
    }
    assert.equal((await db.one("SELECT count(*)::int AS n FROM sanctions WHERE account_id=$1 AND source='auto_report'",[target.id])).n,1);
  }finally{await s.app.stop();}
});

test('D2 retention cohorts use first play, include returning-only days and exclude accounts that never played',async()=>{
  const s=await bootTestServer();
  try{
    const db=s.app.db,day=n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
    const a=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id'),b=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    await db.query('INSERT INTO accounts DEFAULT VALUES');
    for(const offset of [-7,-6,-4,0])await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,60)',[a.id,day(offset)]);
    await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,60)',[b.id,day(-7)]);
    const r=await s.app.get('demoFeedback').summary();
    const first=r.retention.find(row=>String(row.day).startsWith(day(-7)) || new Date(row.day).toISOString().slice(0,10)===day(-7));
    assert.equal(first.new_players,2);assert.equal(first.d1,1);assert.equal(first.d3,1);assert.equal(first.d7,1);assert.equal(first.d7_mature,true);
    assert.equal(r.retention[0].new_players,0);assert.equal(r.retention[0].returning_players,1);
  }finally{await s.app.stop();}
});

test('D2 restart keeps refs above saved report snapshots without retaining ordinary chat',async()=>{
  const s=await bootTestServer();
  try{
    const db=s.app.db,a=await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id');
    await db.query("INSERT INTO chat_log(ref,channel,text,action) VALUES(500,0,'ordinary','pass')");
    await db.query('INSERT INTO reports(target_id,chat_ref,context) VALUES($1,999,$2::jsonb)',[a.id,JSON.stringify([{ref:1001,text:'reported evidence'}])]);
    let clock=Date.now();const fresh=createChat({db,config:{demoReportOnly:true},now:()=>clock});await fresh.init();
    assert.equal(fresh.systemLine('system notice').ref,1002);
    clock+=31000;fresh.systemLine('recent notice');
    const context=await fresh.context(a.id,0);
    assert.ok(context.some(l=>l.text==='recent notice'));
    assert.ok(!context.some(l=>l.text==='system notice'),'D2 report context only includes about 30 seconds');
    await fresh.flush();
    assert.equal((await db.one('SELECT count(*)::int AS n FROM chat_log')).n,0);
    assert.equal((await db.one('SELECT context FROM reports')).context[0].text,'reported evidence');
  }finally{await s.app.stop();}
});
