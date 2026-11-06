// v2 feature shop4 — owner G8. Loaded only by server/src/game/v2/registry.js when v2 is enabled.
import {register as api} from '../../../api/shop4.js';
import {createShop4Queue} from '../../shop4_queue.js';
import {createShop4Reclaim} from '../../shop4_reclaim.js';
export async function register(app,ctx){
 await api(app,{enabled:true});
 const shop=app.get('shop4'),queue=createShop4Queue({shop}),reclaim=createShop4Reclaim({shop});
 app.provide('shop4Queue',queue);app.provide('shop4Reclaim',reclaim);
 let running=false;
 const run=async()=>{if(running)return;running=true;try{await shop.tick();await reclaim.run();await queue.run();}catch(error){app.log?.warn('shop4 sweep failed',{code:error.code??'internal'});}finally{running=false;}};
 app.onStop(app.timers.every(60000,'shop4_reclaim_queue',run));
}
