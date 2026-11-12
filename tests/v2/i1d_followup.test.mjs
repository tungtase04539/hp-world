import test from 'node:test';
import assert from 'node:assert/strict';
import {loadI1dPrepared,createI1dFixture} from '../../tools/qa/i1d_fixtures.mjs';
import {withTestDOM} from '../../tools/qa/i1d_test_support.mjs';
import {createI1PhoneKit} from '../../js/v2/phone/kit.js';

const prepared=await loadI1dPrepared();
const use=fn=>withTestDOM(async env=>{
  const f=await createI1dFixture({prepared,storage:env.storage});
  try{return await fn({...env,f});}finally{f.dispose();}
});

test('I1dFU G9 fuel state is rendered as km range without a litre label or bar',()=>use(async({host,f})=>{
  const {mount}=await import('../../js/phone/fleet.js');
  const state=f.registry.solo('fleet').state();assert.equal(state.vehicles[0].fuel,5);
  for(const lang of ['vi','en']){
    const stop=mount(host,{game:f.game,solo:true,lang});
    try{
      await stop.ready;const card=host.querySelector('[data-vehicle-id="vehicle.1"]');assert.ok(card);
      assert.ok(card.textContent.includes(lang==='vi'?'Quãng đường còn lại: 5,0 km':'Range left: 5,0 km'));
      assert.doesNotMatch(card.textContent,/lít|litres|liters/);
      assert.equal(card.querySelectorAll('.v2k-condition').length,1);
      assert.equal(card.querySelectorAll('.v2k-bar').length,1);
      assert.equal(f.registry.solo('fleet').state().vehicles[0].fuel,5,'rendering does not convert or consume fuel');
    }finally{stop();}
  }
}));

test('I1dFU actual unavailable G2 offers show one tier and no invented time/pay/XP',()=>use(async({host,f})=>{
  const {mount}=await import('../../js/phone/jobs4.js');
  const locked=(await f.transport.offers()).jobs.filter(row=>!row.available);assert.ok(locked.length);
  const stop=mount(host,{game:f.game,solo:true,lang:'vi'},{clock:{nowMs:f.now}});
  try{
    await stop.ready;
    for(const offer of locked){
      const card=host.querySelector('[data-job-id="'+offer.jobId+'"]');assert.ok(card,offer.jobId);
      assert.equal(card.querySelector('.v2k-title').textContent,offer.name.vi);
      assert.equal(card.querySelectorAll('.v2k-rank').length,1);
      assert.equal(card.querySelectorAll('.u3-chip').length,1);
      assert.equal(card.querySelector('button'),null);
      assert.equal(card.querySelector('.v2k-actions'),null);
      assert.equal(card.querySelector('.v2k-rank-badge,.v2k-facts,.v2k-expiry,.v2k-place,.v2k-locked-note'),null);
      assert.equal(card.querySelector('.v2k-state').textContent,((await import('../../js/jobs4/board.js')).TEXT[offer.reason]?.vi??'Nghề này chưa khả dụng'));
      assert.equal(card.textContent,offer.name.vi+card.querySelector('.v2k-rank').textContent+((await import('../../js/jobs4/board.js')).TEXT[offer.reason]?.vi??'Nghề này chưa khả dụng'));
      assert.doesNotMatch(card.textContent,/[–—]|\b(?:XP|KN)\b/);
    }
  }finally{stop();}
}));

test('I1dFU origin keeps six sprite art tiles and nonbreaking starting money',()=>use(async({host,f})=>{
  const {mount}=await import('../../js/phone/origin.js');
  const stop=mount(host,{game:f.game,solo:true},{legacy:false,preloaded:true});
  try{
    await stop.ready;const art=host.querySelectorAll('.v2-origin-art');assert.equal(art.length,6);
    for(const tile of art)assert.ok(tile.querySelector('svg use'));
    assert.match(host.querySelector('.v2-origin-sub').textContent,/\d\u00a0đ/);
    assert.doesNotMatch(host.querySelector('.v2-origin-sub').textContent,/\d đ/);
  }finally{stop();}
}));

test('I1dFU real G14 money keeps the currency attached after render and update',()=>withTestDOM(async({doc,host})=>{
  const phone=createI1PhoneKit({enabled:true,doc,tables:prepared.tables});
  try{
    const card=phone.render('TillWidget',{value:150000,cap:350000,total:150000,totalCap:350000,level:1});host.append(card);
    assert.ok(card.textContent.includes('150.000\u00a0đ'));assert.doesNotMatch(card.textContent,/\d đ/);
    phone.update(card,{value:230000});
    assert.ok(card.textContent.includes('230.000\u00a0đ'));assert.doesNotMatch(card.textContent,/\d đ/);
  }finally{phone.dispose();}
}));
