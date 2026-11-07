// Owner: G17b; wired by I1b. Real G2 task rows and committed G6 catches.
import {register as api} from '../../../api/cups.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs;
  await api(app,{enabled:true,bus:ctx.bus,sources:jobs.collection.cupSources,now:()=>app.nowMs()});
  await i1.ready('cups');
}
