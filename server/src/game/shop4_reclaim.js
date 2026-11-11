// G8: one account transaction per sweep; the (lot,VN day) marker is durable.
import {inactivityStep} from '../../../js/shared/v2/own.js';
import {vnDay} from '../../../js/shared/v2/clock.js';
import {offerShopLots} from './shop4_queue.js';
import {writeShopInactivityNotice} from './v2/notices.js';
export function createShop4Reclaim({shop}){
 return Object.freeze({async run(){
  const day=vnDay(shop.now());let count=0;
  const owners=(await shop.db.query("SELECT DISTINCT account_id FROM v2_shop4_holders WHERE kind IN ('front','stall') AND lot_id NOT LIKE 'lot.hq.%' ORDER BY account_id")).rows;
  for(const {account_id:id}of owners)await shop.locked([id],async(q,emits)=>{
   const before=await shop.read(q,id),candidates=Object.values(before.lots).filter(l=>l.holder===id&&['front','stall'].includes(l.kind));
   const old=(await q.query('SELECT lot_id FROM v2_shop4_reclaim_runs WHERE vn_day=$1',[day])).rows.map(r=>r.lot_id);
   if(candidates.every(l=>old.includes(l.id)))return;
   // Mark previously processed lots outside this single-account reducer pass.
   const input=structuredClone(before);for(const lot of candidates)if(old.includes(lot.id))input.lots[lot.id].holder=null;
   const result=inactivityStep(input,id,day);if(!result.ok)throw Error(result.code);
   let after=structuredClone(result.state);
   for(const lot of candidates)if(old.includes(lot.id))after.lots[lot.id]=before.lots[lot.id];
   for(const effect of result.effects)if(effect.temporaryClose)after.lots[effect.lotId].temporaryClosed=true;
   const newMoves=after.ledger.slice(input.ledger.length).map(e=>({key:e.key,accountId:id,source:e.kind,amount:e.amount,lotId:e.lotId,
    purchaseKey:e.purchaseKey??before.lots[e.lotId]?.purchaseKey,flow:e.kind==='front_refund'?'refund':'income',
    ...(e.kind==='front_refund'?{reference:{lotId:e.lotId,purchaseKey:e.purchaseKey}}:{})}));
   await shop.pay(q,newMoves,{defer:true});
   after=offerShopLots(after,shop.now(),emits);
   for(const n of after.mail.slice(before.mail.length))await writeShopInactivityNotice(q,n,{lot:before.lots[n.lotId],rules:shop.tables.shops.inactivity});
   await shop.save(q,before,after);await shop.flush(q,id);
   for(const lot of candidates)if(!old.includes(lot.id)){
    await q.query('INSERT INTO v2_shop4_reclaim_runs VALUES($1,$2,$3)',[lot.id,day,lot.claimSerial]);count++;
    if(lot.holder&&!after.lots[lot.id].holder)emits.push(['v2.lot.changed',{area:lot.id.split('.')[1].toUpperCase(),lotId:lot.id,occupied:false}]);
   }
  });
  return {ok:true,day,processed:count};
 }});
}
