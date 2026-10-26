import {randomUUID} from 'node:crypto';
import {quest3PublicPoints} from '../../quest3_world.js';
import {QUAN_ZONE,dish} from '../../../../../js/shared/quan.js';
import {baselineA} from '../../../../../js/shared/talent/branches-a.js';
import {groupMode} from './world.js';
import {uuid} from '../../../../../js/shared/talent/core.js';
import {LAP_POINTS} from '../../../../../js/shared/life.js';

const reject=()=>{throw Object.assign(Error('not_eligible'),{status:403});};
const check=v=>{if(!v)reject();};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=id=>{const p=quest3PublicPoints().find(p=>p.id===id);if(!p?.reachable)reject();return {id,x:p.x,z:p.z};};
const merge=segments=>{const out=[];for(const s of segments.sort((a,b)=>a.fromMs-b.fromMs)){if(s.toMs<=s.fromMs)continue;const p=out.at(-1);if(p&&s.fromMs<=p.toMs)p.toMs=Math.max(p.toMs,s.toMs);else out.push({...s});}return out;};
const segmentDistance=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return distance(p,{x:a.x+u*dx,z:a.z+u*dz});};
function missionScope(instance){
  const plans=instance.catalogSnapshot.steps.map(step=>groupStepPlan(instance,step));
  return p=>plans.some(plan=>plan.anchor&&distance(p,plan.anchor)<=50||[plan.route??[],plan.legs?[plan.anchor,...plan.legs]:[]].some(route=>route.some((a,i)=>i>0&&segmentDistance(p,route[i-1],a)<=50)));
}
export const GROUP_AUTHORITY_VERSION='group-authority-1';
// Public server-owned plan. IDs select actions, never quantities/positions/results.
export function groupStepPlan(instance,step) {
  const mission=instance.definitionId,n=Number(step.id.split('.').at(-1));
  const home=mission==='dinner'?{id:'kitchen',x:QUAN_ZONE.x,z:QUAN_ZONE.z}:point(mission==='street_lights'?'quanhoa':mission==='river_guests'?'bridge':'opera');
  if(step.kind==='inventory')return {anchor:mission==='dinner'?point('station'):home,options:['supplies'],items:[1,2,3,4].map(i=>({itemId:`ingredient_${i}`,qty:1}))};
  if(step.kind==='checkpoint') {
    if(mission==='river_guests'&&n===1)return {mode:'water',route:[{id:'river.depart',x:-24,z:-1000},{id:'river.dock',x:-24,z:-1040}]};
    if(mission==='river_guests')return {mode:'walk',route:[point('bridge'),point('museum'),point('postoffice')]};
    if(mission==='neighborhood_games'&&n===3)return {mode:'walk',route:[{id:'relay.finish',...LAP_POINTS[4]},point('quanhoa')],clue:{vi:'Tìm dãy quán bên quảng trường hoa.',en:'Find the stalls beside the flower square.'},answer:'quanhoa'};
    return {mode:'road',route:[point('station'),mission==='dinner'?home:{id:'relay.start',...LAP_POINTS[0]}]};
  }
  if(step.kind==='photo')return {anchor:mission==='river_guests'?point('postoffice'):point('quanhoa'),options:['capture'],mode:'walk',pose:'standing'};
  if(step.roleId==='sport')return {anchor:{id:'relay.start',...LAP_POINTS[0]},legs:LAP_POINTS.slice(1,5).map((p,i)=>({id:`relay.leg.${i+1}`,...p})),options:['leg.1','leg.2','leg.3','leg.4'],mode:'walk'};
  const options=mission==='dinner'&&n===3?['prepare','cook','plate','serve']:mission==='street_lights'&&n===2?['piece.1','piece.2','piece.3','piece.4']:mission==='street_lights'&&n===3?['cue.1','cue.2','cue.3']:Array.from({length:4},(_,i)=>`guest.${i+1}`);
  return {anchor:mission==='river_guests'?point('postoffice'):home,options,periodMs:mission==='street_lights'&&n===3?2000:3000,windowMs:mission==='dinner'&&n===3?baselineA.values['craft.cook_window_pct']:mission==='street_lights'&&n===3?200:1000};
}

