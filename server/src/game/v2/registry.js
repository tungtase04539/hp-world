import {createV2Bus} from './bus.js';
import {createV2Push} from './push.js';
export const parseBool=Object.freeze(value=>typeof value==='string'&&/^(1|true|yes|on)$/i.test(value.trim()));
/** No feature routes, persistence or timers. G0b supplies a transport send adapter. */
export async function register(app,opts={}) {
  const enabled=opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED);
  if(enabled!==true)return;
  const bus=createV2Bus({log:opts.log}),push=createV2Push({bus,send:opts.send??(()=>{})});
  app.provide('v2bus',bus);
  app.onStop(push.stop);
}
