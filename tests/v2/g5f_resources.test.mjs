import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { KIT_U } from '../../js/models_kit.js';
const routes = JSON.parse(readFileSync(new URL('../../content/v2/transit_geo.json', import.meta.url))).routes;
const destinations = routes.map(r => r.name.vi);

// Regression: BASE lacks the shared master asset, lazy texture lease and runtime destination atlas.
const { buildBusGeometry, buildFerryGeometry, loadBowEyeTexture } = await import('../../js/v2/vehicle_kit_transit.js');
function fakeDocument() {
  const images = [], canvases = [], text = [], draws = [];
  const ctx = { clearRect() {}, fillRect() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    drawImage(...args) { draws.push(args); }, fillText(...args) { text.push(args); }, measureText(s) { return { width: String(s).length * 16 }; } };
  const doc = { createElement(tag) {
    if (tag === 'img') { const img = { naturalWidth: 420, naturalHeight: 220 }; images.push(img); return img; }
    assert.equal(tag, 'canvas'); const c = { width: 0, height: 0, getContext: () => ctx }; canvases.push(c); return c;
  } };
  return { doc, images, canvases, text, draws, loaded() { assert.ok(images.at(-1).onload); images.at(-1).onload(); }, failed() { images.at(-1).onerror(new Error('fixture decode failure')); } };
}
function parseMaster(xml) {
  const stack = [], nodes = [];
  for (const match of xml.matchAll(/<([^>]+)>/g)) {
    const raw = match[1]; assert.ok(!/^[!?]/.test(raw), 'no declarations, scripts or entities');
    if (raw.startsWith('/')) { assert.equal(stack.pop(), raw.slice(1).trim()); continue; }
    const name = raw.match(/^([\w:-]+)/)?.[1]; assert.ok(name);
    const attrs = Object.fromEntries([...raw.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    assert.ok(['svg', 'title', 'path', 'circle'].includes(name), name);
    assert.ok(!Object.keys(attrs).some(k => /href|^on|style/i.test(k)));
    for (const [key, value] of Object.entries(attrs)) if (key !== 'xmlns') assert.ok(!/url\(|https?:|data:/i.test(value));
    nodes.push({ name, attrs }); if (!raw.endsWith('/')) stack.push(name);
  }
  assert.deepEqual(stack, []); return nodes;
}

test('G5f master: SVG is byte-identical to attached D7 SHA256 and parsed art contains no labels or foreign resources', () => {
  const bytes = readFileSync(new URL('../../assets/v2/d7/ferry_bow_eye.svg', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '7263f49f82b6a0b5e4a2f9ab9beaba6c50bd73551c1af5b60931ab78cf6da7a1');
  const nodes = parseMaster(bytes.toString('utf8'));
  assert.equal(nodes[0].name, 'svg'); assert.equal(nodes[0].attrs.viewBox, '0 0 42 22');
  assert.equal(nodes.filter(n => n.name === 'path').length, 2); assert.equal(nodes.filter(n => n.name === 'circle').length, 2);
});

test('G5f eye cache: concurrent lazy loads share one local image/canvas/texture; leases isolate boat disposal', async () => {
  const f = fakeDocument(); assert.equal(f.images.length, 0);
  const pa = loadBowEyeTexture({ doc: f.doc }), pb = loadBowEyeTexture({ doc: f.doc });
  assert.equal(f.images.length, 1); assert.match(f.images[0].src, /\/assets\/v2\/d7\/ferry_bow_eye\.svg$/);
  f.loaded(); const [a, b] = await Promise.all([pa, pb]);
  assert.equal(a.texture, b.texture); assert.equal(a.material, b.material); assert.equal(f.draws.length, 1);
  assert.equal(a.texture.image.width, 420); assert.equal(a.bytes, 420 * 220 * 4);
  let disposed = 0; a.texture.addEventListener('dispose', () => disposed++);
  a.dispose(); a.dispose(); assert.equal(disposed, 0);
  const ferry = buildFerryGeometry({ profile: 'T1' });
  const eyes = await ferry.userData.resources.createBowEyes({ doc: f.doc });
  const ferry2 = buildFerryGeometry({ profile: 'T3' });
  const eyes2 = await ferry2.userData.resources.createBowEyes({ doc: f.doc });
  assert.equal(eyes2.texture, eyes.texture); assert.equal(eyes2.material, eyes.material);
  assert.equal(eyes.texture, b.texture); assert.equal(eyes.triangles, 4); assert.equal(eyes.geometry.index.count, 12);
  const uv = eyes.geometry.getAttribute('uv'); assert.ok(uv.getX(0) !== uv.getX(4), 'opposite eye mirrors the master');
  b.release(); assert.equal(disposed, 0); ferry.dispose(); assert.equal(disposed, 0);
  eyes.dispose(); eyes.dispose(); assert.equal(disposed, 0);
  ferry2.dispose(); eyes2.dispose(); assert.equal(disposed, 1);
  const far = buildFerryGeometry({ profile: 'far' });
  assert.equal(await far.userData.resources.createBowEyes({ doc: f.doc }), null); far.dispose();
});

test('G5f eye errors: shared decode failure is reported, never returns a blank success, and explicit retry can recover', async () => {
  const f = fakeDocument(), failures = [];
  const a = loadBowEyeTexture({ doc: f.doc, onError: e => failures.push(e.code) });
  const b = loadBowEyeTexture({ doc: f.doc, onError: e => failures.push(e.code) });
  f.failed(); const rejected = await Promise.allSettled([a, b]);
  assert.ok(rejected.every(r => r.status === 'rejected' && r.reason.code === 'bow_eye_load'));
  assert.deepEqual(failures, ['bow_eye_load', 'bow_eye_load']); assert.equal(f.draws.length, 0);
  await assert.rejects(loadBowEyeTexture({ doc: f.doc }), /bow.eye/i); assert.equal(f.images.length, 1);
  const retry = loadBowEyeTexture({ doc: f.doc, retry: true }); f.loaded(); (await retry).release();
});

test('G5f display atlas: routes and destinations are runtime canvas text, share one atlas, update and release independently', () => {
  const f = fakeDocument(), a = buildBusGeometry({ profile: 'T1', route: '01' }), b = buildBusGeometry({ profile: 'T3', route: '03' });
  assert.equal(f.canvases.length, 0, 'geometry construction never touches a document');
  const da = a.userData.resources.createDisplay({ doc: f.doc, destination: destinations[0] });
  const same = a.userData.resources.createDisplay({ doc: f.doc, destination: destinations[0] });
  const db = b.userData.resources.createDisplay({ doc: f.doc, destination: destinations[2] });
  assert.equal(f.canvases.length, 1); assert.equal(da.texture, db.texture); assert.equal(da.material, db.material);
  assert.equal(da.texture.generateMipmaps, true, 'destination atlas must remain filtered when minified at road distances');
  assert.equal(da.texture.minFilter, THREE.LinearMipmapLinearFilter); assert.equal(da.texture.magFilter, THREE.LinearFilter);
  assert.equal(da.texture.anisotropy, 4);
  assert.equal(da.geometry.index.count / 3, 8); assert.equal(da.triangles, 8); assert.equal(da.calls, 1);
  for (let i = 0; i < 4; i++) assert.ok(da.geometry.attributes.position.getY(i * 4) < da.geometry.attributes.position.getY(i * 4 + 2), 'front, side and rear canvas text must remain upright');
  assert.ok(f.text.some(t => t[0] === '01')); assert.ok(f.text.some(t => t[0] === '03'));
  assert.ok(f.text.some(t => t[0] === destinations[0].toUpperCase())); assert.ok(f.text.some(t => t[0] === destinations[2].toUpperCase()));
  const oldUV = [...same.geometry.getAttribute('uv').array];
  da.update({ routeNumber: '02', destination: destinations[1] });
  assert.deepEqual([...same.geometry.getAttribute('uv').array], oldUV);
  assert.notDeepEqual([...da.geometry.getAttribute('uv').array], oldUV);
  let disposed = 0; da.texture.addEventListener('dispose', () => disposed++);
  da.dispose(); da.dispose(); a.dispose(); assert.equal(disposed, 0);
  same.dispose(); assert.equal(disposed, 0); db.dispose(); assert.equal(disposed, 1); b.dispose();
  const far = buildBusGeometry({ profile: 'far' }); assert.equal(far.userData.resources.createDisplay({ doc: f.doc }), null); far.dispose();
});

test('G5f ferry nav emission: built-in emissive map follows existing kit night uniform and preserves green starboard', () => {
  const g = buildFerryGeometry({ profile: 'T1' }), m = g.userData.resources.material;
  assert.ok(m.emissiveMap?.isDataTexture); assert.ok(g.getAttribute('uv'));
  const old = KIT_U.uNight.value;
  KIT_U.uNight.value = 0; m.onBeforeRender(); assert.equal(m.emissiveIntensity, 0);
  KIT_U.uNight.value = 1; m.onBeforeRender(); assert.equal(m.emissiveIntensity, 1);
  KIT_U.uNight.value = old; m.onBeforeRender(); g.dispose();
});

test('G5f display batching: different routes share one draw geometry and update only the selected vehicle transform', () => {
  const f = fakeDocument(), bus = buildBusGeometry({ profile: 'T1' });
  const batch = bus.userData.resources.createDisplayBatch({ doc: f.doc, entries: [
    { routeNumber: '01', destination: destinations[0], matrix: new THREE.Matrix4() },
    { routeNumber: '03', destination: destinations[2], matrix: new THREE.Matrix4().makeTranslation(20, 0, 0) },
  ] });
  assert.equal(batch.calls, 1); assert.equal(batch.triangles, 16); assert.equal(f.canvases.length, 1);
  assert.equal(batch.geometry.index.count, 48); const p = batch.geometry.attributes.position;
  const count = p.count / 2; assert.ok(p.getX(count) - p.getX(0) > 19.9);
  const first = [...p.array.slice(0, count * 3)];
  batch.update(1, { matrix: new THREE.Matrix4().makeTranslation(30, 0, 0), destination: destinations[1] });
  assert.deepEqual([...p.array.slice(0, count * 3)], first); assert.ok(p.getX(count) - p.getX(0) > 29.9);
  assert.ok(f.text.some(t => t[0] === destinations[1].toUpperCase()));
  assert.throws(() => batch.update(2, {}), /index/i);
  let disposed = 0; batch.texture.addEventListener('dispose', () => disposed++);
  bus.dispose(); assert.equal(disposed, 0); batch.dispose(); batch.dispose(); assert.equal(disposed, 1);
});

test('G5f atlas capacity: all 12 canonical route/destination keys fit and updates preserve shared slots', () => {
  const f = fakeDocument(), bus = buildBusGeometry({ profile: 'T1' });
  const count = bus.userData.renderDefaults.atlasSlotsPerRoute * routes.length;
  const handles = routes.flatMap(r => ['', ...destinations].map(destination => bus.userData.resources.createDisplay({ doc: f.doc, routeNumber: r.id, destination })));
  assert.equal(handles.length, count);
  const shared = bus.userData.resources.createDisplay({ doc: f.doc, routeNumber: routes[0].id, destination: '' });
  const original = [...shared.geometry.attributes.uv.array];
  assert.doesNotThrow(() => handles[1].update({ destination: destinations[1] }));
  assert.doesNotThrow(() => handles[0].update({ destination: destinations[2] }));
  assert.deepEqual([...shared.geometry.attributes.uv.array], original);
  assert.equal(f.canvases.length, 1); handles.forEach(h => h.dispose()); shared.dispose(); bus.dispose();
});
