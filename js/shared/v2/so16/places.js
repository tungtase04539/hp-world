import {freezeData,ruleFunction} from '../econ.js';
const usable=p=>p&&typeof p==='object'&&[p.x,p.y,p.z,p.subjectRadiusM,p.visitRadiusM].every(Number.isFinite)&&p.subjectRadiusM>0&&p.visitRadiusM>0&&p.src&&['center','y','subjectRadiusM','visitRadiusM'].every(k=>typeof p.src[k]==='string'&&p.src[k].length>0);
/** Missing/unmeasured flowers have no authority center and remain pending in the catalog. */
export const resolveSoPlace = ruleFunction((catalog,entryId)=>{
 if(!Object.hasOwn(catalog?.byId??{},entryId)||!Object.hasOwn(catalog?.places??{},entryId))return null;
 const p=catalog.places[entryId];if(!usable(p))return null;
 if(p.kind==='flower'&&(!p.src.center.startsWith('measured:')||p.visitRadiusM!==6))return null;
 return freezeData(structuredClone(p));
});
