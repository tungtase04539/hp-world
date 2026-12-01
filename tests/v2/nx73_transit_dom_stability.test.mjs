import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stopBoard, ferryBoard } from '../../js/v2/transit.js';
import { ferryStateAt } from '../../js/shared/v2/world/schedule.js';
import { V2_CLOCK_EPOCH_MS as epoch, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { createTransitUI } from '../../js/v2/transit_ui.js';
import { createTestDocument } from '../../tools/qa/i1d_test_support.mjs';

const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects'].map(k =>
  [k, JSON.parse(readFileSync(new URL('../../content/v2/' + k + '.json', import.meta.url)))]));
const stopId = 'stop.k4.ben_binh';
const busTime = epoch + 60000;
const ferryTime = Math.ceil(epoch + GAME_DAY_S * 1000 * 5 / 24) + 10000;

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function fixture(t, options = {}) {
  const doc = createTestDocument(), actions = [];
  let language = options.language || 'vi';
  const ui = createTransitUI({ tables: options.tables || tables, doc, language: () => language,
    onAction: action => actions.push(action) });
  const root = doc.querySelector('.v2-transit');
  t.after(() => {
    ui.dispose();
    assert.equal(doc.body.children.length, 0, 'disposed UI leaves no root');
    assert.equal(doc.head.children.length, 0, 'disposed UI releases its stylesheet');
  });
  return { doc, ui, root, actions, language: value => { language = value; } };
}

function watch(root) {
  const original = root.replaceChildren;
  let calls = 0;
  root.replaceChildren = function (...nodes) { calls++; return original.apply(this, nodes); };
  return { calls: () => calls };
}

const allNodes = node => [node, ...node.children.flatMap(allNodes)];
const texts = (root, selector) => root.querySelectorAll(selector).map(node => node.textContent);
const capsule = node => ({ text: node.textContent,
  styled: Object.hasOwn(node.style, 'backgroundColor'), colour: node.style.backgroundColor });
function output(root) {
  return { hidden: root.hidden, nodes: allNodes(root).map(node => ({
    tag: node.tagName, className: node.className, text: node.textContent,
    title: node.title, type: node.type, colour: node.style.backgroundColor,
    styled: Object.hasOwn(node.style, 'backgroundColor'),
    role: node.getAttribute('role'), live: node.getAttribute('aria-live'), pressed: node.getAttribute('aria-pressed'),
  })) };
}

function stable(f, first, second, label) {
  f.ui.render(freeze(first));
  const before = output(f.root), nodes = allNodes(f.root), card = f.root.querySelector('.v2-transit-card');
  const rows = f.root.querySelectorAll('.v2-transit-row'), spy = watch(f.root);
  f.ui.render(freeze(second));
  assert.equal(spy.calls(), 0, label + ': invisible changes must not call replaceChildren');
  assert.deepEqual(output(f.root), before, label + ': displayed output is unchanged');
  const after = allNodes(f.root);
  assert.equal(after.length, nodes.length);
  after.forEach((node, i) => assert.equal(node, nodes[i], label + ': retain every node'));
  assert.equal(f.root.querySelector('.v2-transit-card'), card, label + ': retain the live-region card');
  f.root.querySelectorAll('.v2-transit-row').forEach((row, i) => assert.equal(row, rows[i]));
  assert.equal(f.ui.model(), second, label + ': model() exposes the newest input');
}

function changed(f, first, second, verify, prepare = () => {}) {
  f.ui.render(freeze(first));
  const before = output(f.root), old = f.root.children[0], spy = watch(f.root);
  prepare();
  f.ui.render(freeze(second));
  assert.equal(spy.calls(), 1, 'a visible change replaces the rendered content once');
  assert.notEqual(f.root.children[0], old);
  assert.notDeepEqual(output(f.root), before);
  assert.equal(f.ui.model(), second);
  const card = f.root.querySelector('.v2-transit-card');
  if (card) {
    assert.equal(card.getAttribute('role'), 'status');
    assert.equal(card.getAttribute('aria-live'), 'polite');
  }
  verify(f.root);
}

