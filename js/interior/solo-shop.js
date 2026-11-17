import {CLOTHES} from '../shared/economy.js';
import {FURNITURE} from '../shared/home.js';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
let soloFundsBridge=null;
export function attachSoloFunds(bridge){soloFundsBridge=bridge;}
// QUAN is the sole solo balance. Import the old interior balance once, never mint a second grant.
export function readSoloFunds(){if(soloFundsBridge)return soloFundsBridge.readFunds();const q=read('hp3d.quan.solo.v1',{});q.balance??=read('hp3d.interior.solo.v1',{}).balance??150000;return q;}
export function writeSoloFunds(funds){localStorage.setItem('hp3d.quan.solo.v1',JSON.stringify(funds));}
// LIFE2's flag-off wallet uses the phone's persisted funds, including its existing metadata.
export function createSoloFundsWallet({starter=40000}={}){
 const q=read('hp3d.quan.solo.v1',{});
 if(q.balance==null){q.balance=read('hp3d.interior.solo.v1',{}).balance??starter;writeSoloFunds(q);}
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
