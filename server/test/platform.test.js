import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { listMigrations } from '../src/db/migrate.js';
import { register } from '../src/api/platform.js';
import { splitReward, RaceGuard, validateSettings } from '../src/api/platform_core.js';

test('D11 config hot revision and rollback; mail grant is durable and idempotent; party reward is fair',async()=>{
  const db=await createDb({driver:'pglite'});
  try {
    await migrate(db);
    const a=(await db.one("INSERT INTO accounts DEFAULT VALUES RETURNING id")).id;
    const b=(await db.one("INSERT INTO accounts DEFAULT VALUES RETURNING id")).id;
    const c=(await db.one("INSERT INTO accounts DEFAULT VALUES RETURNING id")).id;
    for(const [i,id] of [a,b,c].entries()) await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,$3,$4)',[id,'Nguoi'+i,i,'Nguoi'+i+'#000'+i]);
    const sessions=new Map([a,b,c].map((id,i)=>[id,{accountId:id,state:'active',conn:{},channel:1,entity:{x:i,z:0}}]));
    const services=new Map([['social',{sessionOf:id=>sessions.get(id),blocked:()=>false}]]);
    const app={db,config:{secrets:{recoveryPepper:'test-pepper'}},http:{get(){},post(){}},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v)};
    await register(app);const p=app.get('platform');
    const first=await p.setConfig({prices:{tea:12},rates:{job:1.2},flags:{festival:true},event:'harbor'},'owner');
    assert.equal(p.config().value.prices.tea,12);
    const second=await p.setConfig({prices:{tea:20}},'owner');
    assert.ok(second.revision>first.revision);
    const back=await p.rollback(first.revision,'owner');
    assert.ok(back.revision>second.revision);assert.equal(p.config().value.prices.tea,12);
    const mail=await p.draftMail({subjectVi:'Có quà đây, bạn ơi',subjectEn:'A gift for you',bodyVi:'Phố Cảng gửi chút quà.',bodyEn:'A little gift from Port City.',attachments:[{kind:'money',amount:11},{kind:'decor',itemId:'port_flag'}],audience:{kind:'accounts',ids:[a]},expiresAt:new Date(Date.now()+86400000).toISOString()},'owner');
    assert.equal((await p.approveMail(mail.id,'owner')).recipients,1);
    assert.equal((await p.approveMail(mail.id,'owner')).already,true);
    assert.equal((await p.inbox(a)).length,1);assert.equal((await p.inbox(b)).length,0);
    assert.equal((await p.claim(a,mail.id)).already,false);
    assert.equal((await p.claim(a,mail.id)).already,true);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[a])).n,1);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM game.platform_grant WHERE account_id=$1',[a])).n,1);
    const party=(await db.one('INSERT INTO game.party(leader_id) VALUES($1) RETURNING id',[a])).id;
    for(const id of [a,b,c]) await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[id,party]);
    const shares=(await p.rewardParty('job.demo.1',a,10)).shares;
    assert.deepEqual(shares.map(x=>x.amount),[4,3,3]);
    await p.rewardParty('job.demo.1',a,10);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM game.party_reward WHERE event_id='job.demo.1'")).n,3);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[a])).n,2);
    await p.leave(c);
    const d=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query('INSERT INTO game.party_member(account_id,party_id) VALUES($1,$2)',[d,party]);
    sessions.set(d,{accountId:d,channel:1,entity:{x:2,z:0}});
    const retried=await p.rewardParty('job.demo.1',a,10);
    assert.equal(retried.already,true);
    assert.deepEqual(retried.shares,shares);
    assert.equal((await db.one("SELECT coalesce(sum(amount),0)::int AS n FROM game.party_reward WHERE event_id='job.demo.1'")).n,10);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[d])).n,0);
  } finally {await db.close();}
});

