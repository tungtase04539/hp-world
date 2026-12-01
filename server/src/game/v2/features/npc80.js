// v2 feature npc80 — owner G12c. Loaded only by server/src/game/v2/registry.js when v2 is enabled.
import {register as registerNpc} from '../../../api/npc.js';
export async function register(app,ctx){
 await registerNpc(app,{enabled:true,bus:ctx.bus});
}
