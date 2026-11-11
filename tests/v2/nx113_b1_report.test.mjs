import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {captureRows, serialize, writeCapture} from './fixtures/nx113/generate.mjs';
import {parseV2BotLine} from '../../server/bots/v2_scenarios.mjs';
import {mkdtempSync,symlinkSync,rmSync} from 'node:fs';
const canSymlink=(()=>{const d=mkdtempSync(path.join(os.tmpdir(),'nx113-sl-'));try{symlinkSync(d,path.join(d,'l'));return true;}catch{return false;}finally{rmSync(d,{recursive:true,force:true});}})();

const root = fileURLToPath(new URL('../../',import.meta.url));
const tool = path.join(root,'tools/v2/b1_report.mjs');
const evidence = process.env.NX113_EVIDENCE_DIR;
const scratch = await fs.mkdtemp(path.join(evidence ?? os.tmpdir(),'nx113-'));
if(!evidence) test.after(() => fs.rm(scratch,{recursive:true,force:true}));
const reportModule = () => import(pathToFileURL(tool).href);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const cell = (report,id) => {
  const result = report.observed.rows.find(row => row.id === id);
  assert.ok(result,'missing observed cell: '+id); return result;
};
let counter = 0;
async function fixture(options = {},mutate) {
  return writeCapture(path.join(scratch,'input-'+counter++ +'.jsonl'),options,mutate);
}
function cli(inputs,outDir,extra = []) {
  const args = [tool,...inputs.flatMap(input => ['--input',input]),'--out-dir',outDir,'--seed','113',...extra];
  const result = spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:90000,maxBuffer:1000000});
  assert.ifError(result.error);
  assert.equal(result.signal,null,'CLI deadline or signal');
  return result;
}
async function run(options = {},mutate) {
  const input = await fixture(options,mutate), out = path.join(scratch,'report-'+counter++);
  const result = cli([input.file],out);
  await fs.writeFile(out+'.stdout',result.stdout);
  await fs.writeFile(out+'.stderr',result.stderr);
  await fs.writeFile(out+'.exit',String(result.status)+'\n');
  return {input,out,result,read:() => fs.readFile(path.join(out,'b1_report.json'),'utf8').then(JSON.parse)};
}

// FIRST regression: the real CLI must distinguish passive/ACTIVE from passive/total.
test('32 percent synthetic passive/ACTIVE Cham is FAIL through the real CLI', async () => {
  const r = await run({passive:32000});
  assert.doesNotMatch(r.result.stderr,/MODULE_NOT_FOUND/,r.result.stderr);
  assert.equal(r.result.status,1,r.result.stderr);
  const report = await r.read();
  assert.equal(cell(report,'passive_cham').status,'FAIL');
  assert.deepEqual(cell(report,'passive_cham').measured,{passiveApplied:32000,activeGross:100000,ratio:0.32});
  assert.equal(report.toolValidation.status,'PASS');
  assert.equal(report.inputScope.status,'FAIL');
  assert.equal(report.empirical.status,'FAIL');
});

test('balanced validated capture passes all required scope cells and remains synthetic', async () => {
  const r = await run({extras:true,tickReport:true});
  assert.equal(r.result.status,0,r.result.stderr);
  const report = await r.read();
  assert.ok(report.observed.rows.filter(row => row.required).length >= 7);
  for(const row of report.observed.rows.filter(row => row.required))assert.equal(row.status,'PASS',row.id);
  assert.equal(report.simulation.status,'PASS');
  assert.equal(report.inputScope.status,'PASS');
  assert.equal(report.toolValidation.status,'PASS');
  assert.equal(report.empirical.status,'UNMEASURED');
  assert.equal(report.empirical.go,false);
  assert.equal(report.empirical.balanceApproval,false);
  assert.equal(report.empirical.tuningAuthorized,false);
  assert.equal(report.observed.synthetic,true);
  assert.equal(report.observed.totals.activeGross,400000);
  assert.equal(report.observed.totals.passiveApplied,60000);
  assert.equal(report.observed.totals.livingDebits,80000);
  assert.equal(report.observed.totals.transfers,60000);
  assert.equal(report.observed.totals.refunds,120000000);
  assert.equal(report.observed.totals.seedGrants,600000);
  assert.equal(report.observed.actors.length,4);
  assert.ok(report.observed.actors.every(actor => actor.reconciliation.status === 'PASS'));
  for(const id of ['observed_milestones','observed_ownership','observed_u18_policy','observed_absorption','observed_queue'])
    assert.equal(cell(report,id).status,'UNMEASURED');
  assert.match(await fs.readFile(path.join(r.out,'b1_report.md'),'utf8'),/UNMEASURED/);
});

