// Owner: G17a; wired by I1b. G17 reads G2 rows; G16 owns collection percentages.
import {register as api} from '../../../api/rep.js';
import {i1Server} from '../integration/server.js';
export async function register(app,ctx){
 if(ctx?.enabled===false)return;
 const i1=i1Server(app);
 await api(app,{enabled:true,bus:ctx.bus,deferRefresh:true,sources:{collector:q=>app.get('so').collector(q)}});
 i1.link('rep_initial',()=>app.get('rep').refresh());
 await i1.ready('rep');
}
