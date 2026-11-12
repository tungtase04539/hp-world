import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import { ALERT_CATALOG } from '../src/alert-catalog.js';
test('OPS1 catalog preserves every base entry byte-for-value and adds five Vietnamese kinds',()=>{
 const base=JSON.parse(fs.readFileSync(new URL('./fixtures/ops1/base-catalog.json',import.meta.url)));
 for(const [kind,value]of Object.entries(base))assert.deepEqual(ALERT_CATALOG[kind],value);
 const added=['docker_down','restore_drill','restore_drill_ok','watchdog_stale','rollback_missing','v2_plausibility','v2_service_abuse','v2_vote_abuse','v2_group_abuse','db_pool_saturated'];assert.deepEqual(Object.keys(ALERT_CATALOG).filter(k=>!Object.hasOwn(base,k)).sort(),added.sort());for(const k of added)assert.equal(ALERT_CATALOG[k].length,3);
});