test('inclusive passive 30 percent and one game-dong breach use exact comparisons', async () => {
  for(const [passive,status,exit] of [[30000,'PASS',0],[30001,'FAIL',1]]) {
    const r=await run({passive});assert.equal(r.result.status,exit,r.result.stderr);
    assert.equal(cell(await r.read(),'passive_cham').status,status);
  }
});

test('living inclusive 15 and 25 percent and one-unit breaches', async () => {
  for(const [living,status,exit] of [[15000,'PASS',0],[25000,'PASS',0],[14999,'FAIL',1],[25001,'FAIL',1]]) {
    const r=await run({living});assert.equal(r.result.status,exit,r.result.stderr);
    const report=await r.read();
    for(const profile of ['it','vua','cham','u18'])assert.equal(cell(report,'living_'+profile).status,status);
  }
});

test('fixtures are deterministic, parser-valid, nonzero, chained and HMAC scoped per run', () => {
  const a=captureRows(),b=captureRows(),other=captureRows({runId:'nx113_other'});
  assert.equal(serialize(a),serialize(b));
  for(const row of a)assert.deepEqual(parseV2BotLine(JSON.stringify(row)),row);
  assert.ok(a.filter(row=>row.kind==='wallet').every(row=>row.net!==0));
  assert.notEqual(a.find(row=>row.actor).actor,other.find(row=>row.actor).actor);
});

test('import is safe and API output is byte-identical across paths for the same bytes and seed', async () => {
  const before=await fs.readdir(scratch);
  const {buildB1Report}=await reportModule(); assert.equal(typeof buildB1Report,'function');
  assert.deepEqual(await fs.readdir(scratch),before);
  const input=await fixture(),copy=path.join(scratch,'identical-copy.jsonl');await fs.copyFile(input.file,copy);
  const first=path.join(scratch,'api-first'),second=path.join(scratch,'api-second');
  const report=await buildB1Report({inputs:[input.file],outDir:first,seed:113});
  assert.equal(report.inputScope.status,'PASS');
  await buildB1Report({inputs:[copy],outDir:second,seed:113});
  for(const name of ['b1_report.json','b1_report.md'])assert.equal(hash(await fs.readFile(path.join(first,name))),hash(await fs.readFile(path.join(second,name))));
  await assert.rejects(buildB1Report({inputs:[input.file],seed:113}),/out_dir_required/);
  const safeImport=spawnSync(process.execPath,['--input-type=module','-e',`process.argv[2]='--help'; await import(${JSON.stringify(pathToFileURL(tool).href)});`],{cwd:scratch,timeout:10000,encoding:'utf8'});
  assert.equal(safeImport.status,0,safeImport.stderr);assert.equal(safeImport.stdout,'');assert.equal(safeImport.stderr,'');
});

test('complete repeated captures dedupe by run and receipt without double-counting', async () => {
  const input=await fixture(),copy=path.join(scratch,'repeat.jsonl');await fs.copyFile(input.file,copy);
  const out=path.join(scratch,'dedup');const result=cli([input.file,copy,input.file],out);
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(await fs.readFile(path.join(out,'b1_report.json'),'utf8'));
  assert.equal(report.observed.totals.activeGross,400000);assert.equal(report.observed.runs.length,1);
  assert.equal(report.inputs.length,3);assert.equal(report.observed.deduplicatedFiles,2);
  assert.ok(report.observed.deduplicatedReceipts>0);
});

