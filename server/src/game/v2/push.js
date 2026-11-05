import {BUS_EVENTS,validateBusEvent} from '../../../../js/shared/v2/bus_events.js';
export {encodeV2Push} from '../../../../js/shared/v2/push_events.js';
export const V2_PUSH_EVENT='v2push';
export const PUSH_KINDS=Object.freeze(Object.keys(BUS_EVENTS).filter(kind=>BUS_EVENTS[kind].push));
export function createV2Push({bus,send}={}) {
  if(!bus||typeof bus.on!=='function'||typeof send!=='function')throw new TypeError('v2 push requires bus and send');
  const off=PUSH_KINDS.map(kind=>bus.on(kind,payload=>{
    if(validateBusEvent(kind,payload)!==true)return;
    const target=BUS_EVENTS[kind].push==='area'?{area:payload.area}:{accountId:payload.accountId};
    send(target,kind,payload);
  }));
  let stopped=false;
  return Object.freeze({stop(){if(stopped)return;stopped=true;for(const fn of off)fn();}});
}
