import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('CPU metric CLI reports actual data and a strict fail-closed verdict (one-minute smoke)',{timeout:120000},()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'traffic-metrics-test-')),file=path.join(dir,'metrics.json');
 try{
  const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs','tools/qa/traffic_jam_metrics.mjs','--minutes','1','--centers','-5,72','--assert','--out',file],{cwd:process.cwd(),env:{...process.env,HP_TIER:'1'},encoding:'utf8',timeout:110000,maxBuffer:8*1024*1024});
  assert.ifError(child.error);const report=JSON.parse(child.stdout);
  assert.deepEqual(report,JSON.parse(fs.readFileSync(file,'utf8')));
  assert.equal(report.results.length,1);assert.equal(report.results[0].minutes,1);
  assert.equal(report.summary.heads.disagreeFrac,0);
  assert.equal(report.results[0].check.wrongWay,0);assert.equal(report.results[0].check.overlap,0);
  const r=report.results[0];
  if(r.uncontrolledApproaches.length)assert.ok(report.acceptance.failures.some(x=>x.startsWith('S2')));
  if(r.stuck60.total)assert.ok(report.acceptance.failures.some(x=>x.startsWith('D2')));
  if(r.boxEpisodes10)assert.ok(report.acceptance.failures.some(x=>x.startsWith('D3')));
  if(r.recoveredKills>0)assert.ok(report.acceptance.failures.some(x=>x.startsWith('D8')));
  assert.equal(child.status,report.acceptance.pass?0:1,'CLI cannot silently accept a failed threshold');
 }finally{fs.rmSync(file,{force:true});fs.rmdirSync(dir);}
});
