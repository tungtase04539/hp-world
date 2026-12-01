// node --import ./tests/net/register.mjs --test tests/net/roleplay_wardrobe.test.mjs — D1-17b
// Kiểm js/rp_props.js (12 đồ cầm ≤ 300 tam giác) + character.setOutfit/setProp (mũ/lớp ngoài GỘP vào
// MỘT SkinnedMesh, đồ cầm 1 mesh gắn xương tay, không đổ bóng) + tủ đồ không ném khi chưa có DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OUTFITS, PROPS } from '../../js/shared/roleplay.js';
import { humanoidGeometry } from '../../js/models_kit.js';

const { makeHumanoid } = await import('../../js/character.js');
const { propGeometry, makePropMesh } = await import('../../js/rp_props.js');

const BAD_IDS = [null, undefined, '1', -1, 13, 1.5, {}, NaN, Infinity];

test('setOutfit: id hỏng → false; mọi trang phục dựng được; vẫn MỘT SkinnedMesh, +0 mesh', () => {
  const c = makeHumanoid({ hat: 'cap' });
  assert.equal(c.outfitId(), 0);
  for (const bad of BAD_IDS) assert.equal(c.setOutfit(bad), false, `id hỏng ${String(bad)}`);
  const g0 = c.mesh.geometry;
  let firstDisposed = false;
  g0.addEventListener('dispose', () => { firstDisposed = true; });
  assert.equal(c.setOutfit(1), true);
  assert.equal(firstDisposed, true, 'hình cũ phải được dispose ngay lần đổi đầu');
  assert.equal(c.setOutfit(0), true);
  const g0b = c.mesh.geometry;
  const baseTris = c.tris, baseVerts = g0b.attributes.position.count;
  for (const o of OUTFITS) {
    assert.equal(c.setOutfit(o.id), true, `outfit ${o.id}`);
    assert.equal(c.outfitId(), o.id);
    assert.equal(c.group.children.length, 2, `outfit ${o.id}: nhóm chỉ còn mesh + bóng tròn`);
    let skins = 0;
    c.group.traverse((x) => { if (x.isSkinnedMesh) skins++; });
    assert.equal(skins, 1, `outfit ${o.id}: đúng 1 SkinnedMesh`);
    const g = c.mesh.geometry;
    assert.equal(g.attributes.color.count, g.attributes.position.count, `outfit ${o.id}: màu theo đỉnh`);
    assert.equal(g.attributes.skinIndex.count, g.attributes.position.count, `outfit ${o.id}: trọng số xương`);
    for (let i = 0; i < g.attributes.skinIndex.count; i++) assert.ok(g.attributes.skinIndex.getX(i) < 11, `outfit ${o.id}: xương ${i}`);
    assert.ok(c.tris > 0 && c.tris < baseTris + 2000, `outfit ${o.id}: ${c.tris} tam giác`);
  }
  // Mũ + lớp ngoài là đỉnh THÊM vào chính hình cơ thể.
  c.setOutfit(0);
  assert.equal(c.mesh.geometry.attributes.position.count, baseVerts);
});

test('setOutfit(0) trả đúng ngoại hình gốc (cùng mảng màu với humanoidGeometry gốc)', () => {
  const c = makeHumanoid({ hat: 'cap' });
  const ref = humanoidGeometry({ shirt: 0xff7a4d, shorts: 0x2e5a8f, skin: 0xe2b48c, hair: 0x3a2a1a, cap: 0xe8402a, backpack: 0xf2c230, hat: 'cap' });
  c.setOutfit(7);
  c.setOutfit(0);
  const a = c.mesh.geometry.attributes.color.array, b = ref.attributes.color.array;
  assert.equal(a.length, b.length, 'số đỉnh phải bằng bản gốc');
  for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < 1e-6, `màu ${i}`);
});

