import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {costCoreInputs,auditCoreLod1Coverage} from '../tools/gfx/tube_old_coverage.mjs';

test('XB2b core coverage uses the same build-radius population as the submitted cost',()=>{
 const inputs=costCoreInputs();
 assert.equal(inputs.filter(i=>i.kitRaw.family==='tube_old').length,19983);
 assert.equal(new Set(inputs.map(i=>i.rec.id)).size,inputs.length);
 const result=auditCoreLod1Coverage([],{inputs,profile:'T1'});
 assert.equal(result.coveragePass,false);
 assert.equal(result.errors.length,inputs.length);
 assert.ok(result.errors.every(error=>error.startsWith('missing ')));
});

// Run against the actual full-core cost files after measurement. No fixture
// population, changed radius, or silent exception ceiling can satisfy this gate.
for(const profile of ['T3','T2','T2M','T1','T0'])test('XB2b every core family has complete measured LOD1 coverage: '+profile,{
 skip:process.env.XB2B_CORE_COST_DIR?false:'ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory'
},()=>{
 const file=process.env.XB2B_CORE_COST_DIR+'/cost-'+profile+'-raw.json.gz';
 const measured=JSON.parse(gunzipSync(fs.readFileSync(file)));
 assert.equal(measured.profile,profile);
 const result=auditCoreLod1Coverage(measured.lodEntries,{profile});
 fs.writeFileSync(process.env.XB2B_CORE_COST_DIR+'/core-lod1-'+profile+'.json',JSON.stringify(result,null,2)+'\n');
 assert.deepEqual(result.errors,[]);
 assert.equal(result.covered,result.count);
 for(const [family,row]of Object.entries(result.families)){
  assert.ok(row.count>0,family);assert.ok(row.mean>0,family);
  assert.equal(Object.values(row.roofForms).reduce((sum,n)=>sum+n,0),row.count,family);
 }
 // Validate that every known failure remains explicitly reported as a failure.
 assert.equal(result.trianglePass,result.families.tube_old.over16.length===0);
 assert.ok(result.families.tube_old.over16.every(row=>row.tris>16));
});
