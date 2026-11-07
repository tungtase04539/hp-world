// G11 owns every price/cap/premium/ledger. Providers only verify and deliver.
import {createHash,randomUUID} from 'node:crypto';
import {createRideProvider} from '../../jobs4/transport.js';
import {ACTION,ACTION_RESULT} from '../../../../../js/shared/protocol.js';
import {counterPositionOk} from '../../../../../js/shared/v2/shop_sim.js';

const fail=code=>{throw Object.assign(Error(code),{status:409});};
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const key=id=>{
  const h=createHash('sha256').update('i1:meal:'+id).digest('hex');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
};
export function createI1Providers(app,composition){
  const get=n=>app.has(n)?app.get(n):null,now=()=>Math.floor(app.nowMs?.()??Date.now());
  const {counter,catalog,collection,tables,transportTable}=composition;
  let disposed=false;
  const live=id=>get('sessions')?.byAccount?.get(id)??get('sessions')?.get?.(id);
  async function position(q,id){
    const interiors=get('interiors'),presence=await interiors?.presence(q,id);
    if(presence){const p=await interiors.resolve(q,presence.location);if(p)return {x:p.x,z:p.z,at:now(),room:presence.location};}
    const s=live(id),at=now();
    if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||at<s.lastAcceptT||at-s.lastAcceptT>2500)return null;
    return {x:s.entity.x,z:s.entity.z,at:s.lastAcceptT,sidewalk:get('shop4Geometry')?.sidewalk?.(s.entity.x,s.entity.z)===true};
  }
  async function shop(q,id,target){
    if(disposed)fail('service_unavailable');
    const row=await q.one('SELECT lot_id,kind,claim_serial,open,data FROM v2_shop4_holders WHERE account_id=$1 AND lot_id=$2',[id,target?.shop_id]);
    if(!row?.open)fail('not_open');
    const lot={...row.data,id:row.lot_id,kind:row.kind,claimSerial:Number(row.claim_serial),open:row.open};
    const food=catalog.byFood[target?.food_id];
    if(!food||!counter.menuFor({shopType:lot.shopType,jobId:food.jobId,soState:await collection.read(q,id)}).includes(food.id))fail('not_learned');
    if(!counterPositionOk(await position(q,id),lot,now()))fail('shop_far');
    return {lot,food};
  }
  function task(details){
    const value=counter.makeCounterTask({seed:details.seed,shopType:details.shopType,jobId:details.jobId,foodIds:[details.foodId],customers:1});
    if(value?.ok===false)fail(value.code);return value;
  }
  async function order(q,id,orderId){
    const o=await q.one("SELECT * FROM v2_service_order WHERE id=$1 AND seller_id=$2 AND kind='eat'",[orderId,id]);
    if(!o)fail('order_missing');return o;
  }
  async function mealReceipt(q,o){return (await q.one('SELECT result FROM v2_so_receipt WHERE account_id=$1 AND request_id=$2',[o.seller_id,key(o.id)]))?.result;}
  async function verifyMeal(q,o){
    const {lot}=await shop(q,o.seller_id,o.target),d=o.quote_details;
    if(lot.claimSerial!==d.claimSerial)fail('shop_changed');
    if(!counterPositionOk(await position(q,o.buyer_id),lot,now()))fail('shop_far');
    const evidence=await mealReceipt(q,o),plan=task(d),elapsedS=(now()-d.at)/1000;
    if(!evidence||!Array.isArray(evidence.events)||evidence.at>now()||evidence.at<d.at||evidence.events.some(e=>e.atMs>(evidence.at-d.at)))fail('not_served');
    const soState=await collection.read(q,o.seller_id);
    const quality=counter.serveCustomer({orderId:plan.orders[0]?.id,foodId:d.foodId,jobId:d.jobId,task:plan,events:evidence.events,elapsedS,afkMs:0,soState});
    return {seconds:plan.durationS,quality,hasVenue:true};
  }
  const eat=Object.freeze({bucket:'shop',jobId:o=>o.quote_details.jobId,
    async available(q,{sellerId}){return !disposed&&!await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted' LIMIT 1",[sellerId]);},
    async quote(q,{sellerId,target,now:at}){
      if(Object.keys(target??{}).sort().join(',')!=='food_id,shop_id')fail('bad_request');
      const {lot,food}=await shop(q,sellerId,target);
      const details={shopId:lot.id,shopType:lot.shopType,claimSerial:lot.claimSerial,foodId:food.id,jobId:food.jobId,seed:randomUUID(),at};
      task(details);return {price:food.recipe.salePrice,priceFactor:lot.priceFactor??1,details};
    },
    verify:verifyMeal,
    async deliver(q,o){
      const proof=await verifyMeal(q,o),needs=get('needs');if(!needs?.consumeTx)fail('service_unavailable');
      await needs.consumeTx(q,o.buyer_id,{kind:'food',id:o.quote_details.foodId,tasty:proof.quality>=tables.economy.quality.max,key:'svc_eat:'+o.id});
    },
  });
  // Observe the real legacy alight handler (social/index.js registration API).
  // It is synchronous, keyed by session objects and removable on stop. Accepted
  // STATE and automatic disconnect alights remain owned by the legacy producer.
  let alights=new WeakMap(),social,originalLeave,observedLeave;
  function installObserver(){
    social=get('social');originalLeave=social?.handlerFor?.(ACTION.RIDE_LEAVE);
    if(typeof originalLeave!=='function')return;
    observedLeave=(session,msg)=>{
      const ride=get('ride'),pairs=[];
      for(const [driver,car]of ride?.cars??[])for(const passenger of car.seats??[])if(passenger)pairs.push({driver,passenger});
      const result=originalLeave(session,msg);
      if(result===ACTION_RESULT.OK){
        const at=now();
        for(const {driver,passenger}of pairs)if(live(driver.accountId)===driver&&live(passenger.accountId)===passenger&&
          !ride.cars.get(driver)?.seats.includes(passenger)&&[passenger.entity?.x,passenger.entity?.z].every(Number.isFinite))
          alights.set(passenger,{driver,passenger,at,position:{x:passenger.entity.x,z:passenger.entity.z}});
      }
      return result;
    };
    social.onAction(ACTION.RIDE_LEAVE,observedLeave);
  }
  const ride=createRideProvider({transportTable,now,sessions:()=>get('sessions'),ride:()=>get('ride'),alightOf:input=>{
    if(disposed)return null;
    const record=alights.get(input.passenger);
    return record?.driver===input.driver&&record.at>=input.after?record:null;
  }});
  const liveRide=Object.freeze(Object.fromEntries(Object.entries(ride).map(([name,fn])=>[name,(...args)=>{
    if(disposed)fail('service_unavailable');return fn(...args);
  }])));
  const meals=Object.freeze({
    async task(accountId,orderId){return app.db.tx(async q=>{const o=await order(q,accountId,orderId);await shop(q,accountId,o.target);return task(o.quote_details);});},
    async submit(accountId,orderId,events){
      return app.db.tx(async q=>{
        await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[accountId]);
        const o=await order(q,accountId,orderId);if(o.status!=='open')fail('order_closed');
        await shop(q,accountId,o.target);const before=await mealReceipt(q,o),at=now(),fingerprint=digest(events);
        if(before){if(before.fingerprint!==fingerprint)fail('idempotency_conflict');return {ok:true,replay:true};}
        const plan=task(o.quote_details),elapsedS=(at-o.quote_details.at)/1000;
        const score=counter.evaluateShift({task:plan,events,elapsedS,afkMs:0});
        if(score.valid!==true||events.some(e=>e.atMs>elapsedS*1000))fail('invalid_log');
        const result={kind:'i1_food_service',at,events,fingerprint};
        await q.query('INSERT INTO v2_so_receipt(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)',[accountId,key(o.id),fingerprint,result]);
        return {ok:true};
      });
    },
  });
  let linked=false;
  return Object.freeze({eat,ride:liveRide,meals,
    link(){if(linked)return;const services=get('v2services');if(!services?.registerProvider)throw Error('i1_services_missing');
      services.registerProvider('eat',eat);services.registerProvider('ride',liveRide);installObserver();linked=true;},
    dispose(){if(disposed)return;disposed=true;alights=new WeakMap();
      if(observedLeave&&social.handlerFor(ACTION.RIDE_LEAVE)===observedLeave)social.onAction(ACTION.RIDE_LEAVE,originalLeave);},
  });
}
