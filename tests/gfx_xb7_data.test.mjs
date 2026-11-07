import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTOR_LOOK as D } from '../js/gfx/actors/look_data.js';
test('XB7 generated XD1 roughness and XD6 wet literals',()=>{
 assert.ok(Object.isFrozen(D));for(const hash of Object.values(D.sources))assert.match(hash,/^[a-f0-9]{64}$/);
 for(const [name,want] of Object.entries({paint:[.25,.45],plastic:[.4,.6],rubber:[.8,.92],glass:[.02,.06],skin:[.45,.55],cloth:[.7,.9]}))assert.deepEqual(D.classes[name].roughness,want); // XD1 veh.* and §1.1
 for(const [id,want] of Object.entries({vehicle_paint:[1,1,.08],rubber_tyre:[.85,1,.4],glass_window:[1,1,.03],plastic_stools_crates:[1,1,.15],cloth_actor:[.7,1.08,.75]})){const r=D.wet.classes[id];assert.deepEqual([r.albedoWetMul,r.satWetMul,r.roughWet],want);} // XD6 wet.classes, exact row ids
 assert.equal(D.wet.vertical,.55);assert.equal(D.wet.underside,.2);assert.equal(D.wet.provisional,true);assert.deepEqual(D.contact,{heightM:.25,minIndirect:.6,provisional:true});assert.equal(D.cheapPath,'standard');
 assert.deepEqual(D.lampClasses.map(c=>c.id),['V_HEAD_HALOGEN','V_HEAD_LED','V_TAIL']);assert.equal(D.lampClasses[0].share,.6);assert.equal(D.lampClasses[1].share,.4);assert.equal(D.lampClasses[0].colorHex,0xffbf7a);assert.equal(D.lampClasses[1].colorHex,0xfff4f1);assert.equal(D.lampClasses[2].colorHex,0xff2a1a);
 assert.equal(D.classIds.length,11);assert.equal(D.classTable.channels.length,29);assert.equal(D.classTable.fixed.glassMaxRoughness,.12);assert.equal(D.classTable.fixed.rubberMaxLum,.03);assert.equal(D.classTable.fixed.rubberMinRoughness,.75);
});
test('XB7 measurement math matches CIEDE2000 published reference pairs',async()=>{
 const {deltaE2000,rgbLab}=await import('../tools/qa/gfx/xb7_compare.mjs');
 for(const [a,b,d]of [[[50,2.6772,-79.7751],[50,0,-82.7485],2.0425],[[50,3.1571,-77.2803],[50,0,-82.7485],2.8615],[[50,2.8361,-74.0200],[50,0,-82.7485],3.4412]])assert.ok(Math.abs(deltaE2000(a,b)-d)<.0001);
 assert.ok(Math.abs(rgbLab([255,255,255])[0]-100)<.0001);assert.equal(deltaE2000(rgbLab([16,32,64]),rgbLab([16,32,64])),0);
});
test('XB7FU calibrated wet ROI includes wetness .6 on vertical, upper and underside faces',async()=>{
 const {surfaceWetness,meanColour}=await import('../tools/qa/gfx/xb7_fu_compare.mjs');
 assert.equal(surfaceWetness(1),.6);assert.equal(surfaceWetness(0),.33);assert.ok(Math.abs(surfaceWetness(-1)-.12)<1e-12);
 const img={width:3,height:2,data:Uint8Array.from([10,20,30,255,50,60,70,255,90,100,110,255,10,20,30,255,50,60,70,255,90,100,110,255])};
 const roi=meanColour(img,[1,0,1,2]);assert.equal(roi.pixels,2);assert.deepEqual(roi.sRGB,[50,60,70]);assert.throws(()=>meanColour(img,[3,0,0,1]),/Empty/);
});
test('XB7FU glass diffuse ceiling derives from XD1 dark sRGB without changing roughness targets',async()=>{
 const {WET_ALBEDO_GLSL}=await import('../js/gfx/actors/look.js'),{srgbToLinear}=await import('../tools/qa/gfx/xb7_compare.mjs');
 const token=D.classes.glass.source.match(/diffuse ceiling (#[a-fA-F0-9]{6})/)[1];assert.equal(token,'#101616');
 const n=parseInt(token.slice(1),16),expected=[n>>>16,n>>>8&255,n&255].map(c=>srgbToLinear(c/255));
 const actual=WET_ALBEDO_GLSL.match(/diffuseColor\.rgb = min\(diffuseColor\.rgb, vec3\(([^)]*)\)\)/)[1].split(',').map(Number);
 actual.forEach((c,i)=>assert.ok(Math.abs(c-expected[i])<1e-8));assert.deepEqual(D.classes.glass.roughness,[.02,.06]);
});
