import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
for (const tier of ['1','3']) for (const scenario of ['center','entry','data','stream','retry','dedup','timeout','crash','cache','boot']) {
  test(`LD preload/stream/retry: ${scenario}, tier ${tier}`, () => {
    const r = spawnSync(process.execPath,['--import','./tests/net/register.mjs','tests/ld_load_case.mjs',scenario],{env:{...process.env,HP_TIER:tier},encoding:'utf8',timeout:20000});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    assert.match(r.stdout,/LD_CASE_OK/);
  });
}
test('readiness stays with the original boot chain; partial cache cannot hide the catalog notice', () => {
  const boot = fs.readFileSync(new URL('../js/boot.js',import.meta.url),'utf8');
  const body = boot.slice(boot.indexOf("window.addEventListener('hp3d:asset-progress'"));
  assert.doesNotMatch(body,/ready\s*=\s*true|finish\(\)|onStart\(\)/);
  const first = fs.readFileSync(new URL('../js/ui/firstload.js',import.meta.url),'utf8');
  assert.doesNotMatch(first,/readProfile\(\)|await hasCachedGlb/);
  assert.match(first,/firstLoadText\(quality, false,/);
});
