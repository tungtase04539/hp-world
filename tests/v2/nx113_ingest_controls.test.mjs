import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {captureRows,serialize} from './fixtures/nx113/generate.mjs';
import {buildB1Report} from '../../tools/v2/b1_report.mjs';
import {mkdtempSync,symlinkSync,rmSync} from 'node:fs';
const canSymlink=(()=>{const d=mkdtempSync(path.join(os.tmpdir(),'nx113-sl-'));try{symlinkSync(d,path.join(d,'l'));return true;}catch{return false;}finally{rmSync(d,{recursive:true,force:true});}})();

const root=fileURLToPath(new URL('../../',import.meta.url));
const scratch=await fs.mkdtemp(path.join(process.env.NX113_EVIDENCE_DIR??os.tmpdir(),'nx113-controls-'));
if(!process.env.NX113_EVIDENCE_DIR)test.after(()=>fs.rm(scratch,{recursive:true,force:true}));
let serial=0;
const cell=(r,id)=>{const row=r.observed.rows.find(row=>row.id===id);assert.ok(row,id);return row;};
const output=()=>path.join(scratch,'out-'+serial++);
async function input(bytes) {const file=path.join(scratch,'input-'+serial++ +'.jsonl');await fs.writeFile(file,bytes);return file;}
function reseal(rows) {
  rows.forEach((row,i)=>{row.sequence=i;});
  if(rows.at(-1).kind==='stop') {
    rows.at(-1).detail.lines=rows.length-1;
    rows.at(-1).detail.bytes=Buffer.byteLength(serialize(rows.slice(0,-1)));
  }
  return rows;
}
async function build(rows,options={}) {
  const file=await input(typeof rows==='string'?rows:serialize(rows));
  return buildB1Report({inputs:[file],outDir:output(),seed:113,...options});
}

test('exactly 32768 encoded bytes parse, 32769 fails before schema; raw line counters reconcile',async()=>{
  const rows=captureRows(),lines=serialize(rows).trimEnd().split('\n');
  const pad=32768-Buffer.byteLength(lines[0]);assert.ok(pad>0);
  lines[0]+=' '.repeat(pad);
  rows.at(-1).detail.bytes=Buffer.byteLength(lines.slice(0,-1).join('\n')+'\n');
  lines[lines.length-1]=JSON.stringify(rows.at(-1));
  const report=await build(lines.join('\n')+'\n');assert.equal(report.cliExitCode,0);
  lines[0]+=' ';
  await assert.rejects(build(lines.join('\n')+'\n'),error=>error.b1Code==='b1_line_bytes'&&error.line===1);
});

test('oversize multibyte input smaller than 32768 characters is rejected as bytes',async()=>{
  const rows=captureRows(),prefix=JSON.stringify(rows[0])+'\n';
  const body=JSON.stringify({secret:'private_payload_113',value:'ầ'.repeat(11000)});
  assert.ok(body.length<32768);assert.ok(Buffer.byteLength(body)>32768);
  await assert.rejects(build(prefix+body+'\n'),error=>error.b1Code==='b1_line_bytes'&&error.line===2&&!error.message.includes('ầ'));
});

test('malformed unfinished JSON and blank lines are invalid with precise line numbers',async()=>{
  const prefix=JSON.stringify(captureRows()[0])+'\n';
  for(const bytes of [prefix+'{"kind":',prefix+'\n'])
    await assert.rejects(build(bytes),error=>error.line===2&&['b1_truncated','b1_schema'].includes(error.b1Code));
});

test('an exact receipt repeated with a fresh sequence inside an original capture is rejected',async()=>{
  const rows=captureRows();rows.splice(2,0,structuredClone(rows[1]));
  await assert.rejects(build(reseal(rows)),/duplicate_receipt/);
});

test('different complete captures with one runId cannot be spliced even when receipts match',async()=>{
  const a=captureRows(),b=captureRows();b[0].detail.seconds++;
  const inputs=[await input(serialize(a)),await input(serialize(reseal(b)))];
  await assert.rejects(buildB1Report({inputs,outDir:output(),seed:113}),/capture_conflict/);
});

test('source projection metadata is rehashed and cannot contradict the captured source identity',async()=>{
  for(const mutate of [hashes=>{hashes.serverSrc='f'.repeat(64);},hashes=>{delete hashes.bootstrap;}]) {
    const rows=captureRows();mutate(rows[0].detail.hashes);
    await assert.rejects(build(reseal(rows)),/source_projection/);
  }
});

