import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {checkTap} from './process.mjs';
import cases from './case-names.mjs';

export async function checkEvidence(out){
  const batch=JSON.parse(await readFile(join(out,'summary.json'),'utf8'));
  assert.equal(batch.requestedRuns,20);assert.equal(batch.complete,true);assert.equal(batch.rows.length,60);
  const seen=new Set();
  for(const row of batch.rows){
    const id=`${row.run}/${row.entry}`;assert.ok(!seen.has(id));seen.add(id);
    assert.equal(row.error,null);assert.equal(row.result.exit,0);assert.equal(row.result.signal,null);assert.equal(row.result.timeout,false);
    assert.deepEqual(row.result.cleanup.survivors,[]);assert.equal(row.result.cleanup.childCloseAwaited,true);
    const count=cases[row.entry].length;
    checkTap(await readFile(join(row.dir,'output.tap'),'utf8'),count,cases[row.entry],row.result);
    assert.ok(row.result.processTreeRssPeakBytes>0);
    if(row.result.memoryEvidence==='unavailable-on-darwin'){
      assert.deepEqual(row.result.cgroupBefore,{'memory.current':null,'memory.peak':null,'memory.events':null});
      assert.deepEqual(row.result.cgroupAfter,row.result.cgroupBefore);assert.equal(row.result.memoryEventsDelta,null);
    }else assert.ok(row.result.cgroupBefore['memory.events']);
    if(row.entry==='nx77_traffic_fixture_isolation'){
      const dirs=(await readdir(row.dir,{withFileTypes:true})).filter(d=>d.isDirectory()&&d.name.startsWith('nx77-'));
      assert.equal(dirs.length,4);
      for(const d of dirs){
        const path=join(row.dir,d.name),r=JSON.parse(await readFile(join(path,'summary.json'),'utf8'));
        assert.equal(r.exit,0);assert.equal(r.signal,null);assert.deepEqual(r.cleanup.survivors,[]);
        const state=(await readFile(join(path,'state.jsonl'),'utf8')).trim().split('\n').map(s=>JSON.parse(s));
        assert.equal(state.filter(r=>r.event==='ready').length,1);assert.equal(state.at(-1).event,'competitor-closed');assert.equal(state.at(-1).children,0);
        checkTap(await readFile(join(path,'output.tap'),'utf8'),state.filter(r=>r.event==='consumer-cleanup').length);
      }
    }
  }
  return {mode:batch.mode,rows:seen.size,entries:3,runsPerEntry:20,complete:true};
}
if(process.argv[1]?.endsWith('/evidence-check.mjs')||process.argv[1]?.endsWith('nx77/evidence-check.mjs'))console.log(JSON.stringify(await checkEvidence(process.argv[2])));