test('new runs retain independent identities and never join HMAC actors', async () => {
  const a=await fixture(),b=await fixture({runId:'nx113_second',seed:114});
  const out=path.join(scratch,'two-runs'),result=cli([a.file,b.file],out);assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(await fs.readFile(path.join(out,'b1_report.json'),'utf8'));
  assert.equal(report.observed.runs.length,2);assert.equal(report.observed.actors.length,8);
  assert.equal(new Set(report.observed.actors.map(a=>a.runId+'|'+a.actor)).size,8);
  assert.deepEqual(report.observed.runs.map(r=>r.identity.seed),[113,114]);
});

test('malformed, truncated, invalid UTF-8 and oversize multibyte lines fail with path and line only', async () => {
  const valid=serialize(captureRows());
  const invalids=[['malformed',valid.split('\n')[0]+'\n{"secret":"private_payload_113"}\n','schema'],
    ['truncated',valid.slice(0,-1),'truncated'],
    ['multibyte','a'.repeat(10)+'\n'+JSON.stringify({secret:'private_payload_113',text:'ầ'.repeat(12000)})+'\n','schema'],
    ['oversize',valid.split('\n')[0]+'\n'+JSON.stringify({secret:'private_payload_113',text:'ầ'.repeat(12000)})+'\n','line_bytes'],
    ['utf8',Buffer.concat([Buffer.from(valid.split('\n')[0]+'\n'),Buffer.from([0xc3,0x28,10])]),'utf8']];
  for(const [name,bytes,code] of invalids) {
    const file=path.join(scratch,name+'.jsonl');await fs.writeFile(file,bytes);
    const out=path.join(scratch,name+'-invalid'),result=cli([file],out);
    assert.equal(result.status,2,result.stderr);assert.match(result.stderr,new RegExp(code));
    const error=JSON.parse(result.stderr);assert.equal(error.path,file);assert.ok(error.line>=1);
    assert.doesNotMatch(result.stderr,/private_payload_113|ầ|SyntaxError|stack/);
    await assert.rejects(fs.stat(path.join(out,'b1_report.json')),/ENOENT/);
  }
});

test('multibyte JSON values with invalid schema are rejected without echoing input', async () => {
  const text=serialize(captureRows()),lines=text.trimEnd().split('\n');
  // Valid JSON can still be invalid capture data; safely suppress its text.
  const row=JSON.parse(lines[1]);row.cohort='chăm';lines[1]=JSON.stringify(row);
  const file=path.join(scratch,'multibyte-schema.jsonl');await fs.writeFile(file,lines.join('\n')+'\n');
  const result=cli([file],path.join(scratch,'multibyte-schema'));assert.equal(result.status,2);
  assert.equal(JSON.parse(result.stderr).line,2);assert.doesNotMatch(result.stderr,/chăm/);
});

test('conflicting duplicate receipt across complete files fails', async () => {
  const a=await fixture(),b=await fixture({passive:32000});
  const result=cli([a.file,b.file],path.join(scratch,'conflict'));
  assert.equal(result.status,2);assert.match(result.stderr,/conflicting_duplicate/);
});

test('sequence disorder, duplicate inside capture, time rewind and mixed identity are rejected', async () => {
  const cases=[['sequence',rows=>{[rows[2],rows[3]]=[rows[3],rows[2]];return rows;}],
    ['sequence',rows=>{rows.splice(3,0,rows[2]);return rows;}],
    ['time_order',rows=>{rows[2].monotonicMs=0;return rows;}],
    ['time_order',rows=>{rows[2].timeVn=rows[0].timeVn;return rows;}],
    ['identity',rows=>{rows[2].configHash='f'.repeat(64);return rows;}],
    ['identity',rows=>{rows[2].baseHash='f'.repeat(40);return rows;}],
    ['identity',rows=>{rows[2].sourceHash='f'.repeat(64);return rows;}],
    ['identity',rows=>{rows[2].harnessHash='f'.repeat(64);return rows;}],
    ['identity',rows=>{rows[2].seed++;return rows;}],
    ['identity',rows=>{rows[2].runId='mixed';return rows;}]];
  for(const [code,mutate] of cases){const r=await run({},mutate);assert.equal(r.result.status,2,r.result.stderr);assert.match(r.result.stderr,new RegExp(code));}
});

