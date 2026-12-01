import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createTalents} from '../src/game/talent/core.js';
import {createTalentBridge} from '../src/game/talent/bridge.js';
import {createLifeEvidence} from '../src/game/talent/life-evidence.js';
import {createLife} from '../src/game/life.js';
import {LIFE_POINTS,LAP_POINTS} from '../../js/shared/life.js';
import * as a from '../../js/shared/talent/branches-a.js';
import * as b from '../../js/shared/talent/branches-b.js';
import {unlocked,branchChapter,chapterTitles} from '../../js/shared/talent/core.js';
import {bootTestServer} from './helpers/client.mjs';
import {cookingPreview} from '../../js/shared/quan.js';
import {chooseMove} from '../../js/shared/xiangqi.js';
import {ledger} from '../src/game/quest3_store.js';

const cmd=(kind,revision,extra)=>({apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:revision,kind,...extra});
async function fixture(t){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 let time=Date.UTC(2026,9,26,22),evidence;
 const svc=createTalents({db,now:()=>time,modules:{...a,...b},authority:{activeSession:async()=>false,verifyFact:(q,f)=>evidence.verify(q,f)}});
 const bridge=createTalentBridge({db,talents:svc,now:()=>time});
 evidence=createLifeEvidence({append:bridge.append,now:()=>time});bridge.lifeAction=evidence.action;db.talentHooks=bridge;
 const ids=[];for(let n=0;n<4;n++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
 return {db,svc,evidence,ids,now:()=>time,at:v=>time=v};
}

test('F-TALENT tour: after using first choice, chapter 5 opens craft; chapter 4 opens driving/river',async t=>{
 const {db,svc,ids:[id]}=await fixture(t);await svc.state(id);
 await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
 await db.query("INSERT INTO game.talent_unlocks VALUES($1,'story.1.3.claimed','test',0)",[id]);
 await svc.command(id,cmd('choose_branch',0,{branchId:'arts'}));
 await db.query("INSERT INTO game.talent_unlocks VALUES($1,'story.5.3.claimed','test',0)",[id]);
 const s=await svc.state(id);assert.ok(s.unlockedBranches.includes('arts'));assert.ok(s.unlockedBranches.includes('craft'));
 for(const branchId of ['drive','river'])await assert.rejects(svc.command(id,cmd('learn',s.revision,{nodeId:branchId+'.t1'})),/story_required/);
 const learned=await svc.command(id,cmd('learn',s.revision,{nodeId:'craft.t1'}));assert.ok(learned.snapshot.nodes.includes('craft.t1'));
 assert.deepEqual(unlocked(['story.4.3.claimed']),['drive','river']);
 assert.equal(branchChapter('craft'),5);assert.equal(branchChapter('drive'),4);assert.equal(branchChapter('river'),4);
 assert.equal(chapterTitles[2].vi,'Dãy mái ngói');assert.equal(chapterTitles[4].vi,'Hồ và phố Tam Bạc');
});

test('F-TALENT LIFE source: valid rhythm earns XP, poll/missed beat/replay/AFK/rollback do not',async t=>{
 const {db,svc,ids:[id,idle],now,at}=await fixture(t),point=LIFE_POINTS.find(p=>p.id==='exercise-opera');
 const life=createLife({db,position:()=>({...point,epoch:1,channel:1}),now,hour:()=>6});
 let seq=0;const action=(action)=>life.command(id,{action,point:point.id,requestId:'review-'+String(++seq).padStart(5,'0')});
 const start=now();await action('exercise');await action('beat');
 for(let offset=1000;offset<60000;offset+=1000){at(start+offset);await action('beat');}at(start+60000);
 const request={action:'beat',point:point.id,requestId:'review-repeat'};
 await life.command(id,request);assert.equal((await svc.state(id)).xp,0);
 await life.command(id,request);assert.equal((await svc.state(id)).xp,0);
 for(let offset=61000;offset<120000;offset+=1000){at(start+offset);await action('beat');}
 at(start+120000);await action('poll');assert.equal((await svc.state(id)).xp,0);
 at(start+120300);await action('beat');assert.equal((await svc.state(id)).xp,0);
 at(start+121000);const original=db.talentHooks.lifeAction;db.talentHooks.lifeAction=async(...args)=>{await original(...args);throw Error('review_rollback');};
 await assert.rejects(action('beat'),/review_rollback/);assert.equal((await svc.state(id)).xp,0);db.talentHooks.lifeAction=original;
 await action('beat');assert.equal((await svc.state(id)).xp,10);
 const cursor=(await db.one('SELECT state FROM life_progress WHERE account_id=$1',[id])).state.talentActivity;
 at(cursor.at+300000);await db.tx(q=>db.talentHooks.lifeAction(q,{id,requestId:'afk',kind:'rhythm',scope:cursor.scope,epoch:cursor.epoch,cursor}));
 assert.equal((await svc.state(id)).xp,10);
 const idleStart=now(),idleCursor=await db.tx(q=>db.talentHooks.lifeAction(q,{id:idle,requestId:'idle-start',kind:'rhythm',scope:'idle',epoch:1}));
 at(idleStart+120000);await db.tx(q=>db.talentHooks.lifeAction(q,{id:idle,requestId:'idle-end',kind:'rhythm',scope:'idle',epoch:1,cursor:idleCursor}));
 assert.equal((await svc.state(idle)).xp,0); // Two hits with two minutes of silence are not a rhythm chain.
 const f=(await db.one('SELECT fact FROM game.talent_life_facts WHERE account_id=$1 LIMIT 1',[id])).fact;
 await assert.rejects(db.tx(q=>svc.observe(q,{...f,sourceId:'life:forged',toMs:f.toMs+1,activeSeconds:f.activeSeconds+.001})),/not_eligible/);
});

test('F-TALENT LIFE co-play: late evidence, 2/3/4 humans, guild before start, midnight, duplicate tabs',async t=>{
 const {db,svc,evidence,ids,at}=await fixture(t),midnight=Date.UTC(2026,9,26,17),start=midnight-60000;
 const clubId=crypto.randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Review guild','{}')",[clubId]);
 for(const id of ids)await db.query("INSERT INTO game.club_members(account_id,club_id,role,joined_at) VALUES($1,$2,'member',$3)",[id,clubId,new Date(start-1000)]);
 const cursors=new Map();at(start);
 for(const id of ids)cursors.set(id,await db.tx(q=>evidence.action(q,{id,requestId:crypto.randomUUID(),kind:'rhythm',scope:'review-session',epoch:1})));
 for(let offset=2000;offset<120000;offset+=2000){at(start+offset);for(const id of ids)cursors.set(id,await db.tx(q=>evidence.action(q,{id,requestId:crypto.randomUUID(),kind:'rhythm',scope:'review-session',epoch:1,cursor:cursors.get(id)})));}
 at(midnight+60000);
 for(let n=0;n<4;n++){
  const id=ids[n],requestId=crypto.randomUUID(),args={id,requestId,kind:'rhythm',scope:'review-session',epoch:1,cursor:cursors.get(id)};
  await db.tx(q=>evidence.action(q,args));
  assert.equal((await svc.state(ids[0])).xp,[10,14,16,16][n]); // rounding once per VN day: 2*floor(5*(1+pct/100))
  const before=(await svc.state(id)).xp;await db.tx(q=>evidence.action(q,args));assert.equal((await svc.state(id)).xp,before);
 }
 for(const id of ids){assert.equal((await svc.state(id)).xp,16);assert.equal((await db.one("SELECT SUM(group_bonus_xp) AS xp FROM game.talent_activity_intervals WHERE account_id=$1",[id])).xp,6);}
 assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger')).n,0);
 // Neither different scopes nor invalid epochs inherit a prior interval.
 at(midnight+120000);const old=(await svc.state(ids[0])).xp;
 await db.tx(q=>evidence.action(q,{id:ids[0],requestId:crypto.randomUUID(),kind:'rhythm',scope:'elsewhere',epoch:1,cursor:cursors.get(ids[0])}));
 await db.tx(q=>evidence.action(q,{id:ids[0],requestId:crypto.randomUUID(),kind:'rhythm',scope:'review-session',epoch:2,cursor:cursors.get(ids[0])}));
 assert.equal((await svc.state(ids[0])).xp,old);
 // A member who rejoins during the interval receives only the two-human bonus.
 const later=midnight+180000;at(later);const lateCursors=[];
 for(const id of ids.slice(0,2))lateCursors.push(await db.tx(q=>evidence.action(q,{id,requestId:crypto.randomUUID(),kind:'rhythm',scope:'late-guild',epoch:1})));
 await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[ids[1],new Date(later+60000)]);
 for(let offset=2000;offset<120000;offset+=2000){at(later+offset);for(let n=0;n<2;n++)lateCursors[n]=await db.tx(q=>evidence.action(q,{id:ids[n],requestId:crypto.randomUUID(),kind:'rhythm',scope:'late-guild',epoch:1,cursor:lateCursors[n]}));}
 at(later+120000);const beforeLate=(await svc.state(ids[0])).xp;
 for(let n=0;n<2;n++)await db.tx(q=>evidence.action(q,{id:ids[n],requestId:crypto.randomUUID(),kind:'rhythm',scope:'late-guild',epoch:1,cursor:lateCursors[n]}));
 assert.equal((await svc.state(ids[0])).xp-beforeLate,12);
 await db.tx(q=>svc.erase(q,ids[0]));assert.equal((await db.one('SELECT count(*)::int n FROM game.talent_life_facts WHERE account_id=$1',[ids[0]])).n,0);
});

