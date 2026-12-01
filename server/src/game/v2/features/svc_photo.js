// Owner: NX94. G0c discovery + NXWg's order-independent registration helper.
import {i1Server} from '../integration/server.js';
import {createJobHost} from '../../../../../js/shared/v2/jobs/host.js';
import {createPhotoServiceProvider} from '../service_photo.js';
import {registerServiceProvider,registerServiceWorkRoutes} from '../service_work.js';

export const SERVICE_KIND = 'photo';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const jobs=await i1Server(app).jobs(),host=createJobHost({tables:jobs.tables,plugins:jobs.plugins});
 const provider=createPhotoServiceProvider({app,tables:jobs.tables,host,offerContext:jobs.policies.chup_anh.offerContext});
 registerServiceProvider(app,SERVICE_KIND,provider);
 registerServiceWorkRoutes(app,provider.work);
}
