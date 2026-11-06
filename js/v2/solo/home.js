import {assertSoloStore} from '../../shared/v2/index.js';
import {freezeData,ruleError} from '../../shared/v2/econ.js';
import {houseDailyCost} from '../../shared/v2/own.js';
import {vnDay} from '../../shared/v2/clock.js';
import {validLayout,legacyLayoutToV2,initialHomeV2,homeOwnedQty,homeCostHolding,applyHomeShort,applyHomeAction,validateHomeIntent} from '../../shared/home.js';
import {createSoloWallet} from './wallet.js';
import {createLocalSoloStore} from './store.js';
const stateKey=id=>`v2home:${id}:state`;
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?
 Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));

export function createSoloHomeCostSource({tables}) {
 return Object.freeze({
  holdings(q,accountId,_vnDay){const s=q.get(stateKey(accountId));return homeCostHolding(accountId,s?.homes.find(h=>h.houseId===s.active));},
  onShort(q,accountId,item){
   if(item.ref!==accountId+':home')return;
   const s=q.get(stateKey(accountId));if(!s)return;
   const balance=createSoloWallet({store:q,tables,now:()=>0}).balance();
   const next=applyHomeShort(s,tables.houses,balance);if(next.ok===false)throw Error(next.code);
   if(next.active!==s.active)q.set(stateKey(accountId),next);
  },
 });
}
/** Uses the host's G20 store/wallet. No module-level storage access or second purse. */
export function createSoloHome({store, tables, wallet, now=Date.now, storage, viewerId='solo'}={}) {
 if(store===undefined)store=createLocalSoloStore({storage});
 if(assertSoloStore(store)!==true||typeof now!=='function')throw TypeError('invalid_solo_home');
 wallet??=createSoloWallet({store,tables,now});
 function ensure(q){
  let s=q.get(stateKey(viewerId));if(s)return s;
  s={...structuredClone(initialHomeV2(now())),legacyItems:[],migratedLegacy:false};
  // Read-only import: the legacy key is retained, including on blocked storage.
  let old;
  try{const source=storage===undefined?globalThis.localStorage:storage;old=JSON.parse(source?.getItem('hp3d.home.solo.v1')??'null');}catch{}
  if(old&&Array.isArray(old.items)&&validLayout(old.layout,old.items)){
   s.homes.push({houseId:'apartment',hold:'legacy_free',pricePaid:0,acquiredAt:now(),layout:legacyLayoutToV2(old.layout),revision:Number.isSafeInteger(old.revision)&&old.revision>=0?old.revision:0});
   s.legacyItems=[...new Set(old.items)];s.active='apartment';s.revision=s.homes.at(-1).revision;s.migratedLegacy=true;
  }
  q.set(stateKey(viewerId),s);return s;
 }
 function view(q,s){
  const activeHome=s.homes.find(h=>h.houseId===s.active),days=q.get(`v2needs:${viewerId}:days`)??{};
  const playedDays=Object.keys(days).filter(d=>d<vnDay(now())).length;
  return freezeData({...s,activeHome,ownedQty:homeOwnedQty(s,s.legacyItems),balance:wallet.balance(),playedDays,
   quote:houseDailyCost(tables.houses,activeHome.houseId,{hold:activeHome.hold==='rent'?'rent':'buy',playedDays,minutes:1440}),homesExclusive:tables.houses.homesExclusive??false});
 }
 return Object.freeze({store,wallet,
  state:()=>store.tx(q=>view(q,ensure(q))),
  act(body){
   const b=validateHomeIntent(body);if(b.ok===false)return b;
   return store.tx(q=>{
    const old=q.get(`v2home:${viewerId}:receipt:${b.requestId}`);
    if(old)return same(old.intent,b)?freezeData(old.result):ruleError('idempotency_conflict');
    const s=ensure(q),next=applyHomeAction(s,b,{tables,now:now(),legacy:s.legacyItems});if(next.ok===false)return next;
    if(next.amount){const paid=wallet.debit(`v2home:${next.kind==='house_buy'?'buyh':'buyf'}:${viewerId}:${b.requestId}`,next.amount,next.kind);if(paid.ok===false)return paid;}
    q.set(stateKey(viewerId),next.state);const result=freezeData({ok:true,...view(q,next.state)});
    q.set(`v2home:${viewerId}:receipt:${b.requestId}`,{intent:b,result});return result;
   });
  },
 });
}
