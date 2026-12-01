import {freezeData,ruleFunction,ruleError} from '../econ.js';
import {KITE_FEAT_IDS,RARE_ITEM_IDS} from './ids.js';

/** Format evidence already verified by the producer; this helper establishes no truth. */
export const collectibleProof = ruleFunction((entryId,options={})=>{
  const invalid=()=>ruleError('invalid_collectible_proof');
  try{
    if(options===null||typeof options!=='object'||Array.isArray(options)||![Object.prototype,null].includes(Object.getPrototypeOf(options)))return invalid();
    const keys=Reflect.ownKeys(options);
    if(!Object.hasOwn(options,'lane')||keys.some(k=>!['lane','atMs'].includes(k)||!Object.hasOwn(Object.getOwnPropertyDescriptor(options,k),'value')))return invalid();
    const {lane,atMs}=options;
    if(lane==='server'){
      if(Object.hasOwn(options,'atMs'))return invalid();
    }else if(lane!=='solo'||!Object.hasOwn(options,'atMs')||!Number.isSafeInteger(atMs)||atMs<0)return invalid();
    const kind=KITE_FEAT_IDS.includes(entryId)?'flight_feat':RARE_ITEM_IDS.includes(entryId)?'find':null;
    if(kind===null)return invalid();
    return freezeData(lane==='server'?{kind}:{kind,serverConfirmed:true,atMs});
  }catch{return invalid();}
});
