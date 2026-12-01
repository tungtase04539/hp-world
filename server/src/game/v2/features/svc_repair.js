import {i1Server} from '../integration/server.js';
import {createJobHost} from '../../../../../js/shared/v2/jobs/host.js';
import {mechanicPlugin} from '../../../../../js/shared/v2/jobs/service/mechanic.js';
import {createServiceWork,registerServiceProvider,registerServiceWorkRoutes} from '../service_work.js';
import {createRepairServiceProvider} from '../service_repair.js';

export const SERVICE_KIND='repair';

export async function register(app,ctx){
  if(ctx?.enabled===false)return;
  const jobs=await i1Server(app).jobs();
  const host=createJobHost({tables:jobs.tables,plugins:[mechanicPlugin]});
  const work=createServiceWork({app,kind:SERVICE_KIND,jobId:'sua_xe',reservedJobId:'svc_repair',host,tables:jobs.tables});
  registerServiceProvider(app,SERVICE_KIND,createRepairServiceProvider({app,work}));
  registerServiceWorkRoutes(app,work);
}
