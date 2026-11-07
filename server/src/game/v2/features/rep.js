// Owner: G17a; wired by I1b. Source reads wait for the last awaited ready().
import {register as api} from '../../../api/rep.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs;
  await api(app,{enabled:true,bus:ctx.bus,tables:jobs.tables,sources:jobs.collection.repSources,deferInitial:true});
  await i1.ready('rep');
}