export function createGroupAuthority({world,now=Date.now}={}) {
  function live(instance,id,position,time) {
    const member=instance.members.find(m=>m.accountId===id&&!m.leftAt),p=world.current(id);
    check(instance.state==='active'&&!instance.replacementUntil&&member&&p&&position&&time>=p.at&&time-p.at<=2500&&position.epoch===p.epoch&&position.room===p.room&&distance(position,p)<0.01);
    check(Number.isSafeInteger(instance.startedAt)&&time>=instance.startedAt&&time-instance.startedAt<=instance.catalogSnapshot.durationMs+600000);
    return p;
  }
  function stateFor(instance) {return structuredClone(instance.authorityState??{version:GROUP_AUTHORITY_VERSION,steps:{},intervals:{},photos:{}});}
  function recordActivity(state,id,from,to,scope) {state.intervals[id]=merge([...(state.intervals[id]??[]),...world.intervals(id,from,to,scope)]);}
  async function step(q,{instance,step,accountId,npc=false,payload={},position,receivedAt}) {
    const t=now();check(receivedAt===t||Math.abs(receivedAt-t)<1000);
    const p=live(instance,accountId,position,t),def=instance.catalogSnapshot.steps[instance.steps.length];
    check(def&&step.id===def.id&&payload.stepId===def.id);
    const expected=instance.stepRoles?.[def.id]??def.roleId,member=instance.members.find(m=>m.accountId===accountId);
    check(step.roleId===expected&&(member.roleId===expected||npc&&instance.practice&&instance.ownerId===accountId&&!instance.members.some(m=>!m.leftAt&&m.roleId===expected)));
    check(!instance.steps.some(s=>s.stepId===step.id));
    const state=stateFor(instance),plan=groupStepPlan(instance,def),old=state.steps[step.id];
    // An epoch/session change discards partial work. It never validates a route.
    let work=old;
    if(work&&(work.epoch!==p.epoch||work.sessionId!==p.sessionId||work.accountId!==accountId))work=null;
    const sourceId=`talent_group:${instance.id}:${step.id.split('.').at(-1)}:${accountId}`;
    const fact={verified:true,sourceId,kind:def.kind,completedCount:def.quantity??1,epoch:p.epoch,room:p.room,practiceNpc:npc,authorityState:state};
    const pending=()=>({...fact,pending:true,progress:progress(plan,work)});
    const pin=()=>({accountId,epoch:p.epoch,sessionId:p.sessionId,from:t,at:t,index:0});
    const at=anchor=>check(p.room===null&&distance(p,anchor)<=4);
    if(def.kind==='inventory') {
      at(plan.anchor);check(!payload.itemId||plan.items.some(i=>i.itemId===payload.itemId));check(!payload.quantity||payload.quantity===4);
      check(!payload.optionId||payload.optionId==='supplies');
      const stock=await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE',[accountId]);
      check(stock&&Number(stock.ingredients)>=4);fact.items=plan.items;
    } else if(def.kind==='checkpoint') {
      check(groupMode(p.mode)===plan.mode);
      if(!work){at(plan.route[0]);check(!payload.targetId||payload.targetId===plan.route[0].id);work=pin();state.steps[step.id]=work;return pending();}
      const target=plan.route[work.index+1];check(target&&payload.targetId===target.id);at(target);
      if(plan.answer)check(payload.optionId===plan.answer);
      const route=world.continuous(accountId,work.at,t,{epoch:p.epoch,sessionId:p.sessionId,mode:plan.mode});
      check(route&&route.travelled>=distance(plan.route[work.index],target)-8&&t-work.at>=distance(plan.route[work.index],target)/(plan.mode==='water'?6:plan.mode==='walk'?7:16.7)*1000);
      const maxSpeedMps=plan.mode==='water'?6:plan.mode==='walk'?8.5:20;check(route.maxSpeed<=maxSpeedMps);
      recordActivity(state,accountId,work.at,t,missionScope(instance));work.at=t;work.index++;state.steps[step.id]=work;
      if(work.index<plan.route.length-1)return pending();
      Object.assign(fact,{routeVerified:true,mode:plan.mode,speedMps:route.maxSpeed,maxSpeedMps});
    } else if(def.kind==='act') {
      at(plan.legs&&work?plan.legs[work.index]:plan.anchor);
      if(!work){check(!payload.optionId||payload.optionId==='begin');work=pin();state.steps[step.id]=work;return pending();}
      check(payload.optionId===plan.options[work.index]);
      if(plan.legs){
        const target=plan.legs[work.index],origin=work.index?plan.legs[work.index-1]:plan.anchor;
        check(payload.targetId===target.id&&groupMode(p.mode)==='walk'&&t-work.at>=3000);
        const route=world.continuous(accountId,work.at,t,{epoch:p.epoch,sessionId:p.sessionId,mode:'walk'});
        check(route&&route.maxSpeed<=5&&route.travelled>=distance(origin,target)-8);
        recordActivity(state,accountId,work.at,t,missionScope(instance));work.at=t;work.index++;state.steps[step.id]=work;
        if(work.index<plan.legs.length)return pending();
        Object.assign(fact,{timingVerified:true,inventoryVerified:true});
        state.steps[step.id]={...work,done:true,sourceId};return fact;
      }
      const mods=instance.roster?.members.find(m=>m.accountId===accountId)?.modifiers??{};
      const key=def.originalRoleId??def.roleId;
      const boost=key==='craft'?mods['craft.cook_window_pct']:key==='arts'?mods['arts.beat_window_pct']:key==='sport'?mods['sport.rhythm_window_pct']:mods['social.choice_window_pct'];
      const window=plan.windowMs*(1+Math.min(30,Math.max(0,Number(boost)||0))/100);
      const targetAt=work.at+plan.periodMs;
      check(t>=targetAt-window);
      const chain=world.continuous(accountId,work.at,t,{epoch:p.epoch,sessionId:p.sessionId,mode:'walk',anchor:plan.anchor});
      // Missed timing is a committed reset, so a retry can start cleanly.
      if(t>targetAt+window||!chain){work=pin();state.steps[step.id]=work;return pending();}
      check(Math.abs(t-targetAt)<=window);
      if(key==='craft') {
        const reservations=instance.reservations??[];check(reservations.some(r=>!r.released&&!r.consumed));
        if(instance.definitionId==='dinner') {const chef=await q.one('SELECT dish_id,open,x,z,mode FROM player_quan WHERE account_id=$1',[accountId]);check(chef?.open&&dish(chef.dish_id)&&chef.mode==='cart'&&distance(chef,plan.anchor)<=6&&(!work.recipeId||work.recipeId===chef.dish_id));work.recipeId=chef.dish_id;}
      }
      if(key==='social'&&instance.definitionId==='dinner')check(state.meal?.portions===4&&state.meal.served===work.index);
      state.intervals[accountId]=merge([...(state.intervals[accountId]??[]),{fromMs:work.at,toMs:t}]);
      work.at=t;work.index++;state.steps[step.id]=work;
      if(key==='social'&&instance.definitionId==='dinner')state.meal.served++;
      if(work.index<plan.options.length)return pending();
      if(key==='craft'&&instance.definitionId==='dinner')state.meal={recipeId:work.recipeId,portions:4,served:0};
      Object.assign(fact,{timingVerified:true,inventoryVerified:true});
    } else if(def.kind==='photo') {
      at(plan.anchor);check(groupMode(p.mode)===plan.mode);
      if(!payload.photoId){check(!payload.optionId||payload.optionId==='capture');work={...pin(),captureId:randomUUID(),expiresAt:t+120000};state.steps[step.id]=work;return pending();}
      check(uuid(payload.photoId));
      check(work&&work.photoId===payload.photoId&&work.expiresAt>=t&&state.photos[payload.photoId]?.captureId===work.captureId);
      check(await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[payload.photoId,accountId]));
      check(!instance.steps.some(s=>s.photoId===payload.photoId));fact.originalInGame=true;fact.photoId=payload.photoId;fact.pose=plan.pose;
    } else reject();
    recordActivity(state,accountId,Math.max(instance.startedAt,member.joinedAt),t,missionScope(instance));
    state.steps[step.id]={...(work??pin()),done:true,sourceId,at:t};
    return fact;
  }
  function progress(plan,work) {return {version:GROUP_AUTHORITY_VERSION,index:work.index,startedAt:work.at,targetAt:plan.periodMs?work.at+plan.periodMs:null,windowMs:plan.windowMs??null,nextOptionId:plan.options?.[work.index]??null,nextTarget:plan.clue?null:plan.legs?.[work.index]??plan.route?.[work.index+1]??plan.anchor??null,origin:plan.route?.[0]??plan.anchor??null,clue:plan.clue??null,captureId:work.captureId??null,expiresAt:work.expiresAt??null};}
  async function completion(_q,instance) {
    const t=now();check(instance.state==='active'&&!instance.replacementUntil&&t-instance.startedAt>=instance.catalogSnapshot.durationMs&&t-instance.startedAt<=instance.catalogSnapshot.durationMs+600000);
    const state=stateFor(instance);check(state.version===GROUP_AUTHORITY_VERSION&&instance.steps.length===instance.catalogSnapshot.steps.length);
    for(const step of instance.catalogSnapshot.steps)check(state.steps[step.id]?.done&&instance.steps.some(s=>s.stepId===step.id&&s.sourceId===state.steps[step.id].sourceId));
    return instance.members.filter(m=>!m.leftAt).map(m=>{
      const p=world.current(m.accountId);check(p);
      const from=Math.max(instance.startedAt,m.joinedAt),segments=merge([...(state.intervals[m.accountId]??[]),...world.intervals(m.accountId,from,t,missionScope(instance))]).filter(s=>s.fromMs>=from&&s.toMs<=t);
      check(segments.length>0);
      return {accountId:m.accountId,fromMs:segments[0].fromMs,toMs:segments.at(-1).toMs,activeSeconds:segments.reduce((n,s)=>n+(s.toMs-s.fromMs)/1000,0),segments,evidence:{service:'talent_group',entityId:instance.id,epoch:p.epoch}};
    });
  }
  // Called by the native D4 upload in its source transaction, after ordered locks.
  async function capture(q,{instance,accountId,captureId,photoId}) {
    const p=world.current(accountId),t=now();live(instance,accountId,p,t);
    const def=instance.catalogSnapshot.steps[instance.steps.length];check(def?.kind==='photo');
    const state=stateFor(instance),w=state.steps[def.id],plan=groupStepPlan(instance,def);
    check(w&&w.accountId===accountId&&w.captureId===captureId&&w.epoch===p.epoch&&w.sessionId===p.sessionId&&t<=w.expiresAt&&!w.photoId&&distance(p,plan.anchor)<=4);
    for(const m of instance.members.filter(m=>!m.leftAt)) {
      const peer=world.current(m.accountId);check(peer&&groupMode(peer.mode)===plan.mode&&distance(peer,plan.anchor)<=50);
      check(!await q.one('SELECT 1 FROM game.interior_presence WHERE account_id=$1 AND expires_at>$2',[m.accountId,new Date(t)]));
    }
    check(await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[photoId,accountId]));
    w.photoId=photoId;state.photos[photoId]={captureId,at:t,epoch:p.epoch};return state;
  }
  return {step,completion,capture};
}

