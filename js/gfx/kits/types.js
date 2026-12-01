// Pure named-data classifier. No map imports: callers own geometry/context enrichment.
import rules from '../../../content/gfx/type_rules.json' with {type:'json'};
import {hash32} from './variant.js';
export {rules};
/**
 * @typedef {Object} BuildingRecord
 * @property {'rb'|'cityx'|'band'|'hlod'|'ring'} src
 * @property {string} id Stable identity; never array position.
 * @property {number} area Footprint area in square metres.
 * @property {number} width Minimum caliper width.
 * @property {number} rectFill area / minimum oriented rectangle area.
 * @property {number} longSide Long side of that oriented rectangle.
 * @property {number} cx Area centroid x (east), metres.
 * @property {number} cz Area centroid z (south), metres.
 * @property {'core'|'band'|'cityx'|'ringA'|'ringB'} ring
 * @property {?number} floors
 * @property {?number} height
 * @property {?{class?:string,subtype?:string,amenity?:string,building?:string,name?:string}} tags
 * @property {?{styleName:string,roofName:string,useName:string,roadClass:string,corner:boolean,parcelName:string,synth:boolean,fp:?Object,heroProgName:string}} rb All enums are names (including fp.age).
 * @property {string} streetClass
 * @property {string} streetName
 * @property {boolean} frenchQuarter
 * @property {boolean} lm Caller computes centroid-inside OR polygon overlap >50%.
 * @property {?string} landuse
 * @property {?{count:number,widthSD:number,depth:number}} rowInfo Rings only; null at runtime.
 * @property {number} [frontDistance] Distance of front point to nearest road, metres.
 * @property {boolean} [civicGuessAllowed] Caller ranks stable IDs within each 300m cell, cap floor(0.03*n).
 */
