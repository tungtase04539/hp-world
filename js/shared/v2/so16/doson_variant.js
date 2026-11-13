import {freezeData,ruleFunction,ruleError} from '../econ.js';

const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
const exact=(o,keys)=>plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==='string'&&/^so\.landmarks\.[a-z][a-z0-9_]*$/.test(s);
const localized=o=>exact(o,['vi','en'])&&['vi','en'].every(k=>typeof o[k]==='string'&&o[k].trim());
const ids=a=>Array.isArray(a)&&a.every(id)&&new Set(a).size===a.length;
const entries=(o,check)=>plain(o)&&Object.entries(o).every(([k,v])=>id(k)&&check(v,k));
const vista=a=>exact(a,['kind','site','tile','plate'])&&a.kind==='vista'&&typeof a.site==='string'&&['tile','plate'].every(k=>typeof a[k]==='string'&&/^assets\/v2\/d6\/[a-z0-9_/]+(?:\.tile)?\.svg$/.test(a[k]));
const place=(p,k)=>exact(p,['id','kind','ref','x','y','z','subjectRadiusM','visitRadiusM','zone','waiting','src'])&&p.id===k&&p.kind==='landmark'&&p.ref===k.slice('so.landmarks.lm_'.length)&&[p.x,p.y,p.z,p.subjectRadiusM,p.visitRadiusM].every(Number.isFinite)&&p.subjectRadiusM>0&&p.visitRadiusM===18&&p.zone==='DS'&&p.waiting===false&&exact(p.src,['center','y','subjectRadiusM','visitRadiusM'])&&['center','y','subjectRadiusM','visitRadiusM'].every(key=>typeof p.src[key]==='string'&&p.src[key].length>0);
const members=(actual,expected)=>actual.length===expected.length&&expected.every(k=>actual.includes(k));

export function soDosonFlag(search=''){
 if(typeof search!=='string')return false;
 const decode=s=>{try{return decodeURIComponent(s.replaceAll('+',' '));}catch{return s;}};
 for(const pair of search.replace(/^\?/,'').split('&')){
  const at=pair.indexOf('='),key=at<0?pair:pair.slice(0,at),value=at<0?'':pair.slice(at+1);
  if(decode(key)==='doson')return decode(value)==='1';
 }
 return false;
}
Object.freeze(soDosonFlag);

/** Read-time composition. Stored entries and the caller's parsed BASE inputs
 * remain untouched, including all discovery places for folded rows. */
