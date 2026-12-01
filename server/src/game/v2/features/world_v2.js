// Owner: G15b; wired by I1a. G0c invokes this only after its enabled gate.
import {register as api} from '../../../api/world_v2.js';
import {i1Server} from '../integration/server.js';
import {createI1WorldFuel} from '../integration/fuel.js';
export async function register(app,ctx) {
  if (ctx?.enabled === false) return;
  const i1=i1Server(app);
  await api(app,{enabled:true,bus:ctx.bus,fuel:createI1WorldFuel(app)});
  await i1.ready('world_v2');
}
