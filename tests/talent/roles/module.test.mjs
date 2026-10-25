import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoleModule,roleDefinitions} from '../../../server/src/game/talent/roles/index.js';
import {advanceBoat} from '../../../server/src/game/talent/roles/boat.js';
const owner='00000000-0000-4000-8000-000000000001';
export function fixture(roleId) {
 let time=1000000,stored=null,consumes=0,settles=0,releases=0;
 const route={id:'test.route',mode:({river:'water',drive:'road',heritage:'walk'})[roleId],maxSpeedMps:6,checkpoints:[0,1,2].map(n=>({id:'cp'+n,x:n*150,z:0,radiusM:2}))};
 let pos={x:0,z:0,room:null,epoch:1};
 const deps={clock:{now:()=>time},talents:{stateInTransaction:async()=>({apiVersion:1,catalogVersion:'talent-1',nodes:[roleId+'.t3',roleId+'.t5']}),completeRole:async(q,s,m,c)=>{assert.equal(c.ranked,false);},roles:{
 insert:async(q,s)=>{stored=structuredClone(s);},lock:async()=>structuredClone(stored),save:async(q,s)=>{stored=structuredClone(s);},activeFor:async()=>null,live:async()=>[stored],forAccount:async()=>[stored],erase:async()=>{stored=null;}}},
 policy:{canPlay:async()=>({allowed:true,ranked:false}),roleConsentAllowed:async()=>true,
 rolePlan:async()=>({verified:true,roleId,distanceM:300,items:[{itemId:'test.food',qty:4}],stallIds:['test.one','test.two'],stockScope:'account',capScope:'account',npcScope:'account',dailyCap:18000,npcIntervalMs:30000,ticketCount:4,ticketIds:['test.ticket','test.ticket2','test.ticket3','test.ticket4'],vehicleEntitlementsVerified:true,activity:'meal',portions:4,hostConsent:true,npcGuests:4,inviteCooldownMs:60000,blockChecked:true,riverVerified:true,boatBound:true,seats:4,discipline:'chess',bracketVerified:true,rulesLocked:true,originalSets:3,venueVerified:true,audioOptIn:true}),prepareRole:async()=>{},activateRole:async()=>{},verifyRoleAction:async()=>({verified:true,passed:true,service:({trade:'quan',drive:'jobs3',river:'vehicles',heritage:'life',sport:'life'})[roleId]??'talent_role',stallId:'test.one',orderId:'test.order',sharedAccountBudget:true,ticketId:'test.ticket',vehicleEntitlement:true,seatVerified:true,baselinePinned:true,recipeId:'test.recipe',timingErrorMs:0,windowMs:240,recipeVerified:true,requests:4,fulfilled:3,presetVerified:true,waterVerified:true,epoch:1,boundOwner:owner,observationVerified:true,presentMembers:[owner],matchId:'test.match',discipline:'chess',rulesLocked:true,bracketVerified:true,cues:10,hits:7,originalSetVerified:true}),closeRole:async()=>{},suspendRole:async()=>{}},
 positions:{accepted:async()=>({...pos,at:time})},routes:{resolve:async()=>route,verifyRoleSegment:async()=>true},
 inventory:{reserve:async(q,id,key)=>({reservationId:key}),consume:async()=>{consumes++;},release:async()=>{releases++;}},
 workSlots:{reserve:async()=>({slotId:'test.slot'}),settle:async()=>{settles++;return {wage:1,ledgerId:'test.ledger'};},release:async()=>{}},
 seats:{claim:async()=>{},release:async()=>{}},photos:{ownsInGame:async()=>true}};
 return {testOnly:true,deps,module:createRoleModule(deps),get:()=>stored,counts:()=>({consumes,settles,releases}),advance:n=>{time+=n;},move:x=>{pos.x=x;},q:{testOnly:true}};
}
for(const d of roleDefinitions) {
 test(d.id+': prepare, authoritative steps, completion, duplicate rejection',async()=>{
  const f=fixture(d.id),ctx={q:f.q,accountId:owner};
  const s=await f.module.create({...ctx,roleId:d.id,config:{routeId:'test.route',format:'practice'}});
  ctx.instanceId=s.id;
  const action=(actionId,payload={})=>f.module.action({...ctx,actionId,payload});
  await action('prepare');if(d.id==='drive') await action('assign',{memberId:owner,targetId:'test.ticket'});await action('ready');
  await assert.rejects(action('perform',{stepId:'wrong'}),{code:'not_eligible'});
  for(const step of d.steps) await action('perform',{stepId:step.id,photoId:'test.photo'});
  if(d.mode) for(let n=0;n<3;n++){for(let beat=0;beat<5;beat++){f.advance(5000);await action('ready');}f.move(n*150);await action('checkpoint',{targetId:'cp'+n});}
  if(d.minDurationMs) {await assert.rejects(action('finish'),{code:'not_eligible'});for(let n=0;n<120;n++){f.advance(5000);await action('ready');}
  }
  await action('finish');assert.equal(f.get().state,'completed');
  assert.equal(f.counts().consumes,d.id==='craft'?4:0);
  assert.equal(f.counts().settles,d.wage?1:0);
  await assert.rejects(action('finish'),{code:'active_session'});
 });
 test(d.id+': disconnect, rejoin and expiry',async()=>{
  const f=fixture(d.id),ctx={q:f.q,accountId:owner};const s=await f.module.create({...ctx,roleId:d.id,config:{routeId:'test.route'}});ctx.instanceId=s.id;
  await f.module.action({...ctx,actionId:'prepare'});f.advance(16000);await f.module.join(ctx);
  f.advance(61000);await f.module.maintenance({q:f.q});assert.equal(f.get().state,'expired');
  assert.equal(f.counts().releases,d.id==='craft'?4:0);
 });
}
test('absent adapters fail closed; untrusted payload rejected',async()=>{
 const m=createRoleModule();await assert.rejects(m.create({q:{},accountId:owner,roleId:'river'}),{code:'service_unavailable'});
 assert.throws(()=>m.validate({actionId:'perform',payload:{xp:100}}),{code:'bad_payload'});
});
test('boat rejects land, lakes, collision, wrong epoch and long dt',()=>{
 const s={x:0,z:0,yaw:0,speed:6,epoch:2},i={throttle:1,steer:0,epoch:2};
 const a={waterSegment:()=>true,routeContains:()=>true,collides:()=>false};
 assert.equal(advanceBoat(s,i,.25,a).state.speed,6);
 for(const key of ['waterSegment','routeContains','collides']) assert.equal(advanceBoat(s,i,.25,{...a,[key]:()=>key==='collides'}).ok,false);
 assert.equal(advanceBoat(s,{...i,epoch:1},.25,a).ok,false);assert.equal(advanceBoat(s,i,1,a).ok,false);
});