function assertClockSetup(first, second) {
  assert.ok(first.rows.length > 0, 'real schedule produces displayed rows');
  assert.equal(first.rows.length, second.rows.length);
  first.rows.forEach((row, i) => {
    const next = second.rows[i];
    assert.ok(row.waitMs > 61000 && next.waitMs > 61000, 'both waits exceed 61 seconds');
    assert.ok(row.waitMs % 60000 > 2000, 'stay away from the displayed minute boundary');
    assert.equal(row.waitMs - next.waitMs, 1000, 'the raw wait changes by one second');
    assert.equal(row.waitText, next.waitText, 'the displayed wait is identical');
    assert.equal(row.gameClock, next.gameClock, 'the displayed arrival clock is identical');
    assert.equal(row.arrivalMs, next.arrivalMs, 'the arrival occurrence is unchanged');
  });
}

test('NX73 real stopBoard one-second clock delta preserves the live-region card and rows', t => {
  const first = stopBoard(tables, stopId, busTime), second = stopBoard(tables, stopId, busTime + 1000);
  assertClockSetup(first, second);
  const f = fixture(t);
  stable(f, first, second, 'real stopBoard');
  assert.equal(f.root.querySelector('.v2-transit-title').textContent, first.title);
  assert.deepEqual(texts(f.root, '.v2-transit-times strong'), first.rows.map(row => row.waitText));
  assert.deepEqual(texts(f.root, '.v2-transit-times small'), first.rows.map(row => row.gameClock + ' giờ phố'));
});

test('NX73 real crossing ferryBoard one-second clock delta preserves the live-region card and rows', t => {
  const first = ferryBoard(tables, 'south', ferryTime), second = ferryBoard(tables, 'south', ferryTime + 1000);
  assert.equal(first.closed, false);
  assert.equal(first.dwelling, false);
  assert.ok([0, 1].some(i => {
    const state = ferryStateAt(tables, i, ferryTime);
    return state.phase === 'crossing' && state.nextPier === 'south';
  }), 'a real crossing is approaching this pier');
  assertClockSetup(first, second);
  const f = fixture(t);
  stable(f, first, second, 'real ferryBoard');
  assert.equal(f.root.querySelector('.v2-transit-route').textContent, first.rows[0].name);
  assert.equal(f.root.querySelector('.v2-transit-times strong').textContent, first.rows[0].waitText);
});

const row = () => ({ routeId: '01', colour: '#124456', name: 'Tuyến thử', waitText: '2 phút thật', gameClock: '07:15' });
const bus = () => ({ kind: 'bus', title: 'Trạm thử', rows: [row()], price: 7000, blocked: false });
const onboard = () => ({ kind: 'onboard', routeId: '01', colour: '#124456', nextStopName: 'Trạm kế',
  waitText: '2 phút thật', stops: [{ id: 'a', name: 'Trạm trước', passed: true },
    { id: 'b', name: 'Trạm kế', next: true }], preview: true, requested: false });

for (const [field, value] of Object.entries({ waitMs: 92000, arrivalMs: busTime + 92000,
  departureMs: busTime + 112000, occurrence: 'other-occurrence', busIndex: 4, dwelling: true, canBuy: true })) {
  test('NX73 raw row field ' + field + ' never invalidates displayed output', t => {
    const first = stopBoard(tables, stopId, busTime);
    const second = { ...first, rows: first.rows.map(item => ({ ...item, [field]: value })) };
    assert.notEqual(first.rows[0][field], second.rows[0][field], 'exercise this raw field independently');
    stable(fixture(t), first, second, field);
  });
  test('NX73 raw top-level field ' + field + ' never invalidates displayed output', t => {
    const first = stopBoard(tables, stopId, busTime), second = { ...first, [field]: value };
    assert.notEqual(first[field], second[field]);
    stable(fixture(t), first, second, field);
  });
}