test('legacy or unlabelled capture metadata cannot pass the required B1 scope',async()=>{
  for(const mutate of [detail=>{detail.v2=0;},detail=>{delete detail.hashes;},detail=>{delete detail.scenarioSeed;}]) {
    const rows=captureRows();mutate(rows[0].detail);
    const r=await build(reseal(rows));assert.equal(r.cliExitCode,2);assert.equal(cell(r,'run_metadata').status,'UNMEASURED');
  }
});

test('an incomplete repeated file never inherits a previous complete stop or reconciliation',async()=>{
  const a=captureRows(),inputs=[await input(serialize(a)),await input(serialize(a.slice(0,-1)))];
  await assert.rejects(buildB1Report({inputs,outDir:output(),seed:113}),/missing_stop/);
});

test('the same actor token in fresh runs still names independent run-local actors',async()=>{
  const a=captureRows(),b=captureRows({runId:'nx113_new_hmac_run'});
  const idsA=[...new Set(a.filter(r=>r.actor).map(r=>r.actor))],idsB=[...new Set(b.filter(r=>r.actor).map(r=>r.actor))];
  b.forEach(row=>{if(row.actor)row.actor=idsA[idsB.indexOf(row.actor)];});
  const r=await buildB1Report({inputs:[await input(serialize(a)),await input(serialize(b))],outDir:output(),seed:113});
  assert.equal(r.observed.actors.length,8);assert.equal(r.observed.runs.length,2);
  assert.equal(new Set(r.observed.actors.map(a=>a.actor)).size,4);
  assert.equal(r.observed.totals.activeGross,800000);
});

test('four-profile coverage cannot be assembled by joining unrelated incomplete runs',async()=>{
  const a=captureRows({profiles:['it','vua']}),b=captureRows({profiles:['cham','u18'],runId:'nx113_partial_second'});
  const r=await buildB1Report({inputs:[await input(serialize(a)),await input(serialize(b))],outDir:output(),seed:113});
  assert.equal(cell(r,'profile_coverage').status,'UNMEASURED');assert.equal(r.cliExitCode,2);
});

test('a breached run cannot be hidden in an aggregate with a low-passive run',async()=>{
  const a=captureRows({passive:32000}),b=captureRows({runId:'nx113_low_passive',passive:0});
  const r=await buildB1Report({inputs:[await input(serialize(a)),await input(serialize(b))],outDir:output(),seed:113});
  assert.equal(cell(r,'passive_cham').measured.ratio,0.16);
  assert.equal(cell(r,'passive_cham').status,'FAIL');assert.equal(r.cliExitCode,1);
});

test('unallocated combined daily costs remain UNMEASURED without inventing a living split',async()=>{
  const r=await build(captureRows({livingSource:'v2_daily_cost'}));
  assert.equal(r.cliExitCode,2);assert.equal(cell(r,'source_classification').status,'UNMEASURED');
  for(const p of ['it','vua','cham','u18'])assert.equal(cell(r,'living_'+p).status,'UNMEASURED');
  assert.equal(r.observed.totals.livingDebits,0);
});

test('zero-applied known passive is measured; requested amounts never count as income',async()=>{
  const r=await build(captureRows({passive:0}));
  assert.equal(cell(r,'passive_cham').status,'PASS');assert.equal(cell(r,'passive_cham').measured.passiveApplied,0);
  assert.equal(r.observed.totals.passiveApplied,30000);
});

test('no Cham passive receipt remains UNMEASURED even with a positive till transfer',async()=>{
  const rows=captureRows(),a=rows.find(r=>r.cohort==='cham').actor;
  const filtered=rows.filter(r=>!(r.actor===a&&r.kind==='passive'&&r.source==='shop4_passive'));
  const rec=filtered.find(r=>r.actor===a&&r.kind==='reconciliation');rec.detail.passiveRows--;rec.detail.passiveCredits-=30000;
  filtered.at(-1).detail.passiveRows--;filtered.at(-1).detail.passiveCredits-=30000;
  const r=await build(reseal(filtered));
  assert.equal(cell(r,'passive_cham').status,'UNMEASURED');assert.equal(r.cliExitCode,2);
});

test('negative opening balances are measured FAIL rather than accepted by later positive balances',async()=>{
  const r=await build(captureRows({opening:-1}));
  assert.equal(cell(r,'nonnegative_wallets').status,'FAIL');assert.equal(cell(r,'nonnegative_wallets').measured,-1);
  assert.equal(r.cliExitCode,1);assert.equal(r.empirical.status,'FAIL');
});

