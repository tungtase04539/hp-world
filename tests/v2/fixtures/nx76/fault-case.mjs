import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createI1dServer} from '../../../../tools/qa/i1d_server.mjs';
import {loadI1dPrepared} from '../../../../tools/qa/i1d_fixtures.mjs';
const {tables}=await loadI1dPrepared(),mode=process.env.NX76_FAULT;
const events=()=>fs.readFileSync(process.env.NX76_FAULT_LOG,'utf8').trim().split('\n').map(JSON.parse);
const messages=error=>error instanceof AggregateError?error.errors.flatMap(messages):[error.message];
test('NX76 actual authority '+mode+' fault retains cleanup ownership',async()=>{
 if(mode==='setup'){
  await assert.rejects(createI1dServer(tables),/NX76_setup_fault/);
  assert.equal(events().filter(row=>row.event==='db-close').length,1,'partially initialized authority closes its DB');
 }else{
  const f=await createI1dServer(tables);const first=f.dispose(),second=f.dispose();
  const results=await Promise.allSettled([first,second]);
  for(const result of results){assert.equal(result.status,'rejected');assert.deepEqual(messages(result.reason),['NX76_dispose_two','NX76_dispose_one']);}
  assert.deepEqual(events().map(row=>row.event),['db-acquired','dispose-two','dispose-one','db-close']);
 }
});
