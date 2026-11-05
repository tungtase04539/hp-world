import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScenes, validateScenes, resolveCamera, conditionToHook, findKtt } from '../tools/qa/gfx/golden_lib.mjs';
import { LM, ROADS_DT } from '../js/mapdata.js';
import { STYLE, decodeRB } from '../js/buildings_data.js';
import { RB_B64 } from '../js/buildings_real.js';
const json=await loadScenes(), footprints=decodeRB(RB_B64), ctx={LM,roads:ROADS_DT,footprints};
test('golden scenes: owner conditions and dates are exact',()=>{
  assert.equal(json.schema,'hp-golden-scenes/1');assert.deepEqual(json.scenes.map(s=>s.id),['C1','C2','C3','C4','C5','C6','C7','C8']);
  const expected=[['17:20','clear','21:00','clear'],['12:00','clear','19:30','clear'],['07:00','cloudy','07:00','drizzle'],['05:45','fog','18:15','clear'],['20:30','showers','10:00','cloudy'],['17:40','clear','22:00','clear'],['08:30','clear','08:30','clear'],['15:30','cloudy','18:00','clear']];
  // XB10a: XD6 sunset dates; XD4 seasons overrides C7 variant only (E10 scope).
  json.scenes.forEach((s,i)=>{const {main:a,variant:b}=s.conditions;assert.deepEqual([a.hour,a.weather,b.hour,b.weather],expected[i]);assert.equal(a.date,i===6?'2026-06-10':'2026-10-04');assert.equal(b.date,i===6?'2026-12-28':[3,7].includes(i)?'2026-06-20':'2026-10-04');});
  assert.equal(json.scenes[4].conditions.variant.wetness,.6);
});
test('golden scenes: anchors, road distances, land, footprints and camera heights pass',()=>assert.deepEqual(validateScenes(json,ctx),[]));
test('golden scenes: KTT subject is decoded by named style within core',()=>{
  const s=json.scenes[7], b=findKtt(s.anchor,LM,footprints);assert.equal(footprints.style[b.index],STYLE.KTT);assert.ok(b.distance<.01);assert.ok(Math.hypot(b.x-LM.opera[0],b.z-LM.opera[1])<=1200);
});
test('golden scenes: resolution follows regenerated landmarks and bike geometry',()=>{
  for(const s of json.scenes) for(const key of ['walk','bike','high']){
    const a=resolveCamera(s,key,LM), moved=Object.fromEntries(Object.entries(LM).map(([k,[x,z]])=>[k,[x+13,z-7]])),b=resolveCamera(s,key,moved);
    assert.ok(Math.abs(b.eye[0]-a.eye[0]-13)<1e-8);assert.ok(Math.abs(b.target[2]-a.target[2]+7)<1e-8);
    if(key==='bike'){assert.ok(Math.abs(Math.hypot(a.eye[0]-a.target[0],a.eye[2]-a.target[2])-10)<1e-8);assert.ok(Math.abs(a.eye[1]-a.target[1]-10*Math.tan(.3))<1e-8);}
  }
  assert.deepEqual(conditionToHook(json.scenes[4].conditions.variant),{time:10/24,weather:'cloudy',date:{month:10,day:4},wetness:.6});
});
test('golden scenes: rejects unknown keys, unsafe weather and blocked walk',()=>{
  const d=structuredClone(json);d.scenes[0].cameras.walk.lm='absent';d.scenes[1].conditions.main.weather='thunderstorm';d.scenes[4].anchor.road='absent';d.scenes[7].cameras.high.eyeAboveGround=60;d.scenes[2].cameras.bike.dx=-31;d.scenes[2].cameras.bike.dz=-66;
  d.scenes[5].cameras.walk.dz=162;
  const errors=validateScenes(d,ctx).join('\n');for(const term of ['walk landmark','main weather','unknown road','high height','bike target outside road','walk inside carriageway'])assert.ok(errors.includes(term));
});


test('golden repaired cameras: waterfront direction and curb offsets preserve scene intent',()=>{
  const at=id=>json.scenes.find(s=>s.id===id),water=resolveCamera(at('C4'),'walk',LM);
  assert.ok(water.target[0]>water.eye[0]+90,'C4 looks east across the water');
  const c2=resolveCamera(at('C2'),'walk',LM);assert.ok(Math.hypot(c2.eye[0]-22,c2.eye[2]-213)>20,'C2 leaves parked-bike pocket');
  const c5=resolveCamera(at('C5'),'walk',LM);assert.ok(c5.eye[2]<-452,'C5 steps away from south facade');
  assert.deepEqual(validateScenes(json,ctx),[]);
});