test('empty capture, missing actor, zero actors, abort and missing terminal stop are rejected', async () => {
  const empty=path.join(scratch,'empty.jsonl');await fs.writeFile(empty,'');
  assert.equal(cli([empty],path.join(scratch,'empty-out')).status,2);
  const cases=[['actor_coverage',rows=>{rows[0].detail.actors++;return rows;}],
    ['reconciliation',rows=>rows.filter(row=>row.kind!=='reconciliation')],
    ['aborted',rows=>{rows.at(-1).detail.aborted=true;return rows;}],
    ['missing_stop',rows=>rows.slice(0,-1)],
    ['stop_health',rows=>{rows.at(-1).detail.serverErrors=1;return rows;}],
    ['stop_health',rows=>{delete rows.at(-1).detail.botErrors;return rows;}],
    ['stop_health',rows=>{rows.at(-1).detail.actorsConnected--;return rows;}]];
  for(const [code,mutate]of cases){const r=await run({},rows=>{
    const changed=mutate(rows);changed.forEach((row,i)=>{row.sequence=i;});return changed;
  });assert.equal(r.result.status,2,r.result.stderr);assert.match(r.result.stderr,new RegExp(code));}
  const r=await run({profiles:[]});assert.equal(r.result.status,2);assert.match(r.result.stderr,/actor_coverage/);
});

test('wallet continuity and independently recomputed actor and stop totals are mandatory', async () => {
  const cases=[['balance_chain',rows=>{const row=rows.find(r=>r.source==='job4_wage');row.balanceBefore++;row.balanceAfter++;}],
    ['reconciliation',rows=>{rows.find(r=>r.kind==='reconciliation').detail.walletNet++;}],
    ['reconciliation',rows=>{rows.find(r=>r.kind==='reconciliation').detail.walletRows++;}],
    ['reconciliation',rows=>{rows.find(r=>r.kind==='reconciliation').detail.passiveCredits++;}],
    ['stop_totals',rows=>{rows.at(-1).detail.walletGross++;}],
    ['stop_totals',rows=>{rows.at(-1).detail.lines++;}]];
  for(const [code,mutate]of cases){const r=await run({},rows=>{mutate(rows);return rows;});assert.equal(r.result.status,2,r.result.stderr);assert.match(r.result.stderr,new RegExp(code));}
});

test('unknown monetary sources are UNMEASURED classification gaps and cannot pass input scope', async () => {
  for(const options of [{source:'unknown_credit'},{passiveSource:'unknown_passive'}]) {
    const r=await run(options);assert.equal(r.result.status,2,r.result.stderr);
    const report=await r.read();assert.equal(cell(report,'source_classification').status,'UNMEASURED');
    assert.equal(report.empirical.go,false);assert.ok(report.observed.classificationGaps.length>0);
  }
});

test('no labour, missing Cham passive, unknown cohorts and incomplete required profiles cannot pass', async () => {
  for(const options of [{source:'start_money'},{profiles:['it','vua','u18']},{profiles:['constructive']}]) {
    const r=await run(options);assert.equal(r.result.status,2,r.result.stderr);assert.equal((await r.read()).inputScope.status,'UNMEASURED');
  }
});

test('simulation milestones and ladders preserve real runSim results and source targets', async () => {
  const r=await run();assert.equal(r.result.status,0,r.result.stderr);const report=await r.read();
  const {loadSimTables,runSim}=await import('../../tools/economy_sim_v2.mjs');const expected=runSim(loadSimTables(),{seed:113});
  assert.deepEqual(report.simulation.raw,expected);
  assert.equal(report.simulation.startMoney,150000);assert.equal(report.simulation.milestones.length,20);
  assert.ok(report.simulation.milestones.every(row=>row.status==='PASS'&&row.source.includes('runSim')));
  assert.equal(report.simulation.ladders.vua.front.totalCost,expected.results.vua.front.totalCost);
  assert.equal(report.simulation.ladders.cham.queued.day120Allowance,65000000);
  assert.equal(report.simulation.ladders.cham.front.day120Allowance,20000000);
  assert.equal(report.simulation.queue.rightCensored,expected.queue.unserved);
  assert.equal(report.simulation.queue.waitStatisticsPopulation,'served_only');
  assert.deepEqual(report.simulation.assumptions,expected.assumptions);
});

