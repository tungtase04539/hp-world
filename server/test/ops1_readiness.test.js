import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../ops/prod/lib.mjs';
import { audit } from '../ops/prod/readiness.mjs';
const fixture = name => fileURLToPath(new URL(`./fixtures/ops1/${name}/config.json`, import.meta.url));
test('OPS1 readiness reproduces all six host gaps with exact reasons', async () => {
 const report = await audit(loadConfig(fixture('host-2026-11-04'), { fixture: true }), { now: Date.parse('2026-11-04T12:00:00Z') });
 assert.deepEqual(Object.keys(report), ['offsiteBackup','schedule','restoreDrill','watchdog','rollbackImage','authSnapshot']);
 assert.deepEqual(report,JSON.parse(fs.readFileSync(new URL('./fixtures/ops1/host-2026-11-04/expected.json',import.meta.url))));
});
test('OPS1 readiness after host checklist has six ready areas', async () => {
 const report = await audit(loadConfig(fixture('after-host-checklist'), { fixture: true }), { now: Date.parse('2026-11-04T12:00:00Z') });
 for (const [area, row] of Object.entries(report)) assert.equal(row.status, 'ready', area + ': ' + row.reasons.join('; '));
});
test('OPS1 readiness marks stale after thresholds and when ciphertext goes missing',async()=>{
 const c=loadConfig(fixture('after-host-checklist'),{fixture:true});const r=await audit(c,{now:Date.parse('2026-11-14T12:00:00Z')});for(const name of ['offsiteBackup','restoreDrill','watchdog','rollbackImage','authSnapshot'])assert.equal(r[name].status,'stale',name);assert.equal(r.schedule.status,'ready');
 const changed={...c,targets:c.targets.map(t=>({...t,path:t.path+'/missing'}))};const missing=await audit(changed,{now:Date.parse('2026-11-04T12:00:00Z')});assert.equal(missing.offsiteBackup.status,'stale');assert.equal(missing.rollbackImage.status,'stale');
});
