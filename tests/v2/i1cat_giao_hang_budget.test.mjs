import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';

const root=fileURLToPath(new URL('../../',import.meta.url));
const repro={id:'repro/hoc_viec/walk/1',position:{id:'repro',x:-870.23,z:119.39},rank:'hoc_viec',kind:'walk',seed:1};
async function bounded(c){
  const message=c.id===repro.id?'I1CAT giao_hang makeTask exceeded 5000 ms (repro x=-870.23 z=119.39 walk hoc_viec seed 1)':`I1CAT giao_hang makeTask exceeded 5000 ms (${c.id})`;
  const worker=new Worker(`const {parentPort,workerData}=await import('node:worker_threads');
    const {deliveryEvaluator}=await import(workerData.module);
    parentPort.postMessage((await deliveryEvaluator(workerData.root))(workerData.c));`,
    {eval:true,type:'module',workerData:{root,c,module:new URL('../../tools/i1cat/giao_hang_golden.mjs',import.meta.url).href}});
  let timer;
  try{return await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(Error(message)),5000);
    worker.once('message',resolve);worker.once('error',reject);
    worker.once('exit',code=>{if(code)reject(Error('budget worker exit '+code));});
  });}finally{clearTimeout(timer);await worker.terminate();}
}
test('I1CAT repro and three slowest other BASE cases preserve verdict within synchronous budget',async()=>{
  const result=await bounded(repro);
  assert.equal(result.code,'no_route_in_shift');assert.ok(result.ms<=1500,`repro ${result.ms} ms > 1500 ms`);
  const golden=JSON.parse(fs.readFileSync(new URL('./fixtures/i1cat/giao_hang_golden.json',import.meta.url),'utf8'));
  for(const id of golden.slowestOther){
    const expected=golden.rows.find(r=>r.id===id),actual=await bounded(expected);
    assert.equal(actual.code,expected.code);assert.equal(actual.sha256,expected.sha256);assert.ok(actual.ms<=1500,`${id}: ${actual.ms} ms`);
  }
});
