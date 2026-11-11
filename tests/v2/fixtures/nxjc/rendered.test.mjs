import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {runProbe,evaluateReachability} from '../../../../tools/qa/nxj_origin_viewports.mjs';

let probe;
function renderedProbe() {
  if(!probe){
    const base=process.env.NXJC_BASE??execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:30000}).trim();
    const out=process.env.NXJC_OUT??fs.mkdtempSync(path.join(os.tmpdir(),'nxjc-rendered-'));
    probe=runProbe({phase:'after',base,out});
  }
  return probe;
}

test('NXJc native origin Start remains reachable with the production stylesheet cascade', {
  skip:!process.env.CHROME_PATH||!process.env.PW_PATH?'native Chromium environment required':false,
  timeout:1800000,
},async()=>{
  const result=await renderedProbe();
  const row=result.rows.find(r=>r.id==='real-vi-640x360');
  assert.ok(row,'real production page measurement must exist');
  const observed=evaluateReachability(row);
  assert.equal(observed.checks.startInViewport,true,JSON.stringify(row.start));
  assert.equal(observed.checks.startHit,true,JSON.stringify(row.start?.hits));
  assert.equal(result.pass,true,JSON.stringify({fatal:result.fatal,unmet:result.unmet}));
});

test('NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions', {
  skip:!process.env.CHROME_PATH||!process.env.PW_PATH?'native Chromium environment required':false,
  timeout:1800000,
},async()=>{
  const result=await renderedProbe();
  for(const lang of ['vi','en'])for(const state of ['pending','legacy-pending']){
    const id=`harness-${lang}-${state}`,row=result.stateRows.find(r=>r.id===id);
    assert.ok(row,`required saving row: ${id}`);
    assert.deepEqual(row.savingFocus?.map(f=>f.label),['disabled','portrait','landscape'],id);
    assert.ok(row.savingFocus.every(f=>f.inside&&!f.disabled),`${id}: ${JSON.stringify(row.savingFocus)}`);
    assert.equal(row.state.calls.length,1,`${id}: one choose while saving`);
    assert.equal(row.start.disabled,true,id);
    if(state==='legacy-pending'){
      assert.equal(row.accept.disabled,true,id);
      assert.equal(row.review.disabled,true,id);
    }
    assert.match(row.notice.text,/Saving|Đang lưu/,id);
    assert.equal(row.tabs.rows.length,20,id);
    assert.ok(row.tabs.rows.some(r=>r.key==='Tab')&&row.tabs.rows.some(r=>r.key==='Shift+Tab'),id);
    assert.equal(row.tabs.pass,true,`${id}: ${JSON.stringify(row.tabs.rows)}`);
  }
  for(const lang of ['vi','en']){
    const retry=result.focusRetries?.find(r=>r.language===lang);
    assert.ok(retry,`required fresh retry focus: ${lang}`);
    assert.equal(retry.active,'start',lang);
    assert.equal(retry.disabled,false,lang);
    assert.match(retry.notice.text,/try again|thử lại/,lang);
  }
});
