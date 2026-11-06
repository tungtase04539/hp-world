// v2 feature jobs4 — owner G2. Loaded only by server/src/game/v2/registry.js when v2 is enabled.
import { register as registerJobs4 } from '../../../api/jobs4.js';
export async function register(app, ctx) { await registerJobs4(app, { enabled: true, bus: ctx.bus }); }
