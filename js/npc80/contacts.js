import {relLevel,unlocks} from '../shared/v2/npc80/rel.js';
import {freezeData} from '../shared/v2/econ.js';

export const meetingFor=Object.freeze(contact=>contact?.unlocks?.meetings===true);

const dayMap=value=>value!==null&&typeof value==='object'&&
 (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const gameDayKey=key=>Number.isSafeInteger(Number(key))&&String(Number(key))===key;
const realDay=key=>{
 if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;
 const ms=Date.parse(key+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===key;
};
function daily(map,key,validKey,validValue,empty){
 if(key===null||!dayMap(map)||Object.entries(map).some(([d,n])=>!validKey(d)||!validValue(n)))return null;
 return Object.hasOwn(map,key)?map[key]:empty;
}
/** Read-only detail projection. null means unknown; an empty valid map means
 * zero. Completion identities are global, shared by online and solo snapshots. */
export const contactDetails=Object.freeze((record,relationship,{gameDay,vnDay,lang='vi'}={})=>{
 const id=record?.id,row=dayMap(relationship?.npcs)&&Object.hasOwn(relationship.npcs,id)?relationship.npcs[id]:null;
 const day=Number.isSafeInteger(gameDay)?gameDay:null,date=realDay(vnDay)?vnDay:null;
 const completions=relationship?.completions;
 const completedFavours=typeof id==='string'&&id&&dayMap(completions)&&
  Object.entries(completions).every(([key,value])=>key&&typeof value==='string')?
  Object.values(completions).filter(value=>value==='favour:'+id).length:null;
 const likesUnlocked=unlocks(relLevel(row?.points))?.favours===true;
 const names=likesUnlocked&&Array.isArray(record?.likes)?record.likes.map(like=>{
  const labels=lang==='en'?[like?.en,like?.vi]:[like?.vi,like?.en];
  return labels.find(label=>typeof label==='string'&&label.trim());
 }).filter(label=>label!==undefined):[];
 return freezeData({gameDay:day,vnDay:date,
  talked:daily(row?.talkDays,day,gameDayKey,n=>n===true,false),
  purchases:daily(row?.purchaseDays,day,gameDayKey,n=>Number.isInteger(n)&&n>=0&&n<=3,0),
  giftUsed:daily(row?.giftDays,date,realDay,n=>n===true,false),
  completedFavours,likesUnlocked,likes:names});
});

// Authored side-file IDs only; G18 owns scene playback.
export const SIDE_IDS=Object.freeze(["s_n02_chi_thao","s_n04_chi_mai","s_n05_co_ba","s_n07_bac_toan","s_n10_bac_tu","s_n11_bac_nghiem","s_n15_ong_son","s_n16_hieu","s_n19_vy","s_n20_ba_quynh","s_n21_chi_yen","s_n23_co_thoa","s_n25_bao","s_n29_ong_mui","s_n30_thu","s_n31_bac_hai","s_n33_co_hoa","s_n36_chu_phong","s_n37_ong_khai","s_n38_ngoc","s_n45_anh_dat","s_n46_chi_hue","s_n47_kien","s_n49_ong_luan","s_n50_xuan","s_n52_bac_bay","s_n54_chi_trang","s_n56_chi_duyen","s_n59_ong_long","s_n60_sang","s_n61_co_kim","s_n62_ong_nam_dinh","s_n63_ha","s_n69_ba_sen","s_n70_cu_thinh","s_n71_chi_phuong","s_n73_ong_trung","s_n74_hau","s_n79_ong_bon","s_n80_khoa"]);
export const storiesFor=Object.freeze((record,level)=>unlocks(level)?.story?freezeData(SIDE_IDS.filter(id=>id==='s_'+record.interimId).map(id=>({id,file:'content/v2/side/'+id+'.json'}))):freezeData([]));
export const npcContacts=Object.freeze((records,state,profiles=[])=>{
 const out=[];
 for(const record of records){const points=state?.npcs?.[record.id]?.points??0,level=relLevel(points),flags=unlocks(level);if(!flags?.usesName)continue;
  const profile=profiles.find(p=>p.id===record.interimId);
  out.push({id:record.id,name:record.name,role:record.role,points,level,unlocks:flags,messages:flags.phone?(profile?.relLines?.than??[]).map(l=>({id:l.id,vi:l.vi,en:l.en})):[],stories:storiesFor(record,level)});
 }
 out.sort((a,b)=>b.points-a.points||(a.id<b.id?-1:1));return freezeData(out);
});
