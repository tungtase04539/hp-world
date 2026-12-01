import { HOME_ACCESS, HOME_GRID, validLayout, furnitureById, homeCostHolding, applyHomeShort, homeOwnedQty, applyHomeAction, validateHomeIntent, initialHomeV2, homeCell, homeMoveV2, hungPhotoIds } from '../../../js/shared/home.js';
import { isUuid } from '../chat/util.js';
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import { ledger } from './quest3_store.js';
import { v2bus } from './v2/bus.js';
import { vnDay } from '../../../js/shared/v2/clock.js';
import { houseDailyCost } from '../../../js/shared/v2/own.js';
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
let defaultTables;
function homeTables() {
  return defaultTables ??= Object.fromEntries(['houses','economy','furniture'].map(name =>
    [name,JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
}
// Optional account filter is used only under that account's lock by the lazy adapter.
export async function backfillLegacyApartments(q, accountId = null) {
  const rows = (await q.query(`INSERT INTO game.v2_home_owned(account_id,house_id,hold,price_paid)
    SELECT h.account_id,'apartment','legacy_free',0 FROM game.homes h
    WHERE ($1::uuid IS NULL OR h.account_id=$1) AND NOT EXISTS
      (SELECT 1 FROM game.v2_home_active a WHERE a.account_id=h.account_id)
    ON CONFLICT DO NOTHING RETURNING account_id`,[accountId])).rows;
  for (const r of rows) {
    await q.query(`INSERT INTO game.v2_home_layout(account_id,house_id,layout,revision)
      SELECT account_id,'apartment',layout,revision FROM game.homes WHERE account_id=$1 ON CONFLICT DO NOTHING`,[r.account_id]);
    await q.query(`INSERT INTO game.v2_home_active(account_id,house_id,revision)
      SELECT account_id,'apartment',revision FROM game.homes WHERE account_id=$1 ON CONFLICT DO NOTHING`,[r.account_id]);
  }
  return {rows:rows.length};
}
async function readV2(q,id) {
  const a = await q.one('SELECT house_id,revision FROM game.v2_home_active WHERE account_id=$1',[id]);
  if (!a) return null;
  const homes = (await q.query(`SELECT o.house_id AS "houseId",o.hold,o.price_paid AS "pricePaid",o.acquired_at AS "acquiredAt",o.guest_limit AS "guestLimit",
    COALESCE(l.layout,'[]'::jsonb) AS layout,COALESCE(l.revision,0) AS revision
    FROM game.v2_home_owned o LEFT JOIN game.v2_home_layout l ON l.account_id=o.account_id AND l.house_id=o.house_id
    WHERE o.account_id=$1 ORDER BY o.house_id`,[id])).rows.map(h=>({...h,acquiredAt:new Date(h.acquiredAt).getTime()}));
  if (!homes.some(h=>h.houseId==='ward_bed')) homes.push({...initialHomeV2(0).homes[0]});
  return {active:a.house_id,revision:a.revision,homes,
    furniture:Object.fromEntries((await q.query('SELECT item_id,qty FROM game.v2_home_furniture WHERE account_id=$1',[id])).rows.map(r=>[r.item_id,r.qty])),
    grants:(await q.query('SELECT house_id FROM game.v2_home_starters WHERE account_id=$1 ORDER BY house_id',[id])).rows.map(r=>r.house_id)};
}
async function writeV2(q,id,s) {
  await q.query('DELETE FROM game.v2_home_owned WHERE account_id=$1 AND NOT (house_id=ANY($2::text[]))',[id,s.homes.map(h=>h.houseId)]);
  for (const h of s.homes) {
    await q.query(`INSERT INTO game.v2_home_owned(account_id,house_id,hold,price_paid,acquired_at,guest_limit) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(account_id,house_id) DO UPDATE SET hold=EXCLUDED.hold,price_paid=EXCLUDED.price_paid,guest_limit=EXCLUDED.guest_limit`,[id,h.houseId,h.hold,h.pricePaid,new Date(h.acquiredAt),h.guestLimit??null]);
    await q.query(`INSERT INTO game.v2_home_layout(account_id,house_id,layout,revision) VALUES($1,$2,$3,$4)
      ON CONFLICT(account_id,house_id) DO UPDATE SET layout=EXCLUDED.layout,revision=EXCLUDED.revision`,[id,h.houseId,JSON.stringify(h.layout),h.revision]);
  }
  for (const [item,qty] of Object.entries(s.furniture)) await q.query(`INSERT INTO game.v2_home_furniture(account_id,item_id,qty) VALUES($1,$2,$3)
    ON CONFLICT(account_id,item_id) DO UPDATE SET qty=EXCLUDED.qty`,[id,item,qty]);
  for (const houseId of s.grants) await q.query('INSERT INTO game.v2_home_starters(account_id,house_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[id,houseId]);
  await q.query(`INSERT INTO game.v2_home_active(account_id,house_id,revision) VALUES($1,$2,$3)
    ON CONFLICT(account_id) DO UPDATE SET house_id=EXCLUDED.house_id,revision=EXCLUDED.revision`,[id,s.active,s.revision]);
}
const balanceV2 = async(q,id) => Number((await q.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance??0);
export function createHomeCostSource({tables}) {
  return Object.freeze({
    async holdings(q,accountId,_vnDay) {
      const s=await readV2(q,accountId);
      return homeCostHolding(accountId,s?.homes.find(h=>h.houseId===s.active));
    },
    async onShort(q,accountId,item) {
      if (item.ref !== accountId+':home') return;
      const s=await readV2(q,accountId);
      if (!s || s.homes.find(h=>h.houseId===s.active)?.hold!=='rent') return;
      const next=applyHomeShort(s,tables.houses,await balanceV2(q,accountId));
      if (next.ok===false) throw Error(next.code);
      if (next.active!==s.active) {
        await writeV2(q,accountId,next);
        await q.query('DELETE FROM game.home_presence WHERE owner_id=$1',[accountId]);
        await q.query('DELETE FROM game.v2_home_presence WHERE owner_id=$1',[accountId]);
      }
    },
  });
}
export function createHomes({db,now=Date.now,enabled=()=>v2bus.size()>0,tables:injectedTables}) {
  const v2on=()=>typeof enabled==='function'?enabled()===true:enabled===true;
  const tables=()=>injectedTables??homeTables();
  async function ensureV2(q,id) {
    if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('not_eligible',403);
    await backfillLegacyApartments(q,id);
    let s=await readV2(q,id);
    if(!s){s=initialHomeV2(now());await writeV2(q,id,s);}
    await q.query('INSERT INTO game.homes(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
    return s;
  }
  async function viewV2(q,id,s) {
    const legacy=(await q.query('SELECT item_id FROM economy_items WHERE account_id=$1',[id])).rows.map(r=>r.item_id);
    const active=s.homes.find(h=>h.houseId===s.active);
    const playedDays=(await q.one('SELECT count(*)::int AS n FROM v2_needs_cost_days WHERE account_id=$1 AND vn_day<$2',[id,vnDay(now())])).n;
    return {...s,activeHome:active,ownedQty:homeOwnedQty(s,legacy),balance:await balanceV2(q,id),playedDays,
      quote:houseDailyCost(tables().houses,active.houseId,{hold:active.hold==='rent'?'rent':'buy',playedDays,minutes:1440}),
      homesExclusive:tables().houses.homesExclusive??false};
  }
  async function v2State(id) {
    if(!v2on())fail('not_found',404);
    return db.tx(async q=>viewV2(q,id,await ensureV2(q,id)));
  }
  async function v2Act(id,body) {
    if(!v2on())fail('not_found',404);
    const b=validateHomeIntent(body);if(b.ok===false)fail(b.code);
    // Reject the per-debit quantity overflow before opening a SQL transaction.
    if(b.action==='buy_furniture') {
      const pre=applyHomeAction(initialHomeV2(now()),b,{tables:tables(),now:now()});
      if(pre.code==='qty_over_limit'||pre.code==='invalid_furniture')fail(pre.code);
    }
    let event;
    const result=await db.tx(async q=>{
      const s=await ensureV2(q,id),old=await q.one('SELECT intent,result FROM game.v2_home_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
      if(old){if(!isDeepStrictEqual(old.intent,b))fail('idempotency_conflict',409);return old.result;}
      const legacy=(await q.query('SELECT item_id FROM economy_items WHERE account_id=$1',[id])).rows.map(r=>r.item_id);
      const next=applyHomeAction(s,b,{tables:tables(),now:now(),legacy});
      if(next.ok===false)fail(next.code,next.code==='revision_conflict'?409:400);
      if(b.action==='layout') {
        const furniture=tables().furniture,prior=new Set(hungPhotoIds(furniture,s.homes.find(h=>h.houseId===b.houseId).layout));
        const added=hungPhotoIds(furniture,next.state.homes.find(h=>h.houseId===b.houseId).layout).filter(photoId=>!prior.has(photoId));
        if(added.length) {
          const owned=new Set((await q.query('SELECT photo_id FROM v2_so_album WHERE account_id=$1 AND photo_id=ANY($2::uuid[])',[id,added])).rows.map(r=>r.photo_id));
          if(added.some(photoId=>!owned.has(photoId)))fail('photo_not_owned');
        }
      }
      if(next.amount) await ledger(q,id,`v2home:${next.kind==='house_buy'?'buyh':'buyf'}:${id}:${b.requestId}`,next.kind,-next.amount,'none','expense');
      await writeV2(q,id,next.state);
      if(s.active!==next.state.active) {
        await q.query('DELETE FROM game.home_presence WHERE owner_id=$1',[id]);
        await q.query('DELETE FROM game.v2_home_presence WHERE owner_id=$1',[id]);
      }else if(b.action==='layout')await q.query('UPDATE game.home_presence SET seat=NULL WHERE owner_id=$1',[id]);
      const out={ok:true,...await viewV2(q,id,next.state)};
      await q.query('INSERT INTO game.v2_home_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,b.requestId,JSON.stringify(b),JSON.stringify(out)]);
      event={accountId:id,homeId:b.action==='layout'?b.houseId:next.state.active,revision:next.state.revision};return out;
    });
    if(event)v2bus.emit('v2.home.changed',event);
    return result;
  }
  const expires=()=>new Date(now()+15000);
  async function ensure(q,id) {
    if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))fail('not_eligible',403);
    await q.query('INSERT INTO game.homes(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
    return q.one('SELECT * FROM game.homes WHERE account_id=$1',[id]);
  }
  async function allowed(q,id,owner,h) {
    if(id===owner)return true;
    if(await q.one(`SELECT 1 FROM game.home_blocks WHERE owner_id=$1 AND target_id=$2 AND expires_at>now()
      UNION ALL SELECT 1 FROM social_blocks WHERE kind='block' AND ((account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1))`,[owner,id]))return false;
    if(h.access==='locked')return false;
    if(h.access==='public')return true;
    if(await q.one('SELECT 1 FROM game.home_invites WHERE owner_id=$1 AND target_id=$2 AND expires_at>$3',[owner,id,new Date(now())]))return true;
    if(h.access==='friends')return !!await q.one('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2',[owner,id]);
    return !!await q.one('SELECT 1 FROM game.club_members a JOIN game.club_members b ON a.club_id=b.club_id WHERE a.account_id=$1 AND b.account_id=$2',[owner,id]);
  }
  async function target(q,id,b) {
    if(isUuid(b.target))return b.target;
    if(Number.isInteger(b.friendNo))return (await q.one('SELECT friend_id FROM friends WHERE account_id=$1 AND fno=$2',[id,b.friendNo]))?.friend_id;
    return null;
  }
  async function state(id) {return db.tx(async q=>{
    if(v2on())await ensureV2(q,id);
    const h=await ensure(q,id),items=(await q.query('SELECT item_id FROM economy_items WHERE account_id=$1',[id])).rows.map(i=>i.item_id);
    return {...h,items,blocks:(await q.query('SELECT target_id FROM game.home_blocks WHERE owner_id=$1 AND expires_at>$2',[id,new Date(now())])).rows.map(r=>r.target_id),invites:(await q.query('SELECT i.owner_id,c.display_name FROM game.home_invites i JOIN characters c ON c.account_id=i.owner_id WHERE i.target_id=$1 AND i.expires_at>$2 LIMIT 50',[id,new Date(now())])).rows};
  });}
  async function edit(id,b) {
    if(!b||!isUuid(b.requestId)||!['layout','settings','invite','kick','block','unblock'].includes(b.action))fail('bad_request');
    const fields=b.action==='layout'?['layout','revision']:b.action==='settings'?['access','guestLimit']:['target','friendNo'];
    if(Object.keys(b).some(k=>!['action','requestId',...fields].includes(k)))fail('bad_request');
    if(fields.includes('target')&&Number('target' in b)+Number('friendNo' in b)!==1)fail('bad_request');
    const intent=JSON.parse(JSON.stringify(b));delete intent.requestId;
    return db.tx(async q=>{
      const who=['layout','settings'].includes(b.action)?null:await target(q,id,b);
      if(!['layout','settings'].includes(b.action)){
        if(!who||who===id)fail('bad_target');
        const locked=(await q.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active' ORDER BY id FOR UPDATE",[[id,who]])).rows;
        if(locked.length!==2)fail('not_eligible',403);
      }
      if(v2on())await ensureV2(q,id);
      const h=await ensure(q,id),old=await q.one('SELECT intent,result FROM game.home_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
      if(old){if(!isDeepStrictEqual(old.intent,intent))fail('idempotency_conflict',409);return old.result;}
      if(b.action==='layout') {
        const owned=(await q.query('SELECT item_id FROM economy_items WHERE account_id=$1',[id])).rows.map(r=>r.item_id);
        if(b.revision!==h.revision)fail('revision_conflict',409);
        if(!validLayout(b.layout,owned))fail('bad_layout');
        await q.query('UPDATE game.homes SET layout=$2,revision=revision+1 WHERE account_id=$1',[id,JSON.stringify(b.layout)]);
        await q.query('UPDATE game.home_presence SET seat=NULL WHERE owner_id=$1',[id]);
      }else if(b.action==='settings') {
        if(v2on()) {
          const s=await ensureV2(q,id),home=s.homes.find(h=>h.houseId===s.active),cap=tables().houses.rows.find(r=>r.id===s.active).guests;
          if(!HOME_ACCESS.includes(b.access)||!Number.isInteger(b.guestLimit)||b.guestLimit<0||b.guestLimit>cap)fail('bad_settings');
          home.guestLimit=b.guestLimit;await writeV2(q,id,s);
          await q.query('UPDATE game.homes SET access=$2,guest_limit=$3,revision=revision+1 WHERE account_id=$1',[id,b.access,Math.min(HOME_GRID.maxGuests,b.guestLimit)]);
        }else {
          if(!HOME_ACCESS.includes(b.access)||!Number.isInteger(b.guestLimit)||b.guestLimit<0||b.guestLimit>HOME_GRID.maxGuests)fail('bad_settings');
          await q.query('UPDATE game.homes SET access=$2,guest_limit=$3,revision=revision+1 WHERE account_id=$1',[id,b.access,b.guestLimit]);
        }
        // Changes revoke all guest leases immediately; they can re-enter under the new policy.
        await q.query('DELETE FROM game.home_presence WHERE owner_id=$1 AND account_id<>$1',[id]);
      }else {
        if(b.action==='invite') {
          if(!await q.one('SELECT 1 FROM friends WHERE account_id=$1 AND friend_id=$2 UNION ALL SELECT 1 FROM game.club_members a JOIN game.club_members c ON a.club_id=c.club_id WHERE a.account_id=$1 AND c.account_id=$2',[id,who]))fail('not_contact',403);
          await q.query('INSERT INTO game.home_invites(owner_id,target_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(owner_id,target_id) DO UPDATE SET expires_at=EXCLUDED.expires_at',[id,who,new Date(now()+600000)]);
        }else if(b.action==='unblock')await q.query('DELETE FROM game.home_blocks WHERE owner_id=$1 AND target_id=$2',[id,who]);
        else {
          // Kick also revokes invitations; a short block prevents an immediate rejoin.
          await q.query('DELETE FROM game.home_presence WHERE owner_id=$1 AND account_id=$2',[id,who]);
          await q.query('DELETE FROM game.home_invites WHERE owner_id=$1 AND target_id=$2',[id,who]);
          await q.query('INSERT INTO game.home_blocks(owner_id,target_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(owner_id,target_id) DO UPDATE SET expires_at=EXCLUDED.expires_at',[id,who,b.action==='block'?'infinity':new Date(now()+30000)]);
        }
      }
      const result={ok:true,revision:(await q.one('SELECT revision FROM game.homes WHERE account_id=$1',[id])).revision};
      await q.query('INSERT INTO game.home_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)',[id,b.requestId,intent,result]);return result;
    });
  }
  async function roomV2(id,b) {
    if(!b||!['join','poll','move','leave'].includes(b.action))fail('bad_request');
    return db.tx(async q=>{
      const prior=await q.one('SELECT * FROM game.home_presence WHERE account_id=$1 AND expires_at>$2',[id,new Date(now())]);
      if(b.action==='leave'){
        await q.query('DELETE FROM game.home_presence WHERE account_id=$1',[id]);
        await q.query('DELETE FROM game.v2_home_presence WHERE account_id=$1',[id]);return {left:true};
      }
      const owner=b.action==='join'?(await target(q,id,b)||id):prior?.owner_id;
      if(!isUuid(owner))fail('not_in_home',409);
      let h,s;
      if(b.action==='poll') {
        h=await q.one("SELECT h.* FROM game.homes h JOIN accounts a ON a.id=h.account_id WHERE h.account_id=$1 AND a.status='active' AND EXISTS(SELECT 1 FROM accounts WHERE id=$2 AND status='active')",[owner,id]);
        if(!h)fail('not_eligible',403);s=await readV2(q,owner);
        if(!s)fail('not_in_home',409);
      }else{
        const ids=[...new Set([id,owner])];
        const locked=(await q.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active' ORDER BY id FOR UPDATE",[ids])).rows;
        if(locked.length!==ids.length)fail('not_eligible',403);
        s=await ensureV2(q,owner);h=await ensure(q,owner);
      }
      if(!await allowed(q,id,owner,h))fail('home_private',403);
      const home=s.homes.find(h=>h.houseId===s.active),level=tables().houses.rows.find(r=>r.id===home.houseId);
      const guestLimit=Math.min(level.guests,home.guestLimit??(home.houseId==='townhouse'?level.guests:h.guest_limit));
      const saved=await q.one('SELECT cell FROM game.v2_home_presence WHERE account_id=$1 AND owner_id=$2',[id,owner]);
      let cell=homeCell(tables().furniture,home.houseId,saved?.cell);
      if(!cell)cell=homeCell(tables().furniture,home.houseId);
      if(b.action==='join') {
        if(id!==owner&&!await q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$1 AND expires_at>$2',[owner,new Date(now())]))fail('host_offline',409);
        const n=await q.one('SELECT count(*)::int AS n FROM game.home_presence WHERE owner_id=$1 AND account_id<>$1 AND account_id<>$2 AND expires_at>$3',[owner,id,new Date(now())]);
        if(id!==owner&&n.n>=guestLimit)fail('home_full',409);
        cell=homeCell(tables().furniture,home.houseId,b.cell);if(!cell)fail('bad_cell');
        await q.query('INSERT INTO game.home_presence(account_id,owner_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,x=0,z=0,seat=NULL,expires_at=EXCLUDED.expires_at',[id,owner,expires()]);
      }else{
        if(!prior||prior.owner_id!==owner)fail('not_in_home',409);
        if(id!==owner&&!await q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$1 AND expires_at>$2',[owner,new Date(now())]))fail('host_offline',409);
        if(b.action==='move') {
          const occupied=(await q.query('SELECT account_id,seat FROM game.home_presence WHERE owner_id=$1 AND expires_at>$2',[owner,new Date(now())])).rows;
          const next=homeMoveV2(tables().furniture,{houseId:home.houseId,cell:cell.id,layout:home.layout,people:occupied},{...prior,cell:cell.id},b);
          if(next.ok===false)fail(next.code,next.code==='seat_taken'?409:400);
          cell=homeCell(tables().furniture,home.houseId,next.cell);
          await q.query('UPDATE game.home_presence SET x=$2,z=$3,seat=$4 WHERE account_id=$1',[id,next.x,next.z,next.seat]);
        }
        const renewed=await q.query('UPDATE game.home_presence SET expires_at=$2 WHERE account_id=$1',[id,expires()]);
        if(!renewed.rowCount)fail('not_in_home',409);
      }
      await q.query('INSERT INTO game.v2_home_presence(account_id,owner_id,cell) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,cell=EXCLUDED.cell',[id,owner,cell.id]);
      const people=(await q.query(`SELECT p.account_id,p.x,p.z,p.seat,c.display_name,v.cell FROM game.home_presence p
        JOIN characters c ON c.account_id=p.account_id JOIN accounts a ON a.id=p.account_id
        JOIN game.v2_home_presence v ON v.account_id=p.account_id AND v.owner_id=p.owner_id
        WHERE p.owner_id=$1 AND p.expires_at>$2 AND a.status='active' AND v.cell=$3 ORDER BY p.account_id`,[owner,new Date(now()),cell.id])).rows;
      let photoTiles;
      if(b.action==='join') {
        const ids=hungPhotoIds(tables().furniture,home.layout).slice(0,Math.min(12,level.photos));
        if(ids.length) {
          const rows=(await q.query(`SELECT s.photo_id,s.tile FROM v2_so_album s JOIN accounts a ON a.id=s.account_id
            WHERE s.account_id=$1 AND s.photo_id=ANY($2::uuid[]) AND a.status<>'deleted'`,[owner,ids])).rows;
          photoTiles=Object.fromEntries(rows.map(r=>[r.photo_id,'data:image/jpeg;base64,'+Buffer.from(r.tile).toString('base64')]));
        }
      }
      return {owner,layout:home.layout,revision:home.revision,people,guestLimit,houseId:home.houseId,cell:cell.id,points:cell.points,grid:cell.grid,...(photoTiles===undefined?{}:{photoTiles})};
    });
  }
  async function room(id,b) {
    if(v2on())return roomV2(id,b);
    if(!b||!['join','poll','move','leave'].includes(b.action))fail('bad_request');
    return db.tx(async q=>{
      // Serialize admissions/capacity by owner, consistent across server processes.
      const prior=await q.one('SELECT * FROM game.home_presence WHERE account_id=$1 AND expires_at>$2',[id,new Date(now())]);
      if(b.action==='leave'){await q.query('DELETE FROM game.home_presence WHERE account_id=$1',[id]);return {left:true};}
      const owner=b.action==='join'?(await target(q,id,b)||id):prior?.owner_id;
      if(!isUuid(owner))fail('not_in_home',409);
      let h;
      if(b.action==='poll') {
        // Heartbeats never queue behind the owner account lock or INSERT a home.
        // Concurrent DELETE/erasure wins against the row UPDATE below; no resurrection.
        h=await q.one("SELECT h.* FROM game.homes h JOIN accounts a ON a.id=h.account_id WHERE h.account_id=$1 AND a.status='active' AND EXISTS(SELECT 1 FROM accounts WHERE id=$2 AND status='active')",[owner,id]);
        if(!h)fail('not_eligible',403);
      }else {
        const locked=(await q.query("SELECT id FROM accounts WHERE id=ANY($1::uuid[]) AND status='active' ORDER BY id FOR UPDATE",[[...new Set([id,owner])]])).rows;
        if(locked.length!==new Set([id,owner]).size)fail('not_eligible',403);
        h=await ensure(q,owner);
      }
      if(!await allowed(q,id,owner,h))fail('home_private',403);
      if(b.action==='join') {
        if(id!==owner&&!await q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$1 AND expires_at>$2',[owner,new Date(now())]))fail('host_offline',409);
        const n=await q.one('SELECT count(*)::int AS n FROM game.home_presence WHERE owner_id=$1 AND account_id<>$1 AND account_id<>$2 AND expires_at>$3',[owner,id,new Date(now())]);
        if(id!==owner&&n.n>=h.guest_limit)fail('home_full',409);
        await q.query('INSERT INTO game.home_presence(account_id,owner_id,expires_at) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET owner_id=EXCLUDED.owner_id,x=0,z=0,seat=NULL,expires_at=EXCLUDED.expires_at',[id,owner,expires()]);
      }else {
        if(!prior||prior.owner_id!==owner)fail('not_in_home',409);
        if(id!==owner&&!await q.one('SELECT 1 FROM game.home_presence WHERE account_id=$1 AND owner_id=$1 AND expires_at>$2',[owner,new Date(now())]))fail('host_offline',409);
        if(b.action==='move'){
          if(!Number.isInteger(b.x)||!Number.isInteger(b.z)||b.x<0||b.z<0||b.x>=12||b.z>=10)fail('bad_position');
          if(Math.hypot(b.x-prior.x,b.z-prior.z)>3)fail('too_far');
          const at=h.layout.find(p=>{const f=furnitureById(p.item);return b.x>=p.x&&b.z>=p.z&&b.x<p.x+(p.rotation%2?f.d:f.w)&&b.z<p.z+(p.rotation%2?f.w:f.d);});
          if(at&&!furnitureById(at.item)?.seat)fail('occupied');
          const seat=at?.item??null;
          if(seat&&await q.one('SELECT 1 FROM game.home_presence WHERE owner_id=$1 AND seat=$2 AND account_id<>$3 AND expires_at>$4',[owner,seat,id,new Date(now())]))fail('seat_taken',409);
          await q.query('UPDATE game.home_presence SET x=$2,z=$3,seat=$4 WHERE account_id=$1',[id,b.x,b.z,seat]);
        }
        const renewed=await q.query('UPDATE game.home_presence SET expires_at=$2 WHERE account_id=$1',[id,expires()]);
        if(!renewed.rowCount)fail('not_in_home',409);
      }
      const people=(await q.query(`SELECT p.account_id,p.x,p.z,p.seat,c.display_name FROM game.home_presence p
        JOIN characters c ON c.account_id=p.account_id JOIN accounts a ON a.id=p.account_id
        WHERE p.owner_id=$1 AND p.expires_at>$2 AND a.status='active' ORDER BY p.account_id`,[owner,new Date(now())])).rows;
      return {owner,layout:h.layout,revision:h.revision,people,guestLimit:h.guest_limit};
    });
  }
  async function erase(q,id){for(const table of ['v2_home_presence','v2_home_receipts','v2_home_starters','v2_home_furniture','v2_home_layout','v2_home_active','v2_home_owned'])await q.query(`DELETE FROM game.${table} WHERE account_id=$1${table==='v2_home_presence'?' OR owner_id=$1':''}`,[id]);for(const [table,where] of [['home_presence','account_id=$1 OR owner_id=$1'],['home_blocks','owner_id=$1 OR target_id=$1'],['home_invites','owner_id=$1 OR target_id=$1'],['home_receipts','account_id=$1'],['homes','account_id=$1']])await q.query(`DELETE FROM game.${table} WHERE ${where}`,[id]);}
  return {state,edit,room,erase,v2State,v2Act};
}
