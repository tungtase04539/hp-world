import {CLOTHES} from '../shared/economy.js';
import {FURNITURE} from '../shared/home.js';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
// Verified release-1 writers at 6f01789e7. Snapshot before release-2 boot writes any of them.
const RETURNING_KEYS=['hp3d.quan.solo.v1','hp3d.interior.solo.v1','hp3d.economy.solo.v1','hp3d.home.solo.v1',
 'hp3d.life.solo.v1','hp3d.progress.v1','hp3d.quest3.v1','hp3d.interior.phone.solo.v1','hp3d.lastPos','hp3d.phone.met.v1'];
const bootSeeds=new WeakMap();
function soloFundsSeed(){
 let storage;try{storage=globalThis.localStorage;}catch{}
 if(storage&&bootSeeds.has(storage))return bootSeeds.get(storage);
 const life2=read('hp3d.life2.solo.v1',null);
 const returning=!!(life2&&life2.coinsMerged!==true)||RETURNING_KEYS.some(key=>{try{return storage?.getItem(key)!=null;}catch{return false;}});
 const seed={version:1,returning,balance:read('hp3d.interior.solo.v1',{}).balance??(returning?150000:40000)};
 if(storage)bootSeeds.set(storage,seed);
 return seed;
}
try{soloFundsSeed();}catch{} // Storage can be unavailable; the wallet retries without consuming LIFE2 coins.
function seededSoloFunds(){
 const q=read('hp3d.quan.solo.v1',{});
 if(q.balance==null){const seed=q.soloSeed??soloFundsSeed();q.balance=seed.balance;q.soloSeed=seed;}
 return q;
}
let soloFundsBridge=null;
export function attachSoloFunds(bridge){soloFundsBridge=bridge;}
// Both readers use the same seed; a HUD read remains read-only, including before LIFE2 initializes.
export function readSoloFunds(){if(soloFundsBridge)return soloFundsBridge.readFunds();return seededSoloFunds();}
export function writeSoloFunds(funds){localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(funds));}
// LIFE2's flag-off wallet uses the phone's persisted funds, including its existing metadata.
export function createSoloFundsWallet(){
 if(read('hp3d.quan.solo.v1',{}).balance==null)writeSoloFunds(seededSoloFunds());
 function move(key,amount,kind,direction){
  const funds=readSoloFunds(),receipt=funds.life2Receipts?.[key];
  if(receipt)return {ok:receipt.amount===amount&&receipt.kind===kind&&receipt.direction===direction};
  if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(funds.balance)||funds.balance<0)return {ok:false};
  const balance=funds.balance+direction*amount;
  if(!Number.isSafeInteger(balance)||balance<0)return {ok:false};
  funds.balance=balance;funds.life2Receipts||={};funds.life2Receipts[key]={amount,kind,direction};
  try{writeSoloFunds(funds);return {ok:true};}catch{return {ok:false};}
 }
 return {balance:()=>readSoloFunds().balance,credit:(key,amount,kind)=>move(key,amount,kind,1),debit:(key,amount,kind)=>move(key,amount,kind,-1)};
}
export function createSoloShop(){
 const key='hp3d.economy.solo.v1';
 return {economyAccountId:()=> 'solo',async economy(method,body){
  const s=read(key,{items:[],equipped:0}),q=readSoloFunds();
  if(method==='POST'){
   const item=[...CLOTHES,...FURNITURE].find(i=>i.id===body.item);
   if(body.action==='buy'){
    if(!item)return {ok:false,status:400,error:'unknown_item'};
    if(!s.items.includes(item.id)){if(q.balance<item.price)return {ok:false,status:400,error:'insufficient_funds'};q.balance-=item.price;s.items.push(item.id);}
    if(FURNITURE.includes(item)){const h=read('hp3d.home.solo.v1',{account_id:'solo',layout:[],items:[],revision:0,access:'locked',guest_limit:0});if(!h.items.includes(item.id))h.items.push(item.id);localStorage.setItem('hp3d.home.solo.v1',JSON.stringify(h));}
   }else if(body.action==='equip'){
    if(body.item!=='none'&&(!item||!CLOTHES.includes(item)||!s.items.includes(item.id)))return {ok:false,status:400,error:'not_owned'};
    s.equipped=body.item==='none'?0:item.look;
   }else return {ok:false,status:400,error:'unsupported_action'};
   localStorage.setItem(key,JSON.stringify(s));
  }
  writeSoloFunds(q);
  return {ok:true,data:{...s,balance:q.balance,vehicles:[],titles:[],wheels:[],history:[],free:false}};
 }};
}