test('shared two-counter policy rejects split caps and fast NPC interval',async()=>{
 const f=fixture('trade'),original=f.deps.policy.rolePlan;
 f.deps.policy.rolePlan=async(...args)=>({...await original(...args),capScope:'stall'});
 await assert.rejects(f.module.create({q:f.q,accountId:owner,roleId:'trade'}),{code:'not_eligible'});
 f.deps.policy.rolePlan=async(...args)=>({...await original(...args),npcIntervalMs:1000});
 await assert.rejects(f.module.create({q:f.q,accountId:owner,roleId:'trade'}),{code:'not_eligible'});
});
test('consent cannot be forged by owner; four-seat roster is bounded',async()=>{
 const f=fixture('river'),q=f.q;
 const s=await f.module.create({q,accountId:owner,roleId:'river',config:{routeId:'test.route'}});
 f.deps.policy.roleConsentAllowed=async()=>false;
 await assert.rejects(f.module.join({q,accountId:'00000000-0000-4000-8000-000000000009',instanceId:s.id}),{code:'not_eligible'});
 f.deps.policy.roleConsentAllowed=async()=>true;
 for(let n=0;n<3;n++) await f.module.join({q,accountId:'00000000-0000-4000-8000-00000000000'+(n+2),instanceId:s.id});
 await assert.rejects(f.module.join({q,accountId:'00000000-0000-4000-8000-000000000008',instanceId:s.id}),{code:'active_session'});
});
test('removing entitlement closes session without consuming reserved stock',async()=>{
 const f=fixture('craft'),q=f.q;
 const s=await f.module.create({q,accountId:owner,roleId:'craft'});
 await f.module.action({q,accountId:owner,instanceId:s.id,actionId:'prepare'});
 f.deps.talents.stateInTransaction=async()=>({apiVersion:1,catalogVersion:'talent-1',nodes:[]});
 await f.module.maintenance({q});assert.equal(f.get().state,'cancelled');
 assert.equal(f.counts().releases,4);assert.equal(f.counts().consumes,0);
});
test('missing real work adapter cannot activate a paid role',async()=>{
 const f=fixture('river'),q=f.q;
 const s=await f.module.create({q,accountId:owner,roleId:'river',config:{routeId:'test.route'}});
 await f.module.action({q,accountId:owner,instanceId:s.id,actionId:'prepare'});
 delete f.deps.workSlots;
 await assert.rejects(f.module.action({q,accountId:owner,instanceId:s.id,actionId:'ready'}),{code:'service_unavailable'});
 assert.equal(f.get().state,'forming');
});
test('arts photo must belong to performer in D4',async()=>{
 const f=fixture('arts'),ctx={q:f.q,accountId:owner};
 const s=await f.module.create({...ctx,roleId:'arts'});ctx.instanceId=s.id;
 const act=(actionId,payload={})=>f.module.action({...ctx,actionId,payload});
 await act('prepare');await act('ready');
 await act('perform',{stepId:'role.arts.step.1'});await act('perform',{stepId:'role.arts.step.2'});
 f.deps.photos.ownsInGame=async()=>false;
 await assert.rejects(act('perform',{stepId:'role.arts.step.3',photoId:'other.photo'}),{code:'not_eligible'});
 assert.equal(f.get().steps.length,2);
});

