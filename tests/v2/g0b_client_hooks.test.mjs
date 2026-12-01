import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, CAPS, EVENT, PROTO_VERSION, S2C, STAT } from '../../js/shared/protocol.js';
import { Writer, encodeEvent } from '../../js/shared/codec.js';
import { PHONE_APPS, PHONE_REDIRECTS, PHONE_GROUPS } from '../../js/phone/routes.js';
import { V2_APPS } from '../../js/phone/v2_apps.js';
import { V2_PUSH_CODES } from '../../js/shared/v2/push_wire.js';
import { init, getV2Enabled } from '../../js/v2/registry.js';
import { resolveIconName } from '../../js/ui3/icon.js';
import { rememberPhoto } from '../../js/ui/tour-photos.js';
import snapshot from './fixtures/g0b_phone_snapshot.mjs';
import { phoneInstaller, photoCapture, read } from './fixtures/g0b_runtime.mjs';

test('G0b legacy EVENT enumerables/wire, protocol version, launcher routes and STATS remain identical', () => {
  assert.deepEqual(Object.entries(EVENT), [['ACTION_RESULT',1],['CHAT_REJECTED',2],['REPORT_RESULT',3],['SUPPORT_LINE',4],['PLAYER_AWAY',5],['WEATHER_WARN',6],['SANCTION',7],['PLAYTIME',8],['CHAT_MODE',9],['EMOTE',10],['LOOK',11],['TEA',12],['FRIEND',13],['BENCH',14],['TRUST',15],['CHANNEL',16],['RIDE',20]]);
  assert.equal(PROTO_VERSION, 1); assert.equal(S2C.STATS, 0x85); assert.equal(STAT.HUNGER, 0); assert.equal(STAT.STAMINA, 2);
  const codes = Object.getOwnPropertyNames(EVENT).map(key => EVENT[key]);
  assert.equal(new Set(codes).size, codes.length);
  assert.deepEqual(Object.values(V2_PUSH_CODES), Array.from({ length: 18 }, (_, i) => i + 64));
  for (const key of Object.getOwnPropertyNames(EVENT).filter(k => k.startsWith('V2_'))) {
    assert.equal(Object.getOwnPropertyDescriptor(EVENT, key).enumerable, false);
    assert.ok(EVENT[key] >= 64 && EVENT[key] <= 81);
  }
  for (const type of Array.from({ length: 20 }, (_, i) => i + 1)) assert.deepEqual([...encodeEvent(new Writer(32), type, [-2147483648, 2147483647])], [132,type,0,2,0,0,0,128,255,255,255,127]);
  assert.deepEqual({ PHONE_APPS, PHONE_REDIRECTS, PHONE_GROUPS }, snapshot);
  assert.match(read('js/shared/protocol.js'), /v2 \(G0b\): STATS 0x85/);
});

