import {v2bus,bindV2Bus} from './bus.js';
import {createV2Push,createAppV2Send} from './push.js';
export const parseBool=Object.freeze(value=>typeof value==='string'&&/^(1|true|yes|on)$/i.test(value.trim()));
/** No feature routes, persistence or timers. G0b's gateway consumes v2push. */
export async function register(app,opts={}) {
  const enabled=opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED);
  if(enabled!==true)return;
  const release=bindV2Bus({log:opts.log});
  let push;
  const stop=()=>{push?.stop();release();};
  try {
    push=createV2Push({bus:v2bus,send:opts.send??createAppV2Send(app)});
    app.provide('v2bus',v2bus);
    app.onStop(stop);
  } catch(error) { stop(); throw error; }
}
