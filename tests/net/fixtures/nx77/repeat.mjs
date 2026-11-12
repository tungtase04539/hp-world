#!/usr/bin/env node
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runProcess,checkTap} from './process.mjs';
import cases from './case-names.mjs';

// Full, unfiltered entries; each gets a fresh Node runner using the original loader.
const entries=Object.entries(cases).map(([entry,names])=>[entry,names.length]);
export async function repeat(args){
  const options={};for(let i=0;i<args.length;i+=2)options[args[i]]=args[i+1];
  const mode=options['--mode'],runs=Number(options['--runs']),out=resolve(options['--out']||'');
  assert.ok(['isolated','contended'].includes(mode));assert.equal(runs,20,'a complete batch requires twenty runs per entry');assert.ok(options['--out']);
  await mkdir(out,{recursive:false});
  const rows=[];let failed=false;
  for(let run=1;run<=runs;run++)for(const [entry,count]of entries){
    const dir=join(out,`${String(run).padStart(2,'0')}-${entry}`);await mkdir(dir);
    const env={NX77_RETAIN:dir};
    // An external process supplies no JS clock. Contention is injected inside
    // the consumer realm at its first node:test callback, once per entry.
    if(mode==='contended')Object.assign(env,{NX77_STATE_FILE:join(dir,'competitor.jsonl'),NX77_COMPETE:'1'});
    const command=[process.execPath,'--import','./tests/net/register.mjs'];
    if(mode==='contended'&&entry!=='nx77_traffic_fixture_isolation')command.push('--import','./tests/net/fixtures/nx77/preload.mjs');
    command.push('--test','--test-reporter=tap','--test-concurrency=1',`tests/net/${entry}.test.mjs`);
    const result=await runProcess({command,dir,capMs:600000,env,caseOrder:cases[entry]});
    let tap=null,error=null;
    try{
      assert.equal(result.classification,null,JSON.stringify(result));
      assert.equal(result.exit,0);assert.equal(result.signal,null);assert.equal(result.timeout,false);assert.equal(result.cancelled,null);assert.equal(result.error,null);
      assert.deepEqual(result.cleanup.survivors,[]);assert.equal(result.cleanup.childCloseAwaited,true);
      tap=checkTap(await readFile(join(dir,'output.tap'),'utf8'),count,cases[entry],result);
      if(mode==='contended'&&entry!=='nx77_traffic_fixture_isolation'){
        const state=(await readFile(join(dir,'competitor.jsonl'),'utf8')).trim().split('\n').map(s=>JSON.parse(s));
        assert.equal(state.filter(r=>r.event==='ready').length,1);assert.equal(state.filter(r=>r.event==='consumer-cleanup').length,count);
        assert.equal(state.at(-1).event,'competitor-closed');assert.equal(state.at(-1).children,0);
      }
    }catch(e){error=e.stack;failed=true;}
    const row={run,entry,mode,dir,result,tap,error};rows.push(row);
    await writeFile(join(out,'summary.json'),JSON.stringify({mode,requestedRuns:runs,complete:false,rows},null,2)+'\n');
    await writeFile(join(out,'rows.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    if(result.cancelled)throw Error(`batch cancelled by ${result.cancelled}; owned children are closed`);
    console.log(`${mode} ${run}/${runs} ${entry} exit=${result.exit} signal=${result.signal} cases=${tap?.counts.tests??'incomplete'} ms=${result.ms} ${error?'FAIL':'PASS'}`);
  }
  const complete=rows.length===runs*entries.length&&rows.every(r=>!r.error);
  await writeFile(join(out,'summary.json'),JSON.stringify({mode,requestedRuns:runs,complete,rows},null,2)+'\n');
  assert.ok(complete&&!failed,'incomplete or failed repeated batch; every attempt is retained');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await repeat(process.argv.slice(2));