for (const [name, edit, verify] of [
  ['title', m => { m.title = 'Trạm khác'; }, root => assert.deepEqual(texts(root, '.v2-transit-title'), ['Trạm khác'])],
  ['capsule text', m => { m.rows[0].routeId = '02'; }, root => assert.equal(root.querySelector('.v2-transit-capsule').textContent, '02')],
  ['resolved capsule colour', m => { m.rows[0].colour = '#654321'; }, root => assert.equal(root.querySelector('.v2-transit-capsule').style.backgroundColor, 'var(--teal,#654321)')],
  ['route name', m => { m.rows[0].name = 'Tuyến khác'; }, root => assert.deepEqual(texts(root, '.v2-transit-route'), ['Tuyến khác'])],
  ['waitText', m => { m.rows[0].waitText = '1 phút thật'; }, root => assert.deepEqual(texts(root, '.v2-transit-times strong'), ['1 phút thật'])],
  ['gameClock', m => { m.rows[0].gameClock = '07:16'; }, root => assert.deepEqual(texts(root, '.v2-transit-times small'), ['07:16 giờ phố'])],
  ['displayed fare', m => { m.price = 8000; }, root => assert.deepEqual(texts(root, '.v2-transit-fare'), ['8.000 đ / lượt'])],
  ['blocked status', m => { m.blocked = true; }, root => {
    assert.deepEqual(texts(root, '.v2-transit-fare'), []);
    assert.deepEqual(texts(root, '.v2-transit-fine'), ['Tạm thời chưa dùng được']);
  }],
  ['insufficient funds', m => { m.code = 'insufficient_funds'; }, root => {
    assert.deepEqual(texts(root, '.v2-transit-error'), ['Chưa đủ 7.000 đ']);
    assert.deepEqual(texts(root, '.v2-transit-fine'), ['Xuống trạm nào cũng được', 'Đi bộ hoặc nghỉ ghế đá']);
  }],
]) {
  test('NX73 changing card ' + name + ' replaces the live region with fresh output', t => {
    const first = bus(), second = structuredClone(first); edit(second);
    changed(fixture(t), first, second, verify);
  });
}

test('NX73 route colour fallback preserves the conditional style assignment', t => {
  const f = fixture(t), first = bus(), second = bus();
  delete second.rows[0].colour;
  changed(f, first, second, root => assert.equal(root.querySelector('.v2-transit-capsule').style.backgroundColor, 'var(--teal,#1b7a80)'));
});

test('NX73 a ferry capsule gains its literal colour only when a colour exists', t => {
  const first = { ...bus(), kind: 'ferry', rows: [{ ...row(), routeId: undefined, colour: undefined }] };
  const second = structuredClone(first); second.rows[0].colour = '#345678';
  const f = fixture(t);
  f.ui.render(first);
  assert.deepEqual(capsule(f.root.querySelector('.v2-transit-capsule')), { text: '↔', styled: false, colour: undefined });
  changed(f, first, second, root => assert.deepEqual(capsule(root.querySelector('.v2-transit-capsule')),
    { text: '↔', styled: true, colour: '#345678' }));
});

test('NX73 a route with no palette token still follows the existing style assignment decision', t => {
  const first = bus(), second = bus();
  first.rows[0] = { ...row(), routeId: undefined, colour: undefined };
  second.rows[0] = { ...row(), routeId: '04', colour: undefined };
  changed(fixture(t), first, second, root => assert.deepEqual(capsule(root.querySelector('.v2-transit-capsule')),
    { text: '04', styled: true, colour: undefined }));
});

for (const operation of ['add', 'remove', 'reorder']) {
  test('NX73 ordered rows repaint on ' + operation, t => {
    const first = bus(); first.rows.push({ ...row(), routeId: '02', name: 'Tuyến hai' });
    const second = structuredClone(first);
    if (operation === 'add') second.rows.push({ ...row(), routeId: '03', name: 'Tuyến ba' });
    if (operation === 'remove') second.rows.pop();
    if (operation === 'reorder') second.rows.reverse();
    changed(fixture(t), first, second, root => {
      assert.deepEqual(texts(root, '.v2-transit-route'), second.rows.map(item => item.name));
      assert.equal(root.querySelectorAll('.v2-transit-row').length, second.rows.length);
    });
  });
}

