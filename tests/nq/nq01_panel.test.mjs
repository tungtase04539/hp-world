await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE = await import('three');
const { ownModule } = await import('./fixtures/nq01/rooms.test.mjs');
const { host, descend } = await import('./fixtures/nq01/rooms.test.mjs');
const { cells } = await import('./fixtures/nq01/rooms.test.mjs');
const { L } = await import('../../js/nq/contract.js');
const panelMod = await ownModule('panel'), cameraMod = await ownModule('camera');
const stringsURL = new URL('../../content/nq/interior.json', import.meta.url);
const strings = fs.existsSync(stringsURL) ? JSON.parse(fs.readFileSync(stringsURL, 'utf8')) : {};
const css = fs.readFileSync(new URL('../../css/nq.css', import.meta.url), 'utf8');
const find = (root, cls) => descend(root).find(node => node.className.split(/\s+/).includes(cls));
function panel(h, extra = {}) { assert.equal(typeof panelMod.mountPanel, 'function'); return panelMod.mountPanel({ ...h.options, L, strings, title: cells.nq_hanh_lang.label, onKey() {}, onAction() {}, onLeave() {}, ...extra }); }
function camera() { assert.equal(typeof cameraMod.createInteriorCamera, 'function'); return cameraMod.createInteriorCamera(); }

