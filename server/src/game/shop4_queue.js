// G8: database wrapper; queue policy and expiry identity remain in G0.
import {queueOffer} from '../../../js/shared/v2/own.js';
import {shopFingerprint} from '../../../js/shared/v2/shop_sim.js';
export function offerShopLots(input,now,emits=[]){
 let state=input;
 for(const lot of Object.values(state.lots).filter(l=>!l.holder&&['front','stall'].includes(l.kind)&&!l.id.startsWith('lot.hq.')).sort((a,b)=>a.id<b.id?-1:1)){
  const result=queueOffer(state,lot.id,now);if(!result.ok)continue;
  if(result.offer&&shopFingerprint(state.offers[lot.id])!==shopFingerprint(result.offer))emits.push(['v2.queue.offer',{accountId:result.offer.accountId,lotId:lot.id,expiresAt:result.offer.expiresAt}]);
  state=result.state;
 }
 return state;
}
export function createShop4Queue({shop}){
 return Object.freeze({async run(){return shop.locked([],async(q,emits)=>{
  const before=await shop.read(q,null),after=offerShopLots(before,shop.now(),emits);
  await shop.save(q,before,after);return {ok:true,offers:Object.values(after.offers)};
 });}});
}
