// Owner: G3g; wired by I1b. Mixed ca_tau is kept outside ordinary plugins.
import {register as api} from '../../jobs4/port.js';
import {eventModifiers} from '../../../../../js/shared/v2/events.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs;
  const get=n=>app.has(n)?app.get(n):null;
  const events=({accountId,jobId,now})=>{
    const s=get('sessions')?.byAccount?.get(accountId);
    return eventModifiers(jobs.tables.events,jobs.weather.eventsAt({position:s?.entity},now),jobId);
  };
  const port=await api(app,{enabled:true,bus:ctx.bus,tables:jobs.tables,weatherOf:jobs.weather.weatherOf,eventModifiers:events,
    deviceIdOf:id=>get('sessions')?.byAccount?.get(id)?.deviceId});
  app.onStop(app.timers.every(1000,'i1_port_finalize',()=>port.finalizeDue(app.nowMs())));
  await i1.ready('port');
}