test('F-TALENT craft.t1 learn ACK reaches the installed QUAN effect factory',async t=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'});t.after(()=>s.app.stop());
 const db=s.app.db,id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO player_quan(account_id,name,zone,x,z,dish_id,ingredients) VALUES($1,'Review stall','cho_sat',0,0,'banh_mi_cay',2)",[id]);
 const talents=s.app.get('talents'),quan=s.app.get('quan');await talents.state(id);
 assert.equal((await quan.state(id)).cookingPreview.steps,0);
 await db.query('UPDATE game.talent_accounts SET xp=100,level=1 WHERE account_id=$1',[id]);
 await db.query("INSERT INTO game.talent_unlocks VALUES($1,'story.5.3.claimed','test',0)",[id]);
 const learned=await talents.command(id,cmd('learn',0,{nodeId:'craft.t1'}));assert.ok(learned.snapshot.nodes.includes('craft.t1'));
 assert.equal((await quan.state(id)).cookingPreview.steps,3);
 assert.equal(cookingPreview('banh_mi_cay').length,3);assert.equal(cookingPreview('banh_da_cua')[0].en,'Choose five ingredients');
 await db.tx(q=>ledger(q,id,'review-opening','fixture',30000));
 await talents.command(id,cmd('respec_apply',learned.snapshot.revision,{nodes:[],primaryRole:null}));
 assert.equal((await quan.state(id)).cookingPreview.steps,0);
});