test('engineering file/row/byte/receipt/actor/state limits reject visibly without eviction', async () => {
  const {buildB1Report}=await reportModule(),input=await fixture();let n=0;
  for(const limits of [{files:1},{rowsPerFile:2},{rowsTotal:2},{bytesPerFile:2},{bytesTotal:2},
    {receipts:1},{actorsPerRun:1},{actorsTotal:1},{stateBytes:1},{runs:1}]) {
    const inputs=limits.files||limits.runs?[input.file,(await fixture({runId:'limit_other'})).file]:[input.file];
    await assert.rejects(buildB1Report({inputs,outDir:path.join(scratch,'limit-'+n++),seed:113,limits}),/limit_/);
  }
  await assert.rejects(buildB1Report({inputs:[input.file],outDir:path.join(scratch,'bad-limit'),seed:113,limits:{files:1e9}}),/limit_option/);
  await assert.rejects(buildB1Report({inputs:[input.file],outDir:path.join(scratch,'bad-key'),seed:113,limits:{mystery:1}}),/limit_option/);
});

test('unsafe output paths, symlinks and either existing output are refused without overwrites', {skip: canSymlink?false:'symlink not permitted on this host'}, async () => {
  const {buildB1Report}=await reportModule(),input=await fixture();
  for(const name of ['b1_report.json','b1_report.md']) {
    const out=path.join(scratch,'collision-'+name);await fs.mkdir(out);await fs.writeFile(path.join(out,name),'preserve');
    await assert.rejects(buildB1Report({inputs:[input.file],outDir:out,seed:113}),/output_exists/);
    assert.equal(await fs.readFile(path.join(out,name),'utf8'),'preserve');assert.equal((await fs.readdir(out)).length,1);
  }
  const real=path.join(scratch,'real-dir'),link=path.join(scratch,'link-dir');await fs.mkdir(real);await fs.symlink(real,link);
  const linkedInput=path.join(scratch,'linked.jsonl');await fs.symlink(input.file,linkedInput);
  for(const outDir of [link,path.join(link,'child'),scratch+'/child/../escape','/',root])
    await assert.rejects(buildB1Report({inputs:[input.file],outDir,seed:113}),/unsafe_path/);
  await assert.rejects(buildB1Report({inputs:[linkedInput],outDir:path.join(scratch,'input-link-out'),seed:113}),/unsafe_path/);
  assert.deepEqual(await fs.readdir(real),[]);
});

test('CLI arguments, missing inputs and invalid API options are explicit errors', async () => {
  for(const args of [[],['--help'],['--input'],['--bogus','x'],['--input','missing','--out-dir',scratch,'--seed','NaN'],
    ['--input','missing','--out-dir',scratch,'--seed','-1'],['--input','missing','--out-dir',scratch,'--seed','113','--seed','114']]) {
    const r=spawnSync(process.execPath,[tool,...args],{cwd:root,encoding:'utf8',timeout:10000});
    assert.ifError(r.error);assert.equal(r.status,2,r.stderr);assert.doesNotThrow(()=>JSON.parse(r.stderr));
  }
  const {buildB1Report}=await reportModule();
  await assert.rejects(buildB1Report(),/out_dir_required/);
  await assert.rejects(buildB1Report({outDir:path.join(scratch,'none'),inputs:[],seed:113}),/input_required/);
});

test('simulator tables, generated reports and executable remain byte-identical after every real route', async () => {
  const paths=['economy','ranks','jobs','houses','shops','fleet','needs'].map(n=>'content/v2/'+n+'.json');
  paths.push('tools/economy_sim_v2.mjs','docs/v2/economy_sim_v2.json','docs/v2/ECONOMY_SIM.md');
  const before=await Promise.all(paths.map(p=>fs.readFile(path.join(root,p)).then(hash)));
  const r=await run();assert.equal(r.result.status,0,r.result.stderr);
  const after=await Promise.all(paths.map(p=>fs.readFile(path.join(root,p)).then(hash)));
  assert.deepEqual(after,before);
});
