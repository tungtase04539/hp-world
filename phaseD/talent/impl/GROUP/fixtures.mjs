// Deliberately outside product imports/Pages. State is transactional in the harness.
import {randomUUID} from 'node:crypto';
export const testOnly=true;
const threshold=l=>100*l+10*l*(l-1);
const snapshot=(level,nodes=[])=>({apiVersion:1,catalogVersion:'talent-1',revision:0,serverNow:1792947599000,level,xp:threshold(level),nextXp:level===20?null:threshold(level+1),earnedPoints:level,spentPoints:nodes.reduce((sum,id)=>sum+[1,2,2,2,3][Number(id.at(-1))-1],0),unlockedBranches:[...new Set(nodes.map(n=>n.split('.')[0]))],nodes,milestones:nodes.length?['talent.trial.chosen',...Array.from({length:6},(_,i)=>`story.${i+1}.3.claimed`)]:[],primaryRole:null,showRoleIcon:true,daily:{vnDay:'2026-10-25',xp:0,eligibleSeconds:0},respec:null,rank:{}});
const full=b=>[1,2,3,4,5].map(t=>`${b}.t${t}`);
const retryReqId=randomUUID(),retryInstance=randomUUID();
const retryBody={apiVersion:1,reqId:retryReqId,expectedRevision:3,kind:'group_action',instanceId:retryInstance,actionId:'finish',payload:{}};
export const fixtureV1={testOnly:true,zero:snapshot(0),trial:{...snapshot(1),unlockedBranches:['craft'],milestones:['talent.trial.chosen']},craft:snapshot(10,full('craft')),
  dual:snapshot(20,[...full('craft'),...full('trade')]),unspent:snapshot(20),missingGate:snapshot(10),
  xp719:{...snapshot(20),daily:{vnDay:'2026-10-25',xp:719,eligibleSeconds:14340}},
  midnight:{fromMs:Date.parse('2026-10-25T16:59:00Z'),toMs:Date.parse('2026-10-25T17:01:00Z')},
  pending:{...snapshot(10,full('craft')),respec:{id:randomUUID(),requestedAt:0,readyAt:604800000,fee:30000}},
  ready:{...snapshot(10,full('craft')),serverNow:604800001,respec:{id:randomUUID(),requestedAt:0,readyAt:604800000,fee:30000}},
  roster:{catalogVersion:'talent-1',rank:'expert',members:['trade','drive','craft','social'].map(roleId=>({accountId:randomUUID(),roleId,revision:3,nodes:full(roleId),modifiers:{[`role.${roleId}`]:true},rank:'expert',catalogVersion:'talent-1'}))},
  NPCpractice:{humans:2,npcs:2},serviceAbsent:{},retry:{first:retryBody,same:structuredClone(retryBody),changed:{...retryBody,expectedRevision:4}},
  vi_en_large_text:{vi:'Có 60 giây để tìm người thay cùng bảng.',en:'Find a replacement in the same bracket within 60 seconds.'}};
