import { freezeData, ruleError, ruleFunction } from './econ.js';
import { validId } from './ids.js';

/** @typedef {{id:string, row:number, zone:string, kept:boolean, legacyIds:string[],
 * role:{vi:string,en:string}, jobLink:string|null, voiceRole:string, lookKitId:string|null,
 * homeAnchor:object, workAnchor:object, likes:object[], schedule:Array<{from:number,to:number,activity:string,place:object}>}} Npc
 * Hours are shared game hours. Anchors are semantic places, never invented coordinates.
 */
export const INTERIM_JOB_IDS = freezeData(Object.fromEntries(
  'boc_xep lai_cau hoa_tieu tho_han phu_bep banh_da_cua nem_cua_be banh_mi_que tra_da ca_phe xe_om giao_hang taxi xe_tai chup_anh huong_dan sua_xe ban_hang_cho ngu_dan_song nghe_si ngu_dan_bien'.split(' ').map(id=>[id,id]).concat([['huong_dan_vien','huong_dan'],['xe_tai_cang','xe_tai']])));
const text = x => x && typeof x.vi==='string' && x.vi.trim() && typeof x.en==='string' && x.en.trim();
const zone = x => /^K[1-8]$/.test(x);
const record = x => x && typeof x==='object' && !Array.isArray(x);
const realDay = x => typeof x==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && new Date(`${x}T00:00:00Z`).toISOString().slice(0,10)===x;
const gameDayKey = x => Number.isSafeInteger(Number(x)) && String(Number(x))===x;
const anchor = x => record(x)&&zone(x.zone)&&text(x.label)&&typeof x.kind==='string'&&x.kind.length>0&&(x.pos===null||record(x.pos)&&Number.isFinite(x.pos.x)&&Number.isFinite(x.pos.z));
const segments = b => b.from<b.to ? [[b.from,b.to]] : [[b.from,24],[0,b.to]].filter(([a,z])=>a<z);
const covers = (b,h) => segments(b).some(([a,z])=>a<=h&&h<z);
export const npcId = ruleFunction(id => typeof id==='string' && /^n\d{2}_[a-z0-9_]+$/.test(id) && validId('npc',`npc.${id}`) ? `npc.${id}` : ruleError('invalid_npc_id'));
export const validateNpc = ruleFunction(row => {
  if (!row || !validId('npc',row.id) || !Number.isInteger(row.row) || row.row<1 || row.row>80 || !zone(row.zone) || typeof row.kept!=='boolean' || !text(row.name) || !text(row.role) || !Array.isArray(row.likes) || typeof row.voiceRole!=='string' || !row.voiceRole || !(row.lookKitId===null || typeof row.lookKitId==='string') || !(row.jobLink===null || Object.values(INTERIM_JOB_IDS).includes(row.jobLink))) return ruleError('invalid_npc');
  if (!Array.isArray(row.legacyIds) || row.legacyIds.some(id=>typeof id!=='string'||!id) || (row.kept && !row.legacyIds.length) || !anchor(row.homeAnchor) || !anchor(row.workAnchor)) return ruleError('invalid_npc_anchors');
  if (!Array.isArray(row.schedule) || !row.schedule.length || row.schedule.some(b=>!Number.isFinite(b.from)||!Number.isFinite(b.to)||b.from<0||b.from>=24||b.to<0||b.to>24||b.from===b.to||typeof b.activity!=='string'||!b.place||!zone(b.place.zone)||!text(b.place.label))) return ruleError('invalid_schedule');
  const parts=row.schedule.flatMap(segments).sort((a,b)=>a[0]-b[0]);
  if (parts[0][0]!==0 || parts.at(-1)[1]!==24 || parts.some((p,i)=>i>0&&parts[i-1][1]!==p[0])) return ruleError('schedule_coverage');
  return true;
});
function legacyRefs(hint) {
  if (typeof hint!=='string') return [];
  const refs=[];let file=null;
  for (const part of hint.split(';')) {
    const path=part.match(/((?:js|docs)\/[\w/.-]+\.(?:js|md))\s*:/);
    if (path) file=path[1];
    if (!file) continue;
    const body=path?part.slice(path.index+path[0].length):part;
    const found=[...body.matchAll(/(?:STORY_ROLES\.|\bid=)([a-z][a-z0-9_]*)|occupations\[(\d+)\]/g)].map(m=>({id:m[1]||m[2],kind:m[2]?'voice_role':'npc'}));
    if (!found.length) for (const m of body.matchAll(/\b(?:[a-z]+_[a-z0-9_]+)\b/g)) if (m[0]!=='NPC_IDS') found.push({id:m[0],kind:'npc'});
    for (const ref of found) if (!refs.some(r=>r.file===file&&r.id===ref.id)) refs.push({file,...ref});
  }
  return refs;
}
export const fromInterimNpc = ruleFunction(profile => {
  if (profile?.format!=='hp.v2.interim.npc/1') return ruleError('invalid_interim_npc');
  const id=npcId(profile.id);if (id?.ok===false) return id;
  const jobLink=profile.jobLink==null?null:INTERIM_JOB_IDS[profile.jobLink];
  if (jobLink===undefined) return ruleError('unmapped_job_link');
  const row=structuredClone(profile), refs=legacyRefs(row.legacyHint);
  Object.assign(row,{id,interimId:profile.id,interimFormat:profile.format,interimRoleTag:profile.roleTag,interimJobLink:profile.jobLink??null,
    roleTag:INTERIM_JOB_IDS[profile.roleTag]||profile.roleTag,jobLink,legacyRefs:refs,legacyIds:[...new Set(refs.map(r=>r.id))],lookKitId:null,
    homeAnchor:structuredClone(row.schedule.find(b=>b.place.kind==='home')?.place||row.schedule[0]?.place),
    workAnchor:structuredClone(row.schedule.find(b=>b.activity==='work')?.place||row.schedule[0]?.place)});
  row.homeAnchor.pos=null;row.workAnchor.pos=null;
  if (Array.isArray(row.knows)) row.knows=row.knows.map(k=>({...k,interimNpc:k.npc,npc:npcId(k.npc)}));
  delete row.format;
  const valid=validateNpc(row);return valid===true?freezeData(row):valid;
});
export const scheduleBlockAt = ruleFunction((npc,hour) => {
  if (validateNpc(npc)!==true || !Number.isFinite(hour)) return ruleError('invalid_schedule_lookup');
  const h=((hour%24)+24)%24;
  return freezeData(structuredClone(npc.schedule.find(b=>covers(b,h))));
});
export const REL_LEVELS = freezeData([{id:'la',min:0},{id:'biet_mat',min:20},{id:'quen',min:60},{id:'than',min:140},{id:'tri_ky',min:260}]);
export const relLevel = ruleFunction(points => Number.isSafeInteger(points)&&points>=0 ? REL_LEVELS.findLast(r=>points>=r.min).id : ruleError('invalid_relationship_points'));
export const relUnlocks = ruleFunction(level => {
  const n=REL_LEVELS.findIndex(r=>r.id===level);if(n<0)return ruleError('invalid_relationship_level');
  return freezeData({discount:n>=2?.05:0,streetNews:n>=2,favours:n>=2,personalStory:n>=3,meetings:n>=3,phoneMessages:n>=3,title:n>=4,personalItemOrDish:n>=4,shopHelper:n>=4});
});
/** Host verifies completed actions and shop gift receipts. Store the entire returned state atomically. */
export const relGain = ruleFunction((state,{kind,npcId:id,gameDay,vnDay,liked}={}) => {
  if (!state || typeof state!=='object' || !validId('npc',id) || !['talk','purchase','favour','gift','help'].includes(kind)) return ruleError('invalid_relationship_action');
  if (['talk','purchase'].includes(kind)&&!Number.isSafeInteger(gameDay)) return ruleError('invalid_game_day');
  if (kind==='gift'&&(!realDay(vnDay)||typeof liked!=='boolean')) return ruleError('invalid_gift');
  if(state.npcs!==undefined&&!record(state.npcs))return ruleError('invalid_relationship_state');
  const next={npcs:{}};
  for(const [key,r]of Object.entries(state.npcs||{})){
    if(!validId('npc',key)||!record(r)||!Number.isSafeInteger(r.points)||r.points<0||!record(r.talkDays)||!record(r.purchaseDays)||!record(r.giftDays)||Object.entries(r.talkDays).some(([d,n])=>!gameDayKey(d)||n!==true)||Object.entries(r.purchaseDays).some(([d,n])=>!gameDayKey(d)||!Number.isInteger(n)||n<0||n>3)||Object.entries(r.giftDays).some(([d,n])=>!realDay(d)||n!==true))return ruleError('invalid_relationship_state');
    next.npcs[key]={points:r.points,talkDays:{...r.talkDays},purchaseDays:{...r.purchaseDays},giftDays:{...r.giftDays}};
  }
  const row=next.npcs[id]??={points:0,talkDays:{},purchaseDays:{},giftDays:{}};
  if (!Number.isSafeInteger(row.points)||row.points<0||!row.talkDays||!row.purchaseDays||!row.giftDays) return ruleError('invalid_relationship_state');
  let gained=0;
  if(kind==='talk'&&!row.talkDays[gameDay]){row.talkDays[gameDay]=true;gained=2;}
  if(kind==='purchase') {const n=row.purchaseDays[gameDay]??0;if(!Number.isInteger(n)||n<0||n>3)return ruleError('invalid_relationship_state');if(n<3){row.purchaseDays[gameDay]=n+1;gained=1;}}
  if(kind==='gift'&&!row.giftDays[vnDay]){row.giftDays[vnDay]=true;gained=liked?6:0;}
  if(kind==='favour')gained=10;
  if(kind==='help')gained=8;
  if(!Number.isSafeInteger(row.points+gained))return ruleError('relationship_overflow');
  row.points+=gained;return freezeData({state:next,gained});
});
