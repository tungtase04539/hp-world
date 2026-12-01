// Owner: NX95. Online G11 guide work, independent of paid G6g tour_photo.
import fs from 'node:fs';
import {i1Server} from '../integration/server.js';
import {createJobHost} from '../../../../../js/shared/v2/jobs/host.js';
import {createServiceWork,registerServiceWorkRoutes,registerServiceProvider} from '../service_work.js';
import {createTourServiceProvider} from '../service_tour_g11.js';

export const SERVICE_KIND = 'tour';

// Authored Sổ prose is immutable content, loaded only when preparing work.
// Unlocks still come exclusively from the trusted, q-taking G6 serviceCtx.
let prose;
function tourProse(){
 if(!prose){
  const rows=new Map();
  for(const [page,file]of [['cong_trinh','cong_trinh'],['stories','chuyen_cu'],['am_thuc','am_thuc']]){
   const data=JSON.parse(fs.readFileSync(new URL('../../../../../content/v2/so/'+file+'.json',import.meta.url),'utf8'));
   for(const row of data.entries)rows.set('so.'+page+'.'+row.id,row);
  }
  prose=Object.freeze({get:id=>rows.get(id)});
 }
 return prose;
}
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const jobs=await i1Server(app).jobs(),host=createJobHost({tables:jobs.tables,plugins:jobs.plugins});
 const work=createServiceWork({app,kind:SERVICE_KIND,jobId:'huong_dan',reservedJobId:'svc_tour',host,tables:jobs.tables,
  makeInnerTask:({seed,rank,ctx:trusted})=>host.makeOffer({jobId:'huong_dan',seed,rank,
   ctx:{...trusted,role:'huong_dan',prose:trusted.prose??tourProse()}})});
 const provider=createTourServiceProvider({app,work,tables:jobs.tables});
 registerServiceProvider(app,SERVICE_KIND,provider);
 registerServiceWorkRoutes(app,work);
 const cancel=app.timers.every(1000,'svc_tour_observe',provider.observe);
 app.onStop(async()=>{cancel();await provider.dispose();});
}
