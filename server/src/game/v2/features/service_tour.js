// Owner: G6g; wired by I1b. Preserve the mixed controller and its work slots.
import {register as api} from '../../jobs4/service_tour.js';
import {eventModifiers} from '../../../../../js/shared/v2/events.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs,get=n=>app.has(n)?app.get(n):null;
  await api(app,{enabled:true,bus:ctx.bus,tables:jobs.tables,
    serviceCtx:(q,id)=>get('jobs4Service').serviceCtx(q,id),
    deviceIdOf:id=>get('sessions')?.byAccount?.get(id)?.deviceId,
    eventModifiers:({accountId,jobId,now})=>eventModifiers(jobs.tables.events,jobs.weather.eventsAt({position:get('sessions')?.byAccount?.get(accountId)?.entity},now),jobId)});
  await i1.ready('service_tour');
}