test('NQ01 HUD strings have complete original bilingual pairs', () => {
  for (const key of ['help', 'leave', 'sit', 'stand', 'goTo', 'more', 'moreShort', 'unavailable']) for (const lang of ['vi', 'en']) assert.ok(strings[key]?.[lang]?.trim(), key + ':' + lang);
  for (const key of ['left', 'up', 'down', 'right']) for (const lang of ['vi', 'en']) assert.ok(strings.move?.[key]?.[lang]?.trim(), key + ':' + lang);
});
test('NQ01 phone overflow stays right-aligned beside the movement buttons', () => {
  const phone = css.match(/@media\s*\(max-width:\s*600px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/);
  assert.ok(phone);
  assert.match(phone[1], /\.nqOverflow\s*\{[^}]*left:\s*auto;[^}]*right:\s*0;[^}]*width:\s*calc\(100vw - 192px - env\(safe-area-inset-left,\s*0px\) - env\(safe-area-inset-right,\s*0px\)\)/);
  assert.match(phone[1], /\.nqOverflow\s*\{[^}]*box-sizing:\s*border-box[;}]/);
  assert.match(phone[1], /\.nqActions\s*\{[^}]*position:\s*static[;}]/);
  assert.match(css, /(?:^|\n)\.nqOverflow\s*\{[^}]*position:\s*absolute;[^}]*left:\s*0;[^}]*right:\s*0;/);
});
test('NQ01 command buttons keep 13px labels and 44px targets at every width', () => {
  const shared = css.match(/\.nqInteriorPanel \.nqPrimary,\.nqInteriorPanel \.nqMore,\.nqInteriorPanel \.nqAction,\.nqInteriorPanel \.nqLeave\s*\{([^}]+)\}/);
  assert.ok(shared);
  assert.match(shared[1], /min-width:\s*44px;/);
  assert.match(shared[1], /min-height:\s*44px;/);
  assert.match(shared[1], /font-size:\s*13px;/);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/\.nq(?:Primary|More|Action|Leave)\b/.test(selector)) assert.doesNotMatch(body, /font-size:\s*(?:\d|1[0-2])(?:\.\d+)?px\b/, selector);
  }
});
test('NQ01 panel and title inherit valid font families', () => {
  for (const cls of ['nqInteriorPanel', 'nqTitle']) {
    assert.match(css, new RegExp('\\.' + cls + '\\s*\\{[^}]*font-family:\\s*inherit[;}]'), cls);
  }
  assert.doesNotMatch(css, /font-family:\s*var\(--pc-font-(?:body|display)\b/);
});
test('NQ01 command bar stretches Leave to match wrapped action buttons', () => {
  assert.match(css, /\.nqCommandBar\s*\{[^}]*align-items:\s*stretch;/);
});
for (const lang of ['vi', 'en']) test('NQ01 More uses a short visible label and full accessible label in ' + lang, () => {
  assert.deepEqual(strings.moreShort, { vi: 'Thêm', en: 'More' });
  const h = host({ lang }), baseline = h.baseline(), p = panel(h);
  try {
    p.setActions([{ id: 'a', text: 'First' }, { id: 'b', text: 'Second' }]);
    const more = find(p.el, 'nqMore');
    assert.equal(more.hidden, false);
    assert.equal(more.textContent, strings.moreShort[lang]);
    assert.equal(more.getAttribute('aria-label'), strings.more[lang]);
    more.dispatchEvent({ type: 'click' });
    assert.equal(more.getAttribute('aria-expanded'), 'true');
    assert.equal(find(p.el, 'nqOverflow').hidden, false);
  } finally { p.dispose(); }
  assert.deepEqual(h.baseline(), baseline);
});
test('NQ01 panel has four labelled buttons, localized title and one persistent CSS link', () => {
  const h = host(), baseline = h.baseline(), p = panel(h);
  assert.equal(p.el.tagName, 'SECTION'); assert.equal(p.el.className, 'interiorRoom pc-kit nqInteriorPanel');
  assert.equal(find(p.el, 'nqTitle').textContent, L(cells.nq_hanh_lang.label, 'vi'));
  const moves = descend(p.el).filter(node => node.dataset.direction); assert.equal(moves.length, 4);
  assert.deepEqual(moves.map(node => node.getAttribute('aria-label')), ['left', 'up', 'down', 'right'].map(key => L(strings.move[key], 'vi')));
  p.setTitle(cells.nq_lop_hoc.label); assert.equal(find(p.el, 'nqTitle').textContent, L(cells.nq_lop_hoc.label, 'vi'));
  assert.equal(h.head.children.length, 1); assert.ok(h.head.children[0].href.endsWith('/css/nq.css'));
  p.dispose(); p.dispose(); assert.deepEqual(h.baseline(), baseline);
  h.doc.documentElement.lang = 'en'; const english = panel(h); assert.equal(find(english.el, 'nqLeave').textContent, strings.leave.en);
  assert.equal(h.head.children.length, 1); english.dispose(); assert.deepEqual(h.baseline(), baseline);
});
test('NQ01 pointer up, cancel and lost capture release held movement and disposal releases captures', () => {
  const h = host(), keys = [], p = panel(h, { onKey: (key, down) => keys.push([key, down]) });
  const left = descend(p.el).find(node => node.dataset.direction === 'ArrowLeft');
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    left.dispatchEvent({ type: 'pointerdown', pointerId: 1, preventDefault() {} }); assert.ok(left.captures.has(1));
    left.dispatchEvent({ type, pointerId: 1 }); assert.equal(left.captures.size, 0);
  }
  left.dispatchEvent({ type: 'pointerdown', pointerId: 2, preventDefault() {} }); p.dispose();
  assert.equal(left.captures.size, 0); assert.deepEqual(keys, Array.from({ length: 4 }, () => [['ArrowLeft', true], ['ArrowLeft', false]]).flat());
  assert.ok(descend(p.el).every(node => node.listenerCount() === 0));
});
test('NQ01 action overflow retains every action, uses textContent, and leaves through the callback', () => {
  const h = host(), actions = [], keys = []; let leaves = 0;
  const p = panel(h, { onAction: id => actions.push(id), onLeave: () => leaves++, onKey: (...args) => keys.push(args) });
  p.setActions([{ id: 'a', text: '<note>' }, { id: 'b', text: 'Second' }, { id: 'c', text: 'Third' }]);
  assert.equal(find(p.el, 'nqPrimary').textContent, 'E · <note>');
  assert.equal(find(p.el, 'nqMore').textContent, strings.moreShort.vi);
  find(p.el, 'nqPrimary').dispatchEvent({ type: 'click' });
  find(p.el, 'nqMore').dispatchEvent({ type: 'click' });
  const moreAction = descend(p.el).find(node => node.dataset.action === 'c'); assert.equal(moreAction.textContent, 'E · Third'); moreAction.dispatchEvent({ type: 'click' });
  find(p.el, 'nqLeave').dispatchEvent({ type: 'click' }); assert.equal(leaves, 1); assert.deepEqual(actions, ['a', 'c']);
  let stopped = 0; for (const type of ['click', 'keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'wheel']) p.el.dispatchEvent({ type, stopPropagation() { stopped++; } });
  assert.equal(stopped, 8); assert.deepEqual(keys, []);
  p.setActions([]); assert.equal(find(p.el, 'nqPrimary').disabled, true); p.dispose();
});
test('NQ01 touch state changes UI only and all panel listeners are removed', () => {
  const h = host(), baseline = h.baseline(), p = panel(h);
  assert.equal(p.el.dataset.touch, '0'); h.win.dispatchEvent({ type: 'pointerdown', pointerType: 'touch' });
  assert.equal(p.el.dataset.touch, '1'); assert.equal(h.game.tier, 1);
  h.media.matches = true; h.media.dispatchEvent({ type: 'change' }); assert.equal(p.el.dataset.touch, '1');
  p.dispose(); assert.deepEqual(h.baseline(), baseline);
});
test('NQ01 camera is deterministic, uses the specified orbit and seated eye view', () => {
  const a = camera(), b = camera(), player = { x: 4, z: 3, y: 0, yaw: 90 }, cell = cells.nq_hanh_lang;
  a.follow(player, cell, { portrait: false }); b.follow(player, cell, { portrait: false });
  assert.deepEqual(a.camera.position.toArray(), b.camera.position.toArray()); assert.equal(a.camera.fov, 43);
  const target = new THREE.Vector3(4, 1, 3), offset = a.camera.position.clone().sub(target);
  assert.ok(Math.abs(offset.length() - 11.5) < 1e-8);
  assert.ok(Math.abs(Math.asin(offset.y / offset.length()) * 180 / Math.PI - 42) < 1e-8);
  assert.ok(Math.abs(Math.atan2(offset.x, offset.z) * 180 / Math.PI - 35) < 1e-8);
  a.follow(player, cell, { portrait: true }); assert.ok(Math.abs(a.camera.position.distanceTo(target) - 13.8) < 1e-8);
  a.seated(player); assert.equal(a.camera.fov, 55); assert.equal(a.camera.position.y, 1.15);
  a.follow(player, cell, {}); assert.equal(a.camera.fov, 43); a.dispose(); b.dispose();
});
test('NQ01 camera target stays 1.5 metres inside the room and clamps distance', () => {
  const a = camera(); a.follow({ x: 0, z: 0, y: 0 }, { W: 4, D: 4 }, {});
  const target = new THREE.Vector3(1.5, 1, 1.5); assert.ok(Math.abs(a.camera.position.distanceTo(target) - 8) < 1e-8);
  a.follow({ x: 50, z: 50, y: 0 }, { W: 100, D: 100 }, {});
  assert.ok(Math.abs(a.camera.position.distanceTo(new THREE.Vector3(50, 1, 50)) - 18) < 1e-8); a.dispose();
});
test('NQ01 cutaway fades only a tagged segment occluder and restores material ownership', () => {
  const a = camera(), root = new THREE.Group(), player = { x: 4, z: 3, y: 0 };
  a.follow(player, cells.nq_hanh_lang, {}); const target = new THREE.Vector3(4, 1, 3), shared = new THREE.MeshBasicMaterial({ opacity: 0.8 });
  const geo = new THREE.BoxGeometry(1, 2, 1);
  const occluder = new THREE.Mesh(geo, shared); occluder.userData.nqCutaway = true; occluder.position.copy(a.camera.position).lerp(target, 0.5);
  const beside = new THREE.Mesh(geo, shared); beside.userData.nqFade = true; beside.position.set(-20, 0, -20);
  const untagged = new THREE.Mesh(geo, shared); untagged.position.copy(occluder.position);
  root.add(occluder, beside, untagged); a.cutaway(root, player);
  assert.equal(occluder.material.opacity, 0.25); assert.equal(occluder.material.transparent, true);
  assert.equal(beside.material.opacity, 0.8); assert.equal(untagged.material.opacity, 0.8); assert.equal(shared.opacity, 0.8);
  const cloned = occluder.material; let disposed = 0; cloned.addEventListener('dispose', () => disposed++);
  occluder.position.set(-30, 0, -30); a.cutaway(root, player); assert.equal(occluder.material, shared);
  a.dispose(); a.dispose(); assert.equal(disposed, 1); geo.dispose(); shared.dispose();
});
test('NQ01 cutaway handles material arrays and excludes meshes beyond the player', () => {
  const a = camera(), root = new THREE.Group(), player = { x: 4, z: 3, y: 0 };
  a.follow(player, cells.nq_hanh_lang, {});
  const geo = new THREE.BoxGeometry(2, 2, 2), original = Array.from({ length: 6 }, () => new THREE.MeshBasicMaterial({ opacity: .6, transparent: true }));
  const mesh = new THREE.Mesh(geo, original); mesh.userData.nqFade = true;
  const target = new THREE.Vector3(4, 1, 3); mesh.position.copy(a.camera.position).lerp(target, .5);
  const behind = new THREE.Mesh(geo, original); behind.userData.nqCutaway = true; behind.position.copy(a.camera.position).lerp(target, 1.5);
  root.add(mesh, behind); a.cutaway(root, player);
  assert.deepEqual(mesh.material.map(material => material.opacity), Array(6).fill(.25)); assert.equal(behind.material, original);
  const clones = mesh.material; let disposed = 0; for (const material of clones) material.addEventListener('dispose', () => disposed++);
  a.dispose(); assert.equal(mesh.material, original); assert.equal(disposed, 6); geo.dispose(); for (const material of original) material.dispose();
});
test('NQ01 CSS and runtime sources respect isolation, localization and scheduler boundaries', () => {
  for (const name of ['layout', 'controller', 'panel', 'camera']) {
    const url = new URL('../../js/nq/interior/' + name + '.js', import.meta.url); assert.equal(fs.existsSync(url), true);
    const source = fs.readFileSync(url, 'utf8');
    assert.doesNotMatch(source, /[\u00c0-\u1ef9]/u);
    assert.doesNotMatch(source, /\b(?:setInterval|setTimeout|requestAnimationFrame)\s*\(|Math\.random/);
    assert.doesNotMatch(source, /Google|Street View|audit\//i);
    // Owner 16/11 + NQDANHNHAN1 D3: the shared loader registry replaces the map.
    const isolated=name==='controller'?source.replace("import {ROOM_LOADERS,NAMED_CLASSROOM_IDS} from '../rooms/registry.js';",''):source;
    assert.doesNotMatch(isolated, /import\s+(?:[^;\n]*from\s*)?['"][^'"]*(?:special\/|\.\.\/rooms\/)/);
    assert.doesNotMatch(source, new RegExp('BRAND' + '_WATCH'));
  }
  const cssURL = new URL('../../css/nq.css', import.meta.url); assert.equal(fs.existsSync(cssURL), true);
  const css = fs.readFileSync(cssURL, 'utf8');
  assert.match(css, /\.nqInteriorPanel/); assert.doesNotMatch(css, /@font-face|https?:\/\//i);
  assert.match(css, /safe-area-inset/); assert.match(css, /min-(?:width|height):\s*44px/);
  assert.match(css, /body\.interiorInside:has\(\.nqInteriorPanel\)\s+:is\(\.experienceSign,#touchControls\)/);
});