test('NX73 VI/EN refreshes real bus/ferry labels, localized money and arrival clock copy', t => {
  for (const makeBoard of [language => stopBoard(tables, stopId, busTime, 3, language),
    language => ferryBoard(tables, 'south', ferryTime, language)]) {
    const f = fixture(t);
    const first = { ...makeBoard('vi'), blocked: false }, second = { ...makeBoard('en'), blocked: false };
    f.ui.render(freeze(first));
    assert.equal(f.root.querySelector('.v2-transit-fare').textContent, first.price.toLocaleString('vi-VN') + ' đ / lượt');
    assert.deepEqual(texts(f.root, '.v2-transit-times small'), first.rows.map(item => item.gameClock + ' giờ phố'));
    changed(f, first, second, root => {
      assert.equal(root.querySelector('.v2-transit-title').textContent, second.title);
      assert.deepEqual(texts(root, '.v2-transit-route'), second.rows.map(item => item.name));
      assert.deepEqual(texts(root, '.v2-transit-times strong'), second.rows.map(item => item.waitText));
      assert.deepEqual(texts(root, '.v2-transit-times small'), second.rows.map(item => item.gameClock + ' game time'));
      assert.deepEqual(texts(root, '.v2-transit-fare'), [second.price.toLocaleString('en-GB') + ' đ / ride']);
    }, () => f.language('en'));
    f.language('vi'); f.ui.render(first);
    assert.deepEqual(texts(f.root, '.v2-transit-fare'), [first.price.toLocaleString('vi-VN') + ' đ / lượt']);
  }
});

test('NX73 language alone repaints unchanged models and translated messages', t => {
  const f = fixture(t), model = { ...bus(), code: 'insufficient_funds' };
  f.ui.render(model);
  const old = f.root.querySelector('.v2-transit-card'), spy = watch(f.root);
  f.language('en'); f.ui.render(model);
  assert.equal(spy.calls(), 1); assert.notEqual(f.root.querySelector('.v2-transit-card'), old);
  assert.deepEqual(texts(f.root, '.v2-transit-times small'), ['07:15 game time']);
  assert.deepEqual(texts(f.root, '.v2-transit-error'), ['Need 7,000 đ']);
  assert.deepEqual(texts(f.root, '.v2-transit-fine'), ['Alight at any stop', 'Walk or rest on a bench']);
});

test('NX73 bus, ferry, empty and onboard transitions always show the new structure', t => {
  const f = fixture(t), models = [bus(), { ...bus(), kind: 'ferry', title: 'Bến thử', rows: [] }, {}, onboard(), bus()];
  f.ui.render(models[0]);
  for (let i = 1; i < models.length; i++) {
    changed(f, models[i - 1], models[i], root => {
      assert.equal(root.hidden, false);
      assert.equal(root.querySelectorAll('.v2-transit-card').length, models[i].kind === 'onboard' ? 0 : 1);
      assert.equal(root.querySelectorAll('.v2-transit-strip').length, models[i].kind === 'onboard' ? 1 : 0);
    });
  }
});

test('NX73 real ferry closure replaces the card and reports closing before blocked', t => {
  const first = ferryBoard(tables, 'south', ferryTime);
  const second = ferryBoard(tables, 'south', Math.ceil(epoch + GAME_DAY_S * 1000 * 22 / 24));
  assert.equal(first.closed, false); assert.equal(second.closed, true);
  changed(fixture(t), first, second, root => {
    assert.deepEqual(texts(root, '.v2-transit-fine'), ['Đò nghỉ · mở lại 05:00']);
    assert.deepEqual(texts(root, '.v2-transit-fare'), []);
    assert.equal(root.querySelectorAll('.v2-transit-row').length, 0);
  });
});

test('NX73 the closed flag alone replaces a blocked ferry message', t => {
  const first = { ...bus(), kind: 'ferry', blocked: true, closed: false }, second = { ...first, closed: true };
  changed(fixture(t), first, second, root => assert.deepEqual(texts(root, '.v2-transit-fine'), ['Đò nghỉ · mở lại 05:00']));
});

for (const language of ['vi', 'en']) for (const kind of ['bus', 'ferry']) {
  test('NX73 ' + kind + '/' + language + ' fare, insufficient, closed and blocked precedence is preserved', t => {
    const f = fixture(t, { language });
    for (const blocked of [false, true]) for (const closed of [false, true]) for (const insufficient of [false, true]) {
      const model = { ...bus(), kind, blocked, closed, code: insufficient ? 'insufficient_funds' : undefined };
      f.ui.render(freeze(model));
      const vi = language === 'vi';
      assert.deepEqual(texts(f.root, '.v2-transit-fare'), blocked ? [] : [vi ? '7.000 đ / lượt' : '7,000 đ / ride']);
      assert.deepEqual(texts(f.root, '.v2-transit-error'), insufficient ? [vi ? 'Chưa đủ 7.000 đ' : 'Need 7,000 đ'] : []);
      const expected = [];
      if (!blocked && kind === 'bus') expected.push(vi ? 'Xuống trạm nào cũng được' : 'Alight at any stop');
      if (insufficient) expected.push(vi ? 'Đi bộ hoặc nghỉ ghế đá' : 'Walk or rest on a bench');
      else if (closed) expected.push(vi ? 'Đò nghỉ · mở lại 05:00' : 'Ferry closed · reopens at 05:00');
      else if (blocked) expected.push(vi ? 'Tạm thời chưa dùng được' : 'Temporarily unavailable');
      assert.deepEqual(texts(f.root, '.v2-transit-fine'), expected);
      assert.equal(f.root.querySelectorAll('button').length, 0, 'cards add no boarding action');
    }
  });
}

