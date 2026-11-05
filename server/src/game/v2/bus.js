import {BUS_EVENTS,validateBusEvent} from '../../../../js/shared/v2/bus_events.js';

let binding=null;
const offNothing=Object.freeze(()=>{});
// Stable import for legacy hooks. Only enabled registry registration binds it.
export const v2bus=Object.freeze({
  get enabled(){return binding!==null;},
  emit(kind,payload){return binding?.emit(kind,payload)??false;},
  on(kind,fn){return binding?.on(kind,fn)??offNothing;},
  size(){return binding?.size()??0;},
});

export function bindV2Bus(options={}) {
  if(binding)throw new Error('v2 bus already registered');
  const bus=createV2Bus(options);
  binding=bus;
  return ()=>{if(binding===bus)binding=null;};
}

export function createV2Bus({validate=validateBusEvent,log}={}) {
  const listeners=new Map(),invalidLogged=new Set();
  function warn(kind,code){
    try{if(typeof log==='function')log({kind,code});else log?.warn?.('v2 bus event dropped',{kind,code});}catch{}
  }
  const offNothing=Object.freeze(()=>{});
  return Object.freeze({
    emit(kind,payload){
      let result;try{result=validate(kind,payload);}catch{result={ok:false,code:'validator_threw'};}
      if(result!==true){const key=typeof kind==='string'?kind:'invalid_kind';if(!invalidLogged.has(key)){invalidLogged.add(key);warn(key,result?.code||'invalid_event');}return false;}
      // Isolate subscribers from each other's mutations as well as exceptions.
      let copy;try{copy=structuredClone(payload);}catch{return false;}
      for(const fn of [...(listeners.get(kind)||[])]){try{fn(structuredClone(copy));}catch{warn(kind,'subscriber_threw');}}
      return true;
    },
    on(kind,fn){
      if(!Object.hasOwn(BUS_EVENTS,kind)||typeof fn!=='function')return offNothing;
      const set=listeners.get(kind)||new Set();listeners.set(kind,set);set.add(fn);
      return Object.freeze(()=>{set.delete(fn);if(!set.size)listeners.delete(kind);});
    },
    size(){let n=0;for(const set of listeners.values())n+=set.size;return n;},
  });
}