export async function verifyGroupFact(q,f) {
  const row=await q.one("SELECT config,state FROM game.talent_instances WHERE id=$1",[f.evidence.entityId]);
  const s=row?.config?.moduleState??row?.config?.groupState;
  if(!s||!['settling','completed'].includes(row.state)||s.id!==f.instanceId||s.state!==row.state)return false;
  const source=s.authorityCompletions?.find(v=>v.accountId===f.accountId);
  if(!source||source.evidence.epoch!==f.evidence.epoch)return false;
  const segments=source.segments??[{fromMs:source.fromMs,toMs:source.toMs}];
  const index=segments.findIndex(v=>v.fromMs===f.fromMs&&v.toMs===f.toMs);
  if(index<0||f.activeSeconds!==(f.toMs-f.fromMs)/1000)return false;
  const prefix=`talent_group:${s.id}:${f.accountId}`;
  if(f.kind==='mission')return f.category==='group'&&f.sourceId===(segments.length===1?`completion:${s.id}:${f.accountId}`:`${prefix}:base:${index}`);
  return f.kind==='group_bonus'&&f.category==='group_bonus'&&f.sourceId===`${prefix}:bonus:${index}`&&f.bonusPct===source.bonusPct&&f.bonusPct>0&&f.bonusPct<=100;
}
