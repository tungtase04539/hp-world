import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const runner=fileURLToPath(new URL('./fixtures/nx290/runner.mjs',import.meta.url));
const register=fileURLToPath(new URL('./fixtures/nx290/register.mjs',import.meta.url));
const cases=[
 ['message-23','control: a valid message followed by exit 23 must reject'],
 ['no-result','control: exit 0 without a result must reject'],
 ['early-error','control: early worker error rejects and cleans listeners'],
 ['message-error','control: a valid message followed by an error must reject'],
 ['duplicate','control: duplicate results must reject'],
 ['cardinality','control: partial, oversized, sparse and non-array results must reject'],
 ['parked-peer','control: first failure cancels and awaits a parked peer before reuse'],
 ['held-success','control: results remain pending until every worker exits cleanly'],
 ['constructor-error','control: a constructor failure reaps workers already started'],
 ['threads','control: invalid thread counts reject with RangeError and zero workers'],
 ['empty','real input: empty assignments create zero workers'],
 ['sparse-shards','real workers: only non-empty shards create workers'],
 ['real','real workers: 1/2/4 and shuffled prepared-kit inputs equal single assign'],
 ['live-binding','real workers: construction observes the current builtin Worker binding'],
 ['abort-before','control: a pre-aborted signal rejects without workers'],
 ['abort-start','control: abort during construction prevents further starts and awaits cleanup'],
 ['abort-active','control: abort cancels and awaits all active workers'],
 ['deadline','control: a bounded deadline cancels parked workers and permits reuse'],
 ['options','control: invalid deadlines reject before workers start'],
];

for(const [scenario,name]of cases)test('NX290 '+name,async t=>{
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const result=await new Promise(resolve=>execFile(process.execPath,
  ['--import',pathToFileURL(register).href,runner,scenario],
  {cwd:root,env,timeout:15000,maxBuffer:4*1024*1024},
  (error,stdout,stderr)=>resolve({error,stdout,stderr})));
 for(const line of result.stdout.trim().split('\n').filter(Boolean))t.diagnostic(line);
 assert.equal(result.error,null,
  `${name}\n${result.error?.message||''}\n${result.stdout}\n${result.stderr}`);
 assert.match(result.stdout,/NX290_LIFECYCLE /,'child must record lifecycle and cleanup counts');
});
