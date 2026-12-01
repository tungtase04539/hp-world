import {BUS_EVENTS,validateBusEvent} from '../../../../js/shared/v2/bus_events.js';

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
      let disposed=false;
      return Object.freeze(()=>{
        if(disposed)return;
        disposed=true;
        set.delete(fn);
        if(!set.size&&listeners.get(kind)===set)listeners.delete(kind);
      });
    },
    size(){let n=0;for(const set of listeners.values())n+=set.size;return n;},
  });
}

// Stable import for legacy hooks. Only register(app)'s resolved flag can bind it;
// importing this module (even with V2_ENABLED set) never enables delivery.
let boundBus = null;
const offUnbound = Object.freeze(() => {});
export const v2bus = Object.freeze({
  emit(kind, payload) { return boundBus?.emit(kind, payload) ?? false; },
  on(kind, fn) { return boundBus?.on(kind, fn) ?? offUnbound; },
  size() { return boundBus?.size() ?? 0; },
});

/** Registry lifecycle only. A second app must not steal the process singleton. */
export function bindV2Bus(options) {
  if (boundBus) throw new Error('v2bus_already_bound');
  const bus = createV2Bus(options);
  boundBus = bus;
  return () => { if (boundBus === bus) boundBus = null; };
}
