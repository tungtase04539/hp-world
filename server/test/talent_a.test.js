import test from 'node:test';
import assert from 'node:assert/strict';
import {createEffectsA,checkActionA,baselineA,applyA,valuesA} from '../src/game/talent/effects-a.js';
const q={transaction:'fixture'},id='00000000-0000-4000-8000-000000000001';
const effectSet=applyA({nodes:['craft.t2','craft.t4','drive.t2','trade.t4'],context:{catalogVersion:'talent-1',activity:'cooking'}});
const effects={...effectSet,values:valuesA(effectSet)};
const fact={allowed:true,sourceId:'quan:batch-1:1',now:10240,recipeId:'soup',activeRecipeId:'soup',ingredients:5,targetAt:10000,receivedAt:10240,batchSize:4,windowMs:200};
test('server checks cooking boundaries, recipe and inventory',()=>{
 const intent={actionId:'cook',quantity:5};assert.equal(checkActionA(intent,effects,fact),true);
 for(const patch of [{receivedAt:10241},{recipeId:'other'},{ingredients:4},{allowed:false},{sourceId:''}])assert.equal(checkActionA(intent,effects,{...fact,...patch}),false);
 for(const quantity of [0,6,1.5,NaN])assert.equal(checkActionA({...intent,quantity},effects,fact),false);
});
test('pickup enforces fresh accepted location, epoch, room and legal stop',()=>{
 const ef={values:{'drive.pickup_radius_m':2.5}};
 const e={...fact,legalStop:true,room:null,targetRoom:null,now:10000,positionAt:7500,epoch:2,targetEpoch:2,distanceM:2.5};
 assert.ok(checkActionA({actionId:'pickup'},ef,e));
 for(const patch of [{distanceM:2.501},{positionAt:7499},{epoch:1},{room:'inside'},{legalStop:false},{room:undefined,targetRoom:undefined},{epoch:undefined,targetEpoch:undefined}])assert.equal(checkActionA({actionId:'pickup'},ef,{...e,...patch}),false);
});
test('hold expires on server and does not accept another order',()=>{
 const e={...fact,owner:true,orderId:'one',createdAt:0,now:50000};const ef={values:{'trade.order_hold_seconds':50}};
 assert.ok(checkActionA({actionId:'hold_order',targetId:'one'},ef,e));
 assert.equal(checkActionA({actionId:'hold_order',targetId:'two'},ef,e),false);
 assert.equal(checkActionA({actionId:'hold_order',targetId:'one'},ef,{...e,now:50001}),false);
});
test('missing dependencies fail closed; forged nodes do not grant rights',async()=>{
 await assert.rejects(createEffectsA().resolve(q,id,{}),{code:'service_unavailable'});
 let called=0;
 const module=createEffectsA({authority:{snapshot:async()=>({catalogVersion:'talent-1',nodes:[]}),context:async()=>({catalogVersion:'talent-1',activity:'cooking'}),evidence:async()=>fact},baselines:{resolve:async()=>baselineA},services:{cook:async(tx,account,intent,ef)=>{assert.equal(tx,q);assert.equal(account,id);assert.deepEqual(ef,{modifiers:{},capabilities:{},values:{}});called++;return {ok:true};}}});
 await assert.rejects(module.action(q,id,{actionId:'cook',quantity:1,nodes:['craft.t5']}),{code:'bad_payload'});
 await assert.rejects(module.action(q,id,{actionId:'cook',quantity:1}),{code:'not_eligible'}); // 240ms exceeds baseline 200ms
 assert.equal(called,0);
 const valid=createEffectsA({authority:{snapshot:async()=>({catalogVersion:'talent-1',nodes:['craft.t2','craft.t4']}),context:async()=>({catalogVersion:'talent-1',activity:'cooking'}),evidence:async()=>fact},baselines:{resolve:async()=>baselineA},services:{cook:async(tx,account,intent,ef,evidence)=>{assert.equal(tx,q);assert.equal(evidence,fact);assert.equal(ef.modifiers['craft.batch_size'],5);return {ok:true};}}});
 const unbound=valid.action; assert.deepEqual(await unbound(q,id,{actionId:'cook',quantity:5}),{ok:true});
});

test('pack and dialogue retry preserve server duration, one retry and cooldown',()=>{
 const ef={values:{'trade.pack_seconds':3.2,'social.retry_per_task':1}};
 assert.ok(checkActionA({actionId:'pack'},ef,{...fact,now:3200,startedAt:0}));
 assert.equal(checkActionA({actionId:'pack'},ef,{...fact,now:3199,startedAt:0}),false);
 const e={...fact,now:120000,timedDialogue:true,retriesUsed:0,lastRetryAt:0};
 assert.ok(checkActionA({actionId:'retry'},ef,e));
 for(const patch of [{now:119999},{retriesUsed:1},{timedDialogue:false}])assert.equal(checkActionA({actionId:'retry'},ef,{...e,...patch}),false);
 assert.equal(checkActionA({actionId:'retry'},{values:{}},e),false);
});

test('missing or nonfinite authority baseline fails closed without learned modifiers',()=>{
 const noTalent={values:{}};
 for(const windowMs of [Infinity,NaN,-1,undefined])assert.equal(checkActionA({actionId:'cook',quantity:1},noTalent,{...fact,windowMs}),false);
 assert.equal(checkActionA({actionId:'pack'},noTalent,{...fact,startedAt:0,packSeconds:-1}),false);
 assert.equal(checkActionA({actionId:'hold_order',targetId:'one'},noTalent,{...fact,owner:true,orderId:'one',createdAt:0,holdSeconds:Infinity}),false);
});
