// Owner: KF1c. G0c discovers this inert adapter only when v2 is enabled.
import {register as registerRareItems} from '../../../api/rare_items.js';
export const register = (app, ctx) => registerRareItems(app, ctx);
