// Owner: G6g; wired by I1b. Preserve the producer's mixed tour controller.
import {register as producer} from '../../jobs4/service_tour.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app),jobs=await i1.jobs();
 await producer(app,{enabled:true,bus:ctx.bus,...jobs.mixed,serviceCtx:(q,id)=>app.get('jobs4Service').serviceCtx(q,id)});
 app.onStop(app.timers.every(1000,'i1_tour_finalize',()=>app.get('tourPhoto').finalizeDue()));
 await i1.ready('service_tour');
}
