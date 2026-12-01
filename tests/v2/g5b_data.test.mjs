import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

// Regression: BASE has neither the D7 generator nor the frozen product table.
const { VEHICLE_KIT_DATA:D }=await import('../../js/v2/vehicle_kit_data.js');
const { parseVehicleSvg }=await import('../../tools/v2/gen_g5_vehicles.mjs');
const root=new URL('../../',import.meta.url);
const hash=s=>createHash('sha256').update(s).digest('hex');
const run=(args)=>spawnSync(process.execPath,['tools/v2/gen_g5_vehicles.mjs',...args],{cwd:root,encoding:'utf8'});
const svgNames=['ba_gac','city_bus','container_tractor','do_ben_binh','small_truck_thung_bat','small_truck_thung_kin','small_truck_thung_lung','trailer_40_with_container'];
const structures=[[7.635,5.69,124],[16.49,9.07,119],[12.885,9.71,112],[17.06,9,105],[10.62,7.85,120],[10.62,7.955,123],[10.62,7.35,120],[18,9.481,187]];
// Small independent inline fixture: real D7 dimensions/limits; deliberately simple authored parts.
const dims={ba_gac:[3.2,1.4,1.24],small_truck:[5.4,1.95,2.81],small_truck_thung_bat:[5.4,1.95,2.7],small_truck_thung_lung:[5.4,1.95,2.2],container_tractor:[6.9,2.5,3.55],skeletal_trailer_40:[12.5,2.48,1.33],container_40:[12.192,2.438,2.591],container_20:[6.058,2.438,2.591],city_bus:[10.6,2.5,3.22],do_ben_binh:[11,2.8,2.3]};
function fixture(dir){
  const vehicles={};for(const[k,[L,W,H]]of Object.entries(dims))vehicles[k]={id:k, dims:{L,W,H},parts:[{id:'body',t:'b',p:[0,.5,0],s:[W,1,L],ch:'PAINT',c:'paint',m:'veh.paint'}],budgets:{tris:Object.fromEntries(['T3','T2','T2M','T1','T0','far'].map(p=>[p,120]))}};
  const table={frame:'+Z nose, +Y up, +X left',colourTokens:{paint:'instance','v.tyre':'#1A1A1A'},vehicles};
  const liveries={fleet:{colourways:[{a:'#2A6E73',b:'#EFE8DA'}],patterns:[{id:'tron'}],emblems:[{index:0}]},jobDefaults:{ba_gac:['#2F5E8C']},tiers:{rows:[{trim:'chrome grab rail'}]}};
  mkdirSync(join(dir,'d7/data'),{recursive:true});mkdirSync(join(dir,'d7/assets'),{recursive:true});
  writeFileSync(join(dir,'d7/data/vehicles.json'),JSON.stringify(table));writeFileSync(join(dir,'d7/data/liveries.json'),JSON.stringify(liveries));
  for(const n of svgNames)writeFileSync(join(dir,`d7/assets/veh_${n}.svg`),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><title>Vehicle</title><g id="side"><rect x="0" y="0" width="2" height="1"/></g><g id="top"><circle cx="1" cy="1" r=".3"/></g><g id="front"><path d="M0 0 L1 1"/></g></svg>');
  return {table,liveries};
}

test('G5b data: frozen D7 source fields, transit rows and SVG parser content match source provenance',()=>{
  for(const[k,[L,W,H]]of Object.entries(dims)){const d=D.vehicles[k].dims;assert.equal(d.L,L);assert.equal(d.W??d.beam,W);if(d.H)assert.equal(d.H,H);}
  assert.equal(D.sourceHashes['d7/data/vehicles.json'],'3dfbcb13c25d555a253dc633bf8c27c85184103f4eb7f66492c82bd07e208931');
  assert.equal(D.sourceHashes['d7/data/liveries.json'],'70adf147d35af2a8790b49045a350636026a185c5b116090c0adaaf1a64761b7');
  assert.equal(D.colourTokens['v.tarp_green'],'#4E6B4A');assert.equal(D.liveries.fleet.colourways.length,8);
  assert.match(D.liveries.tiers.rows[2].trim,/chrome hand rail \(bike\)/);
  assert.doesNotMatch(D.liveries.tiers.rows[2].trim,/grab rail/i);
  assert.ok(D.vehicles.city_bus && D.vehicles.do_ben_binh);
  function frozen(o){assert.ok(Object.isFrozen(o));for(const v of Object.values(o))if(v&&typeof v==='object')frozen(v);}
  frozen(D);
  for(const [i,n]of svgNames.entries()){const [w,h,shapes]=structures[i],svg=D.svgReferences.find(s=>s.path===`d7/assets/veh_${n}.svg`);assert.ok(svg);assert.deepEqual(svg.structure,{viewBox:[0,0,w,h],views:['side','top','front'],shapes});}
  assert.deepEqual(parseVehicleSvg('<svg viewBox="0 0 2 3"><g id="side"><rect x="0" y="0" width="1" height="1"/></g></svg>'),{viewBox:[0,0,2,3],views:['side'],shapes:1});
  assert.throws(()=>parseVehicleSvg('<svg viewBox="0 0 2 2"><g></svg>'),/svg|xml|tag/i);
  assert.throws(()=>parseVehicleSvg('<svg viewBox="0 0 2 2"><image href="https://invalid/x"/></svg>'),/image|external|svg/i);
  assert.equal(D.vehicles.skeletal_trailer_40.articulation.yawLimitDeg,75);
  assert.equal(D.vehicles.skeletal_trailer_40.articulation.jackknifeDeg,85);
  assert.deepEqual(D.vehicles.container_tractor.hitch.fifthWheel,[0,1.2,-1.5]);
  assert.deepEqual(D.vehicles.skeletal_trailer_40.dims.axles,[-8.2,-9.51,-10.82]);
  assert.equal(D.vehicles.skeletal_trailer_40.dims.kingPinFromFront,.9);
  assert.equal(D.vehicles.ba_gac.handling.loadedSpeedMul,.8);assert.equal(D.vehicles.small_truck.handling.loadedSpeedMul,.85);assert.equal(D.vehicles.container_tractor.handling.loadedSpeedMul,.8);
});

test('G5b data: generator --check twice is byte stable, nonmutating, and detects stale output',()=>{
  const dir=mkdtempSync(join(tmpdir(),'g5b-gen-'));
  try{
    const input=join(dir,'input'),{table}=fixture(input);
    assert.equal(run(['--input',input,'--out-root',dir]).status,0);
    const before=readFileSync(join(dir,'js/v2/vehicle_kit_data.js'));
    for(let i=0;i<2;i++){const r=run(['--input',input,'--out-root',dir,'--check']);assert.equal(r.status,0,r.stdout+r.stderr);assert.deepEqual(readFileSync(join(dir,'js/v2/vehicle_kit_data.js')),before);}
    assert.match(before.toString(),/GENERATED/);assert.ok(before.toString().includes(hash(readFileSync(join(input,'d7/data/vehicles.json')))));
    assert.match(before.toString(),/Prose substitution:/);assert.match(before.toString(),/chrome hand rail/);assert.doesNotMatch(before.toString(),/grab rail/i);
    assert.ok(before.toString().includes(hash(readFileSync(join(input,'d7/data/liveries.json')))),'provenance hashes the source before normalising prose');
    writeFileSync(join(dir,'js/v2/vehicle_kit_data.js'),'stale\n');
    const bad=run(['--input',input,'--out-root',dir,'--check']);assert.notEqual(bad.status,0);assert.equal(readFileSync(join(dir,'js/v2/vehicle_kit_data.js'),'utf8'),'stale\n');
    // Inline malformed input is rejected before product data are written.
    table.vehicles.ba_gac.dims.L=-2;writeFileSync(join(dir,'input/d7/data/vehicles.json'),JSON.stringify(table));
    const invalid=run(['--input',join(dir,'input'),'--out-root',dir]);assert.notEqual(invalid.status,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
