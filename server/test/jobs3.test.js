import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3World } from '../src/game/quest3_world.js';
import { tutorialJobEligible } from '../src/api/jobs3.js';
import { LM } from '../../js/mapdata.js';
import { createJobs3 } from '../src/game/jobs3.js';

const balance = { version: 1, salaries: { shipper: { 1: 40000 }, guide: { 1: 40000 } }, costs: { shipper: 1000, guide: 0 } };
const authority = {
  planJob: async () => ({ route: [{ x: 0, z: 0, reachable: true, public: true }], routeDistanceM: 0 }),
  verifyJob: async () => ({ verified: true, afkMs: 0 }),
};
const playable = { canPlay: true };

async function setup(t) {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const jobs = createJobs3({ db, config: { enabled: true }, balance, authority });
  const offer = async id => (await jobs.offers(account, playable)).find(j => j.jobId === id);
  return { db, account, jobs, offer };
}

test('concurrent lists across service instances issue one live offer per account and job', async t => {
  const { db, account, jobs } = await setup(t);
  const other = createJobs3({ db, config: { enabled: true }, balance, authority });
  const lists = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? jobs : other).offers(account, playable)));
  for (const id of ['shipper', 'guide']) {
    assert.equal(new Set(lists.map(list => list.find(j => j.jobId === id).offerId)).size, 1);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM job_contracts WHERE account_id=$1 AND job_id=$2 AND status='offered'", [account, id])).n, 1);
  }
});

test('expired accepted work frees the account lock without disturbing live work', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  const guide = await offer('guide');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await assert.rejects(jobs.accept(account, guide.offerId, 2, playable), /not_eligible/);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'accepted');
  await db.query("UPDATE job_contracts SET expires_at=now()-interval '1 second' WHERE offer_id=$1", [shipper.offerId]);
  await jobs.offers(account, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'expired');
  await assert.rejects(jobs.accept(account, shipper.offerId, 3, playable), /not_eligible/);
  await jobs.accept(account, guide.offerId, 4, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [guide.offerId])).status, 'accepted');
  const fresh = await offer('shipper');
  await assert.rejects(jobs.accept(account, fresh.offerId, 5, playable), /not_eligible/);
  await db.query("UPDATE job_contracts SET expires_at=now()-interval '1 second' WHERE offer_id=$1", [guide.offerId]);
  await jobs.accept(account, fresh.offerId, 6, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [fresh.offerId])).status, 'accepted');
});

test('finish commits wallet, XP, gross faucet and cost sink exactly once', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1", [shipper.offerId]);
  const [first, second] = await Promise.allSettled([
    jobs.finish(account, shipper.offerId, 2, playable),
    jobs.finish(account, shipper.offerId, 3, playable),
  ]);
  assert.equal([first, second].filter(r => r.status === 'fulfilled' && !r.value.replay).length, 1);
  assert.equal((await jobs.finish(account, shipper.offerId, 4, playable)).replay, true);
  assert.equal((await db.one('SELECT count(*)::int AS n,sum(amount)::int AS amount FROM wallet_ledger WHERE account_id=$1', [account])).n, 1);
  assert.equal((await db.one('SELECT sum(amount)::int AS amount FROM wallet_ledger WHERE account_id=$1', [account])).amount, 39000);
  assert.equal((await db.one("SELECT xp FROM job_levels WHERE account_id=$1 AND job_id='shipper'", [account])).xp, 40);
  const rows = (await db.query("SELECT flow,source,transactions,total_amount FROM economy_daily WHERE job_id='shipper' ORDER BY flow,source")).rows;
  assert.deepEqual(rows.filter(r => r.transactions > 0).map(r => [r.flow, r.source, r.transactions, Number(r.total_amount)]), [
    ['expense', 'job_cost', 1, 1000], ['income', 'job_gross', 1, 40000],
  ]);
  assert.equal(rows.find(r => r.source === 'job_wage')?.transactions ?? 0, 0);
});

test('aggregate failure rolls back contract, wallet and XP together', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1", [shipper.offerId]);
  const failingDb = { ...db, tx: work => db.tx(q => work({
    ...q,
    query: (sql, params) => {
      if (params?.[2] === 'job_gross' || (typeof params?.[0] === 'string' && params[0].includes('job_gross'))) throw new Error('aggregate_unavailable');
      return q.query(sql, params);
    },
  })) };
  const failingJobs = createJobs3({ db: failingDb, config: { enabled: true }, balance, authority });
  await assert.rejects(failingJobs.finish(account, shipper.offerId, 2, playable), /aggregate_unavailable/);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'accepted');
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [account])).n, 0);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM job_levels WHERE account_id=$1', [account])).n, 0);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM economy_daily WHERE job_id='shipper'", [])).n, 0);
  assert.equal((await jobs.finish(account, shipper.offerId, 3, playable)).finished, true);
});


