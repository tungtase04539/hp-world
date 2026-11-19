await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {WORLD_ADDITIONS,beforeRoadclear2World}=await import('../tools/qa/roadclear/roadclear2_provenance.mjs');
const root=new URL('../',import.meta.url),hash=s=>createHash('sha256').update(s).digest('hex');
test('ROADCLEAR2: removing only the four producer hooks recovers every byte of the pinned world',()=>{
 const source=readFileSync(new URL('js/world.js',root),'utf8');
 // SHA-256 of js/world.js in owner-pinned 7c480818545901bafb7939fe1bcbb3cfebddc8cd.
 const expected='d05750a97e8e3f4263378f5860597227c11d7eedb8f4bb4728d85c154b573384';
 assert.equal(hash(beforeRoadclear2World(source)),expected);
 for(const line of WORLD_ADDITIONS){assert.throws(()=>beforeRoadclear2World(source.replace(line,'')));assert.throws(()=>beforeRoadclear2World(source.replace(line,line+line)));}
 assert.notEqual(hash(beforeRoadclear2World(source+'\n// unrelated mutation\n')),expected);
 assert.equal(readFileSync(new URL('js/main.js',root),'utf8').split('\n').length-1,1798);
});
