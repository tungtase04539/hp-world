import {BUS_EVENTS,validateBusEvent} from '../../../../js/shared/v2/bus_events.js';
import {toV2Push,V2_PUSH_EVENT} from '../../../../js/shared/v2/push_wire.js';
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

/** Preserve the injectable factory callback; the default registry adapter emits
 * only validated numeric frames on the host bus. Gateway owns delivery/CAPS. */
export function createAppV2Send(app) {
  return (_target, kind, payload) => {
    const message = toV2Push(kind, payload);
    if (message) app.bus?.emit?.(V2_PUSH_EVENT, message);
  };
}