test('D11 race validation checks speed, jumps, order and minimum checkpoint time',()=>{
  let now=0;const make=()=>new RaceGuard({checkpoints:[{x:5,z:0,radius:2},{x:10,z:0,radius:2}],speedMps:{walk:5,bike:20},minMs:1000,now:()=>now});
  const g=make();assert.equal(g.sample('a',0,0).ok,true);
  now=100;assert.equal(g.sample('a',100,0).reason,'position_jump');
  assert.equal(g.checkpoint('a',1).reason,'checkpoint');
  now=1100;assert.equal(g.sample('a',5,0).ok,true);assert.equal(g.checkpoint('a',0).ok,true);
  now=2200;assert.equal(g.sample('a',10,0).ok,true);assert.equal(g.checkpoint('a',1).finished,true);
  const h=new RaceGuard({checkpoints:[{x:0,z:0,radius:2},{x:1,z:0,radius:2}],speedMps:{walk:5},minMs:1000,now:()=>now});
  now=0;assert.equal(h.sample('b',0,0).ok,true);
  now=1000;assert.equal(h.checkpoint('b',0).ok,true);
  now=1100;assert.equal(h.sample('b',1,0).ok,true);assert.equal(h.checkpoint('b',1).ok,false);
  now=2000;assert.equal(h.checkpoint('b',1).finished,true);
  assert.deepEqual(splitReward(7,['c','a','b']),[{id:'a',amount:3},{id:'b',amount:2},{id:'c',amount:2}]);
  assert.throws(()=>validateSettings({colorVision:'unknown'}));
});

test('D11 legacy migration rows relocate without rerunning SQL or occupying D10 versions',async()=>{
  const db=await createDb({driver:'pglite'});
  try {
    await migrate(db);
    const files=listMigrations().filter(x=>x.version>=110 && x.version<=112);
    const unrelated=(await db.query('SELECT version,name FROM schema_migrations WHERE version BETWEEN 90 AND 109 ORDER BY version')).rows;
    for(const m of files) await db.query('UPDATE schema_migrations SET version=$1,name=$2 WHERE version=$3',[m.version-20,m.name.replace(/^11/,'09'),m.version]);
    await migrate(db);
    const rows=(await db.query('SELECT version,name FROM schema_migrations WHERE version BETWEEN 90 AND 112 ORDER BY version')).rows;
    assert.deepEqual(rows,[...unrelated,...files.map(({version,name})=>({version,name}))]);
  } finally {await db.close();}
});

test('D11 accepts D1 economy service without grantTx and records daily flow',async()=>{
  const db=await createDb({driver:'pglite'});
  try {
    await migrate(db);
    const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const services=new Map([['economy',{state(){},transact(){},vehicle(){},grantDemoTitle(){}}]]);
    const app={db,config:{secrets:{recoveryPepper:'test-pepper'}},http:{get(){},post(){}},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v)};
    await register(app);const p=app.get('platform');
    const mail=await p.draftMail({subjectVi:'Quà',subjectEn:'Gift',bodyVi:'Quà đây',bodyEn:'A gift',attachments:[{kind:'money',amount:7}],audience:{kind:'accounts',ids:[id]},expiresAt:new Date(Date.now()+86400000).toISOString()},'owner');
    await p.approveMail(mail.id,'owner');await p.claim(id,mail.id);await p.claim(id,mail.id);
    assert.equal((await db.one("SELECT total_amount FROM economy_daily WHERE source='platform'")).total_amount,7);
  } finally {await db.close();}
});

test('D11 referral rejects invalid code and duplicate claims, grants only after tutorial and Google',async()=>{
  const db=await createDb({driver:'pglite'});
  try {
    await migrate(db);
    const ids=[];for(let i=0;i<3;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
    await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('device','deviceA',$1),('device','deviceB',$2),('device','deviceC',$3)",ids);
    const services=new Map();const app={db,config:{secrets:{recoveryPepper:'test-pepper'}},http:{get(){},post(){}},has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v)};
    await register(app);const p=app.get('platform');
    const code=await p.referralCode(ids[0]);
    await assert.rejects(p.redeemReferral(ids[2],ids[0],'wrong'),/bad_referral/);
    assert.equal((await p.redeemReferral(ids[1],ids[0],code)).accepted,true);
    await assert.rejects(p.finishReferral(ids[1],false),/tutorial_required/);
    await assert.rejects(p.finishReferral(ids[1],true),/google_required/);
    await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google','opaque-google',$1)",[ids[1]]);
    assert.equal((await p.finishReferral(ids[1],true)).already,false);
    assert.equal((await p.finishReferral(ids[1],true)).already,true);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM game.platform_grant WHERE grant_key LIKE 'referral:%'")).n,2);
  } finally {await db.close();}
});