test('G0b default boot has no static v2 import and opt-in uses resolved init/accessors in one three-line main block', () => {
  for (const file of ['js/main.js', 'js/phone/apps.js', 'js/ui/photo4.js']) {
    assert.doesNotMatch(read(file), /^\s*import\s+(?!\()(?![^;]*\/v2\/flag\.js)[^;]*?(?:from\s*)?['"][^'"]*(?:\/v2\/|v2_apps)/m, file);
  }
  const main = read('js/main.js');
  assert.match(main, /registerQuanPhone\(registerPhoneApp\);\nif \(v2Requested\(location\.search\)\) import\('\.\/v2\/registry.js'\)\.then/);
  assert.match(main, /m\.init\(gameCtx\); gameCtx\.v2=m;/);
  assert.match(main, /m\.getV2Enabled\(\).*social\.action\(ACTION\.CAPS/);
  assert.match(main, /social\.on\('enabled',advertise\)/);
  assert.match(read('js/phone/apps.js'), /if\(!v2\.getV2Enabled\(\)\)return Promise.resolve\(\);\s*return import\('\.\/v2_apps.js'\)/);
  assert.match(read('js/ui/photo4.js'), /if\(shot&&ctx\.v2\?\.getV2Enabled\(\)\)window.dispatchEvent\(new CustomEvent\('hp-photo-shot'/);
});

test('G0b phone default registrations are unchanged; enabled apps are lazy, solo flags/icons exact, missing mounts stay pending', async () => {
  const source = read('js/phone/apps.js'), baseURL = new URL('../../js/phone/apps.js', import.meta.url);
  const phone = phoneInstaller(source, baseURL, resolveIconName);
  init({ v2: { search: '?v2=0' } });
  phone.install();
  assert.deepEqual(phone.calls, ['wardrobe','photo','guide','maps','contacts','community','calls','quests','settings','wallet','club']);
  const before = phone.calls.slice();
  await phone.install({ getV2Enabled }); assert.deepEqual(phone.calls, before);
  init({ v2: { search: '?v2=1' } });
  await phone.install({ getV2Enabled });
  assert.deepEqual(phone.calls.slice(before.length), V2_APPS.map(app => app.id));
  const symbols = new Set([...read('assets/ui3/icons.svg').matchAll(/<symbol id="u3-([^"]+)"/g)].map(m => m[1]));
  for (const row of V2_APPS) {
    const app = phone.apps.get(row.id); assert.equal(app.solo, row.soloOk); assert.equal(app.icon, resolveIconName(row.icon)); assert.ok(symbols.has(app.icon));
    const host = phone.host(); app.mount(host, { lang: 'en' }); assert.equal(host.children[0].textContent, 'Coming soon'); app.unmount();
  }
  await new Promise(resolve => setImmediate(resolve));
  init({ v2: { search: '?v2=0' } });
});

test('G0b client advertises CAPS.V2 only after resolved init and reannounces after each enabled connection', async () => {
  const lines = read('js/main.js').split('\n'), start = lines.findIndex(line => line.startsWith("if (v2Requested(location.search)) import('./v2/registry.js')"));
  assert.ok(start >= 0, 'guarded bootstrap must exist');
  const source = lines.slice(start, start + 3).join('\n')
    .replace("if (v2Requested(location.search)) import(", "if (v2Requested(location.search)) return import(")
    .replace("'./v2/registry.js'", JSON.stringify(new URL('../../js/v2/registry.js', import.meta.url).href))
    .replace("'./shared/protocol.js'", JSON.stringify(new URL('../../js/shared/protocol.js', import.meta.url).href)).replace("'./v2/net_binding.js'", JSON.stringify(new URL('../../js/v2/net_binding.js', import.meta.url).href));
  const {v2Requested}=await import('../../js/v2/flag.js');
  const boot = new Function('location', 'gameCtx', 'installPhoneApps', 'net', 'QUEST3_ON', 'v2Requested', source);
  const actions = [], handlers = {}, installed = [], ctx = { v2: { search: '?v2=1' } };
  const net = ctx.net = {online:true,cfg:{v2:true},economyAccountId:()=> 'fixture', social: { enabled: () => true, on: (kind, fn) => { handlers[kind] = fn; }, action: (...args) => { assert.equal(getV2Enabled(), true); actions.push(args); } } };
  init({ v2: { search: '?v2=0' } });
  await boot({search:'?v2=0'}, {}, m => installed.push(m), net, true, v2Requested);
  assert.deepEqual(actions, []); assert.deepEqual(installed, []); assert.deepEqual(handlers, {});
  await boot({search:'?v2=1'}, ctx, m => installed.push(m), net, true, v2Requested);
  assert.equal(installed.length, 1); assert.equal(ctx.v2.getV2Enabled(), true);
  const mask = CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | CAPS.QUEST3 | CAPS.V2;
  assert.deepEqual(actions, [[ACTION.CAPS, 0, mask]]);
  handlers.enabled(); assert.deepEqual(actions, [[ACTION.CAPS, 0, mask], [ACTION.CAPS, 0, mask]]);
  init({ v2: { search: '?v2=0' } }); handlers.enabled(); assert.equal(actions.length, 2);
});

test('G0b phone imports only on mount, drops obsolete mounts, disposes once and catches missing modules', async () => {
  const loads = [], source = read('js/phone/apps.js');
  const phone = phoneInstaller(source, new URL('../../js/phone/apps.js', import.meta.url), resolveIconName, url => new Promise((resolve, reject) => loads.push({ url, resolve, reject })));
  init({ v2: { search: '?v2=1' } }); await phone.install({ getV2Enabled }); assert.equal(loads.length, 0);
  const app = phone.apps.get('jobs4'), host = phone.host(); let mounts = 0, cleanups = 0;
  const module = { mount() { mounts++; return () => cleanups++; } };
  app.mount(host, { lang: 'vi' }); assert.equal(loads.length, 1); assert.ok(loads[0].url.endsWith('/js/phone/jobs4.js'));
  app.unmount(); loads[0].resolve(module); await new Promise(resolve => setImmediate(resolve)); assert.equal(mounts, 0);
  app.mount(host, { lang: 'en' }); loads[1].resolve(module); await new Promise(resolve => setImmediate(resolve)); assert.equal(mounts, 1);
  app.unmount(); app.unmount(); assert.equal(cleanups, 1);
  app.mount(host, { lang: 'vi' }); loads[2].reject(Error('missing future module')); await new Promise(resolve => setImmediate(resolve));
  assert.equal(host.children[0].textContent, 'Sắp mở'); assert.equal(mounts, 1); app.unmount();
  init({ v2: { search: '?v2=0' } });
});

test('G0b hp-photo-shot carries one frozen capture snapshot and accepted identity/blob; off/null/hidden/stale/retry emit none', async () => {
  const previousWindow = globalThis.window;
  const events = [], window = { dispatchEvent: e => { events.push(e); return true; } };
  globalThis.window = window;
  try {
    const capture = enabled => photoCapture(read('js/ui/photo4.js'), { enabled, rememberPhoto, window, CustomEvent });
    const state = capture(true), blob = new Blob(['pixels'], { type: 'image/png' });
    state.fire(); state.ctx.pState.pos.x = 999; state.camera.position.x = 999;
    await state.complete(blob);
    const shots = () => events.filter(e => e.type === 'hp-photo-shot');
    assert.equal(shots().length, 1, 'successful enabled capture needs hp-photo-shot');
    const detail = shots()[0].detail, accepted = events.find(e => e.type === 'hp3d:photo-taken');
    assert.deepEqual(Object.keys(detail).sort(), ['version','photoId','blob','capturedAtMs','width','height','position','camera','landmarkId','tags'].sort());
    assert.equal(detail.photoId, accepted.detail.photoId); assert.equal(detail.blob, blob);
    assert.equal(detail.capturedAtMs, 123456); assert.equal(detail.width, 640); assert.equal(detail.height, 360);
    assert.deepEqual(detail.position, { x:1,y:2,z:3 }); assert.equal(detail.camera.x, 4); assert.equal(detail.camera.qw, 1);
    assert.deepEqual(detail.tags, ['tour']); assert.equal(detail.landmarkId, 'opera');
    for (const object of [detail, detail.camera, detail.position, detail.tags]) assert.ok(Object.isFrozen(object));
    state.fire(); assert.equal(shots().length, 1); // no new pending capture
    for (const kind of ['off','null','hidden','stale','disabled-during-encode']) {
      const next = capture(kind !== 'off'); next.fire();
      if (kind === 'hidden') next.active = false;
      if (kind === 'stale') next.generation++;
      if (kind === 'disabled-during-encode') next.enabled = false;
      await next.complete(kind === 'null' ? null : blob);
      assert.equal(shots().length, 1, kind);
    }
    assert.equal(state.clicks, 1);
    const broken = capture(true); broken.ctx.pState = undefined; broken.fire();
    await broken.complete(blob); // a v2 hook error must never block saving the photo
    assert.equal(shots().length, 1); assert.equal(broken.clicks, 1);
  } finally { globalThis.window = previousWindow; }
});
