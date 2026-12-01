import {placeById} from '../../../js/shared/interior.js';
import {DISHES,dish,cleanQuanName,inQuanZone,QUAN_ZONE,QUAN_DAILY_CAP,QUAN_INGREDIENT_PRICE,QUAN_NPC_INTERVAL_MS,QUAN_VERSION,vnDay} from '../../../js/shared/quan.js';
import {ledger} from './quest3_store.js';
import {v2bus} from './v2/bus.js';
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{status});};
const reqId=s=>typeof s==='string'&&/^[a-z0-9_-]{8,80}$/.test(s);
export const QUAN_LEASE_MS=60_000;
const leaseCutoff=time=>new Date(time-QUAN_LEASE_MS);
const atStall=(p,st)=>st.mode==='cart'?Math.hypot(p.x-st.x,p.z-st.z)<=6&&!p.room:p.room==='quan:'+st.account_id;
async function quanLedger(...args){try{return await ledger(...args);}catch(e){if(e.message==='insufficient_funds')fail('insufficient_funds',409);throw e;}}
export function createQuan({db,position,now=Date.now}={}){
 async function claimTalentReturns(q,id){
  const rows=(await q.query("SELECT reservation_id,pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND state='released' AND pending_items<>'[]'::jsonb ORDER BY reservation_id FOR UPDATE",[id])).rows;
  for(const row of rows){
   let pending=Array.isArray(row.pending_items)?row.pending_items:JSON.parse(row.pending_items||'[]');
   const stock=await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE',[id]);
   if(stock){let current=Number(stock.ingredients);for(const item of pending.filter(v=>String(v.itemId).startsWith('ingredient_'))){const take=Math.min(Math.max(0,80-current),Number(item.qty));if(take){await q.query('UPDATE player_quan SET ingredients=ingredients+$2 WHERE account_id=$1',[id,take]);current+=take;}item.qty-=take;}
    for(const item of pending.filter(v=>!String(v.itemId).startsWith('ingredient_'))){const food=await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2 FOR UPDATE',[id,item.itemId]);const room=Math.max(0,40-(food?Number(food.quantity):0)),take=Math.min(room,Number(item.qty));if(take){await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,$3) ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=player_quan_food.quantity+$3',[id,item.itemId,take]);item.qty-=take;}}
   }
   pending=pending.filter(v=>Number(v.qty)>0);await q.query('UPDATE game.talent_group_inventory_reservations SET pending_items=$2 WHERE account_id=$1 AND reservation_id=$3',[id,JSON.stringify(pending),row.reservation_id]);
  }
 }
 async function state(id){
  const time=now(),p=await position(id),cutoff=leaseCutoff(time);
  await db.query('UPDATE player_quan SET open=false WHERE account_id=$1 AND open AND updated_at<=$2',[id,cutoff]);
  if(p&&time-p.at<=2500)await db.query('UPDATE player_quan SET updated_at=$2 WHERE account_id=$1 AND open AND updated_at>$3',[id,new Date(time),cutoff]);
  const [stall,daily,food,nearby]=await Promise.all([
   db.one('SELECT * FROM player_quan WHERE account_id=$1',[id]),
   db.one('SELECT earned FROM player_quan_daily WHERE account_id=$1 AND day=$2',[id,vnDay(now())]),
   db.query('SELECT dish_id,quantity FROM player_quan_food WHERE account_id=$1 AND quantity>0',[id]),
   db.query('SELECT account_id,name,x,z,dish_id,stock,mode,facade FROM player_quan WHERE open AND updated_at>$3 AND account_id<>$1 AND zone=$2 LIMIT 40',[id,QUAN_ZONE.id,cutoff])]);
  const cookingPreview=stall&&db.talentHooks?.quanPreview?await db.talentHooks.quanPreview(db,id):{steps:0};
  return {ok:true,stall,cookingPreview,dailyEarned:Number(daily?.earned||0),food:food.rows,nearby:nearby.rows,dishes:DISHES,zone:QUAN_ZONE,cap:QUAN_DAILY_CAP,version:QUAN_VERSION};
 }
 async function command(id,b){
  if(!b||typeof b!=='object'||Array.isArray(b)||!reqId(b.requestId)||!['open','close','ingredients','cook','npc','buy','take','eat'].includes(b.kind))fail('bad_request');
  const fields={open:['name','dishId'],close:[],ingredients:['quantity'],cook:['quantity'],npc:[],buy:['sellerId','quantity'],take:[],eat:['dishId']};
  if(Object.keys(b).some(k=>!['requestId','kind',...fields[b.kind],...(b.kind==='open'?['mode','facade']:[])].includes(k))||fields[b.kind].some(k=>!Object.hasOwn(b,k)))fail('bad_request');
  if(b.kind==='buy'&&(typeof b.sellerId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.sellerId)||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>3||b.sellerId===id))fail('bad_request');
  const intent=Object.fromEntries(Object.entries(b).filter(([k])=>k!=='requestId').sort(([a],[c])=>a.localeCompare(c)));
  let v2Fact; const committed = await db.tx(async q=>{
   for(const account of [...new Set([id,...(b.kind==='buy'?[b.sellerId]:[])])].sort()){
    if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[account]))fail('not_eligible',403);
   }
   const prior=await q.one('SELECT intent,result FROM player_quan_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
   if(prior){const stable=x=>JSON.stringify(Object.fromEntries(Object.entries(x).sort(([a],[c])=>a.localeCompare(c))));if(stable(prior.intent)!==stable(intent))fail('idempotency_conflict',409);return prior.result;}
   const time=now(),cutoff=leaseCutoff(time),p=await position(id,q),fresh=p&&time-p.at<=2500;
   await claimTalentReturns(q,id);
   const me=await q.one('SELECT * FROM player_quan WHERE account_id=$1 FOR UPDATE',[id]);
   let result={ok:true,kind:b.kind,version:QUAN_VERSION};
   if(b.kind==='open'){
    const name=cleanQuanName(b.name),d=dish(b.dishId);
    if(!name||!d)fail('bad_request');
    if(me&&me.dish_id!==d.id&&me.stock>0)fail('stock_remaining',409);
    const mode=b.mode||'cart',facade=mode==='cart'?null:placeById(b.facade);
    if(!['cart','indoor','mall'].includes(mode)||mode==='mall'&&facade?.kind!=='mall'||mode!=='cart'&&!facade)fail('bad_request');
    if(!fresh||(mode==='cart'?!inQuanZone(p.x,p.z):Math.hypot(p.x-facade.x,p.z-facade.z)>6))fail('place_invalid',403);
    if(mode!=='cart'&&me?.mode!==mode)await quanLedger(q,id,`quan:${id}:${b.requestId}:rent`,'quan_rent',-5000,'none','expense');
    // Serialize placement in the zone. No fixed numbered lots: only density and clear walking space.
    await q.query('SELECT pg_advisory_xact_lock(150001)');
    const others=(await q.query("SELECT x,z FROM player_quan WHERE open AND mode='cart' AND updated_at>$3 AND zone=$1 AND account_id<>$2",[QUAN_ZONE.id,id,cutoff])).rows;
    if(mode==='cart'&&(others.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<5)||others.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)<QUAN_ZONE.densityRadius).length>=QUAN_ZONE.maxNearby))fail('too_crowded',409);
    await q.query(`INSERT INTO player_quan(account_id,name,zone,x,z,open,dish_id,updated_at) VALUES($1,$2,$3,$4,$5,true,$6,$7)
     ON CONFLICT(account_id) DO UPDATE SET name=$2,zone=$3,x=$4,z=$5,open=true,dish_id=$6,
      stock=CASE WHEN player_quan.dish_id=$6 THEN player_quan.stock ELSE 0 END,updated_at=$7`,[id,name,QUAN_ZONE.id,p.x,p.z,d.id,new Date(time)]);
    await q.query('UPDATE player_quan SET mode=$2,facade=$3 WHERE account_id=$1',[id,mode,facade?.id||null]);
   }else if(b.kind==='close'){
    if(!me?.open)fail('not_open',409);
    await q.query('UPDATE player_quan SET open=false,updated_at=now() WHERE account_id=$1',[id]);
   }else if(b.kind==='ingredients'){
    if(!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>10||!me)fail('bad_request');
    if(!fresh||(me.mode==='cart'?Math.hypot(p.x-QUAN_ZONE.x,p.z-QUAN_ZONE.z)>30:!atStall(p,me)))fail('market_far',403);
    if(Number(me.ingredients)+b.quantity>80)fail('bag_full',409);
    const cost=b.quantity*QUAN_INGREDIENT_PRICE;
    await quanLedger(q,id,`quan:${id}:${b.requestId}`,'quan_ingredient',-cost,'none','expense');
    await q.query('UPDATE player_quan SET ingredients=ingredients+$2 WHERE account_id=$1',[id,b.quantity]);result.cost=cost;
   }else if(b.kind==='cook'){
    if(!me?.open||new Date(me.updated_at)<=cutoff||!dish(me.dish_id)||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>5)fail('bad_request');
    if(!fresh||!atStall(p,me))fail('stall_far',403);
    if(Number(me.ingredients)<b.quantity||Number(me.stock)+b.quantity>40)fail('no_ingredients',409);
    await q.query('UPDATE player_quan SET ingredients=ingredients-$2,stock=stock+$2 WHERE account_id=$1',[id,b.quantity]);result.dishId=me.dish_id;
   }else if(b.kind==='npc'){
    if(!me?.open||new Date(me.updated_at)<=cutoff||!me.stock||!fresh||!atStall(p,me))fail('stall_far',403);
    if(me.last_npc_at&&now()-new Date(me.last_npc_at).getTime()<QUAN_NPC_INTERVAL_MS)fail('npc_wait',429);
    const d=dish(me.dish_id),day=vnDay(now()),earned=Number((await q.one('SELECT earned FROM player_quan_daily WHERE account_id=$1 AND day=$2',[id,day]))?.earned||0);
    if(earned+d.price-d.cost>QUAN_DAILY_CAP)fail('daily_cap',409);
    await q.query('UPDATE player_quan SET stock=stock-1,last_npc_at=$2 WHERE account_id=$1',[id,new Date(now())]);
    await quanLedger(q,id,`quan:${id}:${b.requestId}`,'quan_npc',d.price-d.cost,'none','income');
    await q.query('INSERT INTO player_quan_daily(account_id,day,earned) VALUES($1,$2,$3) ON CONFLICT(account_id,day) DO UPDATE SET earned=player_quan_daily.earned+$3',[id,day,d.price-d.cost]);result.earned=d.price-d.cost;
   }else if(b.kind==='take'){
    if(!me?.open||new Date(me.updated_at)<=cutoff||!me.stock||!fresh||!atStall(p,me))fail('stall_far',403);
    const owned=Number((await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2',[id,me.dish_id]))?.quantity||0);
    if(owned>=40)fail('bag_full',409);
    await q.query('UPDATE player_quan SET stock=stock-1 WHERE account_id=$1',[id]);
    await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,1) ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=player_quan_food.quantity+1',[id,me.dish_id]);result.dishId=me.dish_id;
   }else if(b.kind==='buy'){
    const seller=await q.one('SELECT * FROM player_quan WHERE account_id=$1 FOR UPDATE',[b.sellerId]);
    if(!seller?.open||new Date(seller.updated_at)<=cutoff||seller.stock<b.quantity||!fresh||!atStall(p,seller))fail('stall_far',403);
    const d=dish(seller.dish_id),cost=d.price*b.quantity,day=vnDay(now());
    const owned=Number((await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2',[id,d.id]))?.quantity||0);
    if(owned+b.quantity>40)fail('bag_full',409);
    const earned=Number((await q.one('SELECT earned FROM player_quan_daily WHERE account_id=$1 AND day=$2',[b.sellerId,day]))?.earned||0);
    if(earned+cost>QUAN_DAILY_CAP)fail('daily_cap',409);
    await quanLedger(q,id,`quan:${id}:${b.requestId}:pay`,'quan_buy',-cost,'none','expense');
    await quanLedger(q,b.sellerId,`quan:${id}:${b.requestId}:sale`,'quan_sale',cost,'none','income');
    await q.query('UPDATE player_quan SET stock=stock-$2 WHERE account_id=$1',[b.sellerId,b.quantity]);
    await q.query('INSERT INTO player_quan_daily(account_id,day,earned) VALUES($1,$2,$3) ON CONFLICT(account_id,day) DO UPDATE SET earned=player_quan_daily.earned+$3',[b.sellerId,day,cost]);
    await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,$3) ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=player_quan_food.quantity+$3',[id,d.id,b.quantity]);result.dishId=d.id;result.cost=cost;
   }else if(b.kind==='eat'){
    if(!dish(b.dishId))fail('bad_request');
    const ate=await q.query('UPDATE player_quan_food SET quantity=quantity-1 WHERE account_id=$1 AND dish_id=$2 AND quantity>0 RETURNING quantity',[id,b.dishId]);
    if(!ate.rowCount)fail('no_food',409);result.dishId=b.dishId;
   }
   if(fresh&&me?.open&&new Date(me.updated_at)>cutoff&&b.kind!=='close'&&b.kind!=='open')await q.query('UPDATE player_quan SET updated_at=$2 WHERE account_id=$1 AND open',[id,new Date(time)]);
   await q.query('INSERT INTO player_quan_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);
   if(b.kind==='buy')v2Fact={accountId:b.sellerId,buyerId:id,dishId:result.dishId,quantity:b.quantity,amount:result.cost,requestId:b.requestId};
   return result;
  });
  if(v2Fact)v2bus.emit('v2.legacy.quan.sale',v2Fact);
  return committed;
 }
 return {state,command};
}