test('all reconciliation counters and balances are recomputed, never trusted boolean-only',async()=>{
  for(const field of ['walletRows','walletNet','walletGross','walletCost','passiveRows','passiveCredits','openingBalance','walletBalance','ok']) {
    const rows=captureRows(),rec=rows.find(r=>r.kind==='reconciliation');
    if(field==='ok')rec.detail.ok=false;else rec.detail[field]++;
    await assert.rejects(build(reseal(rows)),/reconciliation/);
  }
});

test('every final aggregate and the original byte count are independently checked',async()=>{
  for(const field of ['walletRows','walletNet','walletGross','walletCost','passiveRows','passiveCredits','lines','bytes']) {
    const rows=captureRows();rows.at(-1).detail[field]++;
    await assert.rejects(build(rows),/stop_totals/);
  }
});

test('tick-report captures require actual samples and count equality',async()=>{
  const rows=captureRows({tickReport:true});rows.find(r=>r.kind==='tick').detail.tick.count++;
  await assert.rejects(build(reseal(rows)),/tick_samples/);
  const noTick=captureRows({tickReport:true}).filter(r=>r.kind!=='tick');
  await assert.rejects(build(reseal(noTick)),/tick_samples/);
});

test('data after stop, duplicate reconciliation and changing cohort are invalid',async()=>{
  const trailing=captureRows();trailing.push({...trailing[1],sequence:trailing.length});
  await assert.rejects(build(trailing),/terminal_stop/);
  const duplicate=captureRows(),i=duplicate.findIndex(r=>r.kind==='reconciliation');duplicate.splice(i+1,0,structuredClone(duplicate[i]));
  await assert.rejects(build(reseal(duplicate)),/reconciliation_order/);
  const changed=captureRows();changed[2].cohort='unknown';
  await assert.rejects(build(reseal(changed)),/actor_identity/);
});

test('missing actor age declaration cannot become observed U18 policy coverage',async()=>{
  const rows=captureRows();for(const row of rows)if(row.actor)row.u18=null;
  const r=await build(reseal(rows));assert.equal(r.cliExitCode,2);
  assert.equal(cell(r,'profile_coverage').status,'UNMEASURED');assert.equal(cell(r,'observed_u18_policy').status,'UNMEASURED');
});

test('invalid passive cap and bucket metadata produces a classification gap',async()=>{
  for(const change of [row=>{row.capApplied.applied++;},row=>{row.bucket='fleet';}]) {
    const rows=captureRows();change(rows.find(r=>r.kind==='passive'&&r.source==='shop4_passive'));
    const r=await build(reseal(rows));assert.equal(cell(r,'source_classification').status,'UNMEASURED');assert.equal(r.cliExitCode,2);
  }
});

test('input directories, absent files, dangling output links and report/input collisions are refused', {skip: canSymlink?false:'symlink not permitted on this host'},async()=>{
  await assert.rejects(buildB1Report({inputs:[scratch],outDir:output()}),/unsafe_path/);
  await assert.rejects(buildB1Report({inputs:[path.join(scratch,'absent')],outDir:output()}),/input_read/);
  const out=output();await fs.mkdir(out);await fs.symlink(path.join(scratch,'absent'),path.join(out,'b1_report.md'));
  await assert.rejects(buildB1Report({inputs:[await input(serialize(captureRows()))],outDir:out}),/output_exists/);
  const collision=output();await fs.mkdir(collision);const capture=path.join(collision,'b1_report.json');await fs.writeFile(capture,serialize(captureRows()));
  await assert.rejects(buildB1Report({inputs:[capture],outDir:collision}),/unsafe_path/);
});

test('CLI missing required coverage returns nonzero and emits an UNMEASURED report',async()=>{
  const file=await input(serialize(captureRows({profiles:['constructive']}))),out=output();
  const result=spawnSync(process.execPath,[path.join(root,'tools/v2/b1_report.mjs'),'--input',file,'--out-dir',out,'--seed','113'],
    {cwd:root,encoding:'utf8',timeout:90000,maxBuffer:1000000});
  assert.ifError(result.error);assert.equal(result.status,2,result.stderr);
  const r=JSON.parse(await fs.readFile(path.join(out,'b1_report.json'),'utf8'));
  assert.equal(r.inputScope.status,'UNMEASURED');assert.equal(r.empirical.go,false);assert.equal(r.simulation.status,'PASS');
});
