import {SERVICE_PAIR_CAPS,serviceTable,servicePay,pairAllowed,rentalAvailable,settleService} from '../../../js/shared/v2/services.js';
import {rankOf,shiftPay,dailyCap,ledgerLimit,freezeData,ruleError} from '../../../js/shared/v2/econ.js';
import {passiveCap} from '../../../js/shared/v2/own.js';
import {vnDay} from '../../../js/shared/v2/clock.js';
import {BUS_EVENTS,validateBusEvent} from '../../../js/shared/v2/bus_events.js';
import {canRideStranger} from '../../../js/shared/trust.js';
import {RIDE} from '../../../js/shared/constants.js';

// G11 proposals: real order lifetime, and the existing stranger matrix for all presence services.
export const ORDER_TTL_MS=30*60*1000;
export const PRESENCE_KINDS=Object.freeze(['ride','repair','photo','tour']);
const ms=v=>v instanceof Date?v.getTime():typeof v==='number'?v:Date.parse(v);
const resolve=v=>typeof v==='function'?v():v;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const canonical=v=>JSON.stringify(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)));
function failure(code,status=409){return Object.assign(new Error(code),{status,code});}
function fail(code,status=409){throw failure(code,status);}

/** Exact G0 authority request, shared by production and property tests. Prices and
 * verification come only from a provider; durations use injected real time.
 */
export function settleRequest({tables,order,verify,now,sameDevice,level=1,earnedToday=0,minutesWorkedToday=0,sellerCreatedAt}){
  const job=tables.jobs.rows.find(j=>j.id===order.job_id);
  if(!job)throw failure('service_unavailable',503);
  const row=serviceTable(tables.economy).find(r=>r.id===order.kind);
  const seconds=order.kind==='fleet_rental'?row.rentalHours*3600:
    Math.max(0,Math.floor(Math.min(verify.seconds,Math.max(0,(now-ms(order.created_at))/1000),job.shiftMinutes[1]*60)));
  return {
    requestId:order.id,buyer:order.buyer_id,seller:order.seller_id,kind:order.kind,now:Math.floor(now),sameDevice,
    sellerRank:rankOf(level,{hasVenue:verify.hasVenue===true,rankCap:job.rankCap}),seconds,quality:verify.quality??1,
    quotedPrice:order.quoted_price,priceFactor:Number(order.price_factor),routeVerified:verify.routeVerified===true,
    earnedToday,minutesWorkedToday,dailyCap:dailyCap(tables.economy,Math.max(0,now-ms(sellerCreatedAt))),
    modifiers:verify.modifiers??[],afkMs:verify.afkMs??0,groupRealPlayers:1,
  };
}

/** Apply the real-customer bonus once to same-quality NPC pay. Ride's daily
 * soft cap bounds the final wage; eat still shares passive room. Replay returns
 * the final stored payment without applying the bonus again.
 */
export function settleWithOwnerBonus(tables,state,request){
  const bonus=tables.economy.services.find(r=>r.id===request?.kind)?.realBonus||0;
  // Strip G0's quality premium in a local table view so its initial wallet
  // check uses NPC pay as well; only the final payment may fill the wallet.
  const npcTables=bonus?{...tables,economy:{...tables.economy,services:tables.economy.services.map(r=>r.id===request.kind?{...r,realBonus:0}:r)}}:tables;
  const result=settleService(npcTables,state,request);
  if(!result.ok||result.replayed||!result.payment.counted)return result;
  if(!bonus)return result;
  const old=result.payment,before=state.accounts[request.seller],day=vnDay(request.now);
  const npc=shiftPay(tables.economy,{...request,rank:request.sellerRank});
  let sellerGets=Math.floor(npc*(1+bonus));
  if(request.kind==='ride'&&request.earnedToday>=request.dailyCap)sellerGets=Math.min(sellerGets,npc);
  if(old.intoTill||request.kind==='eat'){
    const cap=passiveCap(tables,before,day);
    sellerGets=Math.max(0,Math.min(sellerGets,cap-(before.earnedPassive[day]||0),cap-before.till));
  }
  const intoTill=request.kind==='eat'?sellerGets:old.intoTill;
  const next=structuredClone(result.state),seller=next.accounts[request.seller];
  seller.till+=intoTill-old.intoTill;seller.earnedPassive[day]+=intoTill-old.intoTill;
  seller.wallet+=(sellerGets-intoTill)-(old.sellerGets-old.intoTill);
  if(seller.wallet>tables.economy.walletCap)return ruleError('wallet_full');
  const payment={...old,sellerGets,intoTill};next.receipts[request.requestId].payment=payment;
  return freezeData({...result,state:next,payment});
}

