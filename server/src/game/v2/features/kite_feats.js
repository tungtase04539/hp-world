// Owner: KF1b. Import inert; G0c owns discovery, enable decision and bus lifetime.
import {register as registerKiteFeats} from '../../../api/kite_feats.js';
export function register(app,ctx){if(ctx.enabled===true)return registerKiteFeats(app,ctx);}
