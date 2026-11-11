import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {runProbe,evaluateReachability} from '../../../../tools/qa/nxj_origin_viewports.mjs';

test('NXJc native origin Start remains reachable with the production stylesheet cascade', {
  skip:!process.env.CHROME_PATH||!process.env.PW_PATH?'native Chromium environment required':false,
  timeout:1800000,
},async()=>{
  const base=process.env.NXJC_BASE??execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:30000}).trim();
  const out=process.env.NXJC_OUT??fs.mkdtempSync(path.join(os.tmpdir(),'nxjc-rendered-'));
  const result=await runProbe({phase:'after',base,out});
  const row=result.rows.find(r=>r.id==='real-vi-640x360');
  assert.ok(row,'real production page measurement must exist');
  const observed=evaluateReachability(row);
  assert.equal(observed.checks.startInViewport,true,JSON.stringify(row.start));
  assert.equal(observed.checks.startHit,true,JSON.stringify(row.start?.hits));
  assert.equal(result.pass,true,JSON.stringify({fatal:result.fatal,unmet:result.unmet}));
});
