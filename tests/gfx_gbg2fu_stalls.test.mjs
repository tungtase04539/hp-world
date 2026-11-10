import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {envelope,oracleCases} from './fixtures/gfx_gbg2fu/envelopes.mjs';

// Expose the private predicate only in the test module instance. Execute the
// production implementation, including its original 0.2m envelope sampler.
const target=new URL('../js/gfx/street/stalls.js?gbg2fu-repro',import.meta.url).href;
registerHooks({load(url,context,next){
 if(url!==target)return next(url,context);
 return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL(url),'utf8')+'\nexport {extentReason};\n'};
}});
const {extentReason}=await import(target);
const reason=({state,group,body,canopy})=>extentReason(state,group,body,canopy);

test('body/canopy pole offsets, rotated envelopes, precedence and boundaries keep oracle bytes',()=>{
 const bytes=JSON.stringify(oracleCases().map(reason));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'49d30f0b24ae96e6408e54d4f12b4c7c54ddefeb7e6762921d1a55cb87dc9038');
});

test('a large empty pole field is culled once per envelope instead of once per sample',()=>{
 const fixture=envelope({poles:[{t:18,l:12}]}),farCount=2048;let reads=0;
 fixture.state.input.poleI.unshift(...Array.from({length:farCount},(_,i)=>({kind:0,
  get x(){reads++;return 1000+i;},get z(){reads++;return 1000;}})));
 assert.equal(reason(fixture),'pole');
 assert.ok(reads<=farCount*4,`${reads} distant coordinate reads for ${farCount} poles`);
});
