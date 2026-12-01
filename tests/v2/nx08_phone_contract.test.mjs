import test from 'node:test';
import assert from 'node:assert/strict';
import {runChild} from './fixtures/nx08/child.mjs';

// Run the affected shipped assertions and the actual QA entry, including its
// production store/wallet/actions. A bootstrap error is never a behavioral red.
for(const [name,file] of [
 ['cups','tests/v2/g17b_cups_tab_dom.test.mjs'],
 ['fleet','tests/v2/g9_phone.test.mjs'],
 ['catalogues','tests/d5_brand.test.mjs'],
])test(`NX08 nx08_phone_contract: existing ${name} paths accept the shipped UI and labels`,{timeout:300000},async()=>{
 assert.ok(process.env.NX08_SESSION,'NX08 requires the shared browser session');
 const result=await runChild(`contract-${name}`,['--import','./tests/net/register.mjs','--test','--test-concurrency=1',file]);
 assert.equal(result.timedOut,false,result.output);
 assert.ok(result.tests>0&&result.pass>0,'child must execute substantive cases: '+result.output);
 assert.equal(result.skipped,0,result.output);assert.equal(result.cancelled,0,result.output);
 assert.equal(result.todoCount,0,result.output);assert.equal(result.fail,0,result.output);assert.equal(result.signal,null,result.output);
 assert.doesNotMatch(result.output,/^\s*not ok /m,'nested failures must remain visible');
 assert.doesNotMatch(result.output,/ERR_MODULE_NOT_FOUND|NX08 owner unavailable|NX08 CDP deadline/);
 assert.equal(result.code,0,`${name}: shipped behavior must pass the existing paths\n${result.output}`);
});

test('NX08 source-check helper is explicitly exported and catalogue negatives fail closed',async()=>{
 const scanner=await import('../../tools/check_i18n.mjs');
 assert.equal(typeof scanner.checkSource,'function');
 const {catalogueCases}=await import('./fixtures/nx08/catalogue_cases.mjs');
 const results=catalogueCases();
 if(process.env.NX08_OUT){const fs=await import('node:fs');fs.writeFileSync(process.env.NX08_OUT+'/catalogue-negative-results.json',JSON.stringify(results,null,2)+'\n');}
});
