// v2 feature rep — owner G17aFU. Loaded only by the enabled v2 registry.
import {register as api} from '../../../api/rep.js';
export async function register(app,ctx){
 await api(app,{enabled:true,bus:ctx?.bus});
}