test('D3-12: actual world bridge pays each public job once and never pays missing seat/region work', async t => {
  const { db } = await setup(t);
  let clock=Date.now();
  const points=['station','postoffice','opera','quanhoa','lechan','market','lake'].map((id,i)=>({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const sessions={byAccount:new Map()};
  const world=createQuest3World({content:{},points,sessions:()=>sessions,now:()=>clock});
  const ids=['shipper','guide','quancoc','photographer','musician'];
  const pay={version:1,salaries:Object.fromEntries(ids.map(id=>[id,{1:40000}]))};
  const jobs=createJobs3({db,config:{enabled:true,xe2BikeSeatReady:true,xe2CarSeatReady:true,dosonReady:true},balance:pay,authority:world,now:()=>clock});
  let req=0;
  for(const id of ids){
    const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const s={accountId:account,entity:{x:0,z:0},state:'active',lastAcceptT:clock,lastActiveMs:clock,corrEpoch:0,v:{}};
    sessions.byAccount.set(account,s);
    const offers=await jobs.offers(account,playable);
    assert.ok(!offers.some(o=>['xeom','taxi','fisher'].includes(o.jobId)&&o.offerId));
    const offer=offers.find(o=>o.jobId===id);assert.ok(offer.offerId);
    await jobs.accept(account,offer.offerId,++req,playable);
    await db.query('UPDATE job_contracts SET accepted_at=$2 WHERE offer_id=$1',[offer.offerId,new Date(clock)]);
    await assert.rejects(jobs.finish(account,offer.offerId,++req,playable),/not_eligible/);
    const pulse=ms=>{clock+=ms;s.lastAcceptT=clock;s.lastActiveMs=clock;world.eventsForState(s);};
    for(const p of offer.route){
      s.entity={x:p.x,z:p.z};world.eventsForState(s);pulse(1100);
      for(const action of p.work){
        if(action==='beat'){
          for(let beat=0;beat<31;beat++){if(beat)pulse(2000);await jobs.work(account,{offerId:offer.offerId,reqId:++req,action},playable);}
        }else{
          pulse(3100);
          const yaw=action==='frame'?Math.atan2(LM[p.landmarkId][0]-p.x,LM[p.landmarkId][1]-p.z):undefined;
          await jobs.work(account,{offerId:offer.offerId,reqId:++req,action,...(yaw===undefined?{}:{yaw})},playable);
        }
      }
    }
    pulse(60000);
    const paid=await jobs.finish(account,offer.offerId,++req,playable);assert.equal(paid.finished,true);assert.ok(paid.wage>0);
    assert.equal((await jobs.finish(account,offer.offerId,++req,playable)).replay,true);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[account])).n,1);
  }
});


test('D3-12: paid completion callback retries after delivery failure without paying twice', async t => {
  const { db, account, offer } = await setup(t);
  let calls=0;
  const jobs=createJobs3({db,config:{enabled:true},balance,authority,onFinished:async(who,paid)=>{
    assert.equal(who,account);assert.equal(paid.jobId,'shipper');assert.equal(paid.wage,39000);
    assert.equal((await db.one("SELECT status FROM job_contracts WHERE offer_id=$1",[paid.offerId])).status,'done');
    if(++calls===1)throw new Error('tutorial_delivery_retry');
  }});
  const contract=await offer('shipper');await jobs.accept(account,contract.offerId,1,playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1",[contract.offerId]);
  await assert.rejects(jobs.finish(account,contract.offerId,2,playable),/tutorial_delivery_retry/);
  assert.equal((await jobs.finish(account,contract.offerId,3,playable)).replay,true);assert.equal(calls,2);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[account])).n,1);
});


