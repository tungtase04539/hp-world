import {branchDefinitions} from '../../../../js/shared/talent/text.js';
import {createHash,randomUUID} from 'node:crypto';
import {BRANCHES,CATALOG_VERSION,uuid,canonical,validateCatalog,validateAllocation,splitDays,subtractInterval,levelFor,vnDay,xpUnits} from '../../../../js/shared/talent/core.js';
import {lockAccount,snapshot as storeSnapshot,erase} from './store.js';
import {lockCommandAccounts} from './command-locks.js';
import {V2_EFFECTS} from '../../../../js/shared/talent/v2.js';
const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
const codes={bad_payload:400,not_eligible:403,revision_conflict:409,req_reused:409,active_session:409,insufficient_points:422,story_required:422,insufficient_money:422,service_unavailable:503};
export function fail(code){throw Object.assign(Error(code),{status:codes[code]||503,retryable:['service_unavailable','revision_conflict'].includes(code)});}
const fields={choose_branch:['branchId'],learn:['nodeId'],set_primary:['branchId'],set_icon:['visible'],respec_apply:['nodes','primaryRole'],role_create:['roleId','config'],role_join:['instanceId'],role_action:['instanceId','actionId','payload'],role_leave:['instanceId'],group_create:['missionId','ranked'],group_join:['instanceId','roleId'],group_action:['instanceId','actionId','payload'],group_leave:['instanceId']};
export function validateCommand(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||!uuid(b.reqId)||b.apiVersion!==1||!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<0||!Object.hasOwn(fields,b.kind))fail('bad_payload');
 const allowed=['apiVersion','reqId','expectedRevision','kind',...fields[b.kind]];
 if(Object.keys(b).some(k=>!allowed.includes(k))||fields[b.kind].some(k=>!Object.hasOwn(b,k))||Buffer.byteLength(JSON.stringify(b))>4096)fail('bad_payload');
 if(['choose_branch','set_primary'].includes(b.kind)&&!(b.kind==='set_primary'&&b.branchId===null)&&!BRANCHES.includes(b.branchId))fail('bad_payload');
 if(b.kind==='set_icon'&&typeof b.visible!=='boolean'||b.kind==='learn'&&(typeof b.nodeId!=='string'||!/^([a-z]+)\.t[1-5]$/.test(b.nodeId)))fail('bad_payload');
 if(b.kind==='respec_apply'&&(!Array.isArray(b.nodes)||b.nodes.length>40||!b.nodes.every(n=>typeof n==='string')||b.primaryRole!==null&&!BRANCHES.includes(b.primaryRole)))fail('bad_payload');
 if((b.kind==='role_create'||b.kind==='group_join')&&!BRANCHES.includes(b.roleId))fail('bad_payload');
 if(b.kind==='group_create'&&(!['dinner','river_guests','street_lights','neighborhood_games'].includes(b.missionId)||typeof b.ranked!=='boolean'))fail('bad_payload');
 if(b.kind==='role_create'&&(!b.config||typeof b.config!=='object'||Array.isArray(b.config)||Object.entries(b.config).some(([k,v])=>!['pointId','routeId','format'].includes(k)||typeof v!=='string'||v.length>160)))fail('bad_payload');
 if(b.kind.endsWith('_join')||b.kind.endsWith('_leave')||b.kind.endsWith('_action'))if(!uuid(b.instanceId))fail('bad_payload');
 if(b.kind.endsWith('_action')){
  const actions=b.kind.startsWith('role')?['prepare','assign','ready','perform','checkpoint','finish']:['ready','assign','perform','checkpoint','finish'];
  if(!actions.includes(b.actionId)||!b.payload||typeof b.payload!=='object'||Array.isArray(b.payload)||Object.entries(b.payload).some(([k,v])=>!['stepId','targetId','optionId','memberId','itemId','quantity','photoId'].includes(k)||(k==='quantity'?!Number.isInteger(v)||v<1||v>99:typeof v!=='string'||v.length>160)))fail('bad_payload');
 }
}
export function createTalents({db,now=Date.now,ledger,authority,identity,modules={},v2}={}){
 const catalog=()=>validateCatalog([...(modules.nodesA||[]),...(modules.nodesB||[])]);
 async function snapshot(q,id,time){
  const value=await storeSnapshot(q,id,time);
  if(v2?.enabled===true){
   const free=await q.one('SELECT used_at FROM game.v2_talent_free_respec WHERE account_id=$1',[id]);
   value.freeRespecAvailable=!free;
   if(free)value.respec.lastAppliedAt=Math.max(value.respec.lastAppliedAt??0,Number(free.used_at));
  }
  if(modules.rankFor&&modules.disciplineDefinitions){
   for(const discipline of modules.disciplineDefinitions){const floor=value.rank[discipline.id]?.floor||'rookie';value.rank[discipline.id]={floor,effective:modules.rankFor({earnedPoints:value.earnedPoints,modifiers:rankModifiers(value,discipline.id),rankFloor:floor,discipline:discipline.id})};}
  }
  return value;
 }
 const stateInTransaction=(q,id)=>snapshot(q,id,now());
 const state=id=>db.tx(async q=>{await lockAccount(q,id);if(modules.reconcile)await modules.reconcile(q,id);return snapshot(q,id,now());});
 async function active(q,id){if(!authority?.activeSession)fail('service_unavailable');if(await authority.activeSession(q,id))fail('active_session');}
 async function command(id,b){
  if(!uuid(id))fail('bad_payload');validateCommand(b);
  try{return await db.tx(async q=>{
   await lockCommandAccounts(q,id,b);
   const prior=await q.one('SELECT * FROM game.talent_receipts WHERE account_id=$1 AND req_id=$2',[id,b.reqId]);
   const payload={apiVersion:b.apiVersion,kind:b.kind,payload:Object.fromEntries(fields[b.kind].map(k=>[k,b[k]])),expectedRevision:b.expectedRevision};
   if(prior){if(prior.intent_hash!==hash({...payload,catalogVersion:prior.catalog_version}))fail('req_reused');return prior.response;}
   const time=now(),s=await snapshot(q,id,time);if(b.expectedRevision!==s.revision)fail('revision_conflict');
   let result={kind:b.kind};
   if(b.kind==='choose_branch'){
    if(!s.milestones.includes('talent.trial.chosen')){
     if(!s.milestones.includes('story.1.3.claimed')&&!(v2?.enabled===true&&s.milestones.includes('v2.chapter.0.done')))fail('story_required');
     if(s.milestones.includes('talent.trial.chosen'))fail('not_eligible');
     await q.query('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[id,'talent.trial.chosen:'+b.branchId,'talent:trial_verified',time]);
     await q.query('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[id,'talent.trial.chosen','talent:trial_verified',time]);
    }
   }else if(b.kind==='learn'){
    const nodes=catalog();validateAllocation(nodes,[...s.nodes,b.nodeId],s);
    await q.query('INSERT INTO game.talent_nodes VALUES($1,$2,$3)',[id,b.nodeId,time]);
   }else if(b.kind==='set_primary'){
    if(b.branchId!==null&&!s.nodes.includes(b.branchId+'.t5'))fail('not_eligible');
    await q.query('UPDATE game.talent_accounts SET primary_role=$2 WHERE account_id=$1',[id,b.branchId]);
   }else if(b.kind==='set_icon')await q.query('UPDATE game.talent_accounts SET show_icon=$2 WHERE account_id=$1',[id,b.visible]);
   else if(b.kind==='respec_apply'){
    await active(q,id);
    if(!s.spentPoints)fail('not_eligible');
    validateAllocation(catalog(),b.nodes,s);if(b.primaryRole!==null&&!b.nodes.includes(b.primaryRole+'.t5'))fail('not_eligible');
    if(v2?.enabled===true&&s.freeRespecAvailable){
     await q.query('INSERT INTO game.v2_talent_free_respec(account_id,req_id,used_at,old_nodes,new_nodes,primary_role) VALUES($1,$2,$3,$4,$5,$6)',[id,b.reqId,time,JSON.stringify(s.nodes),JSON.stringify(b.nodes),b.primaryRole]);
     result={kind:'respec_apply',fee:0,free:true};
    }else{
     if(!ledger)fail('service_unavailable');
     try{await ledger(q,id,'talent:respec:'+id.toLowerCase()+':'+b.reqId.toLowerCase(),'talent_respec',-30000,'none','expense');}catch(e){if(['insufficient_funds','insufficient_money'].includes(e.message))fail('insufficient_money');throw e;}
     await q.query('INSERT INTO game.talent_respecs(account_id,req_id,fee,applied_at,old_nodes,new_nodes) VALUES($1,$2,30000,$3,$4,$5)',[id,b.reqId,time,JSON.stringify(s.nodes),JSON.stringify(b.nodes)]);
    }
    await q.query('DELETE FROM game.talent_nodes WHERE account_id=$1',[id]);
    for(const n of b.nodes)await q.query('INSERT INTO game.talent_nodes VALUES($1,$2,$3)',[id,n,time]);
    await q.query('UPDATE game.talent_accounts SET primary_role=$2 WHERE account_id=$1',[id,b.primaryRole]);
   }else{
    const [type,action]=b.kind.split('_'),mod=modules[type];if(!mod?.validate||!mod[action])fail('service_unavailable');
    await mod.validate(q,id,b,s);result=await mod[action](q,id,b,s);
   }
   await q.query('UPDATE game.talent_accounts SET revision=revision+1 WHERE account_id=$1',[id]);
   const committed=await snapshot(q,id,time);
   const event={eventId:randomUUID(),accountId:id,sourceId:'talent:command:'+b.reqId,catalogVersion:CATALOG_VERSION,revision:committed.revision,at:time,payload:{kind:b.kind}};
   const eventName=result?.state==='completed'?(b.kind.startsWith('role_')?'talent:role_completed':'talent:group_completed'):({learn:'talent:learned',respec_apply:'talent:respec_applied'}[b.kind]||'talent:state_committed');
   await q.query("INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3)",[id,event.sourceId,JSON.stringify({event:{name:eventName,...event}})]);
   const response={ok:true,reqId:b.reqId,snapshot:committed,result,events:[{name:eventName,...event}]};
   await q.query('INSERT INTO game.talent_receipts VALUES($1,$2,$3,$4,$5,$6,$7)',[id,b.reqId,hash({...payload,catalogVersion:CATALOG_VERSION}),hash(payload),CATALOG_VERSION,JSON.stringify(response),time]);return response;
  });}catch(e){if(codes[e.message])fail(e.message);throw e;}
 }
 // Never exposed as HTTP. Callers pass their transaction and server evidence.
 async function observe(q,f){
  if(q===db||q===db?.background)fail('bad_payload');
  const factFields=['sourceId','accountId','category','kind','fromMs','toMs','activeSeconds','evidence','milestone','workSlotId','instanceId','bonusPct','bonusSeconds'];
  if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!factFields.includes(k))||!f.evidence||typeof f.evidence!=='object'||Array.isArray(f.evidence)||Object.keys(f.evidence).some(k=>!['service','entityId','epoch','revision','afkMs','opponentId','locationId'].includes(k))||typeof f.kind!=='string'||!f.kind||f.kind.length>64||['epoch','revision'].some(k=>f.evidence[k]!==undefined&&(!Number.isSafeInteger(f.evidence[k])||f.evidence[k]<0))||f.bonusPct!==undefined&&(!Number.isInteger(f.bonusPct)||f.bonusPct<0||f.bonusPct>100)||f.evidence.entityId?.length>160||f.instanceId!==undefined&&!uuid(f.instanceId)||f.workSlotId!==undefined&&!uuid(f.workSlotId)||Buffer.byteLength(JSON.stringify(f))>4096)fail('bad_payload');
  const services=['jobs3','quest3','life','life2','quan','homes','interiors','vehicles','clubs','talent_role','talent_group'];
  if(v2?.enabled===true)services.push('jobs4','talent_v2');
  if(!q?.query||!uuid(f?.accountId)||typeof f.sourceId!=='string'||f.sourceId.length>160||!services.includes(f.evidence?.service)||!(f.sourceId.startsWith(f.evidence.service+':')||f.evidence.service==='talent_group'&&f.sourceId.startsWith('completion:'))||typeof f.evidence.entityId!=='string'||!Number.isSafeInteger(f.fromMs)||!Number.isSafeInteger(f.toMs)||f.toMs<f.fromMs||f.toMs-f.fromMs>86400000||f.toMs>now()||!['work','story','leisure','explore','creative','sport','group','role','group_bonus'].includes(f.category)||!Number.isFinite(f.activeSeconds)||f.activeSeconds<0||Math.abs(f.activeSeconds*1000-(f.toMs-f.fromMs))>1)fail('bad_payload');
  await lockAccount(q,f.accountId);
  if(await q.one('SELECT 1 FROM game.talent_activity_intervals WHERE account_id=$1 AND source_id=$2',[f.accountId,f.sourceId]))return {xpDelta:0,duplicate:true};
  if(!authority?.verifyFact)fail('service_unavailable');if(!await authority.verifyFact(q,f))fail('not_eligible');
  if(f.evidence.afkMs!==undefined&&(!Number.isFinite(f.evidence.afkMs)||f.evidence.afkMs<0))fail('bad_payload');
  if(f.evidence.opponentId!==undefined&&!uuid(f.evidence.opponentId))fail('bad_payload');
  if(f.evidence.locationId!==undefined&&(typeof f.evidence.locationId!=='string'||f.evidence.locationId.length>160))fail('bad_payload');
  if(f.evidence.afkMs>=300000)f={...f,fromMs:f.toMs,activeSeconds:0};
  if(f.kind==='group_bonus')return groupBonus(q,f);
  if(f.kind==='shuttle_bonus')return shuttleBonus(q,f);
  if(f.bonusSeconds!==undefined)fail('bad_payload');
  const old=(await q.query("SELECT segments FROM game.talent_activity_intervals WHERE account_id=$1 AND category<>'group_bonus' AND vn_day BETWEEN $2 AND $3",[f.accountId,vnDay(f.fromMs-86400000),vnDay(f.toMs)])).rows.flatMap(r=>r.segments);
  const segments=[];let delta=0;
  for(const day of splitDays(f.fromMs,f.toMs)){
   const daily=await q.one('SELECT * FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[f.accountId,day.day]);
   const counts=daily?.category_counts||{},cap=Infinity;
   const abuseKey=f.kind==='chess'&&f.evidence.opponentId?'chess:'+f.evidence.opponentId:f.kind==='checkin'&&f.evidence.locationId?'checkin:'+f.evidence.locationId:null;
   if(f.kind==='chess'&&!f.evidence.opponentId||f.kind==='checkin'&&!f.evidence.locationId)fail('bad_payload');
   let available=Math.max(0,Math.min(cap-(counts[f.category]||0),f.kind==='chess'?1800-(counts[abuseKey]||0):f.kind==='checkin'&&counts[abuseKey]?0:Infinity)),seconds=0;
   for(const [a,b] of subtractInterval(day.from,day.to,old.map(s=>[s.from,s.to]))){const used=Math.min((b-a)/1000,available);if(used>0){segments.push({day:day.day,from:a,to:a+Math.round(used*1000),eligibleStart:(daily?.eligible_seconds||0)+seconds});seconds=Math.round((seconds+used)*1000)/1000;available=Math.round((available-used)*1000)/1000;}}
   const eligible=Math.round(((daily?.eligible_seconds||0)+seconds)*1000)/1000,xp=Math.floor((xpUnits(Math.round(eligible*1000))*4+(counts._groupBonusUnits||0)+(counts._shuttleBonusUnits||0))/240000);
   delta+=xp-(daily?.xp||0);if(abuseKey)counts[abuseKey]=(counts[abuseKey]||0)+(f.kind==='checkin'?1:seconds);counts[f.category]=Math.round(((counts[f.category]||0)+seconds)*1000)/1000;
   await q.query('INSERT INTO game.talent_daily(account_id,vn_day,eligible_seconds,xp,category_counts) VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id,vn_day) DO UPDATE SET eligible_seconds=$3,xp=$4,category_counts=$5',[f.accountId,day.day,eligible,xp,JSON.stringify(counts)]);
  }
  if(f.milestone){if(f.evidence.service!=='quest3'||!/^story\.[1-6]\.3\.claimed$/.test(f.milestone))fail('bad_payload');await q.query('INSERT INTO game.talent_unlocks VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[f.accountId,f.milestone,f.sourceId,now()]);}
  await q.query('INSERT INTO game.talent_activity_intervals(account_id,source_id,vn_day,segments,base_xp,category,completed_at) VALUES($1,$2,$3,$4,$5,$6,$7)',[f.accountId,f.sourceId,splitDays(f.fromMs,f.toMs)[0]?.day||null,JSON.stringify(segments),delta,f.category,now()]);
  const a=await q.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.accountId]),xp=a.xp+delta;
  await q.query('UPDATE game.talent_accounts SET xp=$2,level=$3,revision=revision+1 WHERE account_id=$1',[f.accountId,xp,levelFor(xp)]);
  const current=await q.one('SELECT revision FROM game.talent_accounts WHERE account_id=$1',[f.accountId]);
  await q.query('INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[f.accountId,'event:'+f.sourceId,JSON.stringify({event:{name:'talent:xp_committed',eventId:randomUUID(),accountId:f.accountId,sourceId:f.sourceId,catalogVersion:CATALOG_VERSION,revision:current.revision,at:now(),payload:{xpDelta:delta}}})]);
  return {xpDelta:delta,duplicate:false};
 }
 async function shuttleBonus(q,f){
  if(f.evidence.service!=='life'||f.category!=='sport'||!/^life:shuttle_(clear:(10|[1-9])|daily:\d{4}-\d{2}-\d{2})$/.test(f.sourceId)||![120,180,300].includes(f.bonusSeconds)||f.fromMs!==f.toMs||f.activeSeconds!==0)fail('bad_payload');
  const day=vnDay(f.toMs),d=await q.one('SELECT * FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[f.accountId,day]);
  const counts={...(d?.category_counts||{})};counts._shuttleBonusUnits=(counts._shuttleBonusUnits||0)+f.bonusSeconds*20000;
  const xp=Math.floor((xpUnits(Math.round((d?.eligible_seconds||0)*1000))*4+(counts._groupBonusUnits||0)+counts._shuttleBonusUnits)/240000),delta=xp-(d?.xp||0);
  await q.query('INSERT INTO game.talent_daily(account_id,vn_day,eligible_seconds,xp,category_counts) VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id,vn_day) DO UPDATE SET xp=$4,category_counts=$5',[f.accountId,day,d?.eligible_seconds||0,xp,JSON.stringify(counts)]);
  await q.query("INSERT INTO game.talent_activity_intervals(account_id,source_id,vn_day,segments,base_xp,category,completed_at) VALUES($1,$2,$3,'[]',$4,'sport',$5)",[f.accountId,f.sourceId,day,delta,now()]);
  const a=await q.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.accountId]),total=a.xp+delta;
  await q.query('UPDATE game.talent_accounts SET xp=$2,level=$3,revision=revision+1 WHERE account_id=$1',[f.accountId,total,levelFor(total)]);
  const current=await q.one('SELECT revision FROM game.talent_accounts WHERE account_id=$1',[f.accountId]);
  await q.query('INSERT INTO game.talent_outbox(account_id,source_id,fact) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[f.accountId,'event:'+f.sourceId,JSON.stringify({event:{name:'talent:xp_committed',eventId:randomUUID(),accountId:f.accountId,sourceId:f.sourceId,catalogVersion:CATALOG_VERSION,revision:current.revision,at:now(),payload:{xpDelta:delta}}})]);
  return {xpDelta:delta,duplicate:false};
 }
 async function groupBonus(q,f){
  if(!(f.evidence.service==='talent_group'&&f.instanceId)&&f.evidence.service!=='life'&&!(v2?.enabled===true&&['jobs4','talent_v2'].includes(f.evidence.service)))fail('bad_payload');
  const rows=(await q.query("SELECT segments,category FROM game.talent_activity_intervals WHERE account_id=$1 AND vn_day BETWEEN $2 AND $3",[f.accountId,vnDay(f.fromMs-86400000),vnDay(f.toMs)])).rows;
  const covered=rows.filter(r=>r.category==='group_bonus').flatMap(r=>r.segments);
  const segments=[],byDay=new Map(),pct=f.bonusPct??25;
  for(const r of rows.filter(r=>r.category!=='group_bonus'))for(const seg of r.segments){
   const from=Math.max(f.fromMs,seg.from),to=Math.min(f.toMs,seg.to);if(to<=from)continue;
   const cuts=[...new Set([from,to,...covered.flatMap(c=>[Math.max(from,c.from),Math.min(to,c.to)]).filter(t=>t>from&&t<to)])].sort((a,b)=>a-b);
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],prior=Math.max(0,...covered.filter(c=>c.from<=a&&c.to>=b).map(c=>c.bonusPct??25));
    if(pct<=prior)continue;
    const raw=(b-a)*5*(pct-prior)/25;
    byDay.set(seg.day,(byDay.get(seg.day)||0)+raw);segments.push({day:seg.day,from:a,to:b,bonusPct:pct});
   }
  }
  let delta=0;
  for(const [day,raw] of byDay){const d=await q.one('SELECT * FROM game.talent_daily WHERE account_id=$1 AND vn_day=$2',[f.accountId,day]);const counts=d.category_counts;counts._groupBonusUnits=(counts._groupBonusUnits||0)+raw;const xp=Math.floor((xpUnits(Math.round(d.eligible_seconds*1000))*4+counts._groupBonusUnits+(counts._shuttleBonusUnits||0))/240000);delta+=xp-d.xp;await q.query('UPDATE game.talent_daily SET xp=$3,category_counts=$4 WHERE account_id=$1 AND vn_day=$2',[f.accountId,day,xp,JSON.stringify(counts)]);}
  await q.query("INSERT INTO game.talent_activity_intervals(account_id,source_id,segments,group_bonus_xp,category,completed_at,vn_day) VALUES($1,$2,$3,$4,'group_bonus',$5,$6)",[f.accountId,f.sourceId,JSON.stringify(segments),delta,now(),vnDay(f.fromMs)]);
  const a=await q.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[f.accountId]),xp=a.xp+delta;await q.query('UPDATE game.talent_accounts SET xp=$2,level=$3,revision=revision+1 WHERE account_id=$1',[f.accountId,xp,levelFor(xp)]);return {xpDelta:delta,duplicate:false};
 }
 function effects(s,context){if(context.catalogVersion!==CATALOG_VERSION)fail('service_unavailable');catalog();if(!modules.applyA||!modules.applyB)fail('service_unavailable');const a=modules.applyA({nodes:s.nodes,context,...(context.base?{base:context.base}:{})}),b=modules.applyB({nodes:s.nodes,context,...(context.base?{base:context.base}:{})});return {modifiers:{...a.modifiers,...b.modifiers},capabilities:{...a.capabilities,...b.capabilities}};}
 function rankModifiers(s,discipline){
  const definitions=modules.disciplineDefinitions;if(!definitions)fail('service_unavailable');const def=definitions.find(d=>d.id===discipline);if(!def)fail('bad_payload');
  const keys=discipline==='club_mixed'?definitions.flatMap(d=>d.effectKeys):def.effectKeys,out={};
  for(const n of catalog())if(s.nodes.includes(n.id))for(const e of n.effects){if(keys.includes(e.key))out[e.key]=e.value;if(e.op==='unlock')out[e.key]=e.value;}
  return out;
 }
 async function profile(viewer,id){if(!uuid(id))fail('bad_payload');if(!identity?.canView)fail('service_unavailable');if(!await identity.canView(viewer,id))fail('not_eligible');const s=await state(id);return {apiVersion:1,accountId:id,level:s.level,xpTotal:s.xpTotal,mastery:s.mastery,masteryRewards:s.masteryRewards,primaryRole:s.primaryRole,showRoleIcon:s.showRoleIcon,roleTitle:modules.roleDefinitions?.find(r=>r.id===s.primaryRole)?.title||null,titles:s.nodes.filter(n=>n.endsWith('.t5'))};}
 return {state,stateInTransaction,command,observe,effects,rankModifiers,erase,profile,catalog:()=>({apiVersion:1,catalogVersion:CATALOG_VERSION,nodes:catalog(),branches:branchDefinitions,roles:modules.roleDefinitions||[],...(v2?.enabled===true?{v2:{effects:V2_EFFECTS,text:Object.fromEntries(Object.entries(V2_EFFECTS).map(([id,row])=>[id,row.text]))}}:{})})};
}
