import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {streetInputs} from '../tools/qa/gfx/xb2b_probe.mjs';
import {streetNightEquality} from '../tools/qa/gfx/xb2bcfufu.mjs';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {buildLod1Chunks,cardWindowCells} from '../js/gfx/kits/lod1.js';
import {nightSample,nightProbability,NIGHT_RULES} from '../js/gfx/kits/night.js';
import cards from '../js/gfx/kits/cards_data.js';

const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
const identity=cell=>[cell.hash,cell.floor,cell.bay,...cell.night,...cell.glow].join(':');
const near=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-5);
function lit(cell,hour){
 let probability=nightProbability(hour,NIGHT_RULES[cell.night[0]])*cell.night[1];
 if(cell.glow[0]>.5&&cell.glow[0]<1.5&&(cell.floor===0||cell.glow[3]>.5&&hour>=20&&hour<22))probability=cell.night[1];
 if(cell.glow[0]>1.5)probability=cell.glow[2];
 return nightSample(cell.hash,cell.floor,cell.bay,hour).draw<probability;
}

test('XB2b real core street keeps every LOD0 opening, identity and lit set on all four profiles',async()=>{
 const inputs=await streetInputs();assert.equal(inputs.length,16);
 assert.deepEqual([...new Set(inputs.map(i=>i.kitRaw.family))].sort(),['fr_shop','tube_90s','tube_old']);
 for(const profile of ['T3','T2','T2M','T1'])for(const input of inputs){
  const source=buildBuildingChunks(input,{profile,catalog}),original=cardWindowCells(input,{profile,catalog});
  const mapped=buildLod1Chunks(input,{profile,cards,catalog}).chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells);
  for(const cell of original){
   const at=Array.from({length:source.emit.positions.length/12},(_,i)=>i*4).find(v=>near(Array.from(source.emit.positions.slice(v*3,(v+4)*3)),cell.vertices.flat()));
   assert.notEqual(at,undefined,profile+'/'+input.rec.id+'/'+cell.key+' absent from full LOD0');
   assert.equal(source.emit.kitWin[at],cell.hash);
   assert.deepEqual(Array.from(source.emit.kitWinFB.slice(at*2,at*2+2)),[cell.floor,cell.bay]);
   assert.ok(mapped.some(other=>other.key===cell.key&&near(other.vertices.flat(),cell.vertices.flat())),profile+'/'+input.rec.id+'/'+cell.key+' absent from LOD1');
  }
  for(const hour of [0,5,18,20,23]){
   const set=rows=>[...new Set(rows.filter(c=>lit(c,hour)).map(identity))].sort();
   assert.deepEqual(set(mapped),set(original),profile+'/'+input.rec.id+'/'+hour);
  }
 }
});

// The visible-set assertion is intentionally independent of the metadata test.
// Run with XB2B_STREET_NIGHT_OUT=<external evidence directory>; any remaining
// missing or extra raster ID fails, including single-pixel edge slits.
test('XB2b visible street night lit sets equal at 0, 30 and 60 degrees',{
 skip:process.env.XB2B_STREET_NIGHT_OUT?false:'ENV: set XB2B_STREET_NIGHT_OUT for the serial Chromium street gate'
},async()=>{
 const result=await streetNightEquality(process.env.XB2B_STREET_NIGHT_OUT,process.env.XB2B_STREET_CATALOG);
 assert.equal(result.rows.length,12);
 assert.deepEqual(result.errors,[]);
 assert.equal(result.idOcclusion.pass,true,'unlit panes must still occlude lit windows in the ID pass');
 for(const row of result.rows){
  assert.deepEqual(row.missing,[],row.profile+'/'+row.angle+' missing');
  assert.deepEqual(row.extra,[],row.profile+'/'+row.angle+' extra');
  assert.equal(row.pass,true,row.profile+'/'+row.angle+' positions');
 }
});
