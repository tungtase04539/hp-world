import { HOME_ACCESS, HOME_GRID, validLayout, furnitureById } from '../../../js/shared/home.js';
import { isUuid } from '../chat/util.js';
import { isDeepStrictEqual } from 'node:util';
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
export function createHomes({db,now=Date.now}) {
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
      const h=await ensure(q,id),old=await q.one('SELECT intent,result FROM game.home_receipts WHERE account_id=$1 AND request_id=$2',[id,b.requestId]);
      if(old){if(!isDeepStrictEqual(old.intent,intent))fail('idempotency_conflict',409);return old.result;}
      if(b.action==='layout') {
        const owned=(await q.query('SELECT item_id FROM economy_items WHERE account_id=$1',[id])).rows.map(r=>r.item_id);
        if(b.revision!==h.revision)fail('revision_conflict',409);
        if(!validLayout(b.layout,owned))fail('bad_layout');
        await q.query('UPDATE game.homes SET layout=$2,revision=revision+1 WHERE account_id=$1',[id,JSON.stringify(b.layout)]);
        await q.query('UPDATE game.home_presence SET seat=NULL WHERE owner_id=$1',[id]);
      }else if(b.action==='settings') {
        if(!HOME_ACCESS.includes(b.access)||!Number.isInteger(b.guestLimit)||b.guestLimit<0||b.guestLimit>HOME_GRID.maxGuests)fail('bad_settings');
        await q.query('UPDATE game.homes SET access=$2,guest_limit=$3,revision=revision+1 WHERE account_id=$1',[id,b.access,b.guestLimit]);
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
  async function room(id,b) {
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
  async function erase(q,id){for(const [table,where] of [['home_presence','account_id=$1 OR owner_id=$1'],['home_blocks','owner_id=$1 OR target_id=$1'],['home_invites','owner_id=$1 OR target_id=$1'],['home_receipts','account_id=$1'],['homes','account_id=$1']])await q.query(`DELETE FROM game.${table} WHERE ${where}`,[id]);}
  return {state,edit,room,erase};
}
