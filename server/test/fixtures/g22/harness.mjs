import { createDb } from '../../../src/db/db.js';
import { migrate } from '../../../src/db/migrate.js';
import { createBus, createServices } from '../../../src/app.js';
import { createMetrics } from '../../../src/metrics.js';
import { nullLogger } from '../../../src/log.js';
import { register } from '../../../src/game/anticheat.js';
export async function fixture(t) {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
  const services=createServices(),hooks=[],timers=new Map(),bus=createBus(nullLogger);
  const app={db,...services,bus,log:nullLogger,metrics:createMetrics({processMetrics:false}),config:{env:'test',anticheat:{enabled:true}},timers:{every(ms,name,fn){timers.set(name,{ms,fn});return()=>timers.delete(name);}},onStop:fn=>hooks.push(fn)};
  register(app);const real=services.get('anticheat'),ended=[];
  const collector={...real,async endSession(session,at){ended.push(session);return real.endSession(session,at);}};
  t.after(async()=>{for(const fn of hooks.reverse())await fn();await db.close();});
  return {db,app,real,collector,ended,timers};
}
