// Owner: G17b; wired by I1b. Sources resolve only inside the caller's transaction.
import {register as api} from '../../../api/cups.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app);
 await api(app,{enabled:true,bus:ctx.bus,sources:i1.collection.sources});
 await i1.ready('cups');
}
