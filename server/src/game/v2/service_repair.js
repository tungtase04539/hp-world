import {loadFleetTables} from '../fleet.js';
import {httpError} from '../../http/router.js';
import {repairQuote} from '../../../../js/shared/v2/fleet.js';
import {vnDay} from '../../../../js/shared/v2/clock.js';

const fail=(code,status=409)=>{throw httpError(status,code);};
const day=value=>value==null?null:new Date(value).toISOString().slice(0,10);
const vehicleId=value=>typeof value==='string'&&/^vehicle\.[1-9][0-9]{0,8}$/.test(value);

/** G9 repair effects inside G11's account lock and transaction. NXWg alone
 * owns the reservation/proof; G11 alone owns money, receipts and events. */
export function createRepairServiceProvider({app,work,tables=loadFleetTables()}){
  const now=()=>Math.floor(app.nowMs?.()??Date.now());
  const read=(q,buyer,id)=>q.one(`SELECT v.vehicle_id,v.condition,f.licensed_at,f.free_repair_day
    FROM v2_fleet_vehicles v JOIN v2_fleet f ON f.account_id=v.account_id
    WHERE v.account_id=$1 AND v.vehicle_id=$2`,[buyer,id]);
  const price=(v,at)=>repairQuote({condition:v.condition},{freeRepairDay:day(v.free_repair_day)},tables,at);

  async function boundVehicle(q,order){
    const details=order.quote_details,target=order.target;
    if(!details||!target||!vehicleId(target.vehicle_id)||details.vehicleId!==target.vehicle_id||
        details.taskId!==target.task_id||details.buyerId!==order.buyer_id||details.sellerId!==order.seller_id||
        order.kind!=='repair'||order.job_id!=='sua_xe'||Number(order.price_factor)!==1)fail('shop_changed');
    const v=await read(q,order.buyer_id,details.vehicleId),at=now();
    if(!v||v.licensed_at===null||v.condition>=100||v.condition!==details.condition)fail('shop_changed');
    const quote=price(v,at);
    if(quote.free!==details.free||quote.amount!==order.quoted_price)fail('shop_changed');
    return {v,quote,at};
  }

  return Object.freeze({
    jobId:()=> 'sua_xe',
    async quote(q,input){
      const target=input.target;
      if(!target||Object.keys(target).sort().join(',')!=='task_id,vehicle_id'||!vehicleId(target.vehicle_id))fail('bad_request',400);
      const reservation=await work.readForQuote(q,input);
      const v=await read(q,input.buyerId,target.vehicle_id);
      if(!v)fail('vehicle_not_owned',403);
      if(v.licensed_at===null)fail('licence_required',403);
      if(v.condition>=100)fail('not_damaged');
      const quote=price(v,input.now);
      return {price:quote.amount,priceFactor:1,details:{vehicleId:v.vehicle_id,condition:v.condition,free:quote.free,
        taskId:reservation.taskId,buyerId:input.buyerId,sellerId:input.sellerId}};
    },
    async verify(q,order){
      const proof=await work.readVerified(q,{order});
      await boundVehicle(q,order);
      return proof;
    },
    async deliver(q,order){
      // Same account row as fleet.js; G11 already holds both accounts sorted.
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[order.buyer_id]))fail('not_eligible',403);
      const {v,quote,at}=await boundVehicle(q,order);
      await work.consume(q,{order});
      await q.query('UPDATE v2_fleet_vehicles SET condition=100,wear_carry=0 WHERE account_id=$1 AND vehicle_id=$2',
        [order.buyer_id,v.vehicle_id]);
      if(quote.free)await q.query('UPDATE v2_fleet SET free_repair_day=$2,revision=revision+1 WHERE account_id=$1',
        [order.buyer_id,vnDay(at)]);
      else await q.query('UPDATE v2_fleet SET revision=revision+1 WHERE account_id=$1',[order.buyer_id]);
    },
  });
}
