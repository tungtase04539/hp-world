import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=new URL('../',import.meta.url),script=new URL('./fixtures/gfx_xb2c/citygen_snapshot.mjs',import.meta.url);
test('citygen data is identical with geometry skipping on/off on 128 seeded real RB records',{skip:'Live geometry hook reverted; passing pre-rollback evidence is tests_verified_core.txt'},()=>{
 const run=skip=>JSON.parse(execFileSync(process.execPath,['--import','./tests/net/register.mjs',script.pathname],{cwd:root,env:{...process.env,XB2C_SKIP:String(skip)},encoding:'utf8',timeout:45000,maxBuffer:1048576}));
 const off=run(0),on=run(1);assert.ok(on.geometry<off.geometry,'kitted geometry was suppressed');assert.ok(on.selected.length>0);
 for(const key of ['data','grid','samples','frontEdges','stats'])assert.deepEqual(on[key],off[key],key);
});
