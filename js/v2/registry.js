import {assertSoloStore,ruleError} from '../shared/v2/index.js';
import {v2Requested} from './flag.js';

export const isV2Enabled=Object.freeze((opts={})=>{
  if(!opts||typeof opts!=='object')return false;
  const {search='',buildFlag=false}=opts;
  if(buildFlag===true)return true;
  if(typeof search!=='string')return false;
  return v2Requested(search);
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
    resetSolo(){adapters.clear();},
  });
  return registry;
});

const registry=createV2Registry();
const ready=new WeakMap();
const clients=new WeakMap();
const bindings=new WeakMap();
export function bindV2Ready(gameCtx,ensure){bindings.set(gameCtx,ensure);}
const contextMissing=gameCtx=>[
  !gameCtx?.scene?.isScene&&'scene',!gameCtx?.camera?.isCamera&&'camera',!gameCtx?.renderer&&'renderer',
].filter(Boolean);
export const init=Object.freeze(gameCtx=>{
  const result=registry.init(gameCtx);
  if(registry.enabled()&&contextMissing(gameCtx).length===0&&!ready.has(gameCtx)){
    // npcs.js may render before this dynamic import settles. Publish its real
    // options seam synchronously; the bootstrap replaces this waiting fetch
    // on the SAME object before releasing content or the shared solo store.
    const prior=Object.getOwnPropertyDescriptor(gameCtx,'npc80Options'),npc80Options={...gameCtx.npc80Options};
    let pending,publishError;
    const waitForBoot=async(...args)=>{
      const client=await pending;
      if(client.current?.()!==true||npc80Options.fetch===waitForBoot)throw new Error('i1_input_missing:npc80Options.fetch');
      return npc80Options.fetch(...args);
    };
    npc80Options.fetch=waitForBoot;
    const waitForNpcContent=async()=>{
      const client=await pending;
      if(client.current?.()!==true||npc80Options.loadNpcContent===waitForNpcContent)throw new Error('i1_session_unavailable');
      return npc80Options.loadNpcContent();
    };
    npc80Options.loadNpcContent=waitForNpcContent;
    const restoreNpc80Options=()=>{
      if(gameCtx.npc80Options!==npc80Options)return;
      if(prior)Object.defineProperty(gameCtx,'npc80Options',prior);else delete gameCtx.npc80Options;
    };
    try{gameCtx.npc80Options=npc80Options;}catch{publishError=new Error('i1_input_missing:writable_npc80Options');}
    pending=(publishError?Promise.reject(publishError):import('./integration/boot.js')
      .then(module=>module.startI1Client(gameCtx,{registry,npc80Options,restoreNpc80Options}))).then(client=>{
      if(!client.enabled)restoreNpc80Options();
      clients.set(gameCtx,client);return client;
    });
    ready.set(gameCtx,pending);pending.catch(()=>{try{restoreNpc80Options();}catch{}});
  }
  return result;
});
export const getV2Enabled=Object.freeze(()=>registry.enabled());
export const solo=Object.freeze(name=>registry.solo(name));
export const whenV2Ready=Object.freeze(gameCtx=>{
  const active=bindings.get(gameCtx)?.();
  if(active)return active;
  if(gameCtx&&ready.has(gameCtx))return ready.get(gameCtx);
  if(!registry.enabled())return Promise.resolve(Object.freeze({enabled:false}));
  return Promise.reject(new Error('i1_input_missing:'+(contextMissing(gameCtx).join(',')||'registry.init(gameCtx)')));
});
