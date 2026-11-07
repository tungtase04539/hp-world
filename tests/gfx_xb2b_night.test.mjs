import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,families,catalog} from './fixtures/gfx_xb2a/inputs.mjs';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {buildLod1Chunks,cardWindowCells,surfaceWindowCells} from '../js/gfx/kits/lod1.js';
import {planCards} from '../tools/gfx/bake_kit_cards.mjs';
import {nightSample,nightProbability,NIGHT_RULES} from '../js/gfx/kits/night.js';

function lit(cell,hour){
 let probability=nightProbability(hour,NIGHT_RULES[cell.night[0]])*cell.night[1];
 if(cell.glow[0]>.5&&cell.glow[0]<1.5&&(cell.floor===0||cell.glow[3]>.5&&hour>=20&&hour<22))probability=cell.night[1];
 if(cell.glow[0]>1.5)probability=cell.glow[2];
 return nightSample(cell.hash,cell.floor,cell.bay,hour).draw<probability;
}
const identity=cell=>[cell.hash,cell.floor,cell.bay,cell.night[0]].join(':');
const near=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-5);
for(const family of families)test('XB2b canonical lit-window sets and positions agree: '+family,async()=>{
 const input=fixture(family),cards=await planCards({inputs:[input],materials:catalog});
 for(const profile of ['T3','T2','T2M','T1']){
  const l0=buildBuildingChunks(input,{profile,catalog}),cells=cardWindowCells(input,{profile,catalog});
  const l1=buildLod1Chunks(input,{profile,cards,catalog}),mapped=l1.chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells);
  const original=[];
  for(const cell of cells){
   // Search the independent full LOD0 upload, including its material/cap/window-token decisions.
   let found=false;
   for(let v=0;v<l0.emit.positions.length/3;v+=4){
    if(!near(Array.from(l0.emit.positions.slice(v*3,(v+4)*3)),cell.vertices.flat()))continue;
    assert.equal(l0.emit.kitWin[v],cell.hash);
    assert.deepEqual(Array.from(l0.emit.kitWinFB.slice(v*2,v*2+2)),[cell.floor,cell.bay]);
    assert.deepEqual(Array.from(l0.emit.kitNight.slice(v*4,v*4+4)),cell.night);
    original.push({...cell,glow:Array.from(l0.emit.kitGlow.slice(v*4,v*4+4))});found=true;break;
   }
   assert.ok(found,profile+'/'+cell.key+' missing from full LOD0');
   assert.ok(mapped.some(c=>c.key===cell.key&&near(c.vertices.flat(),cell.vertices.flat())),profile+'/'+cell.key+' missing at LOD1');
  }
  for(const hour of [0,5,18,20,23]){
   const a=[...new Set(original.filter(c=>lit(c,hour)).map(identity))].sort();
   const b=[...new Set(mapped.filter(c=>lit(c,hour)).map(identity))].sort();
   assert.deepEqual(b,a,profile+'/'+hour+' lit sets');
  }
 }
});

for(const family of families)test('XB2b edge-cell coordinates retain the complete source cell: '+family,async()=>{
 const input=fixture(family),cells=cardWindowCells(input,{profile:'T3',catalog});
 // Some compound families have no scheduled opening in this variant. Their
 // authored edge still exercises the shared rectangle contract explicitly.
 const cell=cells[0]??{edge:0,x0:0,x1:2,y0:0,y1:2,hash:123,floor:0,bay:0};
 const surface={edge:cell.edge,x0:(cell.x0+cell.x1)/2,x1:cell.x1,
  y0:(cell.y0+cell.y1)/2,y1:cell.y1,repeatU:1,repeatV:1};
 const [mapped]=surfaceWindowCells([cell],surface);
 assert.deepEqual(mapped.rect,[0,0,1,1]);
 assert.deepEqual(mapped.fullRect,[-1,-1,2,2]);
 const uv=mapped.fullRect;
 assert.equal(surface.x0+uv[0]*(surface.x1-surface.x0),cell.x0);
 assert.equal(surface.y0+uv[1]*(surface.y1-surface.y0),cell.y0);
 assert.equal(uv[2]*(surface.x1-surface.x0),cell.x1-cell.x0);
 assert.equal(mapped.hash,cell.hash);assert.equal(mapped.bay,cell.bay);
});
