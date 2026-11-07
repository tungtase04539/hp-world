// Owner: G6f; wired by I1b. The producer alone subscribes to fishing completion.
import {register as api} from '../../jobs4/service.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs;
  await api(app,{enabled:true,bus:ctx.bus,onCatches:jobs.collection.onCatches,soProvider:jobs.collection.soProvider});
  await i1.ready('service_jobs');
}
