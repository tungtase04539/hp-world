import {seasonAt} from '../../../js/shared/club.js';
import {createTalents,fail} from '../game/talent/core.js';
import {createTalentBridge} from '../game/talent/bridge.js';
import {createLifeEvidence} from '../game/talent/life-evidence.js';
import {createEffectsA,baselineA} from '../game/talent/effects-a.js';
import {instanceStore,lockRank} from '../game/talent/store.js';
import {createHash} from 'node:crypto';
import {ledger} from '../game/quest3_store.js';
import {createKeyedLimiter,ipKey} from '../game/ratelimit.js';
import {uuid} from '../../../js/shared/talent/core.js';
import {publicGroup} from '../game/talent/group/index.js';
import {createGroupClubs} from '../game/talent/group/clubs.js';
import {createGroupPolicy} from '../game/talent/group/policy.js';
import {createProductionGroupAdapters} from '../game/talent/group/production.js';
import {createGroupTalentAdapter} from '../game/talent/group/talents.js';
import {verifyGroupFact} from '../game/talent/group/authority.js';
import {lockCommandAccounts} from '../game/talent/command-locks.js';
import {v2Enabled,loadTalentV2Config,createTalentV2,createRoleWage,subscribeJobs4} from '../game/talent/v2.js';
import {talentParams} from '../../../js/shared/talent/v2.js';
export async function register(app){
 const enabled=v2Enabled(app),v2=enabled?loadTalentV2Config():null;
 let talentV2;
 // Explicit, constant import targets supplied by the six package manifests. Missing
 // packages are recorded and affected commands fail closed during parallel development.
 const optional=async (name,load)=>{try{return await load();}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;app.log?.warn('talent package unavailable',{package:name});return null;}};
 const [a,b,roles,group,effectsB]=await Promise.all([
  optional('A',()=>import('../../../js/shared/talent/branches-a.js')),
  optional('B',()=>import('../../../js/shared/talent/branches-b.js')),
  optional('ROLES',()=>import('../game/talent/roles/index.js')),
  optional('GROUP',()=>import('../game/talent/group/index.js')),
  optional('B effects',()=>import('../game/talent/effects-b.js'))
 ]);
 const modules=app.has('talentModules')?app.get('talentModules'):{...a,...b,roleDefinitions:roles?.roleDefinitions,disciplineDefinitions:group?.disciplineDefinitions,rankFor:group?.rankFor};

 modules.reconcile=async(q,id)=>{
  const claimed=(await q.query("SELECT quest_id,cycle FROM quest_progress WHERE account_id=$1 AND status='claimed'",[id])).rows;
  let changed=false;
  for(const row of claimed)if(/^story\.[1-6]\.3$/.test(row.quest_id)){
   const inserted=await q.one('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING milestone_id',[id,row.quest_id+'.claimed','quest3:'+row.quest_id+':'+row.cycle,Date.now()]);changed ||= !!inserted;
  }
  if(changed)await q.query('UPDATE game.talent_accounts SET revision=revision+1 WHERE account_id=$1',[id]);
 };
 const read=createKeyedLimiter({rate:2,burst:10,max:20000}),write=createKeyedLimiter({rate:2,burst:8,max:20000}),profiles=createKeyedLimiter({rate:1,burst:5,max:20000});
 // Static modules are explicitly injected by the integration bootstrap; never scan disk.
 const talents=createTalents({db:app.db,ledger,modules,...(enabled?{v2}:{}),authority:{
  async activeSession(q,id){if(enabled&&await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted' AND expires_at>now()",[id]))return true;return !!await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>now() UNION ALL SELECT 1 FROM game.talent_members WHERE account_id=$1 AND left_at IS NULL LIMIT 1",[id]);},
  async verifyFact(q,f){
   if(enabled&&['jobs4','talent_v2'].includes(f.evidence.service))return talentV2.verifyFact(q,f);
   if(f.evidence.service==='life')return lifeEvidence.verify(q,f);
   if(f.evidence.service==='jobs3'){
    const row=await q.one("SELECT accepted_at,finished_at FROM job_contracts WHERE account_id=$1 AND offer_id=$2 AND status='done' AND revision=$3",[f.accountId,f.evidence.entityId,f.evidence.revision]);
    return !!row&&f.kind==='contract'&&f.category==='work'&&f.sourceId==='jobs3:'+f.evidence.entityId+':1'&&f.fromMs===new Date(row.accepted_at).getTime()&&f.toMs===new Date(row.finished_at).getTime();
   }
   if(f.evidence.service==='quest3'){
    const row=await q.one("SELECT cycle FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND status='claimed' AND $3='quest3:'||quest_id||':'||cycle",[f.accountId,f.evidence.entityId,f.sourceId]);
    return !!row&&f.kind==='claim'&&f.category==='story'&&f.fromMs===f.toMs&&f.milestone===f.evidence.entityId+'.claimed';
   }
   // LIFE2 evidence remains in the same source transaction; the row is removed only after observe.
   if(f.evidence.service==='life2'){
    const row=await q.one('SELECT expires_at FROM life2_casts WHERE account_id=$1 AND cast_at=$2',[f.accountId,new Date(f.fromMs)]);
    return !!row&&f.kind==='reel'&&f.category==='leisure'&&f.sourceId==='life2:'+f.evidence.entityId+':1'&&f.toMs<=new Date(row.expires_at).getTime();
   }
   if(f.evidence.service==='talent_group') {
    return verifyGroupFact(q,f);
   }
   if(app.has('talentAdapters')&&app.get('talentAdapters').facts?.verifyFact)return app.get('talentAdapters').facts.verifyFact(q,f);
   fail('service_unavailable');
  }
 },identity:{async canView(viewer,id){return uuid(id)&&!await app.db.one('SELECT 1 FROM social_blocks WHERE (account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1)',[viewer,id]);}}});
 const bridge=createTalentBridge({db:app.db,talents,publish:event=>app.bus.emit(event.name,event),...(enabled?{
  v2,payWork:createRoleWage({economy:v2.economy,tables:v2.tables,ledger,authority:{context:(id,options)=>app.has('quest3Authority')?app.get('quest3Authority').context(id,options):null}}),
  afterAppend:(...args)=>talentV2.afterAppend(...args)
 }:{})});
 if(enabled){
  talentV2=createTalentV2({economy:v2.economy,bridge});
  const legacyReconcile=modules.reconcile;
  modules.reconcile=async(q,id)=>{
   await legacyReconcile(q,id);
   const claimed=(await q.query("SELECT quest_id,cycle FROM quest_progress WHERE account_id=$1 AND status='claimed' AND quest_id=ANY($2::text[])",[id,v2.claims.map(row=>row.lastQuestId)])).rows;
   for(const row of claimed)await bridge.questClaimed(q,id,row.quest_id,row.cycle);
   await talentV2.reconcile(q,id);
  };
  app.provide('talentV2',Object.freeze({params:async(q,id,target)=>talentParams((await talents.stateInTransaction(q,id)).nodes,target)}));
  app.bus.on('start',()=>{
   const off=subscribeJobs4({bus:app.get('v2bus'),db:app.db,jobs4Finished:talentV2.jobs4Finished,u18AtShiftStart:talentV2.u18AtShiftStart,
    log:error=>app.log?.warn('talent v2 completion failed',{error:error.message})});
   app.onStop(off);
  });
 }
 const lifeEvidence=createLifeEvidence({append:bridge.append});
 bridge.lifeAction=lifeEvidence.action;
 bridge.lifeRun=lifeEvidence.run;bridge.lifeBonus=lifeEvidence.bonus;
 const effectsA=createEffectsA({authority:{snapshot:talents.stateInTransaction,
  async context(q,id){return await q.one('SELECT 1 FROM player_quan WHERE account_id=$1',[id])?{catalogVersion:'talent-1',activity:'recipe'}:null;}
 },baselines:{resolve:async()=>baselineA}});
 bridge.quanPreview=async(q,id)=>{
  const effects=await effectsA.resolve(q,id,{});
  return {steps:effects.values['craft.preview_steps']||0};
 };
 bridge.reelExpiry=async(q,id,cast)=>{const s=await talents.stateInTransaction(q,id);if(!s.nodes.includes('river.t2'))return cast.baselineExpiresAt;if(!effectsB?.reelDeadlineB)fail('service_unavailable');return effectsB.reelDeadlineB(s,cast);};app.provide('talents',talents);app.provide('talentBridge',bridge);app.db.talentHooks=bridge;
 bridge.lifeParameters=async(q,id,activity,base)=>{
  if(!effectsB?.parametersB)fail('service_unavailable');
  const snapshot=await talents.stateInTransaction(q,id);
  return effectsB.parametersB(snapshot,{activity},base).values;
 };
 const instances=instanceStore(),production=createProductionGroupAdapters({sessions:app.has('sessions')?app.get('sessions'):null,monotonicNow:()=>app.nowMs()}),groupTalent=createGroupTalentAdapter({observe:bridge.append,intervals:production.intervals}),deps={clock:{now:Date.now},instances,workSlots:bridge.workSlots,clubs:createGroupClubs(),authority:production.authority,inventory:production.inventory,photos:production.photos,
  positions:{async accepted(q,id){
   const session=app.has('sessions')?app.get('sessions').byAccount.get(id):null,age=app.nowMs()-(session?.lastAcceptT??-Infinity);
   if(session?.state!=='active'||!session.entity||session.v?.pending||age<0||age>2500)return null;
   const epoch=Number(session.corrEpoch)||0,at=Date.now()-age;
   if(app.has('interiors')){let presence;try{presence=await app.get('interiors').presence(q,id);}catch(e){if(e.message!=='not_in_room')throw e;}
    if(presence){const place=await app.get('interiors').resolve(q,presence.location);return place?{x:place.x,z:place.z,room:presence.location,epoch,at}:null;}}
   return {x:session.entity.x,z:session.entity.z,room:null,epoch,at};
  }},
  policy:{...createGroupPolicy(),async canPlay(q,id){const a=await q.one('SELECT status,age_band FROM accounts WHERE id=$1',[id]);if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))return {allowed:false,ranked:false};const c=app.has('quest3Authority')?await app.get('quest3Authority').context(id,{q}):null;return {allowed:!!c?.canPlay&&!c.dailyLimitReached,ranked:false};}},
  talents:{roles:instances,stateInTransaction:talents.stateInTransaction,snapshot:talents.stateInTransaction,
   modifiers:async(q,s,c)=>talents.rankModifiers(s,c.discipline),
   observeGroup:groupTalent.observeGroup,
   lockRank:async(q,id,discipline,rank)=>{const s=await talents.stateInTransaction(q,id),season=String(seasonAt(Date.now()));return lockRank(q,id,season,discipline,rank,s.earnedPoints,createHash('sha256').update(JSON.stringify(s.nodes)).digest('hex'));}}
 };
 app.provide('talentGroupWorld',production.world);
 app.provide('talentGroupCapture',async(q,{instanceId,accountId,captureId,photoId})=>{
  const s=await instances.load(q,instanceId);
  if(!s)fail('not_eligible');
  s.authorityState=await production.authority.capture(q,{instance:s,accountId,captureId,photoId});
  s.stepProgress={...s.stepProgress,photoId}; // GET groups recovers a lost upload response.
  s.revision++;await instances.save(q,s);
 });
 // Concrete legacy adapters may be installed by bootstrap; missing capabilities
 // are deliberately absent so modules return service_unavailable before mutation.
 if(app.has('talentAdapters')){const extra=app.get('talentAdapters');for(const [k,v] of Object.entries(extra))deps[k]={...deps[k],...v};}
 if(roles){const r=roles.createRoleModule(deps);modules.role={validate:(_q,_id,b)=>{for(const method of ['rolePlan','prepareRole','activateRole','verifyRoleAction','closeRole'])if(typeof deps.policy?.[method]!=='function')fail('service_unavailable');return r.validate(b);},...Object.fromEntries(['create','join','action','leave'].map(name=>[name,(q,accountId,b)=>r[name]({q,accountId,...b})]))};}
 if(group){const g=group.createGroupModule(deps);modules.group={...g,validate(q,id,b){
  for(const [object,method] of [[deps.authority,'step'],[deps.authority,'completion'],[deps.inventory,'reserve'],[deps.inventory,'consume'],[deps.clubs,'award'],[deps.clubs,'membership']])if(typeof object?.[method]!=='function')fail('service_unavailable');
  return g.validate(q,id,b);
 }};
  // Account erasure enters through CORE's public talents.erase. Run GROUP's
  // release/cancel path first while the account and its roster are lockable,
  // then remove the normalized talent rows in the same transaction.
  const eraseCore=talents.erase;talents.erase=async(q,id)=>{await modules.group.erase(q,id);return eraseCore(q,id);};
 }

 app.bus.on('start',()=>app.timers.every(5000,'talent_outbox',()=>bridge.replay().catch(()=>app.log?.warn('talent outbox unavailable'))));
 // Outside STATE/tick: lost sessions get the same 60s replacement window as
 // explicit leave. Expiry/refunds and member release share ordered source locks.
 app.bus.on('start',()=>app.timers.every(5000,'talent_group_maintenance',async()=>{
  if(!modules.group?.maintenance)return;
   try {
    const rows=(await app.db.query("SELECT id,owner_id FROM game.talent_instances WHERE kind='group' AND state='active' ORDER BY id LIMIT 200")).rows;
    for(const row of rows)try{await app.db.tx(async q=>{await lockCommandAccounts(q,row.owner_id,{instanceId:row.id});await modules.group.maintenance(q,{instanceId:row.id});});}
    catch(error){app.log?.warn('talent group maintenance instance failed',{instanceId:row.id,error:error.message});}
   }catch{app.log?.warn('talent group maintenance unavailable');}
 }));
 async function account(req,limiter){
  if(!limiter.take('ip:'+ipKey(req.ip)))throw Object.assign(Error('rate_limited'),{status:429});
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1],claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!uuid(claims?.sub))throw Object.assign(Error('unauthorized'),{status:401});
  if(!limiter.take('account:'+claims.sub))throw Object.assign(Error('rate_limited'),{status:429});
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))fail('not_eligible');
  if(!app.has('quest3Authority'))fail('service_unavailable');const ctx=await app.get('quest3Authority').context(claims.sub);if(!ctx?.canPlay||ctx.dailyLimitReached)fail('not_eligible');return claims.sub;
 }
 const safe=fn=>async(req,res)=>{try{return await fn(req,res);}catch(e){return res.json({ok:false,code:e.status?e.message:'service_unavailable',retryable:e.retryable??[409,429,503].includes(e.status||503),serverNow:Date.now()},e.status||503);}};
 app.http.get('/v1/talents',safe(async req=>talents.state(await account(req,read))));
 // Resume only sessions the caller belongs to; never expose private module state.
 app.http.get('/v1/talents/groups',safe(async(req,res)=>{
  const id=await account(req,read);
  const sessions=await app.db.tx(async q=>instances.forAccount(q,id));
  return res.json({ok:true,accountId:id,groups:sessions.filter(s=>s?.kind==='group').map(publicGroup)},200,{'cache-control':'private, no-store'});
 }));
 app.http.get('/v1/talents/catalog',safe(async req=>{await account(req,read);return talents.catalog();}));
 app.http.get('/v1/talents/profile/:accountId',safe(async req=>talents.profile(await account(req,profiles),req.params.accountId)));
 app.http.post('/v1/talents/command',safe(async req=>talents.command(await account(req,write),req.json)),{bodyLimit:4096});
}
