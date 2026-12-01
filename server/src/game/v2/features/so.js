// Owner: G16c; wired by I1a. G0c invokes this only after its enabled gate.
import {register as api} from '../../../api/so.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx) {
  if (ctx?.enabled === false) return;
  const i1=i1Server(app);
  await api(app,{enabled:true,bus:ctx.bus});
  await i1.ready('so');
}
