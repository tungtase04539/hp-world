import {clubInteriorPlace} from '../../../js/shared/interior.js';
import {capacity} from '../../../js/shared/club.js';
import {HQ_GUEST_LIMIT,hqDefault,validHqLayout} from '../../../js/shared/club_headquarters.js';
const fail=(code,status=403)=>{throw Object.assign(Error(code),{status});};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createClubHeadquarters({now=Date.now,front,blocked=async()=>false}){
 async function resolve(q,location){
  const clubId=location.slice(5);if(!UUID.test(clubId))return null;
  const c=await q.one('SELECT id,name,badge,level,notice,headquarters,lease_until FROM game.clubs WHERE id=$1 AND headquarters IS NOT NULL AND lease_until>$2',[clubId,new Date(now())]);
  return c?clubInteriorPlace(c,await front?.(c.headquarters)):null;
 }
 async function access(q,id,clubId){
  const a=await q.one('SELECT status,age_band FROM accounts WHERE id=$1',[id]);if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))return null;
  const m=await q.one('SELECT role FROM game.club_members WHERE account_id=$1 AND club_id=$2',[id,clubId]);if(m)return m.role;
  const guest=await q.one('SELECT invited_by FROM game.club_hq_guests WHERE account_id=$1 AND club_id=$2 AND expires_at>$3',[id,clubId,new Date(now())]);
  if(guest&&!await blocked(q,id,guest.invited_by))return 'guest';
  // An invitation to join the Club also permits a visit before accepting it.
  const invitation=await q.one("SELECT 1 FROM game.club_requests WHERE account_id=$1 AND club_id=$2 AND kind='invite' AND expires_at>$3",[id,clubId,new Date(now())]);
  return invitation?'guest':null;
 }
 async function snapshot(q,id,place){
  const role=await access(q,id,place.clubId);if(!role)fail('club_access_denied');
  const layout=await q.one('SELECT revision,theme,items FROM game.club_hq_layout WHERE club_id=$1',[place.clubId])||hqDefault();
  const guests=['leader','deputy','officer'].includes(role)?(await q.query('SELECT account_id,expires_at FROM game.club_hq_guests WHERE club_id=$1 AND expires_at>$2 ORDER BY account_id',[place.clubId,new Date(now())])).rows:[];
  const furnished=!!await q.one("SELECT 1 FROM game.club_loadout l JOIN game.club_members m USING(account_id) WHERE m.club_id=$1 AND l.slot='furniture'",[place.clubId]);
  return {id:place.clubId,name:place.name,badge:place.badge,level:place.level,notice:place.notice,headquarters:place.headquarters,role,canDecorate:['leader','deputy','officer'].includes(role),layout,guests,furnished,capacity:capacity(place.level)+HQ_GUEST_LIMIT};
 }
 async function visible(q,people,clubId){
  if(!people.length)return [];
  // One eligibility read for the whole roster, rather than queries per member.
  const rows=(await q.query(`SELECT a.id,m.role,g.invited_by,
   EXISTS(SELECT 1 FROM game.club_requests r WHERE r.account_id=a.id AND r.club_id=$2 AND r.kind='invite' AND r.expires_at>$3) AS invited,
   g.account_id IS NOT NULL AS guest
   FROM accounts a LEFT JOIN game.club_members m ON m.account_id=a.id AND m.club_id=$2
   LEFT JOIN game.club_hq_guests g ON g.account_id=a.id AND g.club_id=$2 AND g.expires_at>$3
   WHERE a.id=ANY($1::uuid[]) AND a.status='active' AND a.age_band IN ('16-17','18+')`,[people.map(p=>p.account_id),clubId,new Date(now())])).rows;
  const eligible=new Set();for(const r of rows)if(r.role||r.invited||(r.guest&&!await blocked(q,r.id,r.invited_by)))eligible.add(r.id);
  return people.filter(p=>eligible.has(p.account_id));
 }
 async function command(q,id,b,place){
  const role=await access(q,id,place.clubId);if(!['leader','deputy','officer'].includes(role))fail('role_required');
  if(b.action==='hq_layout'){
   if(!validHqLayout(b.layout,place.level))fail('hq_layout_invalid',400);
   const old=await q.one('SELECT revision FROM game.club_hq_layout WHERE club_id=$1',[place.clubId]);
   if((old?.revision||0)!==b.layout.revision)fail('hq_layout_changed',409);
   await q.query('INSERT INTO game.club_hq_layout(club_id,revision,theme,items) VALUES($1,$2,$3,$4) ON CONFLICT(club_id) DO UPDATE SET revision=$2,theme=$3,items=$4',[place.clubId,b.layout.revision+1,b.layout.theme,JSON.stringify(b.layout.items)]);
  }else{
   const target=await q.one('SELECT status,age_band FROM accounts WHERE id=$1',[b.target]);if(target?.status!=='active'||!['16-17','18+'].includes(target.age_band)||b.target===id)fail('bad_target',400);
   if(b.action==='hq_invite'){
    if(await blocked(q,id,b.target))fail('club_access_denied');
    const n=await q.one('SELECT count(*)::int AS n FROM game.club_hq_guests WHERE club_id=$1 AND expires_at>$2 AND account_id<>$3',[place.clubId,new Date(now()),b.target]);if(n.n>=HQ_GUEST_LIMIT)fail('hq_guest_limit',409);
    await q.query('INSERT INTO game.club_hq_guests(club_id,account_id,invited_by,expires_at) VALUES($1,$2,$3,$4) ON CONFLICT(club_id,account_id) DO UPDATE SET invited_by=$3,expires_at=$4',[place.clubId,b.target,id,new Date(now()+86400000)]);
   }else{
    await q.query('DELETE FROM game.club_hq_guests WHERE club_id=$1 AND account_id=$2',[place.clubId,b.target]);
    await q.query("DELETE FROM game.club_requests WHERE club_id=$1 AND account_id=$2 AND kind='invite'",[place.clubId,b.target]);
    if(!await q.one('SELECT 1 FROM game.club_members WHERE account_id=$1 AND club_id=$2',[b.target,place.clubId]))await q.query('DELETE FROM game.interior_presence WHERE account_id=$1 AND room_id IN (SELECT id FROM game.interior_rooms WHERE location=$2)',[b.target,place.id]);
   }
  }
  return {ok:true};
 }
 return {resolve,access,snapshot,command,visible};
}