test('mũ theo xương đầu, lớp ngoài theo xương thân; dispose hình cũ khi đổi', () => {
  const c = makeHumanoid();
  c.setOutfit(2);                                  // xe ôm: chỉ có mũ bảo hiểm
  let g = c.mesh.geometry, n = g.attributes.position.count;
  assert.equal(g.attributes.skinIndex.getX(n - 1), 2, 'đỉnh mũ cuối phải bám xương đầu (2)');
  c.setOutfit(1);                                  // giao hàng: mũ + áo gile (thân thêm sau cùng)
  g = c.mesh.geometry; n = g.attributes.position.count;
  assert.equal(g.attributes.skinIndex.getX(n - 1), 1, 'đỉnh lớp ngoài cuối phải bám xương thân (1)');
  let disposed = false;
  g.addEventListener('dispose', () => { disposed = true; });
  c.setOutfit(0);
  assert.equal(disposed, true, 'hình do ta cấp phát phải được dispose');
});

test('rp_props: đủ 12 đồ, ≤ 300 tam giác, có màu theo đỉnh, id 0/hỏng → null', () => {
  assert.equal(propGeometry(0), null);
  assert.equal(propGeometry(99), null);
  for (const p of PROPS) {
    if (!p.id) continue;
    const g = propGeometry(p.id);
    assert.ok(g, `prop ${p.id}`);
    const tris = g.attributes.position.count / 3;
    assert.ok(tris > 0 && tris <= 300, `prop ${p.key}: ${tris} tam giác`);
    assert.equal(g.attributes.color.count, g.attributes.position.count, `prop ${p.key}: màu theo đỉnh`);
    assert.ok(g.attributes.normal, `prop ${p.key}: pháp tuyến`);
    g.dispose();
    const m = makePropMesh(p.id);
    assert.ok(m && m.isMesh && m.castShadow === false && m.receiveShadow === false, `prop ${p.key}: mesh không đổ bóng`);
    m.geometry.dispose();
  }
});

test('setProp: gắn 1 mesh vào xương tay/thân, đổi thì dispose hình cũ, id 0 gỡ sạch', () => {
  const c = makeHumanoid();
  assert.equal(c.propId(), 0);
  for (const bad of BAD_IDS) assert.equal(c.setProp(bad), false, `id hỏng ${String(bad)}`);
  assert.equal(c.setProp(1), true);                // cốc trà đá — tay phải (foreR)
  const m = c.foreR.children.find((x) => x.name === 'rp_prop');
  assert.ok(m && m.isMesh, 'đồ cầm phải là con của xương foreR');
  assert.equal(m.geometry.attributes.position.count / 3 <= 300, true);
  assert.equal(c.group.children.length, 2, 'không thêm mesh vào nhóm (vẫn 1 SkinnedMesh + bóng)');
  let count = 0;
  c.group.traverse((x) => { if (x.name === 'rp_prop') count++; });
  assert.equal(count, 1, 'chỉ MỘT mesh đồ cầm');
  const old = m.geometry;
  let disposed = false;
  old.addEventListener('dispose', () => { disposed = true; });
  assert.equal(c.setProp(2), true);                // đổi sang bánh mì
  assert.equal(disposed, true, 'hình đồ cầm cũ phải dispose');
  assert.equal(c.foreR.children.filter((x) => x.name === 'rp_prop').length, 1);
  assert.equal(c.setProp(3), true);                // đòn gánh — vai/thân
  assert.ok(c.torso.children.some((x) => x.name === 'rp_prop'), 'đòn gánh bám xương thân');
  assert.equal(c.foreR.children.filter((x) => x.name === 'rp_prop').length, 0);
  assert.equal(c.setProp(0), true);
  count = 0;
  c.group.traverse((x) => { if (x.name === 'rp_prop') count++; });
  assert.equal(count, 0, 'id 0 gỡ hết đồ cầm');
  assert.equal(c.propId(), 0);
});

test('tủ đồ: mở khi chưa có DOM thật → false, không ném', async () => {
  const w = await import('../../js/ui/wardrobe.js');
  assert.equal(w.openWardrobe(), false);
  assert.equal(w.isWardrobeOpen(), false);
  assert.doesNotThrow(() => w.closeWardrobe());
  assert.equal(typeof w.init, 'function');
});

