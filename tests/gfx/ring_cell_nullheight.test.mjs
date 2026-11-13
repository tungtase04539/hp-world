await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';

const {processCell}=await import('../../tools/gfx/ring_lib/cell.mjs');
const {validateCityxGfx,decodeCityxDocument}=await import('../../tools/gfx/cityx_schema.mjs');
const {shape}=await import('../../tools/gfx/xb1_lib/geometry.mjs');
const {frontage,roadIndex}=await import('../../js/gfx/kits/signature.js');

async function build(height,floors){
  const scratch=fs.mkdtempSync(path.join(process.cwd(),'.r1af-height-'));
  try{
    const rowsDir=path.join(scratch,'rows'),contextDir=path.join(scratch,'contexts'),workDir=path.join(scratch,'cell');
    fs.mkdirSync(rowsDir);fs.mkdirSync(contextDir);
    const footprint=[[2000,0],[2005,0],[2005,12],[2000,12]];
    const row={id:'fixture',src:'ring',footprint,...shape(footprint),floors,height,tags:{},rb:null,lm:false,ring:'ringA',cells:['4,0'],seed16:1,eligibleRing:true};
    Object.assign(row,frontage(row,roadIndex([])));
    row.edgeRoles=footprint.map((_,i)=>i===row.frontEdge?'front':'side');
    fs.writeFileSync(path.join(rowsDir,'4,0.ndjson'),JSON.stringify(row)+'\n');
    const measured=await processCell({key:'4,0',rowsDir,contextDir,ringData:'tools/data/ring',workDir,retain:true});
    const manifest=JSON.parse(fs.readFileSync(path.join(workDir,'manifest.json')));
    const checked=validateCityxGfx(manifest,{dir:workDir,deep:true});
    assert.equal(checked.ok,true,JSON.stringify(checked.errors));
    assert.equal(measured.records,1);
    const doc=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(workDir,manifest.tiles[0].file)))));
    const plan=doc.kit.plan[0];
    assert.ok(Number.isFinite(plan.height)&&plan.height>0);
    assert.ok(Number.isInteger(plan.floors)&&plan.floors>=1);
    assert.equal(doc.buildings[0][1],plan.height);
    if(Number.isFinite(height)&&height>0)assert.equal(plan.height,height);
    if(Number.isInteger(floors)&&floors>=1)assert.equal(plan.floors,floors);
    return plan;
  }finally{fs.rmSync(scratch,{recursive:true,force:true});}
}

test('ring cell preserves finite height and integer floors',async()=>{
  const plan=await build(10.5,3);
  assert.equal(plan.height,10.5);assert.equal(plan.floors,3);
});
test('ring cell derives missing height from the existing layout with integer floors',async()=>{
  for(const height of [null,undefined]){const plan=await build(height,3);assert.equal(plan.height,plan.eave);}
});
test('ring cell derives missing floors from finite height',async()=>{
  for(const [height,expected]of [[10.5,3],[1,1],[250,60]]){
    const plan=await build(height,null);assert.equal(plan.floors,expected);
  }
});
test('ring cell derives height and per-class floors when both are missing',async()=>{
  for(const value of [null,undefined]){const plan=await build(value,value);assert.equal(plan.height,plan.eave);}
});
