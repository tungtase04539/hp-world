import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountMarket, mount} from '../../js/jobs4/service/market.js';
import {mountServiceJob, serviceMiniGames} from '../../js/jobs4/service/index.js';
import {marketPlugin, marketProgress} from '../../js/shared/v2/jobs/service/market.js';
import {customerMood} from '../../js/shared/v2/jobs/service/market_sim.js';
import {SERVICE_DESIGN} from '../../js/shared/v2/jobs/service/design.js';
import {scanJsLiterals} from '../../tools/check_i18n_js.mjs';
import {host, drive, through} from './fixtures/nx239/market_host.mjs';

const GOODS = {rau: 'Vegetables', cu: 'Roots', qua: 'Fruit', kho: 'Dry goods', ca: 'Fish', tom: 'Shrimp'};
const RANKS = {hoc_viec: 'Apprentice', tho: 'Worker', tho_ca: 'Senior worker', chu: 'Owner'};
const MOODS = {vui: ['Happy', 'Vui'], thich: ['Interested', 'Thích'], phan_van: ['Unsure', 'Phân vân'], ngai: ['Hesitant', 'Ngại'], bo_di: ['Leaving', 'Bỏ đi']};
const source = () => fs.readFileSync(new URL('../../js/jobs4/service/market.js', import.meta.url), 'utf8');

test('NX239 failing-first: real English market greets and names the scale without changing task identity or grams', () => {
  const h = host(), before = JSON.stringify(h.task), c = h.task.customers[0];
  try {
    assert.equal(h.task.jobId, 'ban_hang_cho'); assert.equal(h.task.kind, 'service_task');
    assert.deepEqual({greet: h.action('greet').textContent, scale: h.node('.g6-market-dial').getAttribute('aria-label')},
      {greet: 'Greet', scale: '0 / ' + c.targetG + ' g · exact ±2% · guide zone ±50 g'});
    through(h, 'greet');
    assert.equal(h.log.at(-1).payload.customerId, c.id);
    assert.equal(marketProgress(h.log, h.task, h.now).state.customers[0].grams, 0);
    assert.equal(JSON.stringify(h.task), before);
  } finally { h.mounted.dispose(); }
});

