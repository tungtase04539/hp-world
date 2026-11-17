await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const {placeStreet,placeStreetAsync}=await import('../js/gfx/street/place.js');
const {prepareParkedInput}=await import('../js/gfx/street/parked.js');
const {frontageInput}=await import('./fixtures/gfx_xb5bsl/input.mjs');

// Model the cost of reading a wide prepared-input record without wall-clock
// sleeps or host-load assumptions. Each getter returns the same pure value.
function fixture(fields,readMs){
 let ticks=0,reads=0;
 const values={};
 for(let i=0;i<fields;i++)Object.defineProperty(values,'field'+i,{enumerable:true,get(){ticks+=readMs;reads++;return i;}});
 const prepared=Object.freeze({...prepareParkedInput(frontageInput({count:1}).input),probePayload:Object.freeze(values)});
 return {input:{preparedStreetInput:prepared},now:()=>ticks,reads:()=>reads};
}
const digest=plan=>{const json=JSON.stringify(plan);return {bytes:Buffer.byteLength(json),sha256:createHash('sha256').update(json).digest('hex')};};
// Captured from the unchanged pinned-base sync planner, before the fix.
const pin={bytes:10174,sha256:'877124df5071b6aa03f71bb6d7045b4417d42808ecedb805ecca57122a40be4e'};

test('CIFIX131: wide prepared records yield between gradual reads and retain exact base JSON',async()=>{
 const source=fixture(96,510.9/96),slices=[];let interiorYields=0;
 const plan=await placeStreetAsync(source.input,{profile:'T1',now:source.now,sliceNow:source.now,
  yieldTask:()=>{if(source.reads()>0&&source.reads()<96)interiorYields++;},onSlice:row=>slices.push(row)});
 assert.ok(interiorYields>0,'the first record must yield before reading all of its values');
 assert.ok(slices.every(row=>row.ms<=300));
 assert.deepEqual(digest(plan),pin);
 assert.deepEqual(digest(placeStreet(fixture(96,0).input,{profile:'T1'})),pin);
});

test('CIFIX131: one opaque 510.90 ms read still fails the unchanged 300 ms admission',async()=>{
 const source=fixture(1,510.9);
 await assert.rejects(placeStreetAsync(source.input,{profile:'T1',now:source.now,sliceNow:source.now,yieldTask:()=>{}}),
  {message:'Street planning slice 510.90ms exceeds 300ms'});
 assert.equal(source.reads(),1);
});
