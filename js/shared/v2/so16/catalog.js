import {freezeData,ruleFunction,ruleError} from '../econ.js';
import {SO_PAGES} from '../so.js';
import {validId} from '../ids.js';
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const extraKites=freezeData(['canh_cop','buom','ca_chep','sao','con_cua','hai_au']);
const copy=x=>structuredClone(x);
/** Parsed-data composition only. Authored prose is read by consumers through contentRef. */
export const buildSoCatalog = ruleFunction(({index,rows16,overlay,missions,kites,art,zoneLabels,variant})=>{
 if(variant!==undefined&&(variant?.id!=='doson'||variant.rows!==364))return ruleError('invalid_so_catalog');
 if(!Array.isArray(index?.rows)||rows16?.format!=='so16.rows/1'||!Array.isArray(rows16.rows)||!plain(rows16.places)||overlay?.format!=='so16.overlay/1'||!plain(overlay.patches)||missions?.format!=='so16.missions/1'||missions.missions?.length!==60||kites?.format!=='so16.kites/1'||kites.rows?.length!==6||art?.format!=='so16.art/1'||art.layout?.format!=='so16.layout/1'||art.frames?.format!=='so16.frames/1'||art.rewards?.format!=='so16.rewards/1')return ruleError('invalid_so_catalog');
 const rows=[...copy(index.rows),...copy(rows16.rows)],byId={},places=copy(rows16.places);const artwork={};
 for(const r of art.rows??[]){if(Object.hasOwn(artwork,r.soId))return ruleError('invalid_so_art');artwork[r.soId]=copy(r.art);}
 for(const [id,patch] of Object.entries(overlay.patches)){
  const row=rows.find(r=>r.id===id);if(!row||!index.rows.some(r=>r.id===id)||!plain(patch)||Object.keys(patch).some(k=>!['progressKey','countsTowardProgress'].includes(k))||patch.progressKey!==undefined&&(!validId('so',patch.progressKey)||patch.progressKey.split('.')[1]!==row.page)||patch.countsTowardProgress!==undefined&&typeof patch.countsTowardProgress!=='boolean')return ruleError('invalid_so_overlay');Object.assign(row,copy(patch));
 }
 const missionVenues=new Set();for(const m of missions.missions){
  if(!validId('so',m.id)||!m.id.startsWith('so.photos.m_')||!plain(m.subject)||!['landmark','cong_trinh','checkin'].includes(m.subject.kind)||!['small','medium','large'].includes(m.size)||typeof m.level!=='boolean'||!['any','day','night','golden_am','golden_pm'].includes(m.hours)||!['any','mua','kho'].includes(m.weather))return ruleError('invalid_so_mission');
  let subjectId=m.subject.kind==='cong_trinh'?`so.cong_trinh.${m.subject.ref}`:m.subject.kind==='checkin'?`so.photos.checkin_${m.subject.ref}`:Object.keys(places).find(id=>places[id].kind==='landmark'&&places[id].ref===m.subject.ref);
  const target=places[subjectId];if(!target||target.waiting||target.zone!==m.zone)return ruleError('invalid_so_mission_target');
  if(m.legacyVenue!==null){if(!Object.hasOwn(art.checkins??{},m.legacyVenue)||missionVenues.has(m.legacyVenue)||m.id!==`so.photos.m_${m.legacyVenue}`)return ruleError('invalid_so_mission');missionVenues.add(m.legacyVenue);}
  const a=copy(artwork[subjectId]);if(!a)return ruleError('invalid_so_art');a.overlay=art.derived.mission.overlay;a.frame='tem';
  const row={...copy(m),page:'photos',kind:'mission',progressKey:m.legacyVenue?`so.photos.venue_${m.legacyVenue}`:m.id,countsTowardProgress:true,art:a};rows.push(row);places[m.id]={...copy(target),id:m.id};
 }
 if(missionVenues.size!==10)return ruleError('invalid_so_mission');
 const kiteSet=new Set();for(const k of kites.rows){const slug=k.id?.replace('so.dieu.dkx_','');if(!extraKites.includes(slug)||kiteSet.has(slug))return ruleError('invalid_so_kites');kiteSet.add(slug);rows.push({...copy(k),page:'dieu',kind:'model',progressKey:k.id,countsTowardProgress:false,art:{...copy(art.derived.kite),icon:`kite-${slug.replaceAll('_','-')}`}});}
 for(const row of rows){
  if(!validId('so',row.id)||row.page!==row.id.split('.')[1]||!SO_PAGES.some(p=>p.id===row.page)||Object.hasOwn(byId,row.id))return ruleError('invalid_so_catalog_id');
  row.progressKey??=row.id;row.art??=artwork[row.id];const gap=art.iconGaps?.find(g=>g.soId===row.id);if(gap)row.fallbackIcon=gap.fallbackIcon;if(!row.art)return ruleError('invalid_so_art');
  if(row.interimFile){row.contentRef={file:row.interimFile,entryId:row.interimId};const meta=art.authoredMeta?.[row.id];if(meta)Object.assign(row,copy(meta));}
  if(row.page==='dieu'&&(!row.kind||row.id.startsWith('so.dieu.dt')))row.kind=row.id.startsWith('so.dieu.dt')?'flight_feat':'model';
  if(places[row.id]){row.waiting=places[row.id].waiting;row.zone=places[row.id].zone;}
  byId[row.id]=row;
 }
 if(rows.length!==(variant?.id==='doson'?364:362))return ruleError('invalid_so_catalog_count');
 for(const [id,p] of Object.entries(places)){if(!Object.hasOwn(byId,id)||p?.id!==id)return ruleError('invalid_so_place');if(p.kind==='flower'&&(!p.src?.center?.startsWith('measured:')||p.visitRadiusM!==6))delete places[id];}
 return freezeData({rows,byId,places,pages:{definitions:copy(SO_PAGES),layout:copy(art.layout),frames:copy(art.frames),rewards:copy(art.rewards)},...(variant===undefined?{}:{zoneLabels:copy(zoneLabels),variant:copy(variant)})});
});