export const applySoDoson = ruleFunction((inputs,variant)=>{
 try{
  if(!plain(inputs)||!Array.isArray(inputs.index?.rows)||inputs.rows16?.format!=='so16.rows/1'||!Array.isArray(inputs.rows16.rows)||!plain(inputs.rows16.places)||inputs.overlay?.format!=='so16.overlay/1'||!plain(inputs.overlay.patches)||inputs.missions?.format!=='so16.missions/1'||!Array.isArray(inputs.missions.missions)||inputs.kites?.format!=='so16.kites/1'||!Array.isArray(inputs.kites.rows)||inputs.art?.format!=='so16.art/1'||!Array.isArray(inputs.art.rows)||inputs.art.layout?.format!=='so16.layout/1'||inputs.art.frames?.format!=='so16.frames/1'||inputs.art.rewards?.format!=='so16.rewards/1'||!Array.isArray(inputs.art.rewards.rules))return ruleError('invalid_so_variant');
  if(!exact(variant,['format','hide','fold','overlay','open','rows','places','art','briefs','rewards','zoneLabels'])||variant.format!=='so16.doson-variant/1'||!ids(variant.hide)||!entries(variant.fold,ids)||!entries(variant.overlay,p=>exact(p,['progressKey'])&&id(p.progressKey))||!entries(variant.open,p=>exact(p,['zone','waiting'])&&p.zone==='DS'&&p.waiting===false)||!Array.isArray(variant.rows)||variant.rows.length!==2||!entries(variant.places,place)||!entries(variant.art,vista)||!entries(variant.briefs,localized)||!plain(variant.rewards)||!Object.values(variant.rewards).every(r=>exact(r,['threshold'])&&Number.isSafeInteger(r.threshold)&&r.threshold>0)||!exact(variant.zoneLabels,['DS'])||!localized(variant.zoneLabels.DS))return ruleError('invalid_so_variant');
  const opera='so.landmarks.passport_opera',fold=['so.landmarks.passport_quanhoa','so.landmarks.tour_quanhoa'],added=['so.landmarks.lm_baodai','so.landmarks.lm_tuonglong'];
  if(!members(variant.hide,['so.landmarks.lm_catba',...fold])||!members(Object.keys(variant.fold),[opera])||!members(variant.fold[opera],fold)||!members(Object.keys(variant.overlay),[fold[1]])||variant.overlay[fold[1]].progressKey!==opera||!members(Object.keys(variant.open),['so.landmarks.lm_doson','so.landmarks.lm_hondau'])||!members(variant.rows.map(r=>r?.id),added)||!members(Object.keys(variant.places),['so.landmarks.lm_hondau',...added])||!members(Object.keys(variant.art),added)||!members(Object.keys(variant.briefs),[opera,...added])||!members(Object.keys(variant.rewards),['so_landmarks_24'])||variant.rewards.so_landmarks_24.threshold!==23)return ruleError('invalid_so_variant');
  const next=structuredClone(inputs),v=structuredClone(variant),rows=[...next.index.rows,...next.rows16.rows],byId=new Map(rows.map(r=>[r.id,r]));
  for(const row of v.rows){
   if(!exact(row,['id','page','title','progressKey','countsTowardProgress','landmarkId','waiting','zone','owner','unlockKind'])||!id(row.id)||byId.has(row.id)||row.page!=='landmarks'||row.owner!=='SOD1'||row.unlockKind!=='proximity'||row.landmarkId!==row.id.slice('so.landmarks.lm_'.length)||row.progressKey!==row.id||row.countsTowardProgress!==true||row.zone!=='DS'||row.waiting!==false||!localized(row.title)||!v.places[row.id]||!v.art[row.id]||!v.briefs[row.id])return ruleError('invalid_so_variant');
   next.rows16.rows.push(row);byId.set(row.id,row);
  }
  const requireRow=k=>{if(!byId.has(k))throw Error('missing_row');return byId.get(k);};
  for(const k of v.hide)requireRow(k).hidden=true;
  const folded=new Set();
  for(const [target,sources]of Object.entries(v.fold)){
   const row=requireRow(target);row.aliases=[...new Set([...(row.aliases??[]),...sources])];
   for(const source of sources){if(source===target||folded.has(source)||!v.hide.includes(source)||!next.rows16.places[source])return ruleError('invalid_so_variant');folded.add(source);Object.assign(requireRow(source),{hidden:true,progressKey:target,countsTowardProgress:true});}
  }
  for(const k of v.hide)if(!folded.has(k))requireRow(k).countsTowardProgress=false;
  for(const [k,p]of Object.entries(v.overlay)){requireRow(k);requireRow(p.progressKey);next.overlay.patches[k]={...next.overlay.patches[k],...p};}
  for(const k of folded)if(next.overlay.patches[k]?.progressKey!==undefined&&next.overlay.patches[k].progressKey!==requireRow(k).progressKey)return ruleError('invalid_so_variant');
  for(const [k,p]of Object.entries(v.open)){
   if(!next.rows16.places[k])return ruleError('invalid_so_variant');Object.assign(requireRow(k),p);Object.assign(next.rows16.places[k],p);
  }
  for(const [k,p]of Object.entries(v.places)){requireRow(k);next.rows16.places[k]=p;}
  for(const [k,a]of Object.entries(v.art)){
   requireRow(k);const old=next.art.rows.find(r=>r.soId===k);if(old)old.art=a;else next.art.rows.push({soId:k,page:'landmarks',art:a});
  }
  for(const [k,brief]of Object.entries(v.briefs))requireRow(k).brief=brief;
  for(const [k,patch]of Object.entries(v.rewards)){
   const rule=next.art.rewards.rules.find(r=>r.id===k);if(!rule)return ruleError('invalid_so_variant');Object.assign(rule,patch);
  }
  next.zoneLabels=v.zoneLabels;next.variant={id:'doson',rows:364};
  return freezeData(next);
 }catch{return ruleError('invalid_so_variant');}
});
