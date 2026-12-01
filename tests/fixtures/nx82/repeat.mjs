import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {digest,expected,originals,regression,reaped,runFile,validate} from './consumer_runner.mjs';

const option=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const isolated=Number(option('--isolated','10')),contended=Number(option('--contended','10')),out=path.resolve(option('--out','/work/evidence/nxsd/repeats.json'));
assert.equal(isolated,10);assert.equal(contended,10);
const frozen=digest(),directory=path.join(path.dirname(out),'matrix');fs.mkdirSync(directory,{recursive:true});
fs.writeFileSync(path.join(directory,'freeze.json'),JSON.stringify(frozen,null,2)+'\n');
const rows=[],save=()=>fs.writeFileSync(out,JSON.stringify({frozen,isolated,contended,rows},null,2)+'\n');
save();
for(const [mode,n]of [['isolated',isolated],['contended',contended]])for(let iteration=1;iteration<=n;iteration++){
 assert.deepEqual(digest(),frozen,'code changed after freeze');
 const label=mode+'-'+String(iteration).padStart(2,'0'),folder=path.join(directory,label);fs.mkdirSync(folder,{recursive:true});
 // The complete originals executed by this regression count as their runs.
 // This avoids a second copy of the heavy samples/geometry suite per row.
 const parent=await runFile(regression,{out:folder,label:'regression',env:{NX82_OUT:folder,NX82_MODE:mode},deadlineMs:600000});
 validate(parent,expected[regression]);
 assert.deepEqual(digest(),frozen,'code changed during a run');
 for(const file of originals){
  const row=JSON.parse(fs.readFileSync(path.join(folder,'original-'+path.basename(file)+'.json')));
  row.workerEvents=fs.readFileSync(row.events,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  validate(row,expected[file]);assert.equal(row.digest,frozen.sha256);reaped(row);
  assert.equal(row.contended,mode==='contended');assert.ok(!row.workerEvents.some(e=>e.kind==='overlap'));
  rows.push({...row,workerEvents:undefined,mode,iteration,accepted:true});
 }
 rows.push({...parent,tap:undefined,workerEvents:undefined,mode,iteration,accepted:true});save();
 console.log(JSON.stringify({mode,iteration,files:4,digest:frozen.sha256,durationMs:parent.durationMs,rssPeak:parent.rssPeak,cgroupSamplePeak:parent.cgroupSamplePeak}));
}
for(const file of [...originals,regression])for(const mode of ['isolated','contended'])assert.equal(rows.filter(r=>r.file===file&&r.mode===mode&&r.accepted).length,10);
console.log('NX82_REPEAT files=4 isolated=10 contended=10 rows='+rows.length+' retry=0');
