// Owner: G3g; wired by I1b. Mixed ship controller stays outside ordinary plugins.
import {register as producer} from '../../jobs4/port.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app),jobs=await i1.jobs();
 await producer(app,{enabled:true,bus:ctx.bus,...jobs.mixed});
 app.onStop(app.timers.every(1000,'i1_port_finalize',()=>app.get('portShips').finalizeDue()));
 await i1.ready('port');
}
