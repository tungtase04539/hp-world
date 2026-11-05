import {assertSoloStore,ruleError} from '../shared/v2/index.js';

export const isV2Enabled=Object.freeze((opts={})=>{
  if(!opts||typeof opts!=='object')return false;
  const {search='',buildFlag=false}=opts;
  if(buildFlag===true)return true;
  if(typeof search!=='string')return false;
  return new URLSearchParams(search.startsWith('?')?search.slice(1):search).get('v2')==='1';
});
/** Adapters are objects; a supplied .store must implement the existing get/set/tx SoloStore. */
export const createV2Registry=Object.freeze(()=>{
  const adapters=new Map();
  let enabled=false;
  const registry=Object.freeze({
    // Resolve once at explicit boot/re-init. Imports never inspect host globals;
    // a supplied search (including '') overrides the current page query.
    init(gameCtx){
      const options=gameCtx?.v2;
      enabled=isV2Enabled({search:options?.search??globalThis.location?.search??'',buildFlag:options?.buildFlag??false});
      return registry;
    },
    enabled(){return enabled;},
    registerSolo(feature,adapter){
      if(typeof feature!=='string'||!/^[a-z][a-z0-9_.-]*$/.test(feature)||!adapter||typeof adapter!=='object'||Array.isArray(adapter))return ruleError('invalid_solo_adapter');
      if(Object.hasOwn(adapter,'store')&&assertSoloStore(adapter.store)!==true)return ruleError('invalid_solo_store');
      if(adapters.has(feature))return ruleError('solo_feature_registered');
      adapters.set(feature,Object.freeze({...adapter}));return true;
    },
    solo(feature){return adapters.get(feature)||null;},
    features(){return Object.freeze([...adapters.keys()].sort());},
  });
  return registry;
});

const registry=createV2Registry();
export const init=Object.freeze(gameCtx=>registry.init(gameCtx));
export const getV2Enabled=Object.freeze(()=>registry.enabled());
