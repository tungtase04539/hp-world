import test from 'node:test';
import assert from 'node:assert/strict';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {createServices} from '../src/app.js';

test('I1b one composition accounts for every eligible ordinary plugin and keeps mixed jobs out',async()=>{
 const app={...createServices(),nowMs:()=>Date.UTC(2026,10,7),config:{},onStop(){}};
 const c=await createI1JobComposition(app);
 assert.deepEqual(c.plugins.map(p=>p.id).sort(),c.tables.jobs.rows.filter(r=>!r.seaGated).map(r=>r.id).sort());
 assert.equal(c.plugins.length,20);assert.ok(!c.plugins.some(p=>['ca_tau','tour_photo'].includes(p.id)));
 assert.equal(new Set(c.plugins.map(p=>p.id)).size,20);assert.equal(Object.keys(c.policies).length,20);
});
