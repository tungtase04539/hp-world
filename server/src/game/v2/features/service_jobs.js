// Owner: G6f; wired by I1b. G6 owns its sole catch subscriber and shutdown drain.
import {register as producer} from '../../jobs4/service.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app),collection=i1.collection;
 await producer(app,{enabled:true,bus:ctx.bus,onCatches:collection.onCatches,soProvider:collection.soProvider});
 await i1.ready('service_jobs');
}