test('NX239 caller: unchanged service dispatcher forwards en, supplied kit and ports; I1 common carries lang', () => {
  const h = host({mount: options => mountServiceJob({...options, enabled: true, jobId: options.task.jobId}), documentLang: 'en'});
  try {
    assert.equal(serviceMiniGames.ban_hang_cho, mountMarket); assert.equal(mount, mountMarket);
    assert.equal(h.action('greet').textContent, 'Greet');
    assert.equal(h.calls.find(call => call.kind === 'MiniGameFrame').props.title, 'Market selling · Worker');
    through(h, 'scale', 'touch');
    assert.equal(h.log.at(-1).payload.portionId, 'scoop'); assert.equal(h.live, h.task.props.length + 2);
    assert.ok(h.sounds.some(sound => sound.id === 'sfx-scale-clank'));
    const integration = fs.readFileSync(new URL('../../js/v2/integration/jobs.js', import.meta.url), 'utf8');
    assert.match(integration, /lang=doc\?\.documentElement\?\.lang==='en'\?'en':'vi'/);
    assert.match(integration, /const common=\{enabled:true,root,task,kit,tables,lang/);
    assert.match(integration, /if\(group==='service'\)ui=mountServiceJob\(\{\.\.\.serviceMount,\.\.\.common/);
  } finally { h.mounted.dispose(); }
  assert.equal(h.live, 0);
});

for (const lang of [undefined, null, 'vi', 'EN', 'en-US', 'fr', true]) {
  test('NX239 language selection: only exact en opts in (' + String(lang) + ')', () => {
    const h = host({lang, documentLang: 'en'});
    // Explicitly remove the fixture default for the missing-value case.
    if (lang === undefined) { h.mounted.dispose(); delete h.options.lang; h.mounted = mountMarket(h.options); }
    try {
      assert.equal(h.action('greet').textContent, 'Chào');
      assert.equal(h.action('goods').getAttribute('aria-label'), 'Chọn hàng để bày');
      assert.equal(h.node('.g6-market-tabs').textContent, 'BàyBánCân');
      assert.equal(h.node('.g6-market-tolerances').textContent, 'Cân: chuẩn ±2% · khá ±5%');
      assert.equal(h.node('.g6-market-dial').getAttribute('aria-label'), '0 / ' + h.task.customers[0].targetG + ' g · chuẩn ±2% · vùng nền ±50 g');
    } finally { h.mounted.dispose(); }
  });
}

for (const [rank, rankName] of Object.entries(RANKS)) for (const input of ['keyboard', 'touch']) {
  test('NX239 ' + rank + '/' + input + ': English phases, exact payload/plan/sound/scene parity, completion and disposal', () => {
    const en = host({rank}), vi = host({rank, lang: 'vi'}), before = JSON.stringify(en.task), gramLabels = new Set(), phases = new Set();
    try {
      assert.equal(en.calls.find(call => call.kind === 'MiniGameFrame').props.title, 'Market selling · ' + rankName);
      assert.deepEqual(Object.keys(GOODS).sort(), en.task.goods.map(good => good.id).sort());
      assert.deepEqual(en.action('goods').children.map(option => [option.value, option.textContent]), en.task.goods.map(good => [good.id, GOODS[good.id]]));
      assert.deepEqual(en.root.querySelectorAll('[data-good]').map(node => node.textContent), en.task.goods.map(good => GOODS[good.id]));
      assert.equal(en.node('.g6-market-tabs').textContent, 'DisplaySellWeigh');
      assert.equal(en.node('.g6-market-tabs').getAttribute('aria-label'), 'Stages');
      assert.equal(en.node('.g6-market-work').getAttribute('aria-label'), 'Green steel stall 2.4 × 2.4 m');
      const actions = ['goods', ...en.task.slots.map(slot => 'slot-' + slot.id), 'offer', 'weigh', 'wrap',
        ...en.task.portions.flatMap(portion => ['portion-' + portion.id + '-plus', 'portion-' + portion.id + '-minus']),
        'offer-slider', 'offer-value', 'deal', 'greet', 'complete', 'tab-0', 'tab-1', 'tab-2', 'cancel', 'left-handed', 'tap-to-hold'].sort();
      assert.deepEqual(en.root.querySelectorAll('[data-service-action]').map(node => node.getAttribute('data-service-action')).sort(), actions);
      assert.deepEqual(en.root.querySelectorAll('[data-service-slot]').map(node => node.getAttribute('data-service-slot')).sort(), ['gaugeSide', 'jobChip', 'leave', 'quality', 'step', 'timer']);
      assert.deepEqual(en.scenes, vi.scenes);
      const plan = en.mounted.qaPlan({input}); assert.deepEqual(plan, vi.mounted.qaPlan({input}));
      assert.equal(typeof en.mounted.update, 'function'); assert.ok(Object.isFrozen(en.mounted));
      phases.add(en.mounted.inspect().phase);
      for (const action of plan) {
        if (action.selector === '[data-service-action="complete"]') {
          for (const h of [en, vi]) h.at(h.task.durationMs - 1);
          assert.equal(en.node('.g6-market-hint').textContent, 'Preparing to close the stall');
          assert.equal(en.action('complete').disabled, true);
          en.at(en.task.durationMs);
          assert.equal(en.node('.g6-market-hint').textContent, 'Close the stall to end your shift');
        }
        drive(en, action); drive(vi, action); phases.add(en.mounted.inspect().phase);
        assert.deepEqual(en.mounted.inspect(), vi.mounted.inspect());
        if (en.mounted.inspect().phase === 'weigh') gramLabels.add(en.node('.g6-market-scale-word').textContent);
      }
      assert.deepEqual([...phases], ['display', 'sell', 'weigh', 'complete']);
      assert.ok([...gramLabels].some(label => / g · exact ±2%$/.test(label)));
      assert.equal(en.finished, 1); assert.equal(en.mounted.inspect().completed, true);
      assert.equal(en.node('.g6-market-hint').textContent, 'Shift done · awaiting result');
      assert.equal(en.node('.g6-market-customer').textContent, 'No more customers');
      assert.equal(en.node('.g6-market-mood').getAttribute('aria-label'), 'Waiting for customer · 0/5');
      assert.equal(en.action('complete').disabled, true);
      assert.equal(JSON.stringify(en.log), JSON.stringify(vi.log)); assert.deepEqual(en.sounds, vi.sounds);
      assert.equal(JSON.stringify(en.task), before); assert.equal(JSON.stringify(vi.task), before);
      const result = marketPlugin.score(en.log, en.task); assert.equal(result.valid, true); assert.equal(result.quality, 1.25);
      assert.equal(en.sounds.filter(sound => sound.id === 'sfx-bag-rustle').length, en.task.customers.length);
      const retained = en.action('complete'), count = en.log.length;
      en.mounted.dispose(); en.mounted.dispose(); retained.dispatchEvent({type: 'click'}); en.key('KeyC');
      assert.equal(en.log.length, count); assert.equal(en.live, 0); assert.equal(en.stops, 1);
      assert.equal(en.root.children.length, 0); assert.ok(en.doc.nodes.every(node => [...node.listeners.values()].every(set => set.size === 0)));
    } finally { en.mounted.dispose(); vi.mounted.dispose(); }
  });
}

test('NX239 dynamic customer/cue/ARIA copy follows greet, offer, deal, weigh and wrap', () => {
  const h = host();
  try {
    assert.equal(h.node('.g6-market-hint').textContent, 'Fill all six slots · matching goods attract more customers');
    assert.equal(h.node('.g6-market-appeal').textContent, 'Stall: appeal 0/5 ▱▱▱▱▱');
    assert.equal(h.action('offer').textContent, 'Offer · O'); assert.equal(h.action('deal').textContent, 'Agree');
    assert.equal(h.action('weigh').textContent, 'Read scale · W'); assert.equal(h.action('wrap').textContent, 'Wrap · B');
    assert.equal(h.action('complete').textContent, 'Close stall · C');
    const waits = new Set();
    for (const action of h.mounted.qaPlan()) {
      const recorded = h.log.length;
      drive(h, action);
      if (h.log.length === recorded) continue;
      const kind = h.log.at(-1)?.kind, hint = h.node('.g6-market-hint').textContent;
      const prefix = kind === 'place' && h.log.length === h.task.slots.length ? 'Greet customer' : {greet: 'Offer', offer: 'Agree price', deal: 'Read scale', weigh: 'Wrap goods'}[kind];
      if (prefix && h.log.at(-1).payload.customerId !== h.task.customers.at(-1).id) {
        assert.match(hint, new RegExp('^' + prefix + ' in [1-9][0-9]* s$')); waits.add(prefix);
      }
      if (kind === 'greet') {
        const state = marketProgress(h.log, h.task, h.now).state, customer = h.task.customers[state.current];
        assert.equal(h.node('.g6-market-customer').textContent, 'Customer ' + (state.current + 1) + ' · needs ' + customer.targetG + ' g');
        assert.equal(h.node('[data-service-slot="step"]').textContent, 'Customer ' + (state.current + 1) + '/' + h.task.customers.length);
        assert.equal(h.node('.g6-market-mood').getAttribute('aria-label'), MOODS[state.mood.id][0] + ' · ' + state.mood.segments + '/5');
      }
    }
    assert.deepEqual([...waits].sort(), ['Agree price', 'Greet customer', 'Offer', 'Read scale', 'Wrap goods']);
  } finally { h.mounted.dispose(); }
});

test('NX239 all current mood IDs translate in updates and ARIA while simulator labels stay Vietnamese', () => {
  const seen = [];
  for (let index = 0; index < Object.keys(MOODS).length; index++) {
    const task = structuredClone(marketPlugin.makeTask('nx239-moods', 'tho')); task.customers[0].baseMood = index;
    const h = host({task}), before = JSON.stringify(task);
    try {
      through(h, 'greet'); const state = marketProgress(h.log, task, h.now).state, [english, vietnamese] = MOODS[state.mood.id]; seen.push(state.mood.id);
      assert.equal(h.node('.g6-market-mood').textContent, english);
      assert.equal(h.node('.g6-market-mood').getAttribute('aria-label'), english + ' · ' + (5 - index) + '/5');
      assert.equal(h.root.querySelectorAll('.g6-market-mood-segment').filter(node => node.getAttribute('data-filled') === 'true').length, 5 - index);
      assert.equal(state.mood.label, vietnamese); assert.equal(JSON.stringify(task), before);
      const {arrivalMs} = task.customers[0];
      const actual = customerMood({...task.customers[0], baseMood: index}, [{kind: 'greet', atMs: arrivalMs, payload: {customerId: task.customers[0].id}}], {appeal: 5, nowMs: arrivalMs});
      assert.equal(actual.id, state.mood.id); assert.equal(actual.steps, Object.keys(MOODS).length);
    } finally { h.mounted.dispose(); }
  }
  assert.deepEqual(seen, Object.keys(MOODS));
});

for (const rank of ['tho', 'tho_ca']) test('NX239 freshness: empty, fresh and fading outcomes for ' + rank, () => {
  const h = host({rank});
  try {
    assert.ok(h.root.querySelectorAll('.g6-market-fresh').every(node => node.textContent === 'Empty slot'));
    for (const action of h.mounted.qaPlan().filter(action => action.code?.startsWith('Digit') || action.type === 'select')) drive(h, action);
    assert.ok(h.root.querySelectorAll('.g6-market-fresh').every(node => node.textContent === 'Fresh |'));
    assert.equal(h.node('.g6-market-appeal').textContent, 'Stall: appeal 5/5 ▰▰▰▰▰');
    h.at(200000);
    for (const slot of h.task.slots) {
      const good = h.task.goods.find(good => good.id === slot.goodId), cell = h.action('slot-' + slot.id);
      assert.equal(cell.textContent, 'Slot ' + (slot.id + 1) + ' · ' + GOODS[good.id] + ' ✓' + (h.task.seafood && good.seafood ? 'Fading /' : 'Fresh |'));
    }
    for (let tab = 0; tab < 3; tab++) {
      h.action('tab-' + tab).dispatchEvent({type: 'click'});
      assert.equal(h.action('tab-' + tab).getAttribute('aria-pressed'), 'true');
      assert.equal(h.node(['.g6-market-display', '.g6-market-sell', '.g6-market-weigh'][tab]).hidden, false);
    }
  } finally { h.mounted.dispose(); }
});

for (const available of [false, true]) for (const lang of ['en', 'vi']) test('NX239 normalized price, money=' + available + ', locale=' + lang, () => {
  const design = structuredClone(SERVICE_DESIGN);
  design.marketGoods = {...design.marketGoods, normalizedBand: [.2, .8], ...(available ? {displayOnly: true, currency: 'đ', band: [10000, 30000], source: {fixture: 'self-made display price'}} : {})};
  const h = host({lang, ctx: {design}}), before = JSON.stringify(h.task);
  try {
    for (const name of ['offer-slider', 'offer-value']) assert.equal(h.action(name).getAttribute('aria-label'), lang === 'en' ? 'Normalized price' : 'Giá chuẩn hóa');
    h.action('offer-slider').value = '.5'; h.action('offer-slider').dispatchEvent({type: 'input'});
    assert.equal(h.action('offer-value').value, '.5');
    assert.equal(h.node('.g6-market-price-word').textContent, lang === 'en'
      ? '50% of band · ' + (available ? '20,000 đ (display only)' : 'price in đ: no data')
      : '50% dải · ' + (available ? '20.000 đ (chỉ hiển thị)' : 'giá đ: chưa có dữ liệu'));
    h.action('offer-value').value = '.8'; h.action('offer-value').dispatchEvent({type: 'input'});
    assert.equal(h.action('offer-slider').value, '.8');
    assert.match(h.node('.g6-market-price-word').textContent, /^100%/);
    h.action('offer-value').value = 'invalid'; h.action('offer-value').dispatchEvent({type: 'input'});
    assert.equal(h.node('.g6-market-price-word').textContent, lang === 'en' ? 'Invalid price' : 'Giá không hợp lệ');
    assert.equal(JSON.stringify(h.task), before); assert.deepEqual(h.log, []);
  } finally { h.mounted.dispose(); }
});

test('NX239 scale: grams, units, dial angles, add/remove keys and touch keep exact calibrated payloads', () => {
  const h = host();
  try {
    through(h, 'deal'); const c = h.task.customers[0], delay = h.task.retryDelayMs + h.task.validation.minReactionMs + 1;
    h.at(c.scaleMs + h.task.validation.minReactionMs + 1);
    const start = h.now;
    for (const [index, code, grams] of [[0, 'ArrowUp', 100], [1, 'ArrowDown', 0], [2, 'KeyA', 1], [3, 'KeyZ', 0]]) {
      h.at(start + index * delay); h.key(code);
      assert.equal(h.node('.g6-market-scale-word').textContent, grams + ' / ' + c.targetG + ' g · exact ±2%');
      assert.equal(h.node('.g6-market-dial-needle').style.transform, 'rotate(' + (grams / c.targetG - 1) * 90 + 'deg)');
    }
    for (const [index, suffix, grams] of [[4, 'plus', 1], [5, 'minus', 0]]) {
      h.at(start + index * delay); const button = h.action('portion-grain-' + suffix);
      assert.equal(button.textContent, (suffix === 'plus' ? '+' : '−') + '1 g'); button.dispatchEvent({type: 'click'});
      assert.equal(marketProgress(h.log, h.task, h.now).state.customers[0].grams, grams);
    }
    assert.deepEqual(h.log.slice(-6).map(event => event.payload), [
      ...['scoop', 'grain', 'grain'].flatMap(portionId => [1, -1].map(direction => ({customerId: c.id, portionId, direction, role: 'bay'}))),
    ]);
    const half = 90 * h.task.scaleCueG / c.targetG;
    assert.equal(h.node('.g6-market-dial').style['--scale-low'], String(90 - half) + 'deg');
    assert.equal(h.node('.g6-market-dial').style['--scale-high'], String(90 + half) + 'deg');
    const count = h.log.length; h.at(h.now + delay); h.key('ArrowUp', h.action('offer-value')); h.key('ArrowUp', h.input, true); assert.equal(h.log.length, count);
  } finally { h.mounted.dispose(); }
});

for (const role of ['bay', 'chao']) for (const input of ['keyboard', 'touch']) test('NX239 stall_pair ' + role + '/' + input + ': controls enforce roles and seeded NPC work still completes', () => {
  const h = host({ctx: {groupTask: 'stall_pair', role}}), vi = host({lang: 'vi', ctx: {groupTask: 'stall_pair', role}});
  try {
    assert.equal(h.action('slot-0').disabled, role === 'chao');
    h.at(h.task.customers[0].arrivalMs + h.task.validation.minReactionMs + 1);
    assert.equal(h.action('greet').disabled, role === 'bay');
    const count = h.log.length; h.key(role === 'bay' ? 'Space' : 'Digit1'); assert.equal(h.log.length, count);
    // Recreate to drive both plans from the same monotonic origin.
    h.mounted.dispose();
    const fresh = host({ctx: {groupTask: 'stall_pair', role}});
    try {
      for (const action of fresh.mounted.qaPlan({input})) { drive(fresh, action); drive(vi, action); }
      assert.equal(fresh.finished, 1); assert.equal(marketPlugin.score(fresh.log, fresh.task).valid, true);
      assert.ok(fresh.log.every(event => event.payload.role === role)); assert.equal(JSON.stringify(fresh.log), JSON.stringify(vi.log));
    } finally { fresh.mounted.dispose(); }
  } finally { h.mounted.dispose(); vi.mounted.dispose(); }
});

test('NX239 task/prose bilingual values win, proper names and unknown goods use labelled fallbacks', () => {
  const task = structuredClone(marketPlugin.makeTask('nx239-authored', 'tho'));
  task.goods[0].label = {vi: 'Rau theo nhiệm vụ', en: 'Task greens'};
  task.goods[1].label = {vi: 'Củ theo nhiệm vụ'};
  task.goods[4].label = 'Cá thu';
  const last = task.goods.at(-1), oldId = last.id; last.id = 'unknown_species'; last.label = 'Cá thu';
  for (const slot of task.slots) if (slot.goodId === oldId) slot.goodId = last.id;
  // This case inspects presentation only; existing encoded script IDs remain untouched.
  const before = JSON.stringify(task), prose = {get: id => id === task.goods[1].id ? {title: {vi: 'Củ trong sổ', en: 'Book roots'}} : id === task.goods[3].id ? {title: {vi: 'Hải Phòng'}} : null};
  const h = host({task, prose});
  try {
    assert.deepEqual(h.action('goods').children.map(option => option.textContent), ['Task greens', 'Book roots', 'Fruit', 'Goods · Hải Phòng', 'Goods · Cá thu', 'Goods · Cá thu']);
    assert.equal(h.action('goods').children.at(-1).value, 'unknown_species');
    assert.equal(h.root.querySelectorAll('[data-good]').at(-1).textContent, 'Goods · Cá thu');
    assert.equal(JSON.stringify(task), before);
  } finally { h.mounted.dispose(); }
  const missing = structuredClone(task); missing.goods.at(-1).label = null;
  const fallback = host({task: missing});
  try { assert.equal(fallback.action('goods').children.at(-1).textContent, 'Goods · unknown_species'); }
  finally { fallback.mounted.dispose(); }
});

test('NX239 lifetime: drag/card keyboard, cancellation, settings, remount and local paired catalogue', () => {
  const h = host();
  try {
    const card = h.node('[data-good="rau"]'); card.dispatchEvent({type: 'keydown', code: 'Enter'}); assert.equal(h.action('goods').value, 'rau');
    card.dispatchEvent({type: 'pointerdown', pointerId: 1}); assert.equal(h.mounted.inspect().dragging, true);
    h.node('.g6-market-work').dispatchEvent({type: 'pointercancel', pointerId: 1}); assert.equal(h.mounted.inspect().dragging, false);
    h.mounted.setSettings({leftHanded: true, reducedMotion: true}); assert.equal(h.node('[data-service-job="ban_hang_cho"]').getAttribute('data-motion'), 'reduced');
    h.key('Escape'); assert.equal(h.cancelled, 1); assert.equal(h.live, 0);
    const cssCount = h.doc.head.children.length, remount = mountMarket(h.options); remount.dispose();
    assert.equal(h.doc.head.children.length, cssCount); assert.equal(h.root.children.length, 0);
    assert.ok(h.doc.nodes.every(node => [...node.listeners.values()].every(set => set.size === 0)));
    const text = source(); assert.deepEqual(scanJsLiterals(text, {file: 'js/jobs4/service/market.js'}), []);
    assert.match(text, /export function mountMarket\(/); assert.match(text, /export \{ mountMarket as mount \}/);
    assert.doesNotMatch(text, /\.g6-feedback-word|languagechange|MutationObserver|setInterval|setTimeout/);
  } finally { h.mounted.dispose(); }
});
