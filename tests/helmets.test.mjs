import test from 'node:test';
import assert from 'node:assert/strict';
import { HELMETS, HELMET_STYLES, HELMET_COLORS, DEFAULT_HELMET, equippedHelmet, helmetColor, wearsHelmet, helmetLOD } from '../js/shared/helmets.js';
test('catalog is immutable, default is unique, future styles reserved and nothing sold', () => {
  assert.equal(HELMETS.filter(h => h.default).length, 1);
  assert.equal(DEFAULT_HELMET.id, 'mu-co-ban');
  assert.deepEqual(HELMET_STYLES, ['nua-dau', 'ba-phan-tu', 'fullface', 'xe-dap']);
  for (const h of HELMETS) { assert.ok(h.vi && h.en && HELMET_STYLES.includes(h.style)); assert.equal(h.price, null); assert.ok(Object.isFrozen(h)); }
  assert.ok(Object.isFrozen(HELMETS) && Object.isFrozen(HELMET_COLORS));
});
test('absent, malformed and unknown selections default; equipped takes priority and colors are allowlisted', () => {
  for (const p of [null, {}, { appearance: {} }, { equipped: { helmet: 'unknown' } }, { appearance: { helmet: 42 } }]) assert.equal(equippedHelmet(p), DEFAULT_HELMET);
  assert.equal(equippedHelmet({ appearance: { helmet: 'mu-co-ban' } }), DEFAULT_HELMET);
  assert.equal(helmetColor({ equipped: { helmet: { id: 'mu-co-ban', color: HELMET_COLORS[4] } } }), HELMET_COLORS[4]);
  assert.equal(helmetColor({ equipped: { helmet: { id: 'mu-co-ban', color: 'red' } } }), HELMET_COLORS[0]);
  for (let i = 0; i < 512; i++) { assert.ok(HELMET_COLORS.includes(helmetColor(null, i))); assert.equal(helmetColor(null, i), helmetColor(null, i + 256)); }
});
test('only mounted drivers and passengers on every two-wheeler wear helmets outside', () => {
  for (const type of ['motorbike','moto','scooter','underbone','bigscooter','electric','ebike','e-bike','bike','bicycle']) for (const role of ['driver','passenger']) {
    assert.equal(wearsHelmet({mounted:true,type,role}),true);
    assert.equal(wearsHelmet({mounted:true,type,role,indoors:true}),false);
    assert.equal(wearsHelmet({mounted:false,type,role}),false);
  }
  for (const type of ['car','taxi','bus','cyclo','boat',null,undefined,'walk']) for (const role of ['driver','passenger']) assert.equal(wearsHelmet({mounted:true,type,role}),false);
  assert.equal(wearsHelmet({mounted:true,type:'bike',role:'pedestrian'}),false);
  assert.equal(wearsHelmet(),false);
});
test('LOD follows device tier and retains the existing kit at distance', () => {
  for (const tier of [0,1,2,3]) { assert.equal(helmetLOD(tier),tier>=2?'detailed':'simple'); assert.equal(helmetLOD(tier,true),'kit'); }
});