test('NX73 changing price refreshes the insufficient message even when blocked hides the fare', t => {
  const first = { ...bus(), blocked: true, code: 'insufficient_funds' }, second = { ...first, price: 9000 };
  changed(fixture(t), first, second, root => {
    assert.deepEqual(texts(root, '.v2-transit-error'), ['Chưa đủ 9.000 đ']);
    assert.deepEqual(texts(root, '.v2-transit-fare'), []);
  });
});

test('NX73 hidden price, IDs and raw policy values do not repaint a blocked card', t => {
  const first = stopBoard(tables, stopId, busTime), second = { ...first, price: 9999, stopId: 'unused',
    objectId: 'unused', pier: 'north', boatIndex: 1, code: 'pending' };
  stable(fixture(t), first, second, 'undisplayed card metadata');
});

test('NX73 equivalent resolved colour and truthy status values do not repaint', t => {
  const first = { ...bus(), blocked: true, closed: true, code: 'insufficient_funds' };
  delete first.rows[0].colour;
  const second = { ...first, blocked: 1, closed: false, rows: [{ ...first.rows[0], colour: '#1b7a80' }] };
  stable(fixture(t), first, second, 'same resolved colour and insufficient precedence');
});

test('NX73 equivalent formatted fare inputs retain the card', t => {
  const first = bus(), second = { ...first, price: '7000' };
  stable(fixture(t), first, second, 'same localized money');
});

test('NX73 clearing the ferry colour removes the inline style', t => {
  const first = { ...bus(), kind: 'ferry', rows: [{ ...row(), routeId: undefined }] };
  const second = { ...first, rows: [{ ...first.rows[0], colour: undefined }] };
  changed(fixture(t), first, second, root => assert.deepEqual(capsule(root.querySelector('.v2-transit-capsule')),
    { text: '↔', styled: false, colour: undefined }));
});

for (const [name, edit, verify] of [
  ['next stop', m => { m.nextStopName = 'Trạm khác'; }, root => assert.equal(root.querySelector('.v2-transit-strip-body strong').textContent, 'Trạm tiếp: Trạm khác')],
  ['wait', m => { m.waitText = '1 phút thật'; }, root => assert.equal(root.querySelector('.v2-transit-strip-body span').textContent, '1 phút thật')],
  ['route capsule', m => { m.routeId = '02'; }, root => assert.equal(root.querySelector('.v2-transit-capsule').textContent, '02')],
  ['capsule colour', m => { m.colour = '#987654'; }, root => assert.equal(root.querySelector('.v2-transit-capsule').style.backgroundColor, 'var(--teal,#987654)')],
  ['stop name', m => { m.stops[0].name = 'Tên mới'; }, root => assert.equal(root.querySelector('.v2-transit-dot').title, 'Tên mới')],
  ['next class', m => { m.stops[0].next = true; }, root => assert.equal(root.querySelector('.v2-transit-dot').className, 'v2-transit-dot is-next is-passed')],
  ['passed class', m => { m.stops[0].passed = false; }, root => assert.equal(root.querySelector('.v2-transit-dot').className, 'v2-transit-dot')],
  ['stop count', m => { m.stops.push({ name: 'Trạm cuối' }); }, root => assert.equal(root.querySelectorAll('.v2-transit-dot').length, 3)],
  ['stop order', m => { m.stops.reverse(); }, root => assert.deepEqual(root.querySelectorAll('.v2-transit-dot').map(node => node.title), ['Trạm kế', 'Trạm trước'])],
  ['preview', m => { m.preview = false; }, root => assert.deepEqual(texts(root, '.v2-transit-preview'), [])],
  ['requested button', m => { m.requested = true; }, root => {
    assert.equal(root.querySelector('.v2-transit-alight').textContent, 'Sẽ xuống ở Trạm kế · Hủy xuống');
    assert.equal(root.querySelector('.v2-transit-alight').getAttribute('aria-pressed'), 'true');
  }],
]) {
  test('NX73 changing onboard ' + name + ' repaints the displayed strip', t => {
    const first = onboard(), second = structuredClone(first); edit(second);
    changed(fixture(t), first, second, verify);
  });
}

