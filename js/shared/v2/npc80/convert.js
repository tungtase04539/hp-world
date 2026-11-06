import {freezeData} from '../econ.js';
import {npcId,fromInterimNpc,validateNpc} from '../npc.js';
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=x=>plain(x)&&typeof x.vi==='string'&&x.vi.trim()&&typeof x.en==='string'&&x.en.trim();
const activities=Object.freeze(['home','sleep','commute','work','meal','leisure','exercise','errand']);
const placeKinds=Object.freeze(['home','work','street','market','eatery','cafe','landmark','park','river','port','station','school','hospital','transit']);
const giftKinds=Object.freeze('food drink tea coffee sweet fruit flower plant book tool craft fish photo music clothing toy stationery household'.split(' '));
const profileFields=Object.freeze('format id row name zone kept role roleTag jobLink gender ageBand voiceRole accent personality bio legacyHint hours schedule likes dislikes knows offHoursSign lines relLines giftLines meta'.split(' '));
const error=(field,value,reason)=>freezeData({error:{field,value,reason}});

/** Split midnight, then fill only true gaps from the nearest authored home. */
export const normalizeSchedule=Object.freeze(blocks=>{
 if(!Array.isArray(blocks)||!blocks.length)return error('schedule',blocks,'empty_schedule');
 const sorted=[];
 for(let i=0;i<blocks.length;i++){
  const b=blocks[i];
  if(!plain(b)||!Number.isFinite(b.from)||!Number.isFinite(b.to)||b.from<0||b.from>=24||b.to<0||b.to>24||b.from===b.to||!activities.includes(b.activity)||!placeKinds.includes(b.place?.kind)||b.rain!==undefined&&!['same','shelter','indoors','home'].includes(b.rain)||!text(b.place?.label)||!/^K[1-8]$/.test(b.place?.zone))return error('schedule.'+i,b,'invalid_block');
  const c=structuredClone(b);
  if(b.from<b.to)sorted.push(c);
  else {sorted.push({...c,to:24});if(b.to>0)sorted.push({...structuredClone(c),from:0});}
 }
 sorted.sort((a,b)=>a.from-b.from);
 const home=sorted.filter(b=>b.place.kind==='home'),out=[],fills=[];
 const fill=(from,to)=>{
  if(!home.length)return false;
  const distance=b=>Math.min(...[from-b.to,b.from-to,from-b.to+24,b.from-to+24].filter(n=>n>=0));
  const nearest=[...home].sort((a,b)=>distance(a)-distance(b)||a.from-b.from)[0];
  out.push({...structuredClone(nearest),from,to});fills.push({from,to,sourceFrom:nearest.from,sourceTo:nearest.to,reason:'nearest_authored_home'});return true;
 };
 let end=0;
 for(const b of sorted){
  if(b.from<end)return error('schedule',b,'overlap');
  if(b.from>end&&!fill(end,b.from))return error('schedule',b,'gap_without_authored_home');
  out.push(b);end=b.to;
 }
 if(end<24&&!fill(end,24))return error('schedule',end,'gap_without_authored_home');
 return freezeData({blocks:out,fills});
});

/** Exact index boundary. The source retains all VI/EN text; runtime keeps IDs. */
export const fromInterim=Object.freeze((profile,indexRow)=>{
 try {
  if(!plain(profile)||!plain(indexRow)||!Number.isInteger(profile.row)||profile.row<1||profile.row>80||profile.row!==indexRow.row||npcId(profile.id)!==indexRow.id)return error('row/id',profile?.id,'index_join_mismatch');
  if(Object.keys(profile).some(k=>!profileFields.includes(k)))return error('profile.fields',profile.id,'unknown_field');
  if(!['m','f'].includes(profile.gender)||!['young','adult','elder','teen','middle'].includes(profile.ageBand)||!['hp','neutral'].includes(profile.accent)||! /^[fm]_(teen|young|adult|middle|elder)$/.test(profile.voiceRole)||!text(profile.offHoursSign))return error('identity',profile.id,'malformed_identity');
  for(const k of ['likes','dislikes'])if(!Array.isArray(profile[k])||profile[k].some(l=>!plain(l)||typeof l.tag!=='string'||!l.tag||!giftKinds.includes(l.giftKind)||!text(l)))return error(k,profile[k],'malformed_gift_tags');
  if(!Array.isArray(profile.knows)||profile.knows.some(k=>!plain(k)||typeof npcId(k.npc)!=='string'||!text(k)))return error('knows',profile.knows,'malformed_npc_reference');
  const schedule=normalizeSchedule(profile.schedule);if(schedule.error)return schedule;
  const converted=fromInterimNpc({...profile,schedule:schedule.blocks});if(converted?.ok===false)return error('profile',profile.id,converted.code);
  if(!Array.isArray(indexRow.legacyIds)||!Array.isArray(indexRow.legacyRefs)||indexRow.legacyRefs.some(r=>!['npc','voice_role'].includes(r.kind)))return error('index.aliases',profile.id,'malformed_aliases');
  const record=structuredClone(converted),lineIds=[];
  for(const group of [profile.lines,...Object.values(profile.relLines??{}),...Object.values(profile.giftLines??{})]){
   if(!Array.isArray(group))return error('lines',profile.id,'malformed_lines');
   for(const l of group){if(!text(l)||typeof l.id!=='string'||!l.id.startsWith(profile.id+'.')||lineIds.includes(l.id))return error('lines.id',l?.id,'invalid_line_id');lineIds.push(l.id);}
  }
  for(const k of ['lines','relLines','giftLines'])delete record[k];
  Object.assign(record,{legacyIds:structuredClone(indexRow.legacyIds),legacyRefs:structuredClone(indexRow.legacyRefs),scheduleFills:schedule.fills,text:{file:indexRow.interimFile??`content/v2/npc/${profile.id}.json`,lineIds},lookKitId:null});
  const valid=validateNpc(record);return valid===true?freezeData(record):error('record',profile.id,valid.code);
 } catch {return error('profile',null,'malformed_profile');}
});
