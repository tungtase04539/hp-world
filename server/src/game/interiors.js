import {placeById,ROOM_CAPACITY,ROOM_LEASE,GOODS,ARCADE} from '../../../js/shared/interior.js';
import {ledger} from './quest3_store.js';
import {v2bus} from './v2/bus.js';
import {randomInt} from 'node:crypto';
import {createHash} from 'node:crypto';
import {parseBool} from './v2/registry.js';
import {createClubHeadquarters} from './club_headquarters.js';
import {usableLevel} from '../../../js/shared/v2/shop_sim.js';
import {SHOP4_ROOM_VERSION,shop4RoomContract,decodeCell,selectable,shop4Neighbours} from '../../../js/shared/shop4_room.js';
const fail=(s,status=409)=>{throw Object.assign(Error(s),{status});};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createInteriors({db,position,now=Date.now,roll=()=>randomInt(100),clubPlace,blocked,v2Enabled=parseBool(process.env.V2_ENABLED),lotDoor=()=>null,specialPlace=async()=>null,shopTables}={}){
 const expiry=()=>new Date(now()+ROOM_LEASE);
 const hq=createClubHeadquarters({now,front:clubPlace,blocked});
 async function resolve(q,location){
  if(typeof location!=='string')return null;
  if(v2Enabled===true){
   if(location.startsWith('shop4:')){
    const lotId=location.slice(6),door=await lotDoor(lotId);
    if(!/^lot\.k[1-8]\.[a-z0-9_]+$/.test(lotId)||!door||![door.x,door.z].every(Number.isFinite))return null;
    const shop=await q.one(`SELECT h.kind,h.data,h.account_id,COALESCE(a.level,1) AS level FROM v2_shop4_holders h
     LEFT JOIN v2_shop4_accounts a ON a.account_id=h.account_id
     WHERE h.lot_id=$1 AND h.open AND h.kind IN ('front','stall')`,[lotId]);
    if(!shop)return null;
    // Packaged non-shop boot has no content/v2. Read it only for an open shop.
    if(!shopTables)shopTables=(await import('./shop4.js')).loadShop4Tables();
    const level=usableLevel(shopTables,shop.level,shop.kind);if(!level)fail('location_closed');
    return {id:location,lotId,kind:'shop4',holderId:shop.account_id,lotKind:shop.kind,level,shopType:shop.data.shopType,label:shop.data.shopType??'Cửa hàng',x:door.x,z:door.z,wallX:door.x,wallZ:door.z,yaw:0,area:100,variant:0};
   }
   // G23 extension: inject specialPlace(q,location) -> place|null; existing namespaces keep precedence.
   if(!location.startsWith('club:')&&!location.startsWith('quan:')&&!location.startsWith('rb-')){const special=await specialPlace(q,location);if(special)return special;}
  }
  if(location.startsWith('club:'))return hq.resolve(q,location);
  if(!location.startsWith('quan:'))return placeById(location);const owner=location.slice(5);if(!UUID.test(owner))return null;const st=await q.one("SELECT * FROM player_quan WHERE account_id=$1 AND open AND mode IN ('indoor','mall') AND updated_at>$2",[owner,new Date(now()-60000)]);const base=st&&placeById(st.facade);return base?{...base,id:location,kind:'quan',label:st.name}:null;
 }
 async function presence(q,id){
  const p=await q.one('SELECT p.*,r.location,r.shard,r.capacity FROM game.interior_presence p JOIN game.interior_rooms r ON r.id=p.room_id WHERE p.account_id=$1 AND p.expires_at>$2',[id,new Date(now())]);if(!p)fail('not_in_room');
  if(p.location.startsWith('club:')){const place=await resolve(q,p.location);if(!place)fail('location_closed');if(!await hq.access(q,id,place.clubId))fail('club_access_denied',403);}
  return p;
 }
 function shopNode(room,p){
  const node=p.cell===0&&room.nodes[decodeCell(p.x,p.z)];
  return node&&(node.activeMask&(1<<(room.level-1)))?node:null;
 }
 async function snapshot(q,id,normalizeShop=false){
  const p=await presence(q,id);let shopKit,shopRoom;
  if(v2Enabled===true&&p.location.startsWith('shop4:')){
   const place=await resolve(q,p.location);if(!place)fail('location_closed');
   shopRoom=shop4RoomContract(place.shopType,place.level);
   // Commands normalize only the account they locked. Read-only snapshots
   // project stale occupants to entry until their own poll/rejoin.
   if(normalizeShop&&!shopNode(shopRoom,p)){
    await q.query('UPDATE game.interior_presence SET x=0,z=0,cell=0 WHERE account_id=$1',[id]);
    p.x=0;p.z=0;p.cell=0;
   }
   shopKit={version:SHOP4_ROOM_VERSION,shopType:place.shopType,designType:place.shopType==='chup_anh'?'tiem_anh':place.shopType,level:place.level,spacing:shopRoom.spacing};
  }
  let people=(await q.query('SELECT p.account_id,p.x,p.z,p.cell,c.display_name FROM game.interior_presence p LEFT JOIN characters c USING(account_id) WHERE p.room_id=$1 AND p.expires_at>$2',[p.room_id,new Date(now())])).rows;
  let club=null;if(p.location.startsWith('club:')){const place=await resolve(q,p.location);if(!place)fail('location_closed');club=await hq.snapshot(q,id,place);people=await hq.visible(q,people,place.clubId);}
  if(shopRoom)for(const person of people){
   const node=shopNode(shopRoom,person)??shopRoom.nodes[0];
   person.pose={x:node.x,y:node.y,z:node.z,yaw:node.yaw,node:node.n,seatId:node.kind==='seat'?node.id:null};
  }
  const items=(await q.query('SELECT item,quantity FROM game.interior_items WHERE account_id=$1 AND quantity>0',[id])).rows,phone=await q.one('SELECT phone_case,phone_wallpaper FROM game.interior_phone WHERE account_id=$1',[id]);
  return {items,phone,roomId:p.room_id,location:p.location,shard:p.shard,cell:p.cell,people,capacity:club?.capacity||p.capacity,club,...(shopKit?{shopKit}:{})};
 }
 async function command(id,b){
  const fields={join:['location'],leave:[],poll:[],move:['x','z','cell'],buy:['item','requestId'],tour_meal:['item','requestId'],use:['item'],play:['game','requestId'],hq_layout:['layout','requestId'],hq_invite:['target','requestId'],hq_revoke:['target','requestId']};
  if(!b||typeof b!=='object'||Array.isArray(b)||!Object.hasOwn(fields,b.action)||Object.keys(b).some(k=>!['action',...fields[b.action]].includes(k))||fields[b.action].some(k=>!Object.hasOwn(b,k)))fail('bad_request',400);
  let v2Fact; const committed = await db.tx(async q=>{
   for(const target of [...new Set([id,...(b.target?[b.target]:[])])].sort()){
    if(!UUID.test(target))fail('bad_request',400);
    if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[target]))fail('not_eligible',403);
   }
   if(b.action.startsWith('hq_')){
    if(!UUID.test(b.requestId))fail('bad_request',400);
    const p=await presence(q,id);if(!p.location.startsWith('club:'))fail('wrong_zone',400);
    // Same account -> Club ordering as Club membership/lease commands.
    await q.one('SELECT id FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[p.location.slice(5)]);
    const place=await resolve(q,p.location);if(!place||!await hq.access(q,id,place.clubId))fail('club_access_denied',403);
    const intent={action:b.action,fingerprint:createHash('sha256').update(JSON.stringify(b)).digest('hex')};
    const prior=await q.one('SELECT intent,result FROM game.interior_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
    if(prior){if(prior.intent.fingerprint!==intent.fingerprint)fail('idempotency_conflict');return prior.result;}
    const result=await hq.command(q,id,b,place);
    await q.query('INSERT INTO game.interior_receipts VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);
    await q.query('UPDATE game.interior_presence SET expires_at=$2 WHERE account_id=$1',[id,expiry()]);return result;
   }
   if(b.action==='tour_meal'){
    if(typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId)||!['food_banh_da_cua','food_banh_mi_cay'].includes(b.item))fail('bad_request',400);
    // Account lock above serializes all receipts, including another request UUID.
    const prior=await q.one("SELECT result FROM game.interior_receipts WHERE account_id=$1 AND intent->>'action'='tour_meal' LIMIT 1",[id]);
    if(prior)return prior.result;
    const p=await presence(q,id);if(p.location!=='rb-22712')fail('wrong_zone',400);
    const price=b.item==='food_banh_da_cua'?4500:2500;
    const wallet=await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]);
    const invited=Number(wallet?.balance||0)<price;
    if(!invited)await ledger(q,id,`tour-meal:${id}`,'interior_purchase',-price,'none','expense');
    // Served and consumed at the table: never also mint an inventory portion.
    const result={ok:true,consumed:true,item:b.item,price:invited?0:price,invited};
    await q.query('INSERT INTO game.interior_receipts VALUES($1,$2,$3,$4)',[id,b.requestId,{action:'tour_meal',item:b.item},result]);return result;
   }
   if(b.action==='buy'||b.action==='play'){
    if(typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId))fail('bad_request',400);
    const prior=await q.one('SELECT intent,result FROM game.interior_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);if(prior){if(prior.intent.action!==b.action||prior.intent.item!==b.item||prior.intent.game!==b.game)fail('idempotency_conflict');return prior.result;}
   }
   if(b.action==='use'){
    if(!['phone_case','phone_wallpaper'].includes(b.item))fail('bad_request',400);
    if(!await q.one('SELECT 1 FROM game.interior_items WHERE account_id=$1 AND item=$2 AND quantity>0',[id,b.item]))fail('not_owned',403);
    await q.query('INSERT INTO game.interior_phone(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
    await q.query(b.item==='phone_case'?'UPDATE game.interior_phone SET phone_case=true WHERE account_id=$1':'UPDATE game.interior_phone SET phone_wallpaper=true WHERE account_id=$1',[id]);return {ok:true,phone:await q.one('SELECT phone_case,phone_wallpaper FROM game.interior_phone WHERE account_id=$1',[id])};
   }
   if(b.action==='leave'){await q.query('DELETE FROM game.interior_presence WHERE account_id=$1',[id]);return {left:true};}
   if(b.action==='join'){
    const place=await resolve(q,b.location);if(!place)fail('unknown_location',400);
    if(place.kind==='club'){
     await q.one('SELECT id FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[place.clubId]);
     if(!await resolve(q,b.location)||!await hq.access(q,id,place.clubId))fail('club_access_denied',403);
    }
    const p=await position(id);if(!p||now()-p.at>2500||Math.hypot(p.x-place.x,p.z-place.z)>6)fail('door_far',403);
    await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',['interior:'+place.id]);
    await q.query('DELETE FROM game.interior_presence WHERE expires_at<=$1',[new Date(now())]);
    const old=await q.one('SELECT p.*,r.location FROM game.interior_presence p JOIN game.interior_rooms r ON r.id=p.room_id WHERE account_id=$1',[id]);
    if(old?.location===place.id){await q.query('UPDATE game.interior_presence SET expires_at=$2 WHERE account_id=$1',[id,expiry()]);return snapshot(q,id,true);}
    let rooms=(await q.query('SELECT r.*,count(p.account_id)::int AS used FROM game.interior_rooms r LEFT JOIN game.interior_presence p ON p.room_id=r.id WHERE r.location=$1 GROUP BY r.id ORDER BY r.shard',[place.id])).rows;
    const roomCapacity=place.kind==='club'?(await hq.snapshot(q,id,place)).capacity:ROOM_CAPACITY;
    if(place.kind==='club')await q.query('UPDATE game.interior_rooms SET capacity=$2 WHERE location=$1',[place.id,roomCapacity]);
    let room=rooms.find(r=>r.used<(place.kind==='club'?roomCapacity:r.capacity));
    if(!room&&place.kind==='club'&&rooms.length)fail('hq_room_full',409);
    if(!room)room=await q.one('INSERT INTO game.interior_rooms(location,shard,capacity) VALUES($1,$2,$3) RETURNING *',[place.id,rooms.length?Math.max(...rooms.map(r=>r.shard))+1:0,roomCapacity]);
    await q.query('DELETE FROM game.home_presence WHERE account_id=$1',[id]);
    if(place.kind==='shop4')await q.query('INSERT INTO game.interior_presence(account_id,room_id,x,z,cell,expires_at) VALUES($1,$2,0,0,0,$3) ON CONFLICT(account_id) DO UPDATE SET room_id=$2,x=0,z=0,cell=0,expires_at=$3',[id,room.id,expiry()]);
    else await q.query('INSERT INTO game.interior_presence(account_id,room_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET room_id=$2,x=2,z=7,cell=0,expires_at=$3',[id,room.id,expiry()]);
    v2Fact={accountId:id,locationId:place.id};
   }else{
    const p=await presence(q,id);if(b.action==='poll'&&p.location==='quan:'+id)await q.query('UPDATE player_quan SET updated_at=$2 WHERE account_id=$1 AND open',[id,new Date(now())]);const place=await resolve(q,p.location);if(!place)fail('location_closed');
    if(b.action==='move'){
     if(place.kind==='shop4'){
      if(!Number.isInteger(b.x)||!Number.isInteger(b.z)||b.x<0||b.x>23||b.z<0||b.z>15||b.cell!==0)fail('bad_move',400);
      let room=shop4RoomContract(place.shopType,place.level),node=room.nodes[decodeCell(b.x,b.z)],current=shopNode(room,p);
      const allowed=()=>current&&node&&(node.activeMask&(1<<(room.level-1)))&&selectable(node,{isHolder:id===place.holderId})&&shop4Neighbours(room,current.n).includes(node.n);
      if(!allowed())fail('bad_move',400);
      if(node.kind==='seat'){
       // Same account -> room lock order as join. Re-read live occupancy only
       // after locking, including room membership and the effective level.
       await q.query('SELECT pg_advisory_xact_lock(hashtext($1))',['interior:'+p.location]);
       const live=await presence(q,id),livePlace=await resolve(q,p.location);if(!livePlace)fail('location_closed');
       if(live.room_id!==p.room_id)fail('bad_move',400);
       room=shop4RoomContract(livePlace.shopType,livePlace.level);node=room.nodes[decodeCell(b.x,b.z)];current=shopNode(room,live);
       if(!current||!node||!(node.activeMask&(1<<(room.level-1)))||!selectable(node,{isHolder:id===livePlace.holderId})||!shop4Neighbours(room,current.n).includes(node.n))fail('bad_move',400);
       if(await q.one('SELECT account_id FROM game.interior_presence WHERE room_id=$1 AND account_id<>$2 AND x=$3 AND z=$4 AND cell=0 AND expires_at>$5',[live.room_id,id,b.x,b.z,new Date(now())]))fail('seat_occupied');
      }
     }else{
     // A cell is a physical floor/zone, not a client-selected permission bit.
     // Crossing more than one floor in a single packet would bypass the
     // stair/portal geometry and lets a player buy or play from any zone.
     if(!Number.isInteger(b.x)||!Number.isInteger(b.z)||!Number.isInteger(b.cell)||b.x<0||b.x>23||b.z<0||b.z>15||b.cell<0||b.cell>(place.kind==='mall'?5:0)||Math.hypot(b.x-p.x,b.z-p.z)>3||Math.abs(b.cell-p.cell)>1)fail('bad_move',400);
     }
     await q.query('UPDATE game.interior_presence SET x=$2,z=$3,cell=$4 WHERE account_id=$1',[id,b.x,b.z,b.cell]);
    }
    if(b.action==='buy'||b.action==='play'){
     if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(b.requestId))fail('bad_request',400);
     const intent={action:b.action,location:p.location,cell:p.cell,...(b.item?{item:b.item}:{game:b.game})};
     const prior=await q.one('SELECT intent,result FROM game.interior_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
     if(prior){if(JSON.stringify(prior.intent)!==JSON.stringify(intent)&&JSON.stringify(Object.entries(prior.intent).sort())!==JSON.stringify(Object.entries(intent).sort()))fail('idempotency_conflict');return prior.result;}
     const good=GOODS.find(g=>g.id===b.item),arcade=typeof b.game==='string'&&Object.hasOwn(ARCADE,b.game)?ARCADE[b.game]:null;
     if(b.action==='play'&&(!arcade||place.kind!=='mall'||p.cell!==3))fail('wrong_zone',400);
     if(b.action==='buy'&&(!good||(good.id.startsWith('phone_')?!(place.type==='ĐIỆN THOẠI'||place.kind==='mall'&&p.cell===5):(good.id.startsWith('meal_')||good.id.startsWith('food_'))?!(place.kind==='mall'&&p.cell===2||place.kind==='shop'&&['CƠM','PHỞ','BÚN','BÁNH ĐA CUA','CÀ PHÊ','TRÀ CHANH'].includes(place.type)):!(place.type==='TẠP HOÁ'||place.type==='NHÀ THUỐC'&&good.id==='medicine'||place.kind==='mall'&&p.cell===1))))fail('wrong_zone',400);
     const item=good?.id||'arcade_plush',owned=Number((await q.one('SELECT quantity FROM game.interior_items WHERE account_id=$1 AND item=$2',[id,item]))?.quantity||0);if(owned>=999)fail('bag_full');
     await ledger(q,id,`interior:${id}:${b.requestId}`,'interior_purchase',-(good?.price||arcade.price),'none','expense');
     const won=b.action==='play'?roll()<arcade.chance:true;
     if(won&&item==='ingredients'){
      const stall=await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE',[id]);if(!stall)fail('open_quan_first');if(stall.ingredients>=80)fail('bag_full');await q.query('UPDATE player_quan SET ingredients=ingredients+1 WHERE account_id=$1',[id]);
     }
     if(won&&item.startsWith('food_')){const food=item.slice(5);const n=await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2',[id,food]);if(Number(n?.quantity||0)>=40)fail('bag_full');await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,1) ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=player_quan_food.quantity+1',[id,food]);}
     if(won&&item!=='ingredients'&&!item.startsWith('food_'))await q.query('INSERT INTO game.interior_items(account_id,item,quantity) VALUES($1,$2,1) ON CONFLICT(account_id,item) DO UPDATE SET quantity=game.interior_items.quantity+1',[id,item]);
     const result={ok:true,item,won,price:good?.price||arcade.price};await q.query('INSERT INTO game.interior_receipts VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);return result;
    }
   }
   await q.query('UPDATE game.interior_presence SET expires_at=$2 WHERE account_id=$1',[id,expiry()]);return snapshot(q,id,true);
  });
  if(v2Fact)v2bus.emit('v2.legacy.interiors.enter',v2Fact);
  return committed;
 }
 return {command,presence,snapshot,resolve};
}
