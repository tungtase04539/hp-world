import fs from 'node:fs';
import {SO_PAGES,confirmEntry,importSeen,soProgress} from '../../../js/shared/v2/so.js';
import {LEGACY_MAPS} from '../../../js/shared/v2/ids.js';
import {buildSoCatalog} from '../../../js/shared/v2/so16/catalog.js';
import {resolveSoPlace} from '../../../js/shared/v2/so16/places.js';
import {soRewards} from '../../../js/shared/v2/so16/rewards.js';
import {scoreMissionShot} from '../../../js/shared/v2/so16/missions.js';
import {CHECKINS,FISH,GEAR} from '../../../js/shared/life2.js';
import {isUuid} from '../chat/util.js';
import {v2bus} from './v2/bus.js';
import {createSoAlbum,soError,soHash,sameSoValue,validateCommand,freshSoPosition,captureAge,albumFingerprint} from './so_album.js';

// No I/O at import time. The HTTP gate or an explicit service/G21 invocation
// is required before loading parsed, committed G16a/b content.
export function loadSoCatalog(options={}){
 const read=name=>JSON.parse(fs.readFileSync(new URL('../../../content/v2/'+name,import.meta.url),'utf8'));
 const rows16=read('so16/rows.json');let flowers;
 if(Object.hasOwn(options,'flowers'))flowers=options.flowers;
 else try{flowers=read('so16/flowers.json');}catch(e){if(e.code!=='ENOENT')throw e;}
 if(flowers?.format==='so16.flowers/1'&&Array.isArray(flowers.spots)){
  const used=new Set();
  for(const s of flowers.spots){
   const source=typeof s?.src==='string'?s.src:s?.src?.center;
   if(!/^so\.rare\.flower_[0-9]$/.test(s?.id)||used.has(s.id)||![s.x,s.y,s.z].every(Number.isFinite)||s.visitRadiusM!==6||!source?.startsWith('measured:'))continue;
   used.add(s.id);rows16.places[s.id]={id:s.id,kind:'flower',ref:s.id.split('_').at(-1),x:s.x,y:s.y,z:s.z,subjectRadiusM:s.visitRadiusM,visitRadiusM:s.visitRadiusM,zone:null,waiting:false,
    src:{center:source,y:source,subjectRadiusM:'estimated: visit envelope only; flowers are not mission subjects',visitRadiusM:'CONTRACT revision3: measured flower radius6m'}};
  }
 }
 const catalog=buildSoCatalog({index:read('so_index.json'),rows16,overlay:read('so16/overlay.json'),missions:read('so16/missions_src.json'),kites:read('so16/kites_extra.json'),
  art:{...read('so16/art.json'),layout:read('so16/layout.json'),frames:read('so16/frames.json'),rewards:read('so16/rewards.json')}});
 if(catalog?.ok===false)soError('unavailable',503);return catalog;
}

