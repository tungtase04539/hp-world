import {assertSoloStore} from '../../shared/v2/index.js';
import {passiveCap} from '../../shared/v2/own.js';
import {tillAccrual} from '../../shared/v2/econ.js';
import {vnDay} from '../../shared/v2/clock.js';

// G11 proposal. G20 supplies a synchronous, idempotent wallet in the same store.
export const PASSIVE_STORE_KEY='v2.passive';
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
const fingerprint=v=>JSON.stringify(v?Object.entries(v).sort(([a],[b])=>a.localeCompare(b)):null);
function fail(code){throw new RangeError(code);}
export function createSoloPassive({store,tables,wallet,now=Date.now}){
  if(assertSoloStore(store)!==true)throw TypeError('invalid_solo_store');
  if(typeof wallet?.balance!=='function'||typeof wallet?.credit!=='function')throw TypeError('invalid_solo_wallet');
  const sources=new Map(),dayOf=args=>args?.vnDay??vnDay(now());
  function merged(id,day){
    const result={shopLevel:0,shops:[],fleet:[]};
    for(const source of sources.values()){
      const part=source(store,id,day)||{};if(part?.then)throw TypeError('synchronous_cap_source_required');
      if(Number.isSafeInteger(part.shopLevel)&&part.shopLevel>0)result.shopLevel=Math.max(result.shopLevel,part.shopLevel);
      if(Array.isArray(part.shops))result.shops.push(...part.shops);if(Array.isArray(part.fleet))result.fleet.push(...part.fleet);
    }
    return result;
  }
  function read(){return store.get(PASSIVE_STORE_KEY)??{till:{shop:0,fleet:0},earned:{},credits:{},collections:{}};}
  function prune(s){
    const last=vnDay(now()),first=vnDay(now()-2*86400000);
    for(const day of Object.keys(s.earned))if(day<first||day>last)delete s.earned[day];
    for(const group of [s.credits,s.collections])for(const [key,row] of Object.entries(group))if(row.vnDay<first||row.vnDay>last)delete group[key];
    return s;
  }
  function state(s,id,day){
    if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||vnDay(Date.parse(day+'T00:00:00+07:00'))!==day)fail('invalid_vn_day');
    const cap=passiveCap(tables,merged(id,day),day),earned=s.earned[day]||0,till={...s.till,total:s.till.shop+s.till.fleet};
    return {cap,earned,till,room:Math.max(0,Math.min(cap-earned,cap-till.total))};
  }
  function credit(s,args){
    const {accountId:id='solo',bucket,source,amount,key}=args,day=dayOf(args);
    if(!['shop','fleet'].includes(bucket)||!nonnegative(amount)||amount>2147483647||typeof key!=='string'||!/^[a-z0-9_.:-]{1,160}$/.test(key)||typeof source!=='string'||!/^[a-z0-9_.]{1,64}$/.test(source))fail('invalid_passive_credit');
    const before=state(s,id,day),old=s.credits[key];
    if(old){if(old.accountId!==id||old.vnDay!==day||old.bucket!==bucket||old.source!==source||old.requested!==amount||fingerprint(old.accrual)!==fingerprint(args.accrual))fail('idempotency_conflict');return {applied:old.applied,replay:true,full:before.till.total>=before.cap};}
    const applied=Math.min(amount,before.room);s.earned[day]=(s.earned[day]||0)+applied;s.till[bucket]+=applied;
    s.credits[key]={accountId:id,vnDay:day,bucket,source,requested:amount,applied,accrual:args.accrual??null};
    return {applied,replay:false,full:before.till.total+applied>=before.cap};
  }
  function transaction(fn){return store.tx(()=>{const s=prune(read()),result=fn(s);store.set(PASSIVE_STORE_KEY,prune(s));return result;});}
  const svc={
    store,
    registerCapSource(name,fn){if(typeof name!=='string'||!name||typeof fn!=='function')throw TypeError('invalid_cap_source');if(sources.has(name))fail('cap_source_registered');sources.set(name,fn);},
    capOf(args={}){return passiveCap(tables,merged(args.accountId??'solo',dayOf(args)),dayOf(args));},
    load(args={}){return state(read(),args.accountId??'solo',dayOf(args));},
    credit(args){return transaction(s=>credit(s,{...args,vnDay:dayOf(args)}));},
    accrue(args){return transaction(s=>{
      const day=dayOf(args),before=state(s,args.accountId??'solo',day),prior=s.credits[args.key];
      const amount=prior?.requested??tillAccrual(tables.shops,{...args,cap:before.till.total+before.room,till:before.till.total});
      const accrual=Object.fromEntries(['customers','decor','minutes','priceFactor','reputation'].map(k=>[k,args[k]??(['minutes','customers'].includes(k)?null:1)]));
      return credit(s,{...args,vnDay:day,amount,accrual});
    });},
    collect({accountId:id='solo',bucket=null,requestId}){return transaction(s=>{
      if(bucket!==null&&!['shop','fleet'].includes(bucket)||typeof requestId!=='string'||!/^[a-z0-9_-]{8,64}$/.test(requestId))fail('invalid_collect');
      const key=`till:${id}:${requestId}`,old=s.collections[key];
      if(old){if(old.bucket!==bucket)fail('idempotency_conflict');return {amount:old.amount,balance:old.balance,replay:true};}
      const amount=bucket?s.till[bucket]:s.till.shop+s.till.fleet,balance=wallet.balance();
      if(!nonnegative(balance)||balance>tables.economy.walletCap)fail('invalid_solo_wallet');
      if(balance+amount>tables.economy.walletCap)fail('wallet_full');
      if(amount){
        const result=wallet.credit(amount,key);
        if(result?.then)throw TypeError('synchronous_wallet_required');
        if(result===false||(result&&typeof result==='object'&&result.ok===false))fail(typeof result.code==='string'?result.code:'solo_credit_failed');
      }
      if(bucket)s.till[bucket]=0;else s.till={shop:0,fleet:0};
      const result={amount,balance:wallet.balance(),replay:false};s.collections[key]={...result,bucket,vnDay:vnDay(now())};return result;
    });},
  };
  return Object.freeze(svc);
}