test('NX73 onboard requestedName and its nextStopName fallback both update the queued label', t => {
  const first = { ...onboard(), requested: true, requestedName: 'Trạm chọn' };
  const second = { ...first, requestedName: 'Trạm đổi' }, third = { ...second, requestedName: '' };
  const f = fixture(t);
  changed(f, first, second, root => assert.equal(root.querySelector('.v2-transit-alight').textContent, 'Sẽ xuống ở Trạm đổi · Hủy xuống'));
  changed(f, second, third, root => assert.equal(root.querySelector('.v2-transit-alight').textContent, 'Sẽ xuống ở Trạm kế · Hủy xuống'));
});

test('NX73 onboard ferry capsule uses localized fallback and conditional colour', t => {
  const first = onboard(); delete first.routeId; delete first.colour;
  const second = { ...first, colour: '#765432' }, f = fixture(t);
  f.ui.render(first);
  assert.deepEqual(capsule(f.root.querySelector('.v2-transit-capsule')), { text: 'Đò Bến Bính', styled: false, colour: undefined });
  changed(f, first, second, root => assert.deepEqual(capsule(root.querySelector('.v2-transit-capsule')),
    { text: 'Đò Bến Bính', styled: true, colour: '#765432' }));
  f.language('en'); f.ui.render(second);
  assert.equal(f.root.querySelector('.v2-transit-capsule').textContent, 'Bến Bính ferry');
});

test('NX73 onboard localization and preview stay inert, with one alight callback per click', t => {
  const f = fixture(t), model = onboard();
  f.ui.render(freeze(model));
  assert.deepEqual(f.actions, []);
  assert.equal(f.root.querySelectorAll('button').length, 1);
  assert.deepEqual(texts(f.root, '.v2-transit-preview'), ['Xem trước giao diện · chưa lên xe']);
  const old = f.root.querySelector('.v2-transit-alight');
  assert.equal(old.type, 'button'); assert.equal(old.getAttribute('aria-pressed'), 'false');
  old.click(); assert.deepEqual(f.actions, ['alight']);
  assert.equal(f.ui.model(), model, 'click is a request callback, not local movement or model mutation');
  const requested = { ...model, requested: true, requestedName: 'Trạm chọn' };
  f.ui.render(freeze(requested));
  const button = f.root.querySelector('.v2-transit-alight');
  button.click(); assert.deepEqual(f.actions, ['alight', 'alight']);
  f.language('en'); f.ui.render(requested);
  assert.deepEqual(texts(f.root, '.v2-transit-preview'), ['Interface preview · not riding']);
  assert.equal(f.root.querySelector('.v2-transit-strip-body strong').textContent, 'Next stop: Trạm kế');
  assert.equal(f.root.querySelector('.v2-transit-alight').textContent, 'Alighting at Trạm chọn · Cancel alighting');
  assert.equal(f.root.querySelector('.v2-transit-alight').getAttribute('aria-pressed'), 'true');
  f.ui.render(model);
  assert.equal(f.root.querySelector('.v2-transit-alight').textContent, 'Alight at next stop');
  assert.equal(f.root.querySelector('.v2-transit-alight').getAttribute('aria-pressed'), 'false');
  f.root.querySelector('.v2-transit-alight').click();
  assert.deepEqual(f.actions, ['alight', 'alight', 'alight']);
});

test('NX73 onboard unused IDs, requestedName and policy metadata do not repaint', t => {
  const first = onboard(), second = { ...first, title: 'unused', requestedName: 'unused', price: 9999, blocked: true,
    preview: 1, stops: first.stops.map(stop => ({ ...stop, id: 'unused' })), waitMs: 90000, arrivalMs: 1,
    departureMs: 2, occurrence: 'unused', busIndex: 1, dwelling: true, canBuy: true };
  stable(fixture(t), first, second, 'undisplayed onboard metadata');
});