async function lockAccount(q,accountId,active=false){
 if(!isUuid(accountId))soError('not_eligible',403);
 const account=await q.one('SELECT id,status,age_band FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
 if(!account||account.status==='deleted'||active&&(account.status!=='active'||!['16-17','18+'].includes(account.age_band)))soError('not_eligible',403);
 await q.query("SELECT pg_advisory_xact_lock(hashtext('v2so:' || $1::text))",[accountId]);
}
const emptyEvidence=()=>({fishMaxG:{},missions:{}});
async function readStore(q,accountId){
 const entries={};for(const r of (await q.query('SELECT entry_id,entry FROM v2_so_entry WHERE account_id=$1 ORDER BY entry_id',[accountId])).rows)entries[r.entry_id]=r.entry;
 const evidence=emptyEvidence();for(const r of (await q.query('SELECT entry_id,kind,data FROM v2_so_evidence WHERE account_id=$1 ORDER BY entry_id',[accountId])).rows){
  if(r.kind==='fish')evidence.fishMaxG[r.entry_id]=r.data.weightG;else evidence.missions[r.entry_id]=r.data;
 }
 const toldStories=(await q.query('SELECT entry_id FROM v2_so_told_story WHERE account_id=$1 ORDER BY entry_id',[accountId])).rows.map(r=>r.entry_id);
 return {entries,evidence,toldStories};
}
function stateDto(store,catalog){
 const progress=soProgress({entries:store.entries},catalog);if(progress.ok===false)soError('unavailable',503);
 const rewards=soRewards(progress,{entries:store.entries,evidence:store.evidence},catalog);if(rewards.ok===false)soError('unavailable',503);
 return {entries:store.entries,progress,rewards,toldStories:store.toldStories,evidence:store.evidence};
}
async function writeEntries(q,accountId,before,next){
 for(const [id,entry]of Object.entries(next.entries))if(!sameSoValue(before.entries[id],entry))await q.query('INSERT INTO v2_so_entry(account_id,entry_id,entry) VALUES($1,$2,$3) ON CONFLICT(account_id,entry_id) DO UPDATE SET entry=EXCLUDED.entry',[accountId,id,entry]);
}
async function writeRewards(q,accountId,rewards){
 const old=new Set((await q.query('SELECT kind,reward_id FROM v2_so_reward WHERE account_id=$1',[accountId])).rows.map(r=>r.kind+':'+r.reward_id));
 const all=[...rewards.frames.map(id=>({kind:'frame',id,data:{id}})),...rewards.titles.map(id=>({kind:'title',id,data:{id}})),...rewards.prints.map(data=>({kind:'print',id:data.id,data}))];
 for(const r of all)if(!old.has(r.kind+':'+r.id))await q.query('INSERT INTO v2_so_reward(account_id,kind,reward_id,data) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[accountId,r.kind,r.id,r.data]);
}
function reduceConfirmed(store,id,proof,atMs){
 const next=confirmEntry({entries:store.entries},id,{...proof,serverConfirmed:true,atMs});if(next.ok===false)soError(next.code);return next;
}

/** G21 primitive: caller transaction only, no bus, no source writes. `now` is
 * deliberately sampled as a function (the administrative runner's signature).
 */
export async function importLegacySo(q,accountId,{now=Date.now,noRewards=false}={}){
 if(typeof now!=='function')throw new TypeError('now must be a function');
 const catalog=loadSoCatalog();await lockAccount(q,accountId);const atMs=now();
 if(!Number.isSafeInteger(atMs)||atMs<0)soError('unavailable',503);
 const before=await readStore(q,accountId);
 let next={entries:before.entries};const mapped=new Set(),unmapped=[];
 const sources=[['passport_stamps','landmark_id','passport'],['tour_stamps','stamp_id','tour'],['life2_stamps','stamp_id','checkins'],['account_entitlements','item_id','titles'],['economy_titles','title_id','titles']];
 for(const [source,column,map]of sources){
  for(const row of (await q.query(`SELECT ${column} AS id FROM ${source} WHERE account_id=$1 ORDER BY ${column}`,[accountId])).rows){
   const id=row.id,target=Object.hasOwn(LEGACY_MAPS[map],id)?LEGACY_MAPS[map][id]:null;
   if(source==='account_entitlements'&&!target&&!/^(?:title_|d4_title_|hoa_|dia_danh_)|_title$/.test(id))continue;
   if(!target||!Object.hasOwn(catalog.byId,target)){unmapped.push({source,id});continue;}
   mapped.add(target);next=reduceConfirmed(next,target,{kind:'legacy'},atMs);
  }
 }
 const added=[...mapped].filter(id=>before.entries[id]?.state!=='confirmed').sort(),kept=[...mapped].filter(id=>before.entries[id]?.state==='confirmed').sort();
 await writeEntries(q,accountId,before,next);
 if(added.length&&!noRewards)await writeRewards(q,accountId,stateDto({...before,entries:next.entries},catalog).rewards);
 unmapped.sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:a.id<b.id?-1:a.id>b.id?1:0);
 return {added,kept,unmapped};
}

function transitions(before,after){
 const events=[];
 for(const [entryId,e]of Object.entries(after)){
  const old=before[entryId];
  if(e.state==='confirmed'){
   const stamps=Object.keys(e.stamps??{}).filter(k=>!Object.hasOwn(old?.stamps??{},k));
   const count=Math.max(stamps.length,old?.state==='confirmed'?0:1);
   for(let i=0;i<count;i++)events.push({kind:'v2.so.confirmed',entryId});
  }else if(!old)events.push({kind:'v2.so.seen',entryId});
 }
 return events;
}
const httpPorts=new WeakMap();
// Kept outside the public app service: HTTP intents cannot call confirm/proofs.
export const soHttp=service=>httpPorts.get(service);

export function createSo({db,now=Date.now,position=()=>null,hour=()=>NaN,weather=()=>null,catalog=loadSoCatalog(),bus=v2bus}){
 const clock=now;now=()=>{const at=clock();if(!Number.isSafeInteger(at)||at<0)soError('unavailable',503);return at;};
 const policy=catalog.pages.layout.rules.api;
 const album=createSoAlbum({policy,now,position,hour,weather});
 async function transaction(accountId,work,{q,active=false}={}){
  const execute=async q=>{
   await lockAccount(q,accountId,active);const before=await readStore(q,accountId);
   const result=await work(q,before);
   const after=await readStore(q,accountId),state=stateDto(after,catalog);await writeRewards(q,accountId,state.rewards);
   const events=transitions(before.entries,after.entries);let sent=false;
   return {state,changed:!sameSoValue(before,after),value:typeof result==='function'?result(state):result,
    afterCommit(){if(sent)return;sent=true;for(const e of events)bus.emit(e.kind,{accountId,entryId:e.entryId});}};
  };
  if(q)return execute(q);
  const committed=await db.tx(execute);committed.afterCommit();return committed;
 }
 function validateProof(id,proof){
  const row=Object.hasOwn(catalog.byId,id)?catalog.byId[id]:null;
  if(!row||!proof||typeof proof!=='object'||Object.keys(proof).some(k=>!['kind','stamp','weightG'].includes(k))||row.kind==='mission')soError('invalid_so_proof');
  if(proof.weightG!==undefined&&(row.page!=='ca'||proof.kind!=='catch'||!Number.isSafeInteger(proof.weightG)||proof.weightG<=0))soError('invalid_so_proof');
  const p=resolveSoPlace(catalog,id);
  if(proof.kind==='legacy'){if(row.page==='am_thuc')soError('invalid_food_proof');return;}
  if(p?.waiting||row.legacySource==='titles')soError('invalid_so_proof');
  const allowed=row.page==='dieu'?[row.kind]:row.page==='rare'?['find']:SO_PAGES.find(p=>p.id===row.page)?.unlockKinds;
  if(!allowed?.includes(proof.kind))soError('invalid_so_proof');
 }
 async function confirm(accountId,entryId,proof,q){
  const result=await transaction(accountId,async(q,before)=>{
   validateProof(entryId,proof);const next=reduceConfirmed(before,entryId,proof,now());await writeEntries(q,accountId,before,next);
   if(proof.weightG!==undefined&&proof.weightG>(before.evidence.fishMaxG[entryId]??0))await q.query("INSERT INTO v2_so_evidence(account_id,entry_id,kind,data) VALUES($1,$2,'fish',$3) ON CONFLICT(account_id,entry_id) DO UPDATE SET data=EXCLUDED.data",[accountId,entryId,{weightG:proof.weightG}]);
  },{q});
  return {state:result.state,changed:result.changed,afterCommit:result.afterCommit};
 }
 async function reconcile(accountId,active=false){
  return (await transaction(accountId,async(q)=>{
   await importLegacySo(q,accountId,{now});let current=await readStore(q,accountId);const before=current;
   const held=(await q.query('SELECT item_id FROM life2_items WHERE account_id=$1 AND quantity>0 ORDER BY item_id',[accountId])).rows;
   // G16a's authored catalog supplies legacy correspondence, not GEAR order
   // (song -> dk01, phuong -> dk02). Ownership never invents weight or grants.
   const known=new Set([...FISH.map(f=>f.id),...GEAR.kites.map(k=>k.id)]);
   for(const {item_id}of held){
    if(!known.has(item_id))continue;
    const row=catalog.rows.find(r=>r.legacy===item_id&&(r.page==='ca'||r.page==='dieu'&&r.kind==='model'));
    if(row)current=reduceConfirmed(current,row.id,{kind:row.page==='ca'?'catch':'model'},now());
   }
   await writeEntries(q,accountId,before,current);
  },{active})).state;
 }
 async function receipt(q,accountId,requestId,fingerprint,work,photoId=null){
  const old=await q.one('SELECT fingerprint,result FROM v2_so_receipt WHERE account_id=$1 AND request_id=$2',[accountId,requestId]);
  if(old){if(old.fingerprint!==fingerprint)soError('idempotency_conflict',409);return old.result;}
  const result=await work();await q.query('INSERT INTO v2_so_receipt(account_id,request_id,fingerprint,result,photo_id) VALUES($1,$2,$3,$4,$5)',[accountId,requestId,fingerprint,result,photoId]);return result;
 }
 async function visit(q,accountId,before,id){
  const row=catalog.byId[id],place=resolveSoPlace(catalog,id);let kind;
  if(row?.kind==='mission'||!place||place.waiting)soError('invalid_so_request');
  if(['landmarks','cong_trinh'].includes(row.page)&&['landmark','cong_trinh'].includes(place.kind))kind='proximity';
  else if(/^so\.rare\.flower_[0-9]$/.test(id)&&place.kind==='flower')kind='find';
  else if(/^so\.photos\.(?:checkin|spot)_/.test(id)&&place.kind==='checkin')kind='photo';
  else soError('invalid_so_request');
  const pose=freshSoPosition(position(accountId),policy);
  if(Math.hypot(pose.x-place.x,pose.z-place.z)>place.visitRadiusM)soError('position_unavailable',409);
  if(kind==='photo'&&CHECKINS.find(p=>p.id===place.ref)?.night){const h=hour();if(!Number.isFinite(h)||h<0||h>=24)soError('unavailable',503);if(h>=6&&h<18)soError('night_required',409);}
  await writeEntries(q,accountId,before,reduceConfirmed(before,id,{kind},now()));
 }
 async function mission(q,accountId,before,b){
  const target=resolveSoPlace(catalog,b.missionId);if(!target||target.waiting)soError('invalid_so_request');
  const photo=await q.one('SELECT photo_id,account_id,captured_at_ms,shot,authority,mission_id FROM v2_so_album WHERE account_id=$1 AND photo_id=$2',[accountId,b.photoId]);
  if(!photo)soError('not_found',404);if(!sameSoValue(photo.shot,b.shot))soError('invalid_so_request');
  const previous=await q.one('SELECT account_id,mission_id,verdict FROM v2_so_claim WHERE photo_id=$1',[b.photoId]);
  if(previous){if(previous.account_id!==accountId||previous.mission_id!==b.missionId)soError('idempotency_conflict',409);return previous.verdict;}
  captureAge(photo.shot,now(),policy);
  const verdict=scoreMissionShot(catalog.byId[b.missionId],photo.shot,{target,hour:photo.authority.hour,precipitation:photo.authority.weather.precipitation,rules:catalog.pages.layout.rules});
  await q.query('INSERT INTO v2_so_claim(photo_id,account_id,mission_id,verdict) VALUES($1,$2,$3,$4)',[b.photoId,accountId,b.missionId,verdict]);
  if(verdict.pass){
   await writeEntries(q,accountId,before,reduceConfirmed(before,b.missionId,{kind:'photo'},now()));
   const evidence={photoId:b.photoId,confirmedAtMs:now(),hour:photo.authority.hour,weather:photo.authority.weather};
   await q.query("INSERT INTO v2_so_evidence(account_id,entry_id,kind,data) VALUES($1,$2,'mission',$3) ON CONFLICT DO NOTHING",[accountId,b.missionId,evidence]);
   await q.query('UPDATE v2_so_album SET mission_id=$3 WHERE account_id=$1 AND photo_id=$2',[accountId,b.photoId,b.missionId]);
  }
  return verdict;
 }
 async function command(accountId,b){
  return (await transaction(accountId,async(q,before)=>{
   validateCommand(b?.action,b,catalog);const fingerprint=soHash({route:'so',body:b});
   return receipt(q,accountId,b.requestId,fingerprint,async()=>{
    let verdict;
    if(b.action==='import'){
     const next=importSeen({entries:before.entries},b.ids,now());if(next.ok===false)soError(next.code);await writeEntries(q,accountId,before,next);
    }else if(b.action==='visit')await visit(q,accountId,before,b.entryId);
    else if(b.action==='mission')verdict=await mission(q,accountId,before,b);
    else if(b.action==='tell'){
     if(before.entries[b.entryId]?.state!=='confirmed')soError('invalid_so_request');
     if(b.enabled)await q.query('INSERT INTO v2_so_told_story(account_id,entry_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[accountId,b.entryId]);
     else await q.query('DELETE FROM v2_so_told_story WHERE account_id=$1 AND entry_id=$2',[accountId,b.entryId]);
    }
    const state=stateDto(await readStore(q,accountId),catalog);await writeRewards(q,accountId,state.rewards);
    return b.action==='mission'?{state,verdict}:state;
   });
  },{active:true})).value;
 }
 async function albumPost(accountId,b){
  return (await transaction(accountId,async q=>{
   // Ownership is checked before the shared validator's bounded JPEG decoding.
   if(isUuid(b?.photoId)){
    const owner=await q.one('SELECT account_id FROM v2_so_receipt WHERE photo_id=$1',[b.photoId]);
    if(owner&&owner.account_id!==accountId)soError('not_found',404);
   }
   validateCommand('albumPost',b,catalog);
   return receipt(q,accountId,b.requestId,albumFingerprint('albumPost',b),()=>album.post(q,accountId,b),b.photoId);
  },{active:true})).value;
 }
 async function albumDelete(accountId,photoId,b){
  return (await transaction(accountId,async q=>{
   if(!isUuid(photoId))soError('invalid_so_request');validateCommand('albumDelete',b,catalog);
   return receipt(q,accountId,b.requestId,soHash({route:'albumDelete',photoId,body:b}),()=>album.remove(q,accountId,photoId));
  },{active:true})).value;
 }
 async function albumImage(photoId,size='image'){
  if(!isUuid(photoId)||!['image','tile'].includes(size))soError('invalid_so_request');
  const row=await db.one(`SELECT a.${size} AS bytes FROM v2_so_album a JOIN accounts o ON o.id=a.account_id WHERE a.photo_id=$1 AND o.status<>'deleted'`,[photoId]);if(!row)soError('not_found',404);return Buffer.from(row.bytes);
 }
 async function collector(q){
  const ids=(await q.query("SELECT DISTINCT s.account_id FROM v2_so_entry s JOIN accounts a ON a.id=s.account_id WHERE a.status<>'deleted' ORDER BY s.account_id")).rows;
  const result=[];for(const {account_id}of ids){const state=stateDto(await readStore(q,account_id),catalog);result.push({accountId:account_id,confirmedPct:state.progress.overall.pct,rareItems:state.progress.pages.rare.confirmed});}return result;
 }
 const service=Object.freeze({confirm,state:accountId=>reconcile(accountId),rewards:async accountId=>(await reconcile(accountId)).rewards,toldStories:async accountId=>(await reconcile(accountId)).toldStories,collector,albumImage});
 httpPorts.set(service,Object.freeze({command,albumPost,albumDelete,state:accountId=>reconcile(accountId,true),
  albumList:async accountId=>(await transaction(accountId,q=>album.list(q,accountId),{active:true})).value,
  async ownedAlbum(accountId,photoId){if(!isUuid(photoId))soError('invalid_so_request');const row=await db.one("SELECT s.photo_id FROM v2_so_album s JOIN accounts a ON a.id=s.account_id WHERE s.account_id=$1 AND s.photo_id=$2 AND a.status='active'",[accountId,photoId]);if(!row)soError('not_found',404);},
  async checkin(accountId,pointId){
   if(!Object.hasOwn(LEGACY_MAPS.checkins,pointId))return;
   await transaction(accountId,async(q,before)=>{
    if(!await q.one('SELECT stamp_id FROM life2_stamps WHERE account_id=$1 AND stamp_id=$2',[accountId,pointId]))return;
    await writeEntries(q,accountId,before,reduceConfirmed(before,LEGACY_MAPS.checkins[pointId],{kind:'legacy'},now()));
   });
  },
 }));
 return service;
}