/** Dependencies except db/tables/passive/ledger/clock are lazy service resolvers.
 * Providers use q exclusively. No provider is installed by default, no timers.
 */
export function createServices({db,tables,now=Date.now,passive,ledger,sessions,social,friends,trust,authority,bus}){
  const providers=new Map(),clock=()=>Math.floor(now()),presence=k=>PRESENCE_KINDS.includes(k);
  function provider(kind){const p=providers.get(kind);if(!p)fail('service_unavailable',503);return p;}
  function session(id){const s=resolve(sessions);return s?.byAccount?.get(id)??s?.get?.(id);}
  async function context(id){const a=resolve(authority);if(!a?.context)fail('service_unavailable',503);return a.context(id);}
  // The legacy authority/trust services own DB reads. Resolve before db.tx so
  // they cannot recursively enter PGlite's global DB while q holds a transaction.
  async function contexts(buyer,seller,kind){
    const buyerCtx=await context(buyer);
    if(buyerCtx?.canPlay!==true||buyerCtx.dailyLimitReached)fail('not_eligible',403);
    return {buyer:buyerCtx,seller:presence(kind)?await context(seller).catch(()=>null):null};
  }
  async function lock(q,ids){
    const rows=(await q.query("SELECT id,status,age_band,created_at FROM accounts WHERE id=ANY($1::uuid[]) AND status='active' ORDER BY id FOR UPDATE",[[...new Set(ids)].sort()])).rows;
    return new Map(rows.map(r=>[r.id,r]));
  }
  async function expire(q,ids,at){await q.query("UPDATE v2_service_order SET status='expired' WHERE status='open' AND expires_at<=$2 AND (buyer_id=ANY($1::uuid[]) OR seller_id=ANY($1::uuid[]))",[ids,new Date(at)]);}
  async function gates(q,buyer,seller,kind,accounts,ctx,at){
    if(buyer===seller)fail('bad_request',400);
    const a=accounts.get(buyer),b=accounts.get(seller);
    if(!a||!['16-17','18+'].includes(a.age_band))fail('not_eligible',403);
    if(!b||!['16-17','18+'].includes(b.age_band))fail('seller_busy');
    if(presence(kind)){
      const sa=session(buyer),sb=session(seller),fresh=s=>s?.state==='active'&&s.entity&&!s.v?.pending&&Number.isFinite(s.lastAcceptT)&&at-s.lastAcceptT>=0&&at-s.lastAcceptT<=2500&&[s.entity.x,s.entity.z].every(Number.isFinite);
      const channel=s=>Number.isInteger(Number(s?.channel))&&Number(s.channel)>=1?Number(s.channel):1;
      if(ctx.seller?.canPlay!==true||ctx.seller.dailyLimitReached||!fresh(sa)||!fresh(sb)||channel(sa)!==channel(sb)||Math.hypot(sa.entity.x-sb.entity.x,sa.entity.z-sb.entity.z)>RIDE.ASK_R)fail('seller_busy');
    }
    let blocked=true;try{blocked=await resolve(social)?.blocked?.(buyer,seller);}catch{/* Unknown safety state stays closed. */}
    if(blocked!==false)fail('seller_busy');
    if(presence(kind)){
      let friend=false;try{friend=await resolve(friends)?.isFriend?.(buyer,seller);}catch{/* Treat an unknown relationship as strangers. */}
      if(friend!==true&&!canRideStranger(a.age_band,b.age_band))fail('seller_busy');
    }
  }
  async function balance(q,id){return (await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance||0;}
  async function pairLog(q,buyer,seller,day){return (await q.query('SELECT buyer_id AS buyer,seller_id AS seller,kind,vn_day::text AS "vnDay",counted FROM v2_service_log WHERE buyer_id=$1 AND seller_id=$2 AND vn_day=$3',[buyer,seller,day])).rows;}
  async function leases(q,buyer,at){return (await q.query('SELECT buyer_id AS buyer,seller_id AS seller,extract(epoch FROM lease_from)*1000 AS "from",extract(epoch FROM lease_until)*1000 AS until FROM v2_service_log WHERE buyer_id=$1 AND lease_until>$2',[buyer,new Date(at)])).rows.map(r=>({...r,from:Number(r.from),until:Number(r.until)}));}
  async function quoteLocked(q,buyer,{kind,sellerId:seller,target},at){
    const p=provider(kind);
    const available=p.available?await p.available(q,{sellerId:seller,target,now:at}):true;
    const quote=await p.quote(q,{buyerId:buyer,sellerId:seller,target,now:at});
    const priceFactor=Math.round((quote?.priceFactor??1)*1000)/1000;
    if(!integer(quote?.price)||!Number.isFinite(priceFactor)||priceFactor<tables.shops.priceBand[0]||priceFactor>tables.shops.priceBand[1]||!plain(quote.details??{})||Buffer.byteLength(JSON.stringify(quote.details??{}))>4096)fail('service_unavailable',503);
    const payment=servicePay(tables.economy,kind,{sellerRank:'hoc_viec',seconds:0,quotedPrice:quote.price,priceFactor});
    if(payment.ok===false||payment.buyerPays>ledgerLimit(tables.economy,'svc_buy'))fail('service_unavailable',503);
    const log=await pairLog(q,buyer,seller,vnDay(at)),pairLeft=Math.max(0,SERVICE_PAIR_CAPS[kind]-log.filter(r=>r.kind===kind&&r.counted).length);
    const busy=presence(kind)&&await q.one("SELECT id FROM v2_service_order WHERE seller_id=$1 AND kind=ANY($2::text[]) AND status='open' AND expires_at>$3 LIMIT 1",[seller,PRESENCE_KINDS,new Date(at)]);
    let blocked=null;
    if(!available||busy)blocked='seller_busy';
    else if(!pairAllowed(log,buyer,seller,kind,vnDay(at),false))blocked='pair_cap';
    else if(await balance(q,buyer)<payment.buyerPays)blocked='funds';
    return {price:payment.buyerPays,pairLeft,blocked,details:quote.details??{},quotedPrice:quote.price,priceFactor};
  }
  async function sameDevice(q,buyer,seller){
    // Device subjects never leave SQL. Revoked refresh tokens deliberately count.
    return (await q.one(`WITH devices AS (
      SELECT account_id,subject AS device FROM identities WHERE provider='device' AND account_id=ANY($1::uuid[])
      UNION SELECT account_id,device_id AS device FROM refresh_tokens WHERE device_id IS NOT NULL AND account_id=ANY($1::uuid[])
    ) SELECT (NOT EXISTS(SELECT 1 FROM devices WHERE account_id=$2) OR NOT EXISTS(SELECT 1 FROM devices WHERE account_id=$3)
      OR EXISTS(SELECT 1 FROM devices a JOIN devices b ON a.device=b.device WHERE a.account_id=$2 AND b.account_id=$3)) AS same`,[[buyer,seller],buyer,seller])).same;
  }
  async function level(q,order){
    const exists=await q.one("SELECT to_regclass('v2_job_xp') AS name");
    if(exists.name)return (await q.one('SELECT level FROM v2_job_xp WHERE account_id=$1 AND job_id=$2',[order.seller_id,order.job_id]))?.level||1;
    const job=tables.jobs.rows.find(j=>j.id===order.job_id);
    return job?.legacyId?(await q.one('SELECT level FROM job_levels WHERE account_id=$1 AND job_id=$2',[order.seller_id,job.legacyId]))?.level||1:1;
  }
  async function counters(q,order,at){
    const day=vnDay(at),start=new Date(`${day}T00:00:00+07:00`),end=new Date(start.getTime()+86400000);
    const earnedToday=Number((await q.one("SELECT COALESCE(sum(amount),0) AS n FROM wallet_ledger WHERE account_id=$1 AND (source IN ('job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage') OR source='quest' AND idempotency_key LIKE $4) AND amount>0 AND created_at>=$2 AND created_at<$3",[order.seller_id,start,end,`quest:${order.seller_id}:v2vp.%`])).n);
    let minutesWorkedToday=Number((await q.one('SELECT COALESCE(sum(l.seconds),0)/60.0 AS n FROM v2_service_log l JOIN v2_service_order o ON o.id=l.order_id WHERE l.seller_id=$1 AND l.vn_day=$2 AND l.counted AND o.job_id=$3',[order.seller_id,day,order.job_id])).n);
    // G2 active time only; finished_at assigns the shift to its Vietnamese day.
    if((await q.one("SELECT to_regclass('v2_jobs4_task') AS name")).name){
      const extra=await q.one(`SELECT COALESCE(sum(active_seconds),0)/60.0 AS n FROM v2_jobs4_task
        WHERE account_id=$1 AND job_id=$2 AND status='done'
        AND (finished_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$3::date`,
        [order.seller_id,order.job_id,day]);minutesWorkedToday+=Number(extra.n);
    }
    return {earnedToday,minutesWorkedToday};
  }
  async function trustLevel(id){try{return Number(await resolve(trust)?.level?.(id))||0;}catch{return 0;}}
  function emit(kind,payload){if(Object.hasOwn(BUS_EVENTS,kind)&&validateBusEvent(kind,payload)===true)try{resolve(bus)?.emit?.(kind,payload);}catch{/* Commit already succeeded. */}}
  function outputOrder(o,replay=false){const price=o.price??servicePay(tables.economy,o.kind,{sellerRank:'hoc_viec',seconds:0,quotedPrice:o.quoted_price,priceFactor:Number(o.price_factor)}).buyerPays;return {id:o.id,kind:o.kind,buyerId:o.buyer_id,sellerId:o.seller_id,jobId:o.job_id,status:o.status,price,quotedPrice:o.quoted_price,priceFactor:Number(o.price_factor),target:o.target,createdAt:ms(o.created_at),expiresAt:ms(o.expires_at),replay};}
  const svc={
    registerProvider(kind,p){if(!Object.hasOwn(SERVICE_PAIR_CAPS,kind)||!p||['jobId','quote','verify','deliver'].some(k=>typeof p[k]!=='function')||kind==='eat'&&p.bucket!=='shop'||kind==='fleet_rental'&&p.bucket!=='fleet')throw TypeError('invalid_service_provider');if(providers.has(kind))throw Error('service_provider_registered');providers.set(kind,p);},
    async quote(buyer,input){
      provider(input.kind);const ctx=await contexts(buyer,input.sellerId,input.kind),at=clock();
      return db.tx(async q=>{
        const accounts=await lock(q,[buyer,input.sellerId]);
        try{await gates(q,buyer,input.sellerId,input.kind,accounts,ctx,at);}catch(e){if(e.code==='seller_busy')return {price:0,pairLeft:0,blocked:'seller_busy',details:{}};throw e;}
        const result=await quoteLocked(q,buyer,input,at);return {price:result.price,pairLeft:result.pairLeft,blocked:result.blocked,details:result.details};
      });
    },
    async start(buyer,input){
      const {kind,sellerId:seller,target,requestId}=input;
      const ctx=await contexts(buyer,seller,kind),at=clock();
      return db.tx(async q=>{
        const accounts=await lock(q,[buyer,seller]);await expire(q,[buyer,seller],at);
        const old=await q.one('SELECT * FROM v2_service_order WHERE buyer_id=$1 AND start_request=$2',[buyer,requestId]);
        if(old){if(old.kind!==kind||old.seller_id!==seller||canonical(old.target)!==canonical(target))fail('idempotency_conflict');return outputOrder(old,true);}
        await gates(q,buyer,seller,kind,accounts,ctx,at);
        if(await q.one("SELECT id FROM v2_service_order WHERE buyer_id=$1 AND status='open'",[buyer]))fail('order_open');
        const quote=await quoteLocked(q,buyer,input,at);
        if(quote.blocked)fail({funds:'insufficient_funds',pair_cap:'pair_cap',seller_busy:'seller_busy'}[quote.blocked]);
        if(kind==='fleet_rental'&&!rentalAvailable(await leases(q,buyer,at),buyer,at))fail('rental_active');
        const p=provider(kind),draft={buyer_id:buyer,seller_id:seller,kind,target,quote_details:quote.details};
        const jobId=p.jobId(draft);if(!tables.jobs.rows.some(j=>j.id===jobId))fail('service_unavailable',503);
        const order=await q.one(`INSERT INTO v2_service_order(buyer_id,seller_id,kind,job_id,quoted_price,price_factor,target,quote_details,start_request,created_at,expires_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,[buyer,seller,kind,jobId,quote.quotedPrice,quote.priceFactor,JSON.stringify(target),JSON.stringify(quote.details),requestId,new Date(at),new Date(at+ORDER_TTL_MS)]);
        return outputOrder({...order,price:quote.price});
      });
    },
    async complete(actor,{orderId}){
      const preliminary=await db.one('SELECT buyer_id,seller_id FROM v2_service_order WHERE id=$1',[orderId]);
      if(!preliminary||![preliminary.buyer_id,preliminary.seller_id].includes(actor))fail('order_missing',404);
      const eligible=await context(actor);if(eligible?.canPlay!==true||eligible.dailyLimitReached)fail('not_eligible',403);
      const buyerTrust=await trustLevel(preliminary.buyer_id);
      const outcome=await db.tx(async q=>{
        const accounts=await lock(q,[preliminary.buyer_id,preliminary.seller_id]);
        if(accounts.size!==2)fail('seller_busy');
        const o=await q.one('SELECT * FROM v2_service_order WHERE id=$1 FOR UPDATE',[orderId]);
        if(o.status==='done'){const log=await q.one('SELECT receipt FROM v2_service_log WHERE order_id=$1',[orderId]);return {receipt:{...log.receipt,replay:true}};}
        const at=clock();
        if(o.status==='expired'||o.status==='open'&&ms(o.expires_at)<=at){await q.query("UPDATE v2_service_order SET status='expired' WHERE id=$1",[orderId]);return {error:'expired'};}
        if(o.status!=='open')fail('order_closed');
        const p=provider(o.kind),verify=await p.verify(q,o);
        if(!verify||!Number.isFinite(verify.seconds)||verify.seconds<0)fail('invalid_verification');
        const day=vnDay(at),buyer=await passive.settleState(q,o.buyer_id,day),seller=await passive.settleState(q,o.seller_id,day);
        const state={accounts:{[o.buyer_id]:buyer,[o.seller_id]:seller},log:await pairLog(q,o.buyer_id,o.seller_id,day),rentals:await leases(q,o.buyer_id,at),receipts:{}};
        const count=await counters(q,o,at),request=settleRequest({tables,order:o,verify,now:at,sameDevice:await sameDevice(q,o.buyer_id,o.seller_id),level:await level(q,o),...count,sellerCreatedAt:accounts.get(o.seller_id).created_at});
        const result=settleWithOwnerBonus(tables,state,request);if(!result.ok)fail(result.code);
        const payment=result.payment;
        await p.deliver(q,o,payment);
        async function writeMoney(id,key,source,amount,job,flow){if(!amount)return;await ledger(q,id,key,source,amount,job,flow);await q.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1',[key,new Date(at)]);}
        await writeMoney(o.buyer_id,`svc_buy:${o.id}`,'svc_buy',-payment.buyerPays,'none','expense');
        await writeMoney(o.seller_id,`svc_wage:${o.id}`,'svc_wage',payment.sellerGets-payment.intoTill,o.job_id,'income');
        let credit=null;
        if(p.bucket)credit=await passive.applySettled(q,o.seller_id,day,seller,result.state.accounts[o.seller_id],{bucket:p.bucket,key:`svc:${o.id}`,source:'service'});
        else if(payment.intoTill)fail('service_unavailable',503);
        const receipt={orderId:o.id,kind:o.kind,...payment,seconds:request.seconds,earnedToday:count.earnedToday,repEligible:payment.counted&&buyerTrust>=1,replay:false};
        const lease=result.state.rentals.find(r=>r.requestId===o.id);
        await q.query(`INSERT INTO v2_service_log(order_id,buyer_id,seller_id,kind,vn_day,counted,buyer_paid,seller_got,into_till,seconds,lease_from,lease_until,receipt,created_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,[o.id,o.buyer_id,o.seller_id,o.kind,day,payment.counted,payment.buyerPays,payment.sellerGets,payment.intoTill,request.seconds,lease?new Date(lease.from):null,lease?new Date(lease.until):null,JSON.stringify(receipt),new Date(at)]);
        await q.query("UPDATE v2_service_order SET status='done',completed_at=$2 WHERE id=$1",[o.id,new Date(at)]);
        return {receipt,sellerId:o.seller_id,buyerId:o.buyer_id,filled:credit?.full&&credit.applied>0,shopId:o.quote_details?.shopId};
      });
      if(outcome.error)fail(outcome.error);
      if(!outcome.receipt.replay){
        for(const accountId of [outcome.sellerId,outcome.buyerId])emit('v2.service.done',{accountId,receiptId:orderId,counted:outcome.receipt.counted});
        if(outcome.filled)emit('v2.till.filled',{accountId:outcome.sellerId,shopId:outcome.shopId,amount:outcome.receipt.intoTill});
      }
      return outcome.receipt;
    },
    async cancel(actor,{orderId}){
      const row=await db.one('SELECT buyer_id,seller_id FROM v2_service_order WHERE id=$1',[orderId]);if(!row||![row.buyer_id,row.seller_id].includes(actor))fail('order_missing',404);
      return db.tx(async q=>{await lock(q,[row.buyer_id,row.seller_id]);await expire(q,[actor],clock());const o=await q.one('SELECT * FROM v2_service_order WHERE id=$1 FOR UPDATE',[orderId]);if(o.status!=='open')fail('order_closed');await q.query("UPDATE v2_service_order SET status='cancelled' WHERE id=$1",[orderId]);return {id:orderId,status:'cancelled'};});
    },
    async collect(actor,input){return db.tx(q=>passive.collect(q,{accountId:actor,...input}));},
    async state(actor){
      return db.tx(async q=>{
        if(!(await lock(q,[actor])).has(actor))fail('not_eligible',403);const at=clock();await expire(q,[actor],at);
        const state=await passive.load(q,actor,vnDay(at)),open=await q.one("SELECT * FROM v2_service_order WHERE status='open' AND (buyer_id=$1 OR seller_id=$1) ORDER BY created_at LIMIT 1",[actor]);
        const lease=(await leases(q,actor,at))[0];return {...state,passiveTotal:tables.shops.passiveTotal,openOrder:open?outputOrder(open):null,lease:lease?{until:lease.until}:null};
      });
    },
  };
  return Object.freeze(svc);
}