test('NX73 onboard queued fallback follows a changed next stop and stable renders keep one click handler', t => {
  const first = { ...onboard(), requested: true }, second = { ...first, nextStopName: 'Trạm cuối' };
  const f = fixture(t);
  changed(f, first, second, root => assert.equal(root.querySelector('.v2-transit-alight').textContent, 'Sẽ xuống ở Trạm cuối · Hủy xuống'));
  const latest = { ...second, requested: 1, requestedName: 'Trạm cuối', waitMs: 1 };
  stable(f, second, latest, 'same queued fallback and pressed state');
  f.root.querySelector('.v2-transit-alight').click(); assert.deepEqual(f.actions, ['alight']);
});

test('NX73 aria-pressed alone repaints when the resolved button text stays identical', t => {
  const copyTables = { ...tables, world_copy: { ui: { onboard: {
    requestAlight: { vi: 'Xuống · Hủy' }, queuedAlight: { vi: 'Xuống' }, cancelAlight: { vi: 'Hủy' },
  } } } };
  const first = onboard(), second = { ...first, requested: true }, f = fixture(t, { tables: copyTables });
  f.ui.render(first);
  assert.equal(f.root.querySelector('.v2-transit-alight').textContent, 'Xuống · Hủy');
  assert.equal(f.root.querySelector('.v2-transit-alight').getAttribute('aria-pressed'), 'false');
  changed(f, first, second, root => {
    assert.equal(root.querySelector('.v2-transit-alight').textContent, 'Xuống · Hủy');
    assert.equal(root.querySelector('.v2-transit-alight').getAttribute('aria-pressed'), 'true');
  });
});

for (const [group, key, makeModel, selector] of [
  ['stopCard', 'gameTime', bus, '.v2-transit-times small'],
  ['stopCard', 'fare', bus, '.v2-transit-fare'],
  ['stopCard', 'anyStop', bus, '.v2-transit-fine'],
  ['ferry', 'fare', () => ({ ...bus(), kind: 'ferry' }), '.v2-transit-fare'],
  ['stopCard', 'insufficient', () => ({ ...bus(), code: 'insufficient_funds' }), '.v2-transit-error'],
  ['stopCard', 'insufficientTip', () => ({ ...bus(), code: 'insufficient_funds' }), '.v2-transit-fine'],
  ['ferry', 'closed', () => ({ ...bus(), blocked: true, closed: true }), '.v2-transit-fine'],
  ['errors', 'unavailable', () => ({ ...bus(), blocked: true }), '.v2-transit-fine'],
  ['onboard', 'nextStop', onboard, '.v2-transit-strip-body strong'],
  ['onboard', 'preview', onboard, '.v2-transit-preview'],
  ['onboard', 'requestAlight', onboard, '.v2-transit-alight'],
  ['onboard', 'queuedAlight', () => ({ ...onboard(), requested: true }), '.v2-transit-alight'],
  ['onboard', 'cancelAlight', () => ({ ...onboard(), requested: true }), '.v2-transit-alight'],
  ['ferry', 'title', () => ({ ...onboard(), routeId: undefined, colour: undefined }), '.v2-transit-capsule'],
]) {
  test('NX73 resolved copy ' + group + '.' + key + ' independently invalidates unchanged model input', t => {
    const leaf = { vi: 'Nhãn trước', en: 'Previous label' };
    const copyTables = { ...tables, world_copy: { ui: { [group]: { [key]: leaf } } } };
    const f = fixture(t, { tables: copyTables }), model = freeze(makeModel());
    f.ui.render(model);
    assert.ok(texts(f.root, selector).some(value => value.includes('Nhãn trước')));
    const spy = watch(f.root), old = f.root.children[0];
    leaf.vi = 'Nhãn sau';
    f.ui.render(model);
    assert.equal(spy.calls(), 1); assert.notEqual(f.root.children[0], old);
    assert.ok(texts(f.root, selector).some(value => value.includes('Nhãn sau')));
    assert.ok(texts(f.root, selector).every(value => !value.includes('Nhãn trước')));
    assert.equal(f.ui.model(), model);
  });
}

