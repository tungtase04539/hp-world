import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,catalog} from './fixtures/gfx_xb2a/inputs.mjs';
import {cardSurfaces} from '../js/gfx/kits/cards.js';
import {assembleBuilding} from '../js/gfx/kits/assemble.js';
import {cardBakeDetails,paintCardDetails} from '../js/gfx/kits/card_details.js';
import {paintLinear} from '../js/gfx/materials/tokens.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';

test('XB2b bake detail rows keep canonical awning colours and source band heights',()=>{
 const input=fixture('tube_90s',2);
 const preview={...catalog,materials:catalog.materials.map(row=>({...row,cardTokenFallback:true}))};
 const assembly=assembleBuilding({...input,profile:'T3',catalog:preview});
 const rows=cardSurfaces(input,{catalog:preview}).flatMap(surface=>cardBakeDetails(input,surface,{catalog:preview,assembly}));
 const awnings=rows.filter(row=>row.kind==='awning');
 assert.ok(awnings.length>0);
 for(const row of awnings){
  assert.ok(assembly.parts.some(part=>part.key===row.key&&part.mod.startsWith('awn_')));
  assert.ok(row.bounds[3]>row.bounds[1]);
  assert.ok(row.albedo.every(Number.isFinite));
  assert.ok(row.rgb.some(byte=>byte>0));
 }
 const interiors=rows.filter(row=>row.kind==='interior');
 assert.ok(interiors.length>0);
 assert.ok(interiors.every(row=>row.albedo.every((v,i)=>v===paintLinear(KIT_RENDER.interiorDark)[i])));
});

test('XB2b rail is one darker pixel row and interior paint preserves opaque occluders',()=>{
 const w=8,h=8,albedo=new Uint8Array(w*h*4),numeric=new Uint8Array(w*h*4);
 for(let pixel=0;pixel<w*h;pixel++)albedo.set([0,0,0,192],pixel*4);
 albedo.set([40,50,60,128],(7*w+2)*4);
 const interior={kind:'interior',rect:[0,0,1,1],rgb:[38,34,30],onlyEmit:true};
 const rail={kind:'rail',rect:[0,.25,1,.5],rgb:[24,21,18],onlyEmit:true};
 const painted=paintCardDetails(albedo,numeric,w,h,[interior,rail]);
 assert.equal(painted[1].pixelRows[1]-painted[1].pixelRows[0],1);
 assert.equal(painted[1].pixels,w);
 assert.deepEqual([...albedo.slice((7*w+2)*4,(7*w+3)*4)],[40,50,60,128]);
 assert.deepEqual([...albedo.slice(0,4)],[38,34,30,192]);
 const second=albedo.slice(),numbers=numeric.slice();
 paintCardDetails(second,numbers,w,h,[interior,rail]);
 assert.deepEqual(second,albedo);assert.deepEqual(numbers,numeric);
});
