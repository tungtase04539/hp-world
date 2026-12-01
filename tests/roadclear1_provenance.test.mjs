await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {beforeRoadclear1World:undo,ROADCLEAR1_WORLD_ADDITIONS:lines}=await import('./roadclear1_oracles.mjs');
const {NQFENCE1_REGISTRY_ROW}=await import('./nqfence1_oracles.mjs'),{STAIRCAM1_REGISTRY_ROW}=await import('./staircam1_oracles.mjs');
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
 // int/ship7 (20/11): the campus integration added two more reviewed registry rows (NQFENCE1 lot_clearance, STAIRCAM1 cam_stairs).
 // Undo each exact row once; the same pinned hash must remain underneath.
 let rest=source.replace(line,'');
 const fleetPaths=['content/v2/ui/port_ship_names.json','js/lm/port_fleet.js','js/lm/port_fleet_layout.js',
  'js/lm/port_fleet_paint.js','js/lm/port_ship_kit.js','js/sharp.js',
  // FISHSTALL1 (22/11, chủ dự án duyệt): ba sạp hải sản Chợ Sắt.
  'js/lm/fish_stall_paint.js','js/lm/fish_stall_site.js','js/lm/fish_stalls.js','js/drive2/contact.js','js/drive2/flag.js','js/drive2/landmark.js'];
 const fleetRows=fleetPaths.map(name=>'  "'+name+'",\n');
 for(const row of [NQFENCE1_REGISTRY_ROW,STAIRCAM1_REGISTRY_ROW,...fleetRows]){assert.equal(rest.split(row).length,2,'one reviewed registry row of another branch');rest=rest.replace(row,'');}
 assert.equal(hash(rest),'b0f304678f551c9a3bfb09daa9975f131c3414be7dcd2d3451c93e537942ee8e');
});