export function groupHarness() {
  let time=Date.parse('2026-10-25T16:50:00Z');
  let data={instances:{},active:{},snapshots:{},awards:[],observed:[],reservations:[],ranks:[],memberships:{},claims:{},budget:{}};
  const q={testOnly:true};
  const assertQ=v=>{if(v!==q)throw Error('wrong transaction');};
  const deps={
    clock:{now:()=>time},
    instances:{
      load:async(v,id)=>{assertQ(v);return structuredClone(data.instances[id]);},
      save:async(v,s)=>{assertQ(v);data.instances[s.id]=structuredClone(s);},
      claim:async(v,id,instance)=>{assertQ(v);if(data.active[id])throw Error('active_session');data.active[id]=instance;},
      release:async(v,id)=>{assertQ(v);delete data.active[id];},
      erase:async(v,id)=>{assertQ(v);for(const s of Object.values(data.instances))if(s.members.some(m=>m.accountId===id)){for(const m of s.members)delete data.active[m.accountId];delete data.instances[s.id];}},
      forAccount:async(v,id)=>{assertQ(v);return structuredClone(Object.values(data.instances).filter(s=>s.members.some(m=>m.accountId===id)));},
    },
    talents:{
      snapshot:async(v,id)=>{assertQ(v);return structuredClone(data.snapshots[id]);},
      modifiers:async(v,s)=>{assertQ(v);return Object.fromEntries(s.nodes.filter(n=>n.endsWith('.t5')).map(n=>[`role.${n.split('.')[0]}`,true]));},
      lockRank:async(v,id,discipline,rank)=>{assertQ(v);data.ranks.push({id,discipline,rank});},
      observeGroup:async(v,f)=>{assertQ(v);if(data.claims[f.sourceId])throw Error('duplicate source');data.claims[f.sourceId]=true;data.observed.push(structuredClone(f));},
    },
    policy:{canPlay:async()=>({allowed:true,ranked:true}),canJoin:async()=>true},
    positions:{accepted:async()=>({x:0,z:0,room:null,epoch:1,at:time})},
    photos:{ownsInGame:async(v,id,photoId)=>{assertQ(v);return photoId===`photo:${id}`;}},
    inventory:{reserve:async(v,id,key,items)=>{assertQ(v);if(items.some(i=>i.qty<1))throw Error('bad inventory');data.reservations.push({id,key,items,consumed:false});return {reservationId:key};},
      consume:async(v,id,key)=>{assertQ(v);const r=data.reservations.find(r=>r.id===id&&r.key===key);if(!r||r.consumed)throw Error('double consume');r.consumed=true;},release:async(v,id,key)=>{assertQ(v);const r=data.reservations.find(r=>r.id===id&&r.key===key);if(!r||r.consumed)throw Error('bad release');r.released=true;}},
    authority:{
      step:async(v,{instance,step,accountId,position,npc})=>{assertQ(v);if(position.x!==0||position.epoch!==1||(!npc&&instance.members.find(m=>m.accountId===accountId).roleId!==step.roleId))return {verified:false};return {verified:true,sourceId:`talent_group:${instance.id}:${step.id}`,kind:step.kind,completedCount:step.quantity??1,practiceNpc:!!npc,routeVerified:true,epoch:position.epoch,room:position.room,mode:step.mode??'road',speedMps:1,maxSpeedMps:10,timingVerified:true,inventoryVerified:true,originalInGame:true,items:step.kind==='inventory'?Array.from({length:4},(_,i)=>({itemId:`group.bound_supplies.${i}`,qty:1})):undefined};},
      completion:async(v,s)=>{assertQ(v);return s.members.map(m=>({accountId:m.accountId,fromMs:Math.max(s.startedAt,m.joinedAt),toMs:time,activeSeconds:(time-Math.max(s.startedAt,m.joinedAt))/1000,evidence:{service:'talent_group',entityId:s.id,revision:s.revision}}));},
    },
    clubs:{membership:async(v,id)=>{assertQ(v);return structuredClone(data.memberships[id]??null);},
      award:async(v,id,a)=>{assertQ(v);const day=new Date(time+7*3600000).toISOString().slice(0,10),key=`${id}:${day}`;const b=data.budget[key]??={merit:0,points:0};const award={...a,merit:Math.min(a.merit,24-b.merit),points:Math.min(a.points,12-b.points)};b.merit+=award.merit;b.points+=award.points;data.awards.push({id,...award});}},
  };
  return {q,deps,get data(){return data;},setTime:t=>{time=t;},advance:ms=>{time+=ms;},
    add:(roleId,level=10)=>{const id=randomUUID();data.snapshots[id]=snapshot(level,full(roleId));data.memberships[id]={id:'fixture-club',joinedAt:time-1000};return id;},
    tx:async fn=>{const old=structuredClone(data);try{return await fn(q);}catch(e){data=old;throw e;}},
  };
}