test('D3-13: T10 rejects paid work accepted before the lesson and allows its own paid contract', async t => {
  const {db,account,jobs,offer}=await setup(t);
  const contract=await offer('shipper');await jobs.accept(account,contract.offerId,1,playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '3 minutes' WHERE offer_id=$1",[contract.offerId]);
  await jobs.finish(account,contract.offerId,2,playable);
  await db.query(`INSERT INTO onboarding(account_id,step,history) VALUES($1,10,
    jsonb_build_array(jsonb_build_object('at',now(),'step',10,'skipped',0,'finished',false)))`,[account]);
  assert.equal(await tutorialJobEligible(db,account,contract.offerId),false,'old payment cannot stand in for T10');
  await db.query("UPDATE onboarding SET history=jsonb_build_array(jsonb_build_object('at',now()-interval '4 minutes','step',10)) WHERE account_id=$1",[account]);
  assert.equal(await tutorialJobEligible(db,account,contract.offerId),true,'contract accepted during T10 qualifies');
  await db.query('UPDATE onboarding SET step=11 WHERE account_id=$1',[account]);
  assert.equal(await tutorialJobEligible(db,account,contract.offerId),false,'delivery cannot change another lesson');
});


test('D3-26: accepting at an already visited pickup rearms dwell once; accept replay preserves proof', async t => {
  const {db,account}=await setup(t);
  let clock=Date.now();
  const points=['station','postoffice'].map((id,i)=>({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const session={accountId:account,entity:{x:0,z:0},state:'active',lastAcceptT:clock,lastActiveMs:clock,corrEpoch:0,v:{}};
  const world=createQuest3World({content:{},points,now:()=>clock,sessions:()=>({byAccount:new Map([[account,session]])})});
  const jobs=createJobs3({db,config:{enabled:true},balance,authority:world,now:()=>clock});
  function pulse(ms){clock+=ms;session.lastAcceptT=clock;session.lastActiveMs=clock;return world.eventsForState(session);}
  world.eventsForState(session);assert.equal(pulse(1100).length,1,'player visited station before taking work');
  const contract=(await jobs.offers(account,playable)).find(o=>o.jobId==='shipper');
  await jobs.accept(account,contract.offerId,1,playable);
  // Pin SQL acceptance to the injected test clock, just as real app/db clocks align.
  await db.query('UPDATE job_contracts SET accepted_at=$2 WHERE offer_id=$1',[contract.offerId,new Date(clock)]);
  const row=()=>db.one('SELECT * FROM job_contracts WHERE offer_id=$1',[contract.offerId]);
  assert.equal(world.verifyJob(account,await row()),null,'accept does not itself fabricate pickup');
  assert.equal(pulse(100).length,0);assert.equal(pulse(999).length,0);
  assert.equal(pulse(1).length,1,'a fresh full dwell works without leaving/reentering station');
  await jobs.accept(account,contract.offerId,2,playable);
  session.entity.x=20;world.eventsForState(session);pulse(1100);
  assert.equal(world.verifyJob(account,await row()).verified,true,'accept retry did not erase fresh pickup');
  pulse(60000);const paid=await jobs.finish(account,contract.offerId,3,playable);
  assert.equal(paid.wage,39000);assert.equal((await jobs.finish(account,contract.offerId,4,playable)).replay,true);
});


test('D3-28: ten-minute offers become bounded twenty-minute execution windows; retries cannot extend work', async t => {
  const {db,account,jobs,offer}=await setup(t);
  const contract=await offer('shipper');
  const offered=await db.one('SELECT expires_at,now() AS measured_at FROM job_contracts WHERE offer_id=$1',[contract.offerId]);
  const offerRemaining=new Date(offered.expires_at)-new Date(offered.measured_at);
  assert.ok(offerRemaining>590000&&offerRemaining<=600000,'unaccepted offer remains ten minutes');
  // Accept near offer expiry: work time starts at acceptance, not offer creation.
  await db.query("UPDATE job_contracts SET expires_at=now()+interval '1 second' WHERE offer_id=$1",[contract.offerId]);
  await jobs.accept(account,contract.offerId,1,playable);
  const active=await db.one('SELECT expires_at,accepted_at FROM job_contracts WHERE offer_id=$1',[contract.offerId]);
  assert.equal(new Date(active.expires_at)-new Date(active.accepted_at),1200000);
  await jobs.accept(account,contract.offerId,2,playable);
  const replay=await db.one('SELECT expires_at,accepted_at FROM job_contracts WHERE offer_id=$1',[contract.offerId]);
  assert.equal(new Date(replay.expires_at).getTime(),new Date(active.expires_at).getTime(),'receipt retry never renews work');
  assert.equal(new Date(replay.accepted_at).getTime(),new Date(active.accepted_at).getTime());
  await db.query("UPDATE job_contracts SET expires_at=now()-interval '1 millisecond' WHERE offer_id=$1",[contract.offerId]);
  await assert.rejects(jobs.finish(account,contract.offerId,3,playable),/not_eligible/);
});


test('D3-31: real bridge retains pickup through a ten-minute walk; execution beyond twenty minutes still expires', async t => {
  const {db,account}=await setup(t);
  let clock=Date.now();
  const points=['station','postoffice'].map((id,i)=>({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const session={accountId:account,entity:{x:0,z:0},state:'active',lastAcceptT:clock,lastActiveMs:clock,corrEpoch:0,v:{}};
  const world=createQuest3World({content:{},points,now:()=>clock,sessions:()=>({byAccount:new Map([[account,session]])})});
  const jobs=createJobs3({db,config:{enabled:true},balance,authority:world,now:()=>clock});
  const pulse=ms=>{clock+=ms;session.lastAcceptT=clock;session.lastActiveMs=clock;world.eventsForState(session);};
  const offer=async()=>(await jobs.offers(account,playable)).find(o=>o.jobId==='shipper');
  const accept=async contract=>{
    await jobs.accept(account,contract.offerId,1,playable);
    await db.query('UPDATE job_contracts SET accepted_at=$2,expires_at=$3 WHERE offer_id=$1',[contract.offerId,new Date(clock),new Date(clock+1200000)]);
  };
  const contract=await offer();await accept(contract);
  session.entity.x=0;world.eventsForState(session);pulse(1100);
  for(let i=0;i<643;i++){session.entity.x=10+i%2;pulse(1000);}
  session.entity.x=20;world.eventsForState(session);pulse(1100);
  const paid=await jobs.finish(account,contract.offerId,2,playable);
  assert.equal(paid.wage,39000,'actual ordered pickup remains valid after a 643-second walk');
  const expired=await offer();await accept(expired);
  session.entity.x=0;world.eventsForState(session);pulse(1100);
  for(let i=0;i<1201;i++){session.entity.x=10+i%2;pulse(1000);}
  session.entity.x=20;world.eventsForState(session);pulse(1100);
  assert.equal(world.verifyJob(account,await db.one('SELECT * FROM job_contracts WHERE offer_id=$1',[expired.offerId])),null,'old pickup proof is bounded to twenty minutes');
  await assert.rejects(jobs.finish(account,expired.offerId,3,playable),/not_eligible/);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[account])).n,1);
});

test('C1b accepted courier survives reconnect at pickup, between stops and at delivery; wage replays once', async t => {
  const {db,account}=await setup(t);
  let clock=Date.now();
  const points=['station','postoffice'].map((id,i)=>({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const session={accountId:account,conn:{},entity:{x:0,z:0},state:'active',lastAcceptT:clock,lastActiveMs:clock,corrEpoch:0,v:{}};
  const world=createQuest3World({content:{},points,now:()=>clock,sessions:()=>({byAccount:new Map([[account,session]])})});
  const jobs=createJobs3({db,config:{enabled:true},balance,authority:world,now:()=>clock});
  const offer=(await jobs.offers(account,playable)).find(o=>o.jobId==='shipper');
  await jobs.accept(account,offer.offerId,1,playable);
  await db.query('UPDATE job_contracts SET accepted_at=$2,expires_at=$3 WHERE offer_id=$1',[offer.offerId,new Date(clock),new Date(clock+1200000)]);
  const pulse=()=>{clock+=1100;session.lastAcceptT=clock;session.lastActiveMs=clock;world.eventsForState(session);};
  let req=2;
  async function reconnect(){
    session.state='limbo';session.conn=null;clock+=3000;
    await assert.rejects(jobs.finish(account,offer.offerId,req++,playable),/not_eligible/);
    session.state='active';session.conn={};pulse();
    assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1',[offer.offerId])).status,'accepted');
  }
  world.eventsForState(session);await reconnect();pulse();
  session.entity.x=10;for(let i=0;i<60;i++)pulse();await reconnect();
  session.entity.x=20;world.eventsForState(session);pulse();await reconnect();pulse();
  const result=await jobs.finish(account,offer.offerId,req++,playable);assert.equal(result.wage,39000);
  assert.equal((await jobs.finish(account,offer.offerId,req++,playable)).replay,true);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[account])).n,1);
});
