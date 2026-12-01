import fs from 'node:fs';
import {createHash,randomInt} from 'node:crypto';
import {createRideProvider} from '../../jobs4/transport.js';
import {createFoodCatalog} from '../../../../../js/shared/v2/jobs/food/catalog.js';
import {createFoodPlugins} from '../../../../../js/shared/v2/jobs/food/index.js';
import {createFoodCounterAdapter} from '../../../../../js/shared/v2/jobs/food/counter.js';
import {createFoodAuthority} from '../../../../../js/shared/v2/jobs/food/authority.js';
import {createI1Collection,readI1So} from './collection.js';
import {readUnpaidCustomerOrder} from '../../shop4.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../../../../../content/v2/'+name+'.json',import.meta.url),'utf8'));
const fail=code=>{throw Object.assign(Error(code),{status:409,code});};
const foodPorts=new WeakMap();
export function createI1FoodPorts(app,{proofs}={}){
  if(foodPorts.has(app))return foodPorts.get(app);
  const get=name=>app.has(name)?app.get(name):null,now=()=>Math.floor(app.nowMs?.()??Date.now());
  const tables=Object.fromEntries(['economy','ranks','jobs','shops','foods','recipes','jobs_food'].map(n=>[n,read(n)]));
  const tuning={...tables.jobs_food,talk:read('jobs_food_talk')};
  const catalog=createFoodCatalog({...tables,details:tuning,soFood:read('so/am_thuc')});
  const plugins=createFoodPlugins({tables,catalog,tuning});
  if(!Array.isArray(plugins))throw Error('i1_food_catalog');
  const counter=createFoodCounterAdapter({tables,catalog,plugins});
  const collection=createI1Collection({so:()=>get('so')});
  const transaction=(account,work)=>app.db.tx(async q=>{
    if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[account]))fail('not_eligible');
    let state=await readI1So(q,account);
    const keyOf=key=>{
      const hash=createHash('sha256').update('i1:g4:'+key).digest('hex');
      return {fingerprint:hash,id:[hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20,32)].join('-')};
    };
    return work({q,readSo:()=>state,
      async writeSo(next){const result=await collection.writeFood(q,account,state,next);state=await readI1So(q,account);return result;},
      async readReceipt(key){const k=keyOf(key),r=await q.one('SELECT fingerprint,result FROM v2_so_receipt WHERE account_id=$1 AND request_id=$2',[account,k.id]);if(r&&r.fingerprint!==k.fingerprint)fail('conflict');return r?.result;},
      async writeReceipt(key,result){const k=keyOf(key);await q.query(`INSERT INTO v2_so_receipt(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)
        ON CONFLICT(account_id,request_id) DO UPDATE SET result=EXCLUDED.result WHERE v2_so_receipt.fingerprint=EXCLUDED.fingerprint`,[account,k.id,k.fingerprint,result]);},
    });
  });
  // Proof production is an upstream handoff. Missing evidence refuses a stamp.
  // Only internal trusted producers can supply these functions, never HTTP input.
  const evidence=Object.fromEntries(['find','taste','teacherNear'].map(key=>[key,(...args)=>{
    const fn=(proofs??get('foodProofs'))?.[key];if(typeof fn!=='function')fail('food_proof_unavailable');return fn(...args);
  }]));
  const raw=createFoodAuthority({tables,catalog,plugins,transaction,proofs:evidence,now,rng:()=>randomInt(0x100000000)/0x100000000});
  if(raw?.ok===false)throw Error('i1_food_authority');
  const authority=Object.freeze(Object.fromEntries(Object.entries(raw).map(([name,fn])=>[name,async(...args)=>{
    const result=await fn(...args);const {emits,...view}=result;return view;
  }])));
  const food=Object.freeze({tables,catalog,plugins,counter,authority,read:readI1So});foodPorts.set(app,food);return food;
}

