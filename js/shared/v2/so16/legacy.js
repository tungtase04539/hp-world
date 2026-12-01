import {freezeData,ruleFunction,ruleError} from '../econ.js';
import {LEGACY_MAPS} from '../ids.js';
import {validateSoEntry} from '../so.js';
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const keys=freezeData(['hp3d.progress.v1','hp3d.life2.solo.v1','hp3d.tour.stamps.solo.v1','hp3d.v2.so.v1']);
/** Maps bounded parsed local marks. Never mutates snapshots or promotes seen/stamps. */
export const localMarksToIds = ruleFunction((snapshot,catalog)=>{
 if(!plain(snapshot)||!plain(catalog?.byId)||Object.keys(snapshot).some(k=>!keys.includes(k)))return ruleError('invalid_legacy_snapshot');
 const bound=catalog.pages?.layout?.rules?.api?.maxImportIds,metadataBound=catalog.pages?.layout?.rules?.api?.metadataMaxBytes;if(!Number.isSafeInteger(bound)||bound<1||!Number.isSafeInteger(metadataBound)||metadataBound<1)return ruleError('invalid_legacy_snapshot');
 const ids=new Set(),unmapped=[];let count=0;
 const report=(source,key)=>unmapped.push({source,key:String(key)});
 const add=(source,key,id)=>{if(++count>bound*keys.length||typeof key==='string'&&key.length>metadataBound)throw Error('bound');if(typeof id==='string'&&Object.hasOwn(catalog.byId,id))ids.add(id);else report(source,key);};
 const list=(value,source,namespace)=>{if(value===undefined)return;if(!Array.isArray(value)||value.length>bound)throw Error('bound');for(const key of value){const mapped=Object.hasOwn(LEGACY_MAPS[namespace],key)?LEGACY_MAPS[namespace][key]:namespace==='passport'&&typeof key==='string'&&Object.hasOwn(catalog.byId,`so.landmarks.lm_${key}`)?`so.landmarks.lm_${key}`:null;add(source,key,mapped);}};
 try{
  const p=snapshot[keys[0]];if(p!==undefined){if(!plain(p))return ruleError('invalid_legacy_snapshot');
   list(p.discovered,keys[0]+'.discovered','passport');list(p.titles,keys[0]+'.titles','titles');list(p.photoSpots,keys[0]+'.photoSpots','photoSpots');
   if(Array.isArray(p.flowerIdx))list(p.flowerIdx,keys[0]+'.flowerIdx','flowers');
   else if(p.flowerIdx!==undefined)return ruleError('invalid_legacy_snapshot');
   else if(p.flowers!==undefined){if(!Number.isFinite(p.flowers))return ruleError('invalid_legacy_snapshot');const n=Math.max(0,Math.min(10,Math.floor(p.flowers)));list(Array.from({length:n},(_,i)=>i),keys[0]+'.flowers','flowers');}
  }
  const life=snapshot[keys[1]];if(life!==undefined){if(!plain(life))return ruleError('invalid_legacy_snapshot');list(life.stamps,keys[1]+'.stamps','checkins');
   if(life.items!==undefined){if(!plain(life.items)||Object.keys(life.items).length>bound)return ruleError('invalid_legacy_snapshot');for(const [id,quantity] of Object.entries(life.items)){if(!Number.isSafeInteger(quantity)||quantity<0)return ruleError('invalid_legacy_snapshot');if(quantity<=0)continue;const row=catalog.rows.find(r=>r.legacy===id&&['ca','dieu'].includes(r.page));if(row)add(keys[1]+'.items',id,row.id);else if(id.startsWith('fish_')||id.startsWith('life2_kite_'))add(keys[1]+'.items',id,null);}}
  }
  const tour=snapshot[keys[2]];if(tour!==undefined)list(tour,keys[2],'tour');
  const so=snapshot[keys[3]];if(so!==undefined){if(!plain(so)||!plain(so.entries)||Object.keys(so.entries).length>bound)return ruleError('invalid_legacy_snapshot');for(const [id,e] of Object.entries(so.entries)){if(!plain(e)||id!==e.id||validateSoEntry(e)!==true)return ruleError('invalid_legacy_snapshot');add(keys[3],id,id);}}
 }catch{return ruleError('invalid_legacy_snapshot');}
 return freezeData({ids:[...ids].sort(),unmapped:unmapped.sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:a.key<b.key?-1:a.key>b.key?1:0)});
});
