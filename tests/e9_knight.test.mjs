import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {createPieceSet,geometriesForTier} from '../js/act3d/chess-pieces.js';
import {headMetrics,widthAt,costFor} from '../tools/qa/e9/geometry.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/act1f_baseline.json',import.meta.url))),ceilings=[10560,26808,56688,104480];
for(const tier of [1,2,3]){
 test(`E9 Knight principal plan axis TIER ${tier}`,()=>{const m=headMetrics(geometriesForTier(tier)[1]);assert.ok(Math.abs(m.axisDegrees)<=1,`axis ${m.axisDegrees} degrees must be within 1 of X`);});
 test(`E9 Knight head thickness TIER ${tier}`,()=>{const m=headMetrics(geometriesForTier(tier)[1]);assert.ok(m.ratio>=.60&&m.ratio<=.70+1e-5,`thickness ratio ${m.ratio} must be .60–.70`);});
 test(`E9 Knight rear-neck relief retains jaw width TIER ${tier}`,()=>{
  const g=geometriesForTier(tier)[1],nape=widthAt(g,.010,.047),jaw=widthAt(g,-.005,.054);
  assert.ok(nape>0&&nape<=.014,`nape width ${nape} m must be <=14 mm`);
  assert.ok(jaw>=.015,`jaw width ${jaw} m must retain at least 15 mm`);
  assert.ok(jaw-nape>=.002,`jaw/nape widths ${jaw}/${nape} m must differ by >=2 mm`);
 });
 for(const feature of ['muzzle','ear'])test(`E9 Knight ${feature} step TIER ${tier}`,()=>{const m=headMetrics(geometriesForTier(tier)[1])[feature];assert.ok(m.mm>=3-1e-3&&m.mm<=4+1e-3,`${feature} total width step ${m.mm} mm must be 3–4`);assert.ok(m.spanMm<=2.0001,`${feature} step length ${m.spanMm} mm must be <=2`);});
}
for(const tier of [0,1,2,3])test(`E9 submitted geometry budget and base TIER ${tier}`,()=>{const set=createPieceSet({tier});try{const cost=costFor(set);assert.ok(cost.nightTriangles<=ceilings[tier],JSON.stringify(cost));assert.equal(cost.dayCalls,6);assert.equal(cost.nightCalls,tier?12:6);assert.ok(cost.bodyTriangles<= (tier?70000:11000));assert.equal(set.baseYaw('n','light'),-Math.PI/2);assert.equal(set.baseYaw('n','dark'),Math.PI/2);assert.ok(Math.abs(set.heightOf('n')-.075)<1e-7);if(!tier)for(let i=0;i<6;i++)assert.equal(createHash('sha256').update(Buffer.from(geometriesForTier(tier)[i].attributes.position.array.buffer)).digest('hex'),fixture.tier0PositionHashes[i]);}finally{set.dispose();}});