export function createI1EatProvider({app,food=createI1FoodPorts(app)}={}){
  async function unpaidProof(q,seller,target,completed,context){
    if(Object.keys(target).sort().join(',')!=='food_id,lot_id,order_id,seam,shift_id'||target.seam!=='g8u1')fail('invalid_food_target');
    const evidence=await readUnpaidCustomerOrder(q,{sellerId:seller,buyerId:context?.buyerId,lotId:target.lot_id,shiftId:target.shift_id,
      orderId:target.order_id,foodId:target.food_id,serviceOrderId:completed?context?.serviceOrderId:undefined});
    const {row,binding,fromMs}=evidence,dish=food.catalog.byFood[target.food_id];
    if(!dish||row.job_id!==dish.jobId)fail('unknown_food');
    const soState=await food.read(q,seller);
    if(!food.counter.menuFor({shopType:row.data.shopType,jobId:dish.jobId,soState}).includes(dish.id))fail('not_learned');
    if(!completed){
      if(row.finished||context.now>=Number(row.started_at)+fromMs)fail('food_order_started');
      return {row,dish,binding};
    }
    const quality=food.counter.serveCustomer({orderId:target.order_id,foodId:dish.id,jobId:dish.jobId,task:row.task,events:evidence.events,
      elapsedS:(Number(row.last_seen_at)-Number(row.started_at))/1000,afkMs:Number(row.afk_ms),soState});
    if(quality!==evidence.realOrder.quality)fail('invalid_food_proof');
    return {row,dish,quality,seconds:evidence.realOrder.seconds};
  }
  async function proof(q,seller,target,completed=false,context){
    if(target&&Object.hasOwn(target,'seam'))return unpaidProof(q,seller,target,completed,context);
    if(!target||Object.keys(target).sort().join(',')!=='food_id,lot_id,order_id,shift_id')fail('invalid_food_target');
    const row=await q.one(`SELECT h.*,s.task,s.started_at,s.last_seen_at,s.afk_ms,s.finished,s.job_id,
      EXISTS(SELECT 1 FROM wallet_ledger l WHERE l.account_id=h.account_id
        AND l.idempotency_key='shop4_counter:'||s.shift_id) AS already_paid
      FROM v2_shop4_holders h
      JOIN v2_shop4_shifts s ON s.lot_id=h.lot_id AND s.account_id=h.account_id AND s.claim_serial=h.claim_serial
      WHERE h.account_id=$1 AND h.lot_id=$2 AND s.shift_id=$3`,[seller,target.lot_id,target.shift_id]);
    if(!row?.open||row.data?.temporaryClosed)fail('shop_closed');
    const dish=food.catalog.byFood[target.food_id];if(!dish||row.job_id!==dish.jobId)fail('unknown_food');
    const soState=await food.read(q,seller);
    if(!food.counter.menuFor({shopType:row.data.shopType,jobId:dish.jobId,soState}).includes(dish.id))fail('not_learned');
    if(!row.task.orders.some(o=>o.id===target.order_id&&o.foodId===dish.id))fail('unknown_order');
    if(completed){
      // G8 currently persists the log only together with its counter wage.
      // Until it publishes an unpaid real-customer order seam, reusing that
      // shift for G11 would reward the same labour twice. Do not debit a buyer.
      if(row.already_paid)fail('food_shift_already_paid');
      const done=await q.one("SELECT intent FROM v2_shop4_commands WHERE account_id=$1 AND intent->>'kind'='counter_submit' AND intent->>'shiftId'=$2 AND result->>'ok'='true'",[seller,target.shift_id]);
      if(!row.finished||!done)fail('not_served');
      const reused=await q.one("SELECT id FROM v2_service_order WHERE seller_id=$1 AND kind='eat' AND status='done' AND target->>'shift_id'=$2 AND target->>'order_id'=$3",[seller,target.shift_id,target.order_id]);
      if(reused)fail('order_already_served');
      const elapsedS=(Number(row.last_seen_at)-Number(row.started_at))/1000;
      const quality=food.counter.serveCustomer({orderId:target.order_id,foodId:dish.id,jobId:dish.jobId,task:row.task,events:done.intent.events,elapsedS,afkMs:Number(row.afk_ms),soState});
      return {row,dish,quality,seconds:elapsedS};
    }
    return {row,dish};
  }
  return Object.freeze({bucket:'shop',jobId:order=>order.quote_details.jobId,
    async quote(q,{buyerId,sellerId,target,now}){
      const {row,dish,binding}=await proof(q,sellerId,target,false,{buyerId,now});
      return {price:dish.recipe.salePrice,priceFactor:row.data.priceFactor,details:{jobId:dish.jobId,shopId:row.lot_id,claimSerial:String(row.claim_serial),...binding}};
    },
    async verify(q,order){const p=await proof(q,order.seller_id,order.target,true,{buyerId:order.buyer_id,serviceOrderId:order.id});if(String(p.row.claim_serial)!==order.quote_details.claimSerial)fail('shop_changed');return {quality:p.quality,seconds:p.seconds,hasVenue:true};},
    async deliver(q,order){
      const p=await proof(q,order.seller_id,order.target,true,{buyerId:order.buyer_id,serviceOrderId:order.id}),needs=app.has('needs')?app.get('needs'):null;
      if(!needs)fail('needs_unavailable');
      await needs.consumeTx(q,order.buyer_id,{kind:'food',id:p.dish.id,tasty:p.quality>=food.tables.economy.quality.max,key:'i1:eat:'+order.id});
    },
  });
}

