// Owner: G11; wired by I1a. G0c invokes this only after its enabled gate.
import {register as api} from '../../../api/services.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx) {
  if (ctx?.enabled === false) return;
  const i1=i1Server(app);
  await api(app,{enabled:true,bus:ctx.bus,passive:i1.ports.passive});
  await i1.ready('services');
}
