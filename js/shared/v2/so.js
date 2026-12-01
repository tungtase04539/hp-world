import { freezeData, ruleError, ruleFunction } from './econ.js';
import { SO_PAGE_IDS, validId } from './ids.js';

export const SO_STATES = freezeData(['seen_unconfirmed','confirmed']);
export const FOOD_STAMPS = freezeData(['tim','nem','hoc']);
export const SO_PAGES = freezeData([
  ['dia_danh',27,'Địa danh','Landmarks',['proximity'],{playArea:23,waiting:4}],
  ['cong_trinh',40,'Công trình','Buildings',['proximity'],{}],
  ['chuyen_cu',60,'Chuyện cũ','Local stories',['story'],{}],
  ['am_thuc',30,'Ẩm thực','Food',['find','taste','cook'],{stamps:FOOD_STAMPS}],
  ['ca',16,'Cá','Fish',['catch'],{rare:4,weightRecords:true,seaGated:true}],
  ['dieu',18,'Diều','Kites',['model','flight_feat'],{models:8,flightFeats:10}],
  ['do_hiem',30,'Đồ hiếm','Rare finds',['find'],{}],
  ['anh',60,'Ảnh','Photos',['photo'],{albumCapacity:100}],
].map(([interimPage,total,vi,en,unlockKinds,extra])=>({id:SO_PAGE_IDS[interimPage],interimPage,total,title:{vi,en},unlockKinds,...extra})));
const pageOf=id=>typeof id==='string'?id.split('.')[1]:null;
const validEntryId=id=>validId('so',id)&&SO_PAGES.some(p=>p.id===pageOf(id));
const time=n=>Number.isSafeInteger(n)&&n>=0;
/** State entry: {id,page,state,seenAt,confirmedAt?,stamps?:{tim?,nem?,hoc?}}; stamps contain confirmation times. */
export const validateSoEntry = ruleFunction(entry => {
  if(!entry||!validEntryId(entry.id)||entry.page!==pageOf(entry.id)||!SO_STATES.includes(entry.state)||!time(entry.seenAt))return ruleError('invalid_so_entry');
  if(entry.state==='confirmed'&&!time(entry.confirmedAt))return ruleError('invalid_so_confirmation');
  if(entry.stamps!==undefined&&(entry.page!==SO_PAGE_IDS.am_thuc||!entry.stamps||typeof entry.stamps!=='object'||Object.entries(entry.stamps).some(([k,v])=>!FOOD_STAMPS.includes(k)||!time(v))))return ruleError('invalid_food_stamps');
  return true;
});
function cleanState(state) {
  if(!state||typeof state!=='object'||Array.isArray(state)||!state.entries||typeof state.entries!=='object'||Array.isArray(state.entries))return null;
  const entries={};
  for(const [id,e] of Object.entries(state.entries)){
    if(id!==e.id||validateSoEntry(e)!==true)return null;
    entries[id]={id,page:e.page,state:e.state,seenAt:e.seenAt,...(e.state==='confirmed'?{confirmedAt:e.confirmedAt}:{}),...(e.stamps?{stamps:{...e.stamps}}:{})};
  }
  return {entries};
}
export const importSeen = ruleFunction((state,ids,now) => {
  const next=cleanState(state);if(!next||!time(now)||!Array.isArray(ids)||ids.some(id=>!validEntryId(id)))return ruleError('invalid_seen_import');
  for(const id of ids) next.entries[id]??={id,page:pageOf(id),state:'seen_unconfirmed',seenAt:now};
  return freezeData(next);
});
/** Proof is supplied by the authority after proximity/action validation; it is never client evidence. */
export const confirmEntry = ruleFunction((state,id,proof) => {
  const next=cleanState(state);
  if(!next||!validEntryId(id)||proof?.serverConfirmed!==true||!time(proof.atMs)||!['proximity','story','taste','cook','catch','model','flight_feat','find','photo','legacy'].includes(proof.kind))return ruleError('invalid_so_proof');
  const food=pageOf(id)===SO_PAGE_IDS.am_thuc;
  const stamp=proof.stamp??({proximity:'tim',find:'tim',taste:'nem',cook:'hoc'}[proof.kind]);
  if(food&&!FOOD_STAMPS.includes(stamp))return ruleError('invalid_food_proof');
  if(food&&stamp!==({proximity:'tim',find:'tim',taste:'nem',cook:'hoc'}[proof.kind]))return ruleError('invalid_food_proof');
  const e=next.entries[id]??={id,page:pageOf(id),state:'seen_unconfirmed',seenAt:proof.atMs};
  e.state='confirmed';e.confirmedAt??=proof.atMs;
  if(food){e.stamps??={};e.stamps[stamp]??=proof.atMs;}
  return freezeData(next);
});
function complete(entry,page){return entry?.state==='confirmed'&&(page!==SO_PAGE_IDS.am_thuc||FOOD_STAMPS.every(k=>time(entry.stamps?.[k])));}
export const soProgress = ruleFunction((state,index) => {
  const clean=cleanState(state);if(!clean||!Array.isArray(index?.rows))return ruleError('invalid_so_index');
  const pages={};let confirmed=0,total=0;
  for(const p of SO_PAGES){
    const ids=new Set();
    for(const row of index.rows){
      if(!validEntryId(row.id))return ruleError('invalid_so_index');
      if(pageOf(row.id)!==p.id||row.countsTowardProgress===false)continue;
      if(complete(clean.entries[row.id],p.id)||(row.aliases||[]).some(id=>complete(clean.entries[id],p.id)))ids.add(row.progressKey||row.id);
    }
    const n=Math.min(p.total,ids.size);pages[p.id]={confirmed:n,total:p.total,pct:100*n/p.total};confirmed+=n;total+=p.total;
  }
  return freezeData({pages,overall:{confirmed,total,pct:100*confirmed/total}});
});
/** Preserve authored fields; index generators may select metadata without copying prose. */
export const fromInterimSo = ruleFunction(file => {
  if(file?.format!=='hp.v2.interim.so/1'||!Object.hasOwn(SO_PAGE_IDS,file.page)||!Array.isArray(file.entries))return ruleError('invalid_interim_so');
  const ids=new Set(),rows=[];
  for(const entry of file.entries){
    const id=`so.${SO_PAGE_IDS[file.page]}.${entry.id}`;
    if(typeof entry.id!=='string'||!/^[a-z][a-z0-9_]*$/.test(entry.id)||!validEntryId(id)||ids.has(id))return ruleError('invalid_interim_so_id');ids.add(id);
    rows.push({...structuredClone(entry),id,page:SO_PAGE_IDS[file.page],interimPage:file.page,interimId:entry.id,countsTowardProgress:true});
  }
  return freezeData(rows);
});
