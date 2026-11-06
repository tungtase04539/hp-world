import {passiveCap} from '../../../js/shared/v2/own.js';
import {tillAccrual} from '../../../js/shared/v2/econ.js';
import {vnDay as dayOf} from '../../../js/shared/v2/clock.js';
import {ledger as walletLedger} from './quest3_store.js';

const keyOk=k=>typeof k==='string'&&/^[a-z0-9_.:-]{1,160}$/.test(k);
const dayOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&dayOf(Date.parse(d+'T00:00:00+07:00'))===d;
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0;
function fail(code){throw new RangeError(code);}
const fingerprint=v=>JSON.stringify(v?Object.entries(v).sort(([a],[b])=>a.localeCompare(b)):null);
function checkCredit(a){
  if(!a||!['shop','fleet'].includes(a.bucket)||!dayOk(a.vnDay)||!nonnegative(a.amount)||a.amount>2147483647||!keyOk(a.key)||typeof a.source!=='string'||!/^[a-z0-9_.]{1,64}$/.test(a.source))fail('invalid_passive_credit');
}
/** All methods use the caller's q and take the active account lock FIRST.
 * Callers touching two accounts must lock their IDs in sorted order before calling us.
 * Sources must also use q; using db inside a transaction deadlocks PGlite.
 * No timer or bus emit: callers publish filled notifications only after their commit.
 */