test('NX73 null, empty and repeated renders retain the latest input and recover after hiding', t => {
  const f = fixture(t);
  f.ui.render(null); assert.equal(f.ui.model(), null); assert.equal(f.root.hidden, true);
  const spy = watch(f.root);
  f.ui.render(null); assert.equal(spy.calls(), 0); assert.equal(f.ui.model(), null);
  const empty = {}, otherEmpty = {};
  f.ui.render(empty); assert.equal(f.root.hidden, false);
  assert.equal(f.root.querySelectorAll('.v2-transit-row').length, 0);
  stable(f, empty, otherEmpty, 'empty model');
  f.ui.render(bus()); assert.equal(f.root.querySelectorAll('.v2-transit-row').length, 1);
  f.ui.render(null); assert.equal(f.root.children.length, 0); assert.equal(f.root.hidden, true);
  assert.equal(f.ui.model(), null);
  f.ui.render(bus()); assert.equal(f.root.hidden, false); assert.equal(f.root.children.length, 1);
});

test('NX73 dispose twice removes the root/style once and ignores later renders', () => {
  const doc = createTestDocument(), ui = createTransitUI({ tables, doc });
  ui.render(bus());
  const root = doc.querySelector('.v2-transit'), spy = watch(root);
  ui.dispose(); ui.dispose(); ui.render(onboard()); ui.render(null);
  assert.equal(ui.model(), null); assert.equal(doc.body.children.length, 0); assert.equal(doc.head.children.length, 0);
  assert.equal(spy.calls(), 0);
});

test('NX73 two UI instances share a reference-counted style while retaining separate signatures', () => {
  const doc = createTestDocument(), uiA = createTransitUI({ tables, doc }), uiB = createTransitUI({ tables, doc });
  try {
    const [rootA, rootB] = doc.querySelectorAll('.v2-transit'), link = doc.head.children[0];
    assert.equal(doc.head.children.length, 1); assert.equal(link.rel, 'stylesheet'); assert.match(link.href, /css\/v2\/transit\.css$/);
    const a = bus(), b = { ...bus(), title: 'Trạm riêng' };
    uiA.render(a); uiB.render(b);
    const cardA = rootA.children[0], cardB = rootB.children[0], spyA = watch(rootA), spyB = watch(rootB);
    const latest = { ...a, waitMs: 1 };
    uiA.render(latest);
    assert.equal(spyA.calls(), 0); assert.equal(rootA.children[0], cardA); assert.equal(uiA.model(), latest);
    assert.equal(spyB.calls(), 0); assert.equal(rootB.children[0], cardB); assert.equal(uiB.model(), b);
    uiA.dispose(); uiA.dispose();
    assert.equal(doc.body.children.length, 1); assert.equal(doc.head.children[0], link);
    uiB.render({ ...b, title: 'Trạm cập nhật' }); assert.equal(spyB.calls(), 1);
    assert.deepEqual(texts(rootB, '.v2-transit-title'), ['Trạm cập nhật']);
    uiB.dispose(); uiB.dispose(); assert.equal(doc.head.children.length, 0);
    const uiC = createTransitUI({ tables, doc });
    assert.equal(doc.head.children.length, 1); assert.notEqual(doc.head.children[0], link);
    uiC.dispose(); assert.equal(doc.head.children.length, 0);
  } finally { uiA.dispose(); uiB.dispose(); }
  assert.equal(doc.body.children.length, 0);
});

test('NX73 documents have independent styles and the DOM-free UI still tracks the latest model', () => {
  const docA = createTestDocument(), docB = createTestDocument();
  const a = createTransitUI({ tables, doc: docA }), b = createTransitUI({ tables, doc: docB });
  const headless = createTransitUI({ tables, doc: null });
  try {
    assert.equal(docA.head.children.length, 1); assert.equal(docB.head.children.length, 1);
    a.dispose(); assert.equal(docA.head.children.length, 0); assert.equal(docB.head.children.length, 1);
    const first = bus(), second = { ...first, waitMs: 1 };
    headless.render(first); headless.render(second); assert.equal(headless.model(), second);
    headless.render(null); assert.equal(headless.model(), null);
  } finally { a.dispose(); b.dispose(); headless.dispose(); headless.dispose(); }
  assert.equal(docB.head.children.length, 0);
});