test('craft partial failure releases three unconsumed portions and never restores used food',async()=>{
 const f=fixture('craft'),ctx={q:f.q,accountId:owner};
 const s=await f.module.create({...ctx,roleId:'craft'});ctx.instanceId=s.id;
 await f.module.action({...ctx,actionId:'prepare'});await f.module.action({...ctx,actionId:'ready'});
 await f.module.action({...ctx,actionId:'perform',payload:{stepId:'role.craft.step.1'}});
 await f.module.leave(ctx);assert.equal(f.counts().consumes,1);assert.equal(f.counts().releases,3);
});

test('success-only authority stubs cannot certify an activity',async()=>{
 const f=fixture('social'),ctx={q:f.q,accountId:owner};
 const s=await f.module.create({...ctx,roleId:'social'});ctx.instanceId=s.id;
 await f.module.action({...ctx,actionId:'prepare'});await f.module.action({...ctx,actionId:'ready'});
 f.deps.policy.verifyRoleAction=async()=>({verified:true,passed:true});
 await assert.rejects(f.module.action({...ctx,actionId:'perform',payload:{stepId:'role.social.step.1'}}),{code:'not_eligible'});
 assert.equal(f.get().steps.length,0);
});

test('malformed config and async water truth cannot bypass authority',async()=>{
 const f=fixture('river');await assert.rejects(f.module.create({q:f.q,accountId:owner,roleId:'river',config:{routeId:{}}}),{code:'bad_payload'});
 const result=advanceBoat({x:0,z:0,yaw:0,speed:1,epoch:1},{throttle:1,steer:0,epoch:1},.1,{waterSegment:async()=>true,routeContains:()=>true,collides:()=>false});
 assert.equal(result.ok,false);
});