export function createPassive({tables,now=Date.now,ledger=walletLedger,readSnapshot}){
  const sources=new Map(),locked=new WeakMap();
  async function lock(q,id){if(!locked.get(q)?.has(id)&&!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('account_unavailable');}
  async function merged(q,id,day,snapshot){
    const a={shopLevel:0,shops:[],fleet:[]};
    for(const [name,fn] of sources){
      const part=(snapshot&&Object.hasOwn(snapshot,name)?snapshot[name]:await fn(q,id,day))||{};
      if(Number.isSafeInteger(part.shopLevel)&&part.shopLevel>0)a.shopLevel=Math.max(a.shopLevel,part.shopLevel);
      if(Array.isArray(part.shops))a.shops.push(...part.shops);
      if(Array.isArray(part.fleet))a.fleet.push(...part.fleet);
    }
    return a;
  }
  async function loadLocked(q,id,day){
    if(!dayOk(day))fail('invalid_vn_day');
    const snapshot=await readSnapshot?.(q,id,day);
    const cap=passiveCap(tables,await merged(q,id,day,snapshot?.sources),day);
    const earned=snapshot?snapshot.earned:(await q.one('SELECT earned FROM v2_passive_day WHERE account_id=$1 AND vn_day=$2',[id,day]))?.earned||0;
    const till={shop:0,fleet:0,total:0};
    if(snapshot)Object.assign(till,snapshot.till);
    else for(const row of (await q.query('SELECT bucket,amount FROM v2_till WHERE account_id=$1',[id])).rows)till[row.bucket]=row.amount;
    till.total=till.shop+till.fleet;
    return {cap,earned,till,room:Math.max(0,Math.min(cap-earned,cap-till.total))};
  }
  const svc={
    // A caller can share our real account lock for the duration of ONE q/work.
    // No snapshot or lock survives this scope, including a rollback/throw.
    async withAccount(q,id,work){
      await lock(q,id);const prior=locked.get(q);locked.set(q,new Set([...(prior??[]),id]));
      try{return await work();}finally{if(prior)locked.set(q,prior);else locked.delete(q);}
    },
    registerCapSource(name,fn){if(typeof name!=='string'||!name||typeof fn!=='function')throw TypeError('invalid_cap_source');if(sources.has(name))fail('cap_source_registered');sources.set(name,fn);},
    async capOf(q,id,day=dayOf(now())){await lock(q,id);return passiveCap(tables,await merged(q,id,day),day);},
    async load(q,id,day=dayOf(now())){await lock(q,id);return loadLocked(q,id,day);},
    async credit(q,args){
      await lock(q,args.accountId);checkCredit(args);const {accountId:id,vnDay:day,bucket,source,amount,key}=args;
      const prior=await q.one('SELECT account_id,vn_day::text AS day,bucket,source,requested,applied,accrual FROM v2_passive_credit WHERE key=$1',[key]);
      if(prior){if(prior.account_id!==id||prior.day!==day||prior.bucket!==bucket||prior.source!==source||prior.requested!==amount||fingerprint(prior.accrual)!==fingerprint(args.accrual))fail('idempotency_conflict');const state=await loadLocked(q,id,day);return {applied:prior.applied,replay:true,full:state.till.total>=state.cap};}
      const before=await loadLocked(q,id,day),applied=Math.min(amount,before.room),stamp=new Date(now());
      const inserted=await q.one('INSERT INTO v2_passive_credit(key,account_id,vn_day,bucket,source,requested,applied,created_at,accrual) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(key) DO NOTHING RETURNING key',[key,id,day,bucket,source,amount,applied,stamp,args.accrual?JSON.stringify(args.accrual):null]);
      if(!inserted)return svc.credit(q,args);
      if(applied){
        await q.query('INSERT INTO v2_passive_day(account_id,vn_day,earned) VALUES($1,$2,$3) ON CONFLICT(account_id,vn_day) DO UPDATE SET earned=v2_passive_day.earned+EXCLUDED.earned',[id,day,applied]);
        await q.query('INSERT INTO v2_till(account_id,bucket,amount,updated_at) VALUES($1,$2,$3,$4) ON CONFLICT(account_id,bucket) DO UPDATE SET amount=v2_till.amount+EXCLUDED.amount,updated_at=EXCLUDED.updated_at',[id,bucket,applied,stamp]);
      }
      return {applied,replay:false,full:before.till.total+applied>=before.cap};
    },
    async accrue(q,args){
      await lock(q,args.accountId);const day=args.vnDay??dayOf(now()),before=await loadLocked(q,args.accountId,day);
      // Retry must use the original quoted addition; room may already have changed.
      const prior=await q.one('SELECT requested FROM v2_passive_credit WHERE key=$1',[args.key]);
      const amount=prior?.requested??tillAccrual(tables.shops,{...args,cap:before.till.total+before.room,till:before.till.total});
      const accrual=Object.fromEntries(['customers','decor','minutes','priceFactor','reputation'].map(k=>[k,args[k]??(['minutes','customers'].includes(k)?null:1)]));
      return svc.credit(q,{...args,vnDay:day,amount,accrual});
    },
    async collect(q,{accountId:id,bucket=null,requestId}){
      await lock(q,id);if(bucket!==null&&!['shop','fleet'].includes(bucket)||typeof requestId!=='string'||!/^[a-z0-9_-]{8,64}$/.test(requestId))fail('invalid_collect');
      const key=`till:${id}:${requestId}`,prior=await q.one('SELECT account_id,source,accrual FROM v2_passive_credit WHERE key=$1',[key]);
      if(prior){if(prior.account_id!==id||prior.source!=='v2_till'||prior.accrual?.bucket!==bucket)fail('idempotency_conflict');return {amount:prior.accrual.amount,balance:prior.accrual.balance,replay:true};}
      const snapshot=await readSnapshot?.(q,id,dayOf(now()));
      const rows=snapshot?Object.entries(snapshot.till).filter(([b])=>bucket===null||b===bucket).map(([bucket,amount])=>({bucket,amount}))
        :(await q.query('SELECT bucket,amount FROM v2_till WHERE account_id=$1 AND ($2::text IS NULL OR bucket=$2)',[id,bucket])).rows;
      const amount=rows.reduce((s,r)=>s+r.amount,0),balance=snapshot?snapshot.balance:(await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance||0;
      if(balance+amount>tables.economy.walletCap)fail('wallet_full');
      const result=amount?await ledger(q,id,key,'v2_till',amount,'none','income'):{balance};
      // ledger owns its SQL; normalize G11's durable timestamp to the injected clock.
      const stamp=new Date(now());await q.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1',[key,stamp]);
      await q.query('UPDATE v2_till SET amount=0,updated_at=$3 WHERE account_id=$1 AND ($2::text IS NULL OR bucket=$2)',[id,bucket,stamp]);
      // A zero-valued audit receipt also makes empty collection retries stable;
      // it consumes no earned budget and records the selected bucket for conflicts.
      await q.query('INSERT INTO v2_passive_credit(key,account_id,vn_day,bucket,source,requested,applied,created_at,accrual) VALUES($1,$2,$3,$4,\'v2_till\',$5,0,$6,$7)',[key,id,dayOf(now()),bucket??'shop',amount,stamp,JSON.stringify({bucket,amount,balance:result.balance})]);
      return {amount,balance:result.balance,replay:false};
    },
    async settleState(q,id,day=dayOf(now())){
      await lock(q,id);const fields=await merged(q,id,day),s=await loadLocked(q,id,day);
      const wallet=(await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance||0;
      return {...fields,wallet,till:s.till.total,earnedPassive:{[day]:s.earned}};
    },
    async applySettled(q,id,day,before,after,{bucket,key,source}){
      await lock(q,id);const amount=after.till-before.till;
      if(!nonnegative(amount)||(after.earnedPassive[day]||0)-(before.earnedPassive[day]||0)!==amount)fail('passive_room_mismatch');
      const result=await svc.credit(q,{accountId:id,vnDay:day,bucket,source,amount,key});
      if(result.applied!==amount)fail('passive_room_mismatch');return result;
    },
  };
  return Object.freeze(svc);
}