// ---- tủ đồ với DOM giả: nút HUD, hai danh sách vi/en, chọn đồ, lưu khi chơi một mình ----
function fakeEl(tag) {
  const e = {
    tagName: String(tag).toUpperCase(), children: [], listeners: {}, _class: new Set(), style: {}, dataset: {},
    textContent: '', disabled: false, title: '', type: '',
    appendChild(c) { e.children.push(c); return c; },
    addEventListener(t, fn) { (e.listeners[t] = e.listeners[t] || []).push(fn); },
    setAttribute(k, v) { e[k] = v; }, getAttribute(k) { return e[k]; },
    click() { for (const fn of e.listeners.click || []) fn({ preventDefault() { }, stopPropagation() { } }); },
  };
  Object.defineProperty(e, 'className', {
    get: () => [...e._class].join(' '),
    set: (v) => { e._class = new Set(String(v).split(/\s+/).filter(Boolean)); },
  });
  e.classList = {
    add: (c) => e._class.add(c),
    remove: (c) => e._class.delete(c),
    contains: (c) => e._class.has(c),
    toggle: (c, on) => { const v = on === undefined ? !e._class.has(c) : !!on; if (v) e._class.add(c); else e._class.delete(c); return v; },
  };
  return e;
}
const walk = (e, out = []) => { out.push(e); for (const c of e.children) walk(c, out); return out; };

test('tủ đồ (DOM giả): nút 👕 mở bảng, đủ nhãn vi, chọn đồ cầm → lưu hp3d.rp, Esc/✕ đóng', async () => {
  const hudBtn = fakeEl('button'); hudBtn.id = 'btnWardrobe'; hudBtn.classList.add('hidden');
  const body = fakeEl('body');
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.document = {
    body, documentElement: fakeEl('html'),
    createElement: (t) => fakeEl(t),
    getElementById: (id) => (id === 'btnWardrobe' ? hudBtn : null),
    addEventListener: () => { },
    querySelectorAll: () => [],
  };
  const w = await import('../../js/ui/wardrobe.js');
  const calls = [];
  const player = {
    o: 0, p: 0,
    setOutfit(id) { calls.push(['outfit', id]); this.o = id; return true; },
    setProp(id) { calls.push(['prop', id]); this.p = id; return true; },
    outfitId() { return this.o; }, propId() { return this.p; },
    playEmote() { return true; }, stopEmote() { }, tickEmote() { }, emoteId() { return 0; },
  };
  const ctx = { player, pState: { pos: { x: 0, z: 0 } }, net: { social: { enabled: () => false, action: () => Promise.resolve(0) } } };
  w.init(ctx);
  assert.equal(hudBtn.classList.contains('hidden'), false, 'nút 👕 phải hiện sau init');
  hudBtn.click();
  assert.equal(w.isWardrobeOpen(), true);
  const panel = body.children.find((x) => x.id === 'rpPanel');
  assert.ok(panel, 'bảng #rpPanel nằm trong body');
  const all = walk(panel);
  const outfitBtns = all.filter((x) => x.rpId !== undefined && x.tagName === 'BUTTON' && Number(x.rpId) <= 12 && x.textContent && OUTFITS.some((o) => o.vi === x.textContent));
  assert.equal(outfitBtns.length, 13, 'đủ 13 trang phục');
  const propBtns = all.filter((x) => x.rpId !== undefined && x.tagName === 'BUTTON' && x !== outfitBtns[0] && PROPS.some((p) => p.vi === x.textContent));
  assert.equal(propBtns.length, 13, 'đủ 13 đồ cầm');
  assert.ok(all.some((x) => x.textContent === 'Trang phục'), 'tiêu đề Trang phục');
  assert.ok(all.some((x) => x.textContent === 'Đồ cầm tay'), 'tiêu đề Đồ cầm tay');
  assert.ok(all.some((x) => String(x.textContent).includes('không thêm tiền')), 'dòng rpNote');
  // chọn trang phục 3 (bán hàng rong) + đồ cầm 1 (cốc trà đá); RP_MIN_GAP_MS khoá 2 s
  const realNow = Date.now;
  let fakeNow = realNow();
  Date.now = () => fakeNow;
  try {
    outfitBtns.find((x) => Number(x.rpId) === 3).click();
    assert.deepEqual(calls.pop(), ['outfit', 3]);
    assert.equal(player.o, 3);
    assert.equal(JSON.parse(store.get('hp3d.rp')).outfit, 3, 'chơi một mình: lưu hp3d.rp');
    outfitBtns.find((x) => Number(x.rpId) === 4).click();   // đang khoá 2 s → bỏ qua
    assert.equal(player.o, 3);
    fakeNow += 2001;
    propBtns.find((x) => Number(x.rpId) === 1).click();
    assert.deepEqual(calls.pop(), ['prop', 1]);
    assert.equal(JSON.parse(store.get('hp3d.rp')).prop, 1);
  } finally { Date.now = realNow; }
  // Đợt 3 rights are display-only and never rewrite the existing outfit save.
  const savedBytes = store.get('hp3d.rp');
  const { PASSPORT_IDS } = await import('../../js/passport3.js');
  w.setQuest3Entitlements(['starter_ticket', 'starter_jacket', 'admin'], PASSPORT_IDS);
  const rights = walk(panel).find(x => x.getAttribute('aria-live') === 'polite');
  assert.ok(rights.textContent.includes('Vé khởi đầu miễn phí'));
  assert.ok(rights.textContent.includes('chờ tủ đồ hỗ trợ'));
  assert.ok(rights.textContent.includes('14/14 — Người quen phố Cảng'));
  assert.equal(rights.textContent.includes('admin'), false);
  assert.equal(store.get('hp3d.rp'), savedBytes);
  assert.equal(outfitBtns.length, 13);
  assert.equal(propBtns.length, 13);
  w.setQuest3Entitlements();
  assert.equal(rights.classList.contains('hidden'), true);
  // ✕ đóng; mở lại rồi Esc
  all.find((x) => x.className === 'rpClose').click();
  assert.equal(w.isWardrobeOpen(), false);
  w.openWardrobe();
  assert.equal(w.isWardrobeOpen(), true);
  w.closeWardrobe();
  assert.equal(w.isWardrobeOpen(), false);
});