test('four drivers each need their own verified ticket steps before any settlement',async()=>{
 const f=fixture('drive'),q=f.q,ids=[owner,...[2,3,4].map(n=>'00000000-0000-4000-8000-00000000000'+n)];
 const s=await f.module.create({q,accountId:owner,roleId:'drive',config:{routeId:'test.route'}});
 for(const id of ids.slice(1)) await f.module.join({q,accountId:id,instanceId:s.id});
 const act=(id,actionId,payload={})=>f.module.action({q,accountId:id,instanceId:s.id,actionId,payload});
 await act(owner,'prepare');
 for(let n=0;n<4;n++) await act(owner,'assign',{targetId:f.get().plan.ticketIds[n],memberId:ids[n]});
 for(const id of ids) await act(id,'ready');
 const proof=f.deps.policy.verifyRoleAction;
 f.deps.policy.verifyRoleAction=async(q,s,id,...rest)=>({...await proof(q,s,id,...rest),ticketId:Object.keys(s.assignments).find(t=>s.assignments[t]===id)});
 for(const step of roleDefinitions.find(d=>d.id==='drive').steps) await act(owner,'perform',{stepId:step.id});
 for(let n=0;n<120;n++){f.advance(5000);await act(owner,'ready');}
 await assert.rejects(act(owner,'finish'),{code:'not_eligible'});assert.equal(f.counts().settles,0);
 for(const id of ids.slice(1)) for(const step of roleDefinitions.find(d=>d.id==='drive').steps) await act(id,'perform',{stepId:step.id});
 for(let n=0;n<3;n++){for(let b=0;b<5;b++){f.advance(5000);await act(owner,'ready');}f.move(n*150);for(const id of ids) await act(id,'checkpoint',{targetId:'cp'+n});}
 await act(owner,'finish');assert.equal(f.get().steps.length,12);assert.equal(f.counts().settles,4);
});

test('a continuously connected gathering still closes after its fifteen-minute window',async()=>{
 const f=fixture('social'),ctx={q:f.q,accountId:owner};
 const s=await f.module.create({...ctx,roleId:'social'});ctx.instanceId=s.id;
 await f.module.action({...ctx,actionId:'prepare'});await f.module.action({...ctx,actionId:'ready'});
 for(let n=0;n<180;n++){f.advance(5000);await f.module.action({...ctx,actionId:'ready'});}
 f.advance(1);await f.module.maintenance({q:f.q});assert.equal(f.get().state,'expired');
});

test('account erasure cleans an already-expired reservation without needing a playable account',async()=>{
 const f=fixture('craft');const s=await f.module.create({q:f.q,accountId:owner,roleId:'craft'});
 await f.module.action({q:f.q,accountId:owner,instanceId:s.id,actionId:'prepare'});f.advance(61000);
 await f.module.erase({q:f.q,accountId:owner});assert.equal(f.get(),null);assert.equal(f.counts().releases,4);
});
test('stored evidence excludes chat, voice and unrelated service metadata',async()=>{
 const f=fixture('social'),ctx={q:f.q,accountId:owner};const s=await f.module.create({...ctx,roleId:'social'});ctx.instanceId=s.id;
 await f.module.action({...ctx,actionId:'prepare'});await f.module.action({...ctx,actionId:'ready'});
 const proof=f.deps.policy.verifyRoleAction;f.deps.policy.verifyRoleAction=async(...args)=>({...await proof(...args),chat:'test-private-text',voice:'test-private-audio',token:'test-not-a-real-key'});
 await f.module.action({...ctx,actionId:'perform',payload:{stepId:'role.social.step.1'}});
 assert.ok(!JSON.stringify(f.get()).includes('test-private'));assert.ok(!JSON.stringify(f.get()).includes('test-not-a-real-key'));
});

test('startup recovery ends unfinished sessions while preserving consumed inventory',async()=>{
 const f=fixture('craft'),ctx={q:f.q,accountId:owner};const s=await f.module.create({...ctx,roleId:'craft'});ctx.instanceId=s.id;
 await f.module.action({...ctx,actionId:'prepare'});await f.module.action({...ctx,actionId:'ready'});
 await f.module.action({...ctx,actionId:'perform',payload:{stepId:'role.craft.step.1'}});
 await f.module.maintenance({q:f.q,restart:true});assert.equal(f.get().state,'expired');assert.equal(f.counts().consumes,1);assert.equal(f.counts().releases,3);
});

for(const roleId of ['river','heritage']) test(roleId+': passengers and tour guests receive no worker salary slot',async()=>{
 const f=fixture(roleId),q=f.q,ids=[owner,...[2,3,4].map(n=>'00000000-0000-4000-8000-00000000000'+n)];
 const s=await f.module.create({q,accountId:owner,roleId,config:{routeId:'test.route'}});
 for(const id of ids.slice(1)) await f.module.join({q,accountId:id,instanceId:s.id});
 await f.module.action({q,accountId:owner,instanceId:s.id,actionId:'prepare'});
 for(const id of ids) await f.module.action({q,accountId:id,instanceId:s.id,actionId:'ready'});
 assert.deepEqual(Object.keys(f.get().slots),[owner]);
});