test('F-TALENT source gameplay: NPC chess, shuttle rally and observed lake checkpoints earn evidenced XP',async t=>{
 const {db,svc,ids,now,at}=await fixture(t);let pos={},seq=0;
 const life=createLife({db,position:()=>pos,now,hour:()=>6});
 const run=(id,point,action,extra={})=>life.command(id,{point,action,requestId:'source-'+String(++seq).padStart(6,'0'),...extra});
 const chess=LIFE_POINTS.find(p=>p.kind==='chess'),start=now();pos={...chess,epoch:1,channel:1};
 let r=await run(ids[0],chess.id,'join',{npc:true});
 for(let turn=0;turn<4;turn++){
  if(turn)for(const offset of [20000,40000,60000]){at(start+(turn-1)*60000+offset);await run(ids[0],chess.id,'poll');}
  const [from,to]=chooseMove(r.game,1);r=await run(ids[0],chess.id,'move',{from,to});
  if(turn<3)assert.equal((await svc.state(ids[0])).xp,0);
 }
 assert.equal((await svc.state(ids[0])).xp,15);
 assert.equal((await db.one("SELECT COALESCE(SUM(group_bonus_xp),0) n FROM game.talent_activity_intervals WHERE account_id=$1",[ids[0]])).n,0);
 const shuttle=LIFE_POINTS.find(p=>p.kind==='shuttle');pos={...shuttle,epoch:1,channel:1};const rallyStart=now();await run(ids[1],shuttle.id,'join');
 for(let n=0;n<41;n++){
  at(rallyStart+1600+n*3200);await run(ids[1],shuttle.id,'kick');
  at(rallyStart+3200+n*3200);await run(ids[1],shuttle.id,'poll');
 }
 assert.equal((await svc.state(ids[1])).xp,10);
 pos={...LAP_POINTS[0],epoch:1,channel:1,mode:0};await run(ids[2],'exercise-lake','walk');
 for(let n=1;n<LAP_POINTS.length;n++){
  const old=pos,target=LAP_POINTS[n],duration=Math.ceil(Math.hypot(target.x-old.x,target.z-old.z)/3)*1000,from=now();
  for(let elapsed=500;elapsed<=duration;elapsed+=500){at(from+elapsed);pos={...old,x:old.x+(target.x-old.x)*elapsed/duration,z:old.z+(target.z-old.z)*elapsed/duration};life.observe();}
  await run(ids[2],'exercise-lake','walk');
 }
 assert.ok((await svc.state(ids[2])).xp>20);
 assert.ok(await db.one("SELECT 1 FROM life_achievements WHERE account_id=$1 AND achievement='lake_lap'",[ids[2]]));
 const before=(await svc.state(ids[2])).xp;
 await run(ids[2],'exercise-lake','walk');pos={...pos,mode:1};life.observe();pos={...pos,...LAP_POINTS[1],mode:0};
 await assert.rejects(run(ids[2],'exercise-lake','walk'),/restart_lap/);assert.equal((await svc.state(ids[2])).xp,before);
});

test('F-TALENT ordinary four-person LIFE room forwards real overlap into C3 exactly once',async t=>{
 const {db,svc,ids,now,at}=await fixture(t),point=LIFE_POINTS.find(p=>p.id==='exercise-opera'),start=now();
 const life=createLife({db,position:()=>({...point,epoch:1,channel:1}),now,hour:()=>6});let seq=0;
 const run=(id,action)=>life.command(id,{point:point.id,action,requestId:'room-'+String(++seq).padStart(6,'0')});
 for(const id of ids){await run(id,'exercise');await run(id,'beat');}
 for(let offset=2000;offset<120000;offset+=2000){at(start+offset);for(const id of ids)await run(id,'beat');}
 at(start+120000);for(const id of ids)await run(id,'beat');
 for(const id of ids){assert.equal((await svc.state(id)).xp,15);assert.equal((await db.one('SELECT SUM(group_bonus_xp) AS xp FROM game.talent_activity_intervals WHERE account_id=$1',[id])).xp,5);}
});
