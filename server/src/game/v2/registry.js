import {v2bus,bindV2Bus} from './bus.js';
import {createV2Push,encodeV2Push,V2_PUSH_EVENT} from './push.js';
export const parseBool=Object.freeze(value=>typeof value==='string'&&/^(1|true|yes|on)$/i.test(value.trim()));
/** No feature routes, persistence or timers. G0b supplies a transport send adapter. */
export async function register(app,opts={}) {
  const enabled=opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED);
  if(enabled!==true)return;
  const unbind=bindV2Bus({log:opts.log});
  const send=opts.send??((target,kind,payload)=>{
    const event=encodeV2Push(kind,payload);
    if(event)app.bus?.emit?.(V2_PUSH_EVENT,{target,...event});
  });
  let push;
  const stop=()=>{push?.stop();unbind();};
  try {
    push=createV2Push({bus:v2bus,send});
    app.provide('v2bus',v2bus);
    app.onStop(stop);
  } catch(error) {stop();throw error;}
}
