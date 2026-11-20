import {randomInt} from 'node:crypto';
import {shuttleOffer,shuttleUnlock} from '../../../js/shared/shuttle_skins.js';
import {FISH,GEAR,KITES,RODS,BAITS,ownsGear,gearKind,gearOffer,atGearShop,GEAR_STALLS_LIVE,FISH_DAILY_CAP,FISHING_SPOTS,KITE_FIELDS,CHECKINS,MARKET,near,kiteWeatherOk,biteDelayMs,pickFish} from '../../../js/shared/life2.js';
import {ledger} from './quest3_store.js';
import {v2bus} from './v2/bus.js';
import {MODE} from '../../../js/shared/constants.js';
import {kiteSpotNear} from '../../../js/shared/kite_spots.js';import {kiteSkyOk} from '../../../js/shared/kite.js';
const PURCHASED_BAITS=BAITS.filter(row=>!row.default).map(row=>row.id);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const keyOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(s);
const item=async(q,id,what)=>Number((await q.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[id,what]))?.quantity||0);
const change=async(q,id,what,delta)=>{
 const have=await item(q,id,what);if(have+delta<0||have+delta>1000)fail('no_item',409);
 await q.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,$3) ON CONFLICT(account_id,item_id) DO UPDATE SET quantity=EXCLUDED.quantity',[id,what,have+delta]);
};
export function createLife2({db,position,now=Date.now,hour=()=>9,weather=()=>({wind:1,precipitation:0}),stallsLive=GEAR_STALLS_LIVE,shuttleProgress=async()=>({levels:[],totalStars:0})}) {
 async function state(id){
  const p=position(id),nearbyIds=p?FISHING_SPOTS.filter(s=>near(p,s,220)).map(s=>s.id):[];
  // SESS1: one pool checkout/snapshot per poll instead of up to five concurrent checkouts.
  const row=await db.one(`SELECT
   COALESCE((SELECT jsonb_agg(r) FROM (SELECT item_id,quantity FROM life2_items WHERE account_id=$1 AND (quantity>0 OR item_id=ANY($2::text[]))) r),'[]') AS items,
   COALESCE((SELECT jsonb_agg(stamp_id) FROM life2_stamps WHERE account_id=$1),'[]') AS stamps,
   (SELECT to_jsonb(r) FROM (SELECT spot_id,cast_at,bite_at,expires_at,rod_id,bait_id FROM life2_casts WHERE account_id=$1) r) AS cast,
   COALESCE((SELECT jsonb_agg(r) FROM (SELECT kite_id,x,z,line FROM life2_kites WHERE $3::boolean AND expires_at>now() AND account_id<>$1 AND x BETWEEN $4 AND $5 AND z BETWEEN $6 AND $7 LIMIT 40) r),'[]') AS kites,
   COALESCE((SELECT jsonb_agg(r) FROM (SELECT spot_id,bite_at,expires_at,rod_id FROM life2_casts WHERE expires_at>$8 AND account_id<>$1 AND spot_id=ANY($9::text[]) ORDER BY expires_at,spot_id LIMIT 20) r),'[]') AS casts`,
   [id,PURCHASED_BAITS,!!p,p?p.x-220:null,p?p.x+220:null,p?p.z-220:null,p?p.z+220:null,new Date(now()),nearbyIds]);
  // Preserve the service's Date values as well as its HTTP JSON representation.
  const dates=cast=>{if(cast)for(const key of ['cast_at','bite_at','expires_at'])if(cast[key]!=null)cast[key]=new Date(cast[key]);return cast;};
  return {items:row.items.filter(item=>Number(item.quantity)>0),boughtBaits:PURCHASED_BAITS.filter(bait=>row.items.some(item=>item.item_id===bait)),stamps:row.stamps,cast:dates(row.cast),nearbyKites:row.kites,nearbyCasts:row.casts.map(dates)};
 }
 async function command(id,b){
  if(!b||JSON.stringify(b).length>512||!keyOk(b.requestId)||typeof b.action!=='string'||typeof b.item!=='string'||b.item.length>80)fail('bad_request');
  let v2Fact; const committed = await db.tx(async q=>{
   if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('not_eligible',403);
   const intent={action:b.action,item:b.item,...(b.action==='kite'?{kiteId:b.kiteId,line:b.line}:{}),...(b.action==='cast'&&Object.hasOwn(b,'rod')?{rod:b.rod}:{}),...(b.action==='cast'&&Object.hasOwn(b,'bait')?{bait:b.bait}:{})};
   const old=await q.one('SELECT intent,result FROM life2_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
   if(old){if(Object.keys(intent).some(k=>old.intent[k]!==intent[k])||Object.keys(old.intent).length!==Object.keys(intent).length)fail('idempotency_conflict',409);return old.result;}
   if(b.action==='kite_stop'){await q.query('DELETE FROM life2_kites WHERE account_id=$1',[id]);return {action:'kite_stop',item:b.item};}
   // Position from accepted server movement, never a client-supplied coordinate.
   // A committed receipt remains replayable after a disconnect or relocation.
   const pos=position(id);
   if(!pos||pos.age>2500||![MODE.WALK,MODE.SIT].includes(pos.mode))fail('position_unavailable',409);
   let result={action:b.action,item:b.item};
   const atMarket=near(pos,MARKET,60);
   if(b.action==='buy'){
    const shuttle=gearKind(b.item)==='shuttle';
    if(shuttle?!atMarket:!atGearShop(pos,{stallsLive}))fail('market_required',409);
    const offer=shuttle?shuttleOffer(b.item):gearOffer(b.item);
    if(!offer)fail('bad_item');
    if(shuttle&&!shuttleUnlock(b.item,await shuttleProgress(q,id)).ok)fail('stars_required',409);
    if(gearKind(b.item)!=='bait'&&await item(q,id,b.item))fail('already_owned',409);
    try { await ledger(q,id,`life2:${id}:${b.requestId}`,'life2_buy',-offer.price,'life2','expense'); }
    catch(e){if(e.message==='insufficient_funds')fail('insufficient_funds',409);throw e;}
    await change(q,id,b.item,offer.pack||1);
   }else if(b.action==='cast'){
    const spot=FISHING_SPOTS.find(s=>s.id===b.item);if(!spot||!near(pos,spot,22))fail('riverbank_required',409);
    const rod=b.rod===undefined?'life2_rod':b.rod,bait=b.bait===undefined?'life2_bait_cam':b.bait;
    if(!RODS.some(row=>row.id===rod)||!BAITS.some(row=>row.id===bait)||!ownsGear(rod,await item(q,id,rod))||!ownsGear(bait,await item(q,id,bait)))fail('gear_required',409);
    const active=await q.one('SELECT expires_at FROM life2_casts WHERE account_id=$1',[id]);
    if(active&&new Date(active.expires_at).getTime()>now())fail('already_cast',409);
    if(bait!=='life2_bait_cam')await change(q,id,bait,-1);
    const castAt=new Date(now()),bite=new Date(castAt.getTime()+biteDelayMs(randomInt,{hour:hour(),kind:spot.kind,baitId:bait}));
    const expiry=new Date(db.talentHooks?.reelExpiry?await db.talentHooks.reelExpiry(q,id,{biteAt:bite.getTime(),baselineExpiresAt:bite.getTime()+2800}):bite.getTime()+2800);
    await q.query('INSERT INTO life2_casts(account_id,spot_id,cast_at,bite_at,expires_at,rod_id,bait_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(account_id) DO UPDATE SET spot_id=EXCLUDED.spot_id,cast_at=EXCLUDED.cast_at, bite_at=EXCLUDED.bite_at,expires_at=EXCLUDED.expires_at,rod_id=EXCLUDED.rod_id,bait_id=EXCLUDED.bait_id',[id,spot.id,castAt,bite,expiry,rod,bait]);
    result={...result,castAt:castAt.toISOString(),biteAt:bite.toISOString(),expiresAt:expiry.toISOString()};
   }else if(b.action==='reel'){
    const cast=await q.one('SELECT spot_id,cast_at,bite_at,expires_at,rod_id,bait_id FROM life2_casts WHERE account_id=$1',[id]);
    if(!cast||cast.spot_id!==b.item)fail('no_cast',409);
    const spot=FISHING_SPOTS.find(s=>s.id===cast.spot_id);if(!near(pos,spot,25))fail('riverbank_required',409);
    const caught=now()>=new Date(cast.bite_at).getTime()&&now()<=new Date(cast.expires_at).getTime();
    if(db.talentHooks)await db.talentHooks.fishFinished(q,id,cast,b.requestId);
    await q.query('DELETE FROM life2_casts WHERE account_id=$1',[id]);
    if(caught){const fish=pickFish(randomInt,spot.kind,cast.bait_id||'life2_bait_cam');await change(q,id,fish.id,1);result={...result,caught:true,fishId:fish.id};}
    else result={...result,caught:false};
   }else if(b.action==='sell'){
    if(!atMarket)fail('market_required',409);
    const fish=FISH.find(f=>f.id===b.item);if(!fish)fail('bad_item');
    const row=await q.one("SELECT COALESCE(sum(amount),0) AS total FROM wallet_ledger WHERE account_id=$1 AND source='life2_sell' AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date",[id]);
    if(Number(row.total)+fish.price>FISH_DAILY_CAP)fail('daily_cap',409);
    await change(q,id,fish.id,-1);await ledger(q,id,`life2:${id}:${b.requestId}`,'life2_sell',fish.price,'life2','income');
    result={...result,earned:fish.price,dailyTotal:Number(row.total)+fish.price};
   }else if(b.action==='stamp'){
    const point=CHECKINS.find(s=>s.id===b.item);if(!point||!near(pos,point,12))fail('checkin_position',409);
    const gameHour=hour();
    if(point.night&&gameHour>=6&&gameHour<18)fail('night_required',409);
    await q.query('INSERT INTO life2_stamps(account_id,stamp_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,point.id]);
   }else if(b.action==='kite'){
    if(!kiteSpotNear(pos,b.item))fail('kite_field_required',409);
    const sky=weather();if(!kiteSkyOk(sky))fail('kite_weather_required',409);
    const kite=KITES.find(k=>k.id===b.kiteId);if(!kite||!ownsGear(kite.id,await item(q,id,kite.id)))fail('gear_required',409);
    const line=Number(b.line);if(!Number.isFinite(line)||line<3||line>60)fail('bad_line');
    await q.query("INSERT INTO life2_kites(account_id,kite_id,x,z,line,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '12 seconds') ON CONFLICT(account_id) DO UPDATE SET kite_id=EXCLUDED.kite_id,x=EXCLUDED.x,z=EXCLUDED.z,line=EXCLUDED.line,expires_at=EXCLUDED.expires_at",[id,kite.id,pos.x,pos.z,line]);
   }else fail('bad_action');
   if(b.action!=='kite')await q.query('INSERT INTO life2_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);
   if(b.action==='stamp')v2Fact={accountId:id,pointId:b.item,requestId:b.requestId};return result;
  });
  if(v2Fact)v2bus.emit('v2.legacy.life2.checkin',v2Fact);
  return committed;
 }
 // QUAN calls this inside its own idempotent transaction; never consume from an HTTP client.
 async function consumeFish(q,id,fishId,quantity=1){
  if(!FISH.some(f=>f.id===fishId)||!Number.isSafeInteger(quantity)||quantity<1||quantity>20)fail('bad_ingredient');
  await change(q,id,fishId,-quantity);return {fishId,quantity};
 }
 return {state,command,consumeFish};
}
