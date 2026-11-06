// Owner: G9r; wired by I1a. G0c invokes this only after its enabled gate.
import {register as api} from '../../../api/fleet.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx) {
  if (ctx?.enabled === false) return;
  const i1=i1Server(app);
  await api(app,{enabled:true,bus:ctx.bus,...i1.ports});
  await i1.ready('fleet');
}
