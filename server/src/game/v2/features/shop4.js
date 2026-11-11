// Owner: G8c; wired by I1a. Loaded by the enabled G0c registry.
import {i1Server} from '../integration/server.js';
import {register as api} from '../../../api/shop4.js';
import {createShop4Queue} from '../../shop4_queue.js';
import {createShop4Reclaim} from '../../shop4_reclaim.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app);
 // Normal discovery publishes the live catalog first. Existing explicit lists
 // may intentionally register only G8 (or another order); retain that API.
 await api(app,{enabled:true,bus:ctx.bus,...(app.has('shop4WorldTables')?{tables:app.get('shop4WorldTables')}:{}),passive:i1.ports.passive,capSources:i1.ports.capSources});
 const shop=app.get('shop4'),queue=createShop4Queue({shop}),reclaim=createShop4Reclaim({shop});
 app.provide('shop4Queue',queue);app.provide('shop4Reclaim',reclaim);
 let running=false;
 const run=async()=>{if(running)return;running=true;try{await shop.tick();await reclaim.run();await queue.run();}catch(error){app.log?.warn('shop4 sweep failed',{code:error.code??'internal'});}finally{running=false;}};
 app.onStop(app.timers.every(60000,'shop4_reclaim_queue',run));
 await i1.ready('shop4');
}