const norm=v=>typeof v==='string'?v.normalize('NFC'):v;
export const normalizeStreet=name=>String(name||'').normalize('NFC').replace(/^(Phố|Đường)\s+/iu,'').trim().toLocaleLowerCase('vi');
const get=(r,path)=>path.split('.').reduce((o,k)=>o?.[k],r);
const reCache=new Map();
export function matches(p,r){
 for(const [op,operand]of Object.entries(p)){
  if(op==='and'){if(!operand.every(x=>matches(x,r)))return false;continue;}
  if(op==='or'){if(!operand.some(x=>matches(x,r)))return false;continue;}
  if(op==='not'){if(matches(operand,r))return false;continue;}
  if(op==='share'){if(hash32(operand.salt+':'+r.id)/4294967296>=operand.p)return false;continue;}
  const [field,wanted]=operand,value=norm(get(r,field));let ok;
  switch(op){
   case 'eq':ok=value===norm(wanted);break;
   case 'in':ok=wanted.map(norm).includes(value);break;
   case 'lt':ok=value!=null&&value<wanted;break;
   case 'lte':ok=value!=null&&value<=wanted;break;
   case 'gt':ok=value!=null&&value>wanted;break;
   case 'gte':ok=value!=null&&value>=wanted;break;
   case 'between':ok=value!=null&&value>=wanted[0]&&value<=wanted[1];break;
   case 're':{const key=norm(wanted);let re=reCache.get(key);if(!re)reCache.set(key,re=new RegExp(key,'iu'));ok=value!=null&&re.test(String(value));break;}
   default:throw Error('Unknown predicate: '+op);
  }if(!ok)return false;
 }return true;
}
// Eagerly validate/precompile regex strings once; never execute source text.
function warm(p){for(const [k,v]of Object.entries(p)){if(k==='re')reCache.set(norm(v[1]),new RegExp(norm(v[1]),'iu'));else if(k==='and'||k==='or')v.forEach(warm);else if(k==='not')warm(v);}}
[...rules.rules,...rules.tubeGenerations].forEach(r=>warm(r.when));
// Compile predicates to closures once. Paths and regular expressions are not
// reparsed for each of the millions of classifier calls in the ring builder.
function compile(p){
 const tests=Object.entries(p).map(([op,arg])=>{
  if(op==='and'){const f=arg.map(compile);return r=>f.every(test=>test(r));}
  if(op==='or'){const f=arg.map(compile);return r=>f.some(test=>test(r));}
  if(op==='not'){const f=compile(arg);return r=>!f(r);}
  if(op==='share')return r=>hash32(arg.salt+':'+r.id)/4294967296<arg.p;
  const parts=arg[0].split('.'),w=arg[1],read=r=>{for(const key of parts){r=r?.[key];if(r==null)return r;}return norm(r);};
  if(op==='eq')return r=>read(r)===norm(w);
  if(op==='in'){const values=new Set(w.map(norm));return r=>values.has(read(r));}
  if(op==='re'){const re=reCache.get(norm(w));return r=>{const v=read(r);return v!=null&&re.test(String(v));};}
  if(op==='between')return r=>{const v=read(r);return v!=null&&v>=w[0]&&v<=w[1];};
  if(op==='lt')return r=>{const v=read(r);return v!=null&&v<w;};
  if(op==='lte')return r=>{const v=read(r);return v!=null&&v<=w;};
  if(op==='gt')return r=>{const v=read(r);return v!=null&&v>w;};
  if(op==='gte')return r=>{const v=read(r);return v!=null&&v>=w;};
  throw Error('Unknown predicate: '+op);
 });return r=>tests.every(test=>test(r));
}
const compiledRules=rules.rules.map(rule=>({rule,test:compile(rule.when)}));
const compiledGenerations=rules.tubeGenerations.map(rule=>({rule,test:compile(rule.when)}));
/** Exact fpRenderStyle decision port. A -1 renderer result means retain STYLE. */
export function legacyRS(rec){
 const b=rec.rb;if(!b)return null;const f=b.fp;if(!f)return b.styleName;
 const fl=rec.floors,front=rec.legacyFrontage??rec.frontage??rec.width,a=rec.area;
 switch(f.style){
  case 'tube':return f.windows==='glass_curtain'&&f.age==='new'?'MODERN':'TUBE';
  case 'tube_old':return 'OLD';case 'colonial':return 'COL';case 'neoclassical':return 'NEO';case 'villa':return 'VILLA';
  case 'apartment':return ['old','very_old'].includes(f.age)?'TEN':'KTT';
  case 'glass_office':return fl<=6&&front<=12&&a<450?'MODERN':'GLASS';
  case 'hotel_tower':return fl>=4&&a>=600?'HOTEL':fl>=7?'TOWER':'GLASS';
  case 'shed':return fl<=2?'SHED':b.styleName;case 'civic':return 'CIVIC';case 'construction':return fl<=8?'CONS':b.styleName;
  default:return b.styleName;
 }
}
function generation(r){
 const context={...r,legacyRSName:legacyRS(r),resolvedFloors:r.floors||Math.max(1,Math.round(((r.height||10.5)-3.9)/3.3)+1)};
 return compiledGenerations.find(entry=>entry.test(context)).rule.then.kit;
}
const frenchNames=new Set(rules.frenchQuarterStreets.names.map(normalizeStreet));
/** @param {BuildingRecord} record */
export function classify(record){
 const r={...record,frenchQuarter:record.frenchQuarter||frenchNames.has(normalizeStreet(record.streetName))};
 const rule=compiledRules.find(entry=>entry.test(r)).rule,family=rule.then.family,kit=rule.then.kit||(family==='tube'?generation(r):family);
 let sub=rule.then.sub||family;
 if(family==='temple'){const n=(r.tags?.name||'').normalize('NFC');sub='temple.'+(/^Đình(?:\s|$)/iu.test(n)?'dinh':/^(Đền|Miếu|Phủ)\s/iu.test(n)?(r.area>=150?'dinh':'mieu'):'chua');}
 if(family==='highrise_new'&&r.tags?.class==='hotel')sub='highrise_new.hotel';
 if(family==='civic'&&r.rb?.heroProgName==='SCHOOL')sub='civic.school';
 const pins={};if(r.floors!=null)pins.floors=r.floors;
 if(r.rb){pins.groundUse=r.rb.useName==='gate'?'home':r.rb.useName;pins.roof=({FLAT_PARAPET:'flat',FLAT:'flat',GABLE_TON:'gable_ton',HIP_TILE:'hip_tile',SHED_TON:'shed_ton'})[r.rb.roofName]||'flat';}
 const legacy=rules.legacyByFamily[family],h=hash32('legacy:'+r.id),fl=r.floors||0;
 let rsName=legacyRS(r);
 if(!rsName){rsName=legacy.type==='shophouse'?['TUBE','OLD','MODERN'][h%3]:legacy.type==='apartment'?(fl>=12?'TOWER':['KTT','TEN'][h%2]):legacy.type==='office'?(fl>=12?'TOWER':['GLASS','MODERN','HOTEL'][h%3]):legacy.type==='warehouse'?'SHED':'CIVIC';}
 return {family,kit,sub,rule:rule.id,pins,legacy:{cityxCode:rule.then.legacyCityxCode??legacy.cityxCode,rsName},kitted:family!=='landmark'};
}