/** Observe actual ride.cars membership at 1 Hz. Evidence is session-object bound;
 * only a new accepted passenger state after the last seated sample can alight. */
export function createI1AlightObserver({ride,sessions,now}){
  let previous=new Map(),ended=new Map(),stopped=false;
  const current=id=>sessions()?.byAccount?.get(id);
  const sample=()=>{
    if(stopped)return;const at=now(),next=new Map();
    for(const [driver,car]of ride()?.cars??[])for(const passenger of car.seats??[])if(passenger)next.set(passenger,{driver,passenger,at});
    for(const [passenger,old]of previous)if(!next.has(passenger)&&current(passenger.accountId)===passenger&&current(old.driver.accountId)===old.driver&&
      passenger.state==='active'&&!passenger.v?.pending&&Number.isFinite(passenger.lastAcceptT)&&passenger.lastAcceptT>old.at&&passenger.lastAcceptT<=at&&
      [passenger.entity?.x,passenger.entity?.z].every(Number.isFinite))ended.set(passenger,{...old,at:passenger.lastAcceptT,position:{x:passenger.entity.x,z:passenger.entity.z}});
    for(const [p,e]of ended)if(next.has(p)||at-e.at>10000||current(p.accountId)!==p)ended.delete(p);
    previous=next;
  };
  return Object.freeze({sample,alightOf:({driver,passenger,after})=>{const e=ended.get(passenger);return e?.driver===driver&&e.at>=after?e:null;},
    dispose(){stopped=true;previous.clear();ended.clear();}});
}
export function createI1Providers({app,food,transportTable}){
  const get=name=>app.has(name)?app.get(name):null,now=()=>Math.floor(app.nowMs?.()??Date.now());
  const observer=createI1AlightObserver({ride:()=>get('ride'),sessions:()=>get('sessions'),now});
  const ride=createRideProvider({transportTable,now,sessions:()=>get('sessions'),ride:()=>get('ride'),alightOf:observer.alightOf});
  const cancel=app.timers.every(1000,'i1_ride_alight',observer.sample);let disposed=false;
  return Object.freeze({eat:createI1EatProvider({app,food}),ride:Object.freeze({...ride,
    quote:(q,input)=>ride.quote(q,{...input,target:{anchorId:input.target?.anchor_id}})}),
    dispose(){if(disposed)return;disposed=true;cancel();observer.dispose();}});
}
