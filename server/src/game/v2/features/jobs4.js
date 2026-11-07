// Owner: G2d + G3h/G4f/G5g/G6f; wired by I1b. One engine and route owner.
import {register as registerJobs4} from '../../../api/jobs4.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const i1=i1Server(app),jobs=await i1.jobs;
  await registerJobs4(app,{enabled:true,bus:ctx.bus,tables:jobs.tables,plugins:jobs.plugins,policies:jobs.policies,
    context:jobs.context,runContext:jobs.weather.runContext});
  await i1.ready('jobs4');
}
