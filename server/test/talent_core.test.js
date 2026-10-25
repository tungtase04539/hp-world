import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {createTalentBridge} from '../src/game/talent/bridge.js';
import {ledger} from '../src/game/quest3_store.js';
import {BRANCHES,threshold,levelFor} from '../../js/shared/talent/core.js';
const nodes=BRANCHES.flatMap(branchId=>[1,2,3,4,5].map(tier=>({id:branchId+'.t'+tier,branchId,tier,cost:[1,2,2,2,3][tier-1],minLevel:[1,3,5,8,10][tier-1],requires:tier===1?[]:[branchId+'.t'+(tier-1)],effects:[],testOnly:true})));
const modules={nodesA:nodes.slice(0,20),nodesB:nodes.slice(20)};
const body=(kind,expectedRevision,extra={})=>({apiVersion:1,reqId:crypto.randomUUID(),kind,expectedRevision,...extra});
async function setup(t){const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;let time=Date.UTC(2026,9,26,8);const authority={activeSession:async()=>false,trialVerified:async()=>true,verifyFact:async()=>true};const args={db,modules,authority,ledger,now:()=>time};return {db,id,args,svc:createTalents(args),clock:v=>time=v,now:()=>time};}
function fact(id,from,to,key='one',category='work'){return {accountId:id,sourceId:'jobs3:'+key+':1',category,kind:'contract',fromMs:from,toMs:to,activeSeconds:(to-from)/1000,evidence:{service:'jobs3',entityId:key}};}
test('TAL CORE: thresholds, overlap, fractional packets, day split and category caps',async t=>{
 const {db,id,svc,now}=await setup(t);for(let l=0;l<=20;l++)assert.equal(levelFor(threshold(l)),l);
 const end=now(),start=end-120000;
 await assert.rejects(svc.observe(db,fact(id,start,end,'global-db-refused')),/bad_payload/);
 await assert.rejects(db.tx(q=>svc.observe(q,{...fact(id,start,end,'private-field'),chat:'not persisted'})),/bad_payload/);
 await db.tx(q=>svc.observe(q,fact(id,start,end)));
 assert.equal((await svc.state(id)).xp,10);
 assert.equal((await db.tx(q=>svc.observe(q,fact(id,start,end)))).duplicate,true);
 await db.tx(q=>svc.observe(q,fact(id,start,end,'overlap')));assert.equal((await svc.state(id)).xp,10);
 for(let i=0;i<12;i++)await db.tx(q=>svc.observe(q,fact(id,end-200000-i*1000,end-199000-i*1000,'fraction'+i)));
 assert.equal((await svc.state(id)).xp,11);
 await assert.rejects(db.tx(async q=>{await svc.observe(q,fact(id,end-400000,end-300000,'rollback'));throw Error('rollback');}),/rollback/);
 assert.equal((await svc.state(id)).xp,11);
 const midnight=Date.UTC(2026,9,25,17);await db.tx(q=>svc.observe(q,fact(id,midnight-60000,midnight+60000,'vn')));
 assert.equal((await db.one('SELECT xp FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[id,'2026-10-25'])).xp,5);
 await db.tx(q=>svc.observe(q,fact(id,end-7200000,end-3600000,'explore','explore')));
 assert.equal((await db.one('SELECT category_counts FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[id,'2026-10-26'])).category_counts.explore,2400);
});
test('TAL CORE: two service instances serialize last point; receipt precedes revision/catalog; changed intent denied',async t=>{
 const {db,id,svc,args}=await setup(t);await svc.state(id);await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
 let s=(await svc.command(id,body('choose_branch',0,{branchId:'craft'}))).snapshot;
 const other=createTalents(args),cmd=body('learn',s.revision,{nodeId:'craft.t1'});
 const race=await Promise.allSettled([svc.command(id,cmd),other.command(id,body('learn',s.revision,{nodeId:'craft.t1'}))]);assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
 const replay=await createTalents({...args,modules:{}}).command(id,cmd);assert.equal(replay.snapshot.spentPoints,1);
 await assert.rejects(other.command(id,{...cmd,nodeId:'trade.t1'}),/req_reused/);
 await assert.rejects(other.command(id,{...body('set_icon',2,{visible:true}),xp:99}),/bad_payload/);
 await assert.rejects(other.command(id,body('role_action',2,{instanceId:crypto.randomUUID(),actionId:'perform',payload:{completed:true}})),/bad_payload/);
 await assert.rejects(other.command(id,body('role_create',2,{roleId:'craft',config:{}})),/service_unavailable/);
});
test('TAL CORE: respec loses ACK, charges once, exact 168 hours, invalid allocation rolls back',async t=>{
 const {db,id,svc,clock,now}=await setup(t);await svc.state(id);await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
 await db.tx(q=>ledger(q,id,'fixture','fixture',100000));
 await svc.command(id,body('choose_branch',0,{branchId:'craft'}));await svc.command(id,body('learn',1,{nodeId:'craft.t1'}));
 const cmd=body('respec_request',2);const a=await svc.command(id,cmd);assert.deepEqual(await svc.command(id,cmd),a);
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='talent_respec'")).n,1);
 assert.equal((await db.one('SELECT balance FROM wallet_ledger ORDER BY id DESC LIMIT 1')).balance,70000);
 const ready=a.snapshot.respec.readyAt;assert.equal(ready-now(),604800000);clock(ready-1);
 await assert.rejects(svc.command(id,body('respec_apply',3,{nodes:[],primaryRole:null})),/respec_waiting/);clock(ready);
 await assert.rejects(svc.command(id,body('respec_apply',3,{nodes:['craft.t2'],primaryRole:null})),/story_required/);
 const apply=body('respec_apply',3,{nodes:[],primaryRole:null});const done=await svc.command(id,apply);assert.equal(done.snapshot.spentPoints,0);assert.deepEqual(await svc.command(id,apply),done);
});
test('TAL CORE: outbox replay and erase retain source dedupe, no duplicate reward',async t=>{
 const {db,id,svc,now}=await setup(t),bridge=createTalentBridge({db,talents:svc,now});const f=fact(id,now()-60000,now(),'outbox');
 await db.query('INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3)',[id,f.sourceId,JSON.stringify(f)]);
 await bridge.replay();await bridge.replay();assert.equal((await svc.state(id)).xp,5);
 await db.query("UPDATE game.talent_outbox SET status='pending'");await bridge.replay();assert.equal((await svc.state(id)).xp,5);
 await db.tx(q=>svc.erase(q,id));assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_outbox')).n,0);assert.ok(await db.one('SELECT id FROM accounts WHERE id=$1',[id]));
});

test('TAL CORE: late group 25 percent belongs to original VN day, overlapping bonus cannot repeat',async t=>{
 const {db,id,svc,now}=await setup(t);const end=Date.UTC(2026,9,25,16),start=end-120000;
 await db.tx(q=>svc.observe(q,fact(id,start,end,'group-base')));
 const bonus={...fact(id,start,end,'bonus'),sourceId:'talent_group:one:1',kind:'group_bonus',instanceId:crypto.randomUUID(),evidence:{service:'talent_group',entityId:'one'}};
 await db.tx(q=>svc.observe(q,bonus));await db.tx(q=>svc.observe(q,{...bonus,sourceId:'talent_group:two:1'}));
 assert.equal((await svc.state(id)).xp,12);assert.equal((await svc.state(id)).daily.xp,0);
 assert.equal((await db.one('SELECT xp FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[id,'2026-10-25'])).xp,12);
});

test('TAL CORE: 719 to720 daily boundary and5800 lifetime/20point cap',async t=>{
 const {db,id,svc,now}=await setup(t);await svc.state(id);await db.query('UPDATE game.talent_accounts SET xp=719,level=5 WHERE account_id=$1',[id]);
 await db.query("INSERT INTO game.talent_daily(account_id,vn_day,eligible_seconds,xp) VALUES($1,'2026-10-26',14340,719)",[id]);
 await db.tx(q=>svc.observe(q,fact(id,now()-60000,now(),'last-daily-minute')));assert.equal((await svc.state(id)).daily.xp,720);
 await db.tx(q=>svc.observe(q,fact(id,now()-3600000,now()-60000,'after-daily-cap')));assert.equal((await svc.state(id)).daily.xp,720);
 for(let day=1;day<=10;day++){const end=now()-day*86400000;await db.tx(q=>svc.observe(q,fact(id,end-14400000,end,'cap-day-'+day)));}
 const s=await svc.state(id);assert.equal(s.xp,5800);assert.equal(s.level,20);assert.equal(s.earnedPoints,20);assert.equal(s.nextXp,null);
});

test('TAL CORE: one millisecond packets and fractional group packets conserve exact XP',async t=>{
 const {db,id,svc,now}=await setup(t),end=now(),start=end-48000;
 await db.tx(q=>svc.observe(q,fact(id,start,end,'exact-base')));
 for(let i=0;i<48;i++)await db.tx(q=>svc.observe(q,{...fact(id,start+i*1000,start+(i+1)*1000,'exact-'+i),sourceId:'talent_group:exact-'+i+':1',kind:'group_bonus',instanceId:crypto.randomUUID(),evidence:{service:'talent_group',entityId:'exact'}}));
 assert.equal((await svc.state(id)).xp,5);
});
