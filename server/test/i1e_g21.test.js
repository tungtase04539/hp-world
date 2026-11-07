import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {startI1Internal} from '../scripts/i1_internal.mjs';

for(const fixture of ['fresh','legacy'])test(`I1e G21 ${fixture}: exact dry plan, apply, zero repeat and actual discovered boot`,async t=>{
  const run=await startI1Internal({v2:1,fixture});t.after(()=>run.close());
  const r=await run.fixture();
  if(process.env.I1E_EVIDENCE){
    const out=path.resolve(process.env.I1E_EVIDENCE);assert.ok(out.startsWith('/work/evidence/'));
    fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'g21-'+fixture+'.json'),JSON.stringify({boot:run.info,...r},null,2));
  }
  assert.deepEqual(r.before,r.afterDry);
  assert.deepEqual(r.plan.steps,['jobs_xp','homes','quan_cart','so_legacy','talent_free_respec','origin']);
  assert.equal(r.plan.dataRows,fixture==='fresh'?0:87);
  if(fixture==='legacy'){
    assert.deepEqual(r.plan.counts.jobs_xp.rows,{'public.v2_job_xp':9});
    assert.deepEqual(r.plan.counts.homes.rows,{'game.v2_home_owned':1,'game.v2_home_layout':1,'game.v2_home_active':1});
    // Four eligible carts, including the banned account; the tombstone is
    // excluded and the already-full account is retained by the producer.
    assert.deepEqual(r.plan.counts.quan_cart.rows,{'public.v2_shop4_accounts':4,'public.v2_shop4_lots':4,'public.v2_shop4_holders':4});
    assert.deepEqual(r.plan.counts.so_legacy.rows,{'public.v2_so_entry':63});
    assert.deepEqual([...new Set(r.plan.followUps.map(row=>row.reason))],['no_target:ingredients']);
    assert.equal(r.applied.receiptsWritten,8);
  }
  assert.deepEqual(r.applied.counts,r.plan.counts);assert.equal(r.applied.dataRows,r.plan.dataRows);
  for(const report of [r.plan,r.applied,r.second,r.repeated]){
    assert.deepEqual(report.verify.changed,[]);assert.deepEqual(report.verify.hashSkipped,[]);
    assert.notEqual(report.status,'failed');
  }
  assert.equal(r.second.dataRows,0);assert.equal(r.repeated.dataRows,0);assert.equal(r.repeated.receiptsWritten,0);
  assert.equal(run.info.linked,true);assert.deepEqual(run.info.migrations.applied,[]);
  assert.ok(run.info.features.every(row=>row.missing.length===0));
  assert.deepEqual(r.before['public.wallet_ledger'],r.after['public.wallet_ledger']);
  assert.deepEqual(r.before['public.job_levels'],r.after['public.job_levels']);
  assert.deepEqual(r.before['public.v2_so_reward'],r.after['public.v2_so_reward']);
});
