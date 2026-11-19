await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeRoadclear1World:undo,ROADCLEAR1_WORLD_ADDITIONS:lines}=await import('./roadclear1_oracles.mjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
test('ROADCLEAR1 world hook recovers the complete pinned LIVE HOTFIX LINE blob',()=>{
 const source=readFileSync(new URL('../js/world.js',import.meta.url),'utf8');
 const expected='cb6cc1bdda35eb5ddeee57fcac259d1f8ffac30e92d0c5ead787b42bd4798d0f';
 assert.equal(hash(undo(source)),expected);
 for(const line of lines){assert.throws(()=>undo(source.replace(line,'')));assert.throws(()=>undo(source.replace(line,line+line)));}
 assert.notEqual(hash(undo(source+'\n// unrelated mutation\n')),expected);
});
test('ROADCLEAR1 bake registry adds only the newly reachable static source',()=>{
 const source=readFileSync(new URL('../js/gfx/street_qa/plans.js',import.meta.url),'utf8');
 const line='  "js/road_clearance.js", // ROADCLEAR1: decorative footprints and ramp paving are bake inputs.\n';
 assert.equal(source.split(line).length,2,'one incidental registry row');
 assert.equal(hash(source.replace(line,'')),'b0f304678f551c9a3bfb09daa9975f131c3414be7dcd2d3451c93e537942ee8e');
});