test('tủ đồ online: chọn trang phục/đồ cầm gửi ACTION.OUTFIT / ACTION.PROP cho máy chủ', async () => {
  const w = await import('../../js/ui/wardrobe.js');
  const { ACTION } = await import('../../js/shared/protocol.js');
  const acts = [];
  const social = { enabled: () => true, action: (t, target, arg) => { acts.push([t, target, arg]); return Promise.resolve(0); } };
  const player = {
    o: 0, p: 0, setOutfit(id) { this.o = id; return true; }, setProp(id) { this.p = id; return true; },
    outfitId() { return this.o; }, propId() { return this.p; },
  };
  const w2 = await import('../../js/ui/wardrobe.js');
  w2.init({ player, pState: { pos: { x: 0, z: 0 } }, net: { social } });
  const realNow = Date.now;
  let fakeNow = realNow();
  Date.now = () => fakeNow;
  try {
    const body = globalThis.document.body;
    const panel = body.children.find((x) => x.id === 'rpPanel');
    const btns = walk(panel).filter((x) => x.rpId !== undefined && x.tagName === 'BUTTON');
    fakeNow += 5000;
    btns.find((x) => Number(x.rpId) === 2 && OUTFITS.some((o) => o.vi === x.textContent)).click();
    assert.deepEqual(acts[0], [ACTION.OUTFIT, 0, 2]);
    fakeNow += 5000;
    btns.find((x) => Number(x.rpId) === 7 && PROPS.some((p) => p.vi === x.textContent)).click();
    assert.deepEqual(acts[1], [ACTION.PROP, 0, 7]);
    assert.equal(player.o, 2);
    assert.equal(player.p, 7);
  } finally { Date.now = realNow; }
});
