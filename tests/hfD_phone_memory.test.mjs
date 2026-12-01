// Hotfix phone-D (18/11/2026): iPhone tab killed from memory during load / after ~2 min of play.
// Recovery must lower memory and wait for a tap, the loop dialog stays operable, iOS stays LITE, entry2 keeps the
// captcha and warmup apart at TIER <= 1, the second gender body is not parsed, and iOS T1 caps large textures.
// Non-iOS paths (Android, PC) are asserted unchanged. Runs plain and with --import ./tests/net/register.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const memoryStore = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

// ---------- 1) recovery: memory saver + tap ----------
test('1a iOS killed boot asks for the memory saver; Android/PC never do', async () => {
  const { createBootSession, BOOTING_KEY } = await import('../js/boot_session.js');
  for (const [ios, saver] of [[true, true], [false, false]]) {
    const storage = memoryStore({ [BOOTING_KEY]: JSON.stringify({ at: 1000, identity: false }) });
    const r = createBootSession({ storage, now: () => 2000, ios }).recover();
    assert.equal(r.killed, true); assert.equal(r.saver, saver, 'ios=' + ios);
  }
  const clean = createBootSession({ storage: memoryStore(), now: () => 2000, ios: true }).recover();
  assert.equal(clean.saver, false);
});

test('1b memory saver persists data/npc/view and keeps the other graphics choices', async () => {
  const { pickBootMemorySaver, MEMORY_SAVER } = await import('../js/boot_session.js');
  const { loadGraphicsSettings } = await import('../js/graphics_settings.js');
  assert.deepEqual({ ...MEMORY_SAVER }, { data: true, npc: 'low', view: 'near' });
  const storage = memoryStore({ 'hp3d.graphics.v1': JSON.stringify({ shadows: false, quality: 'low', weather: false }) });
  assert.equal(pickBootMemorySaver(storage), true);
  assert.deepEqual(JSON.parse(storage.getItem('hp3d.graphics.v1')), { shadows: false, quality: 'low', weather: false, data: true, npc: 'low', view: 'near' });
  // The keys are the real graphics_settings knobs (an unknown value would be dropped by loadGraphicsSettings).
  const prev = globalThis.localStorage; globalThis.localStorage = storage;
  try { const g = loadGraphicsSettings(); assert.equal(g.data, true); assert.equal(g.npc, 'low'); assert.equal(g.view, 'near'); }
  finally { if (prev === undefined) delete globalThis.localStorage; else globalThis.localStorage = prev; }
  const broken = memoryStore({ 'hp3d.graphics.v1': '[1,2' });
  pickBootMemorySaver(broken); assert.deepEqual(JSON.parse(broken.getItem('hp3d.graphics.v1')), { data: true, npc: 'low', view: 'near' });
});

test('1c brand.js: no automatic rebuild after a kill; Vào phố resumes; saver applied; loop skips the card', () => {
  const s = src('js/brand.js');
  assert.match(s, /if \(bootRecovery\.saver\) pickBootMemorySaver\(\);/);
  const tail = s.slice(s.indexOf("if(bootRecovery.killed&&!hasIdentityCallback){"));
  assert.doesNotMatch(tail.slice(0, tail.indexOf('function armRecoveryTap')), /cardEntry\('recovery'/, 'no automatic card build');
  assert.ok(tail.includes('if(bootRecovery.loop&&!(ENTRY_V2&&!qaBoot&&!bootRecovery.entered))launch(bootRecovery.identity);else armRecoveryTap();'), 'entry2 before the card never launches directly (age/name/captcha gates)');
  const arm = tail.slice(tail.indexOf('function armRecoveryTap'));
  assert.match(arm, /pendingRecovery=\(\)=>/); assert.match(arm, /tapped:true/);
  const play = s.slice(s.indexOf('function playEntry(){'), s.indexOf('let entering=false'));
  assert.match(play, /if\(pendingRecovery\)\{const resume=pendingRecovery;pendingRecovery=null;return resume\(\);\}/);
});

// ---------- entry machine fixture ----------
async function machineFixture(deps = {}) {
  const { createEntryMachine } = await import('../js/entry_v2_machine.js');
  const calls = { build: 0, release: [], tokenAtRelease: [], enter: [] };
  let identity = null, tokens = 0;
  const auth = { getSession: async () => ({ data: { session: identity } }), signInAnonymously: async () => { identity = { access_token: 'x', user: { id: 'u', is_anonymous: true } }; return { data: { session: identity } }; } };
  const session = { hasAccount: false, account: null, exchangeIdentity: async () => ({ ok: true, account: { id: 'u', displayName: 'An Cảng' } }) };
  const ctx = { session, client: { auth }, options: { enabled: true, policyVersion: 'p', siteKey: 'k' } };
  const machine = createEntryMachine({ loadContext: async () => ({ ctx, kind: 'online' }), resume: async () => ({ status: 'ok' }),
    captchaToken: async () => { tokens++; return 'tok'; }, startBuild: () => calls.build++, requestEnter: m => calls.enter.push(m),
    releaseWarmGate: () => { calls.release.push(tokens); }, storage: { getItem: () => null, setItem() {} },
    timers: { setTimeout: () => 0, clearTimeout() {} }, now: () => new Date('2026-11-18T00:00:00Z'), ...deps });
  return { machine, calls };
}

test('1d entry2 recovery: no build until a gesture or an explicit tap', async () => {
  const a = await machineFixture(); await a.machine.open({ reason: 'recovery', recovery: { killed: true, entry2: true, entered: false } });
  assert.equal(a.calls.build, 0); a.machine.gesture(); assert.equal(a.calls.build, 1);
  const b = await machineFixture(); await b.machine.open({ reason: 'recovery', recovery: { killed: true, entry2: true, entered: true, tapped: true } });
  assert.equal(b.calls.build, 1);
  const c = await machineFixture(); await c.machine.open({ reason: 'play' }); assert.equal(c.calls.build, 1, 'normal play unchanged');
});

// ---------- 2) loop dialog not inert ----------
test('2 entry card never makes #bootLoopDialog inert', () => {
  const s = src('js/entry_v2.js');
  const line = s.split('\n').find(l => l.includes('const exempt ='));
  assert.match(line, /#bootLoopDialog/); assert.match(line, /'bootLoopDialog'/);
});

// ---------- 4) warm gate + captcha at TIER <= 1 ----------
const submit = m => m.submit({ nickname: 'An Cảng', birthYear: 2000, trusted: true });
test('4a TIER <= 1: warm gate is released only by entered(), after the captcha token', async () => {
  const low = await machineFixture({ lowMem: true }); await low.machine.open(); await submit(low.machine);
  assert.deepEqual(low.calls.release, [1], 'released once, after one token');
  const high = await machineFixture(); await high.machine.open(); await submit(high.machine);
  assert.deepEqual(high.calls.release, [0, 1], 'TIER >= 2 keeps the early release at Chơi');
});

test('4b captchaHolder: eager renders on prepare; lazy renders at token time and removes after', async () => {
  const { captchaHolder } = await import('../js/entry_v2_machine.js');
  const log = [];
  const create = async key => { const id = log.length; log.push('create:' + key); return { token: async () => { log.push('token' + id); return 't' + id; }, reset() { log.push('reset' + id); }, remove() { log.push('remove' + id); } }; };
  const eager = captchaHolder({ create, eager: true });
  await eager.prepare('k', {}); assert.equal(eager.rendered, true);
  assert.equal(await eager.token(10), 't0'); assert.equal(eager.rendered, true, 'eager widget stays for re-arm');
  eager.remove(); assert.deepEqual(log, ['create:k', 'token0', 'remove0']);
  log.length = 0;
  const lazy = captchaHolder({ create, eager: false });
  await lazy.prepare('k', {}); assert.equal(lazy.rendered, false); assert.deepEqual(log, []);
  assert.equal(await lazy.token(10), 't0'); assert.equal(lazy.rendered, false);
  assert.deepEqual(log, ['create:k', 'token0', 'remove0']);
  await assert.rejects(captchaHolder({ create, eager: false }).token(10), /captcha_failed/, 'no site key → captcha_failed as before');
  const failing = captchaHolder({ eager: false, create: async () => ({ token: async () => { throw new Error('captcha_failed'); }, reset() {}, remove() { log.push('gone'); } }) });
  await failing.prepare('k', {}); await assert.rejects(failing.token(10)); assert.equal(failing.rendered, false); assert.equal(log.at(-1), 'gone');
});

test('4c entry_v2.js wires lowMem from TIER and the lazy captcha', () => {
  const s = src('js/entry_v2.js');
  assert.match(s, /const lowMem = entryDevice\.TIER <= 1;/);
  assert.match(s, /captchaHolder\(\{ eager: !lowMem,/);
  assert.match(s, /publicSolo: PUBLIC_SOLO, lowMem,/);
  assert.doesNotMatch(s, /captcha = captchaWidget\(/);
});

// ---------- 5) gender preload ----------
test('5 TIER <= 1: entry card toggles neither preload nor swap the player body until Chơi commits', async () => {
  const m = src('js/main.js');
  assert.doesNotMatch(m, /_entryGenderTimer|setTimeout\(preload, 800\)/);
  assert.match(m, /if \(\(TIER <= 1 && !a\.commit\) \|\| _entryPreloaded\.has\(a\.gender\)\) return;/);
  assert.match(m, /deferRig: \(\) => TIER <= 1 && document\.documentElement\.dataset\.entryOwner === 'card'/);
  assert.match(src('js/ui/appearance.js'), /on\('appearance', \(a\) => \{ if \(!valid\(a\?\.gender\) \|\| \(!a\.commit && deferRig\?\.\(\)\)\) return; select\(a\.gender, false\); \}\);/);
});

// ---------- 6) texture caps ----------
test('6a power-of-two box filter (landmark worker) and the iOS-only cap table', async () => {
  const { downsampleRGBA } = await import('../js/lm/idle_build.js');
  const { iosTexCap } = await import('../js/tex_cap.js');
  const px = new Uint8ClampedArray([0, 0, 0, 255, 100, 200, 40, 255, 20, 0, 0, 0, 0, 40, 80, 255]); // 2x2
  const d = downsampleRGBA(px, 2, 2, 1);
  assert.deepEqual([d.width, d.height, d.factor, ...d.pixels], [1, 1, 2, 30, 60, 30, 191]);
  assert.equal(downsampleRGBA(px, 2, 2, 2).pixels, px, 'fits -> same array');
  assert.equal(downsampleRGBA(px, 2, 2, 0).pixels, px, '0 -> no cap');
  const big = downsampleRGBA(new Uint8ClampedArray(2250 * 3 * 4), 2250, 3, 512);
  assert.deepEqual([big.width, big.height, big.factor], [282, 1, 8]);
  assert.deepEqual({ ...iosTexCap({ ios: true, tier: 1 }) }, { hero: 1024, other: 512 });
  assert.deepEqual({ ...iosTexCap({ ios: true, tier: 0 }) }, { hero: 1024, other: 512 });
  assert.equal(iosTexCap({ ios: true, tier: 2 }), null); assert.equal(iosTexCap({ ios: false, tier: 1 }), null); assert.equal(iosTexCap({ ios: false, tier: 0 }), null);
});

test('6b capImage/capTexture downscale only above the cap and keep non-image textures', async () => {
  const { capImage, capTexture } = await import('../js/tex_cap.js');
  const draws = [];
  const fake = () => ({ width: 0, height: 0, getContext: () => ({ drawImage: (im, x, y, w, h) => draws.push([im.id, w, h]) }) });
  assert.equal(capImage({ width: 1024, height: 1024 }, 1024, fake), null);
  assert.equal(capImage({ width: 4096, height: 4096 }, 0, fake), null);
  const c = capImage({ id: 'a', width: 2048, height: 1024 }, 1024, fake);
  assert.deepEqual([c.width, c.height], [1024, 512]); assert.deepEqual(draws, [['a', 1024, 512]]);
  let closed = 0;
  const t = { image: { naturalWidth: 2250, naturalHeight: 1375, width: 2250, height: 1375, close: () => closed++ }, needsUpdate: false };
  assert.equal(capTexture(t, 512, fake), true); assert.deepEqual([t.image.width, t.image.height], [512, 313]); assert.equal(t.needsUpdate, true); assert.equal(closed, 1);
  const data = { isDataTexture: true, image: { width: 4096, height: 4096 } };
  assert.equal(capTexture(data, 512, fake), false); assert.equal(data.image.width, 4096);
});

test('6c landmark worker packets: hero 1024 / other 512, untouched without a cap', async () => {
  const { capPacketTextures } = await import('../js/lm/idle_build.js');
  const tex = (w, h, extra = {}) => ({ pixels: new Uint8ClampedArray(w * h * 4).fill(9), width: w, height: h, ...extra });
  const packet = () => ({ materials: [{ textures: { map: tex(1024, 1024), emissiveMap: tex(1024, 768), small: tex(256, 64), data: tex(2048, 2048, { dataTexture: true }) } }] });
  const none = packet(); assert.equal(capPacketTextures(none, 0), 0); assert.equal(none.materials[0].textures.map.width, 1024);
  const other = packet(); assert.equal(capPacketTextures(other, 512), 2);
  const t = other.materials[0].textures;
  assert.deepEqual([t.map.width, t.map.height, t.map.pixels.length], [512, 512, 512 * 512 * 4]);
  assert.deepEqual([t.emissiveMap.width, t.emissiveMap.height], [512, 384]);
  assert.deepEqual([t.small.width, t.data.width], [256, 2048]);
  const hero = packet(); assert.equal(capPacketTextures(hero, 1024), 0);
  const s = src('js/lm/idle_build.js');
  assert.match(s, /if\(data\.type==='build'&&state\?\.texCap\)capPacketTextures\(result,\/\^\(thptnq\|nq\)\/\.test\(data\.name\)\?state\.texCap\.hero:state\.texCap\.other\);/);
  assert.match(s, /export function createLandmarkWorker\(entries, tier, texCap = globalThis\.__hpTexCap\)/);
  assert.match(s, /call\('init', texCap \? \{entries,tier,texCap:\{hero:texCap\.hero,other:texCap\.other\}\} : \{entries,tier\}\)/);
});

test('6d call sites use the iOS-only global and add no imports (byte-pinned modules untouched)', () => {
  assert.match(src('js/cellsink.js'), /new THREE\.CanvasTexture\(globalThis\.__hpTexCap\?\.image\(cv, true\) \|\| cv\)/);
  assert.match(src('js/horizon_city.js'), /horizon\/land\.png`\)\);[^\n]*globalThis\.__hpTexCap\?\.texture\(texture,false\);/);
  assert.match(src('js/nq/yard/decor.js'), /capHero:true/);
  assert.match(src('js/nq/kit.js'), /new THREE\.CanvasTexture\(\(capHero&&globalThis\.__hpTexCap\?\.image\(canvas,true,createCanvas\)\)\|\|canvas\)/);
  for (const f of ['js/cellsink.js', 'js/horizon_city.js', 'js/nq/kit.js', 'js/nq/yard/decor.js', 'js/lm/idle_build.js', 'js/main.js'])
    assert.doesNotMatch(src(f), /tex_cap\.js'/, f);
});

test('6e global API: installed only with a cap; image/texture pick hero 1024 or other 512', async () => {
  const { installTexCap, iosTexCap } = await import('../js/tex_cap.js');
  const target = {};
  assert.equal(installTexCap(null, target), null); assert.equal('__hpTexCap' in target, false);
  const api = installTexCap(iosTexCap({ ios: true, tier: 1 }), target);
  assert.equal(target.__hpTexCap, api);
  const fake = () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) });
  const hero = api.image({ width: 2048, height: 2048 }, true, fake), other = api.image({ width: 2048, height: 768 }, false, fake);
  assert.deepEqual([hero.width, hero.height, other.width, other.height], [1024, 1024, 512, 192]);
  assert.equal(api.image({ width: 1024, height: 1024 }, true, fake), null);
  const t = { image: { width: 2250, height: 1375 } };
  assert.equal(api.texture(t, false, fake), true); assert.deepEqual([t.image.width, t.image.height], [512, 313]);
  installTexCap(null, target); assert.equal('__hpTexCap' in target, false);
});

// ---------- 3 + 6) device: iOS stays LITE, cap only on iOS T1 ----------
let serial = 0;
async function deviceFor({ ua, touch = 0, renderer = 'Apple GPU', graphics = null, search = '' }) {
  globalThis.window = globalThis;
  const store = new Map(graphics ? [['hp3d.graphics.v1', JSON.stringify(graphics)]] : []);
  globalThis.location = { hostname: 'phocang.app', search };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: ua, maxTouchPoints: touch, hardwareConcurrency: 8 } });
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const gl = { getExtension: n => (n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : n === 'WEBGL_lose_context' ? { loseContext() {} } : null), getParameter: () => renderer };
  const prevDoc = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => gl }) };
  try {
    const m = await import(`../js/device.js?hfd=${serial++}`);
    const cap = globalThis.__hpTexCap;
    return { tier: m.TIER, hero: cap?.hero ?? 0, other: cap?.other ?? 0 };
  } finally { globalThis.document = prevDoc; }
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; SM-S947B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Mobile Safari/537.36';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36';

test('3/6 iOS T1 (also with saved Vừa/Cao) caps 1024/512; ?quality=full, Android T1 and PC are uncapped', async () => {
  assert.deepEqual(await deviceFor({ ua: IPHONE, touch: 5 }), { tier: 1, hero: 1024, other: 512 });
  assert.deepEqual(await deviceFor({ ua: IPHONE, touch: 5, graphics: { quality: 'high' } }), { tier: 1, hero: 1024, other: 512 });
  assert.deepEqual(await deviceFor({ ua: IPHONE, touch: 5, search: '?quality=full' }), { tier: 3, hero: 0, other: 0 });
  assert.deepEqual(await deviceFor({ ua: ANDROID, touch: 5, renderer: 'Adreno (TM) 830' }), { tier: 1, hero: 0, other: 0 });
  assert.deepEqual(await deviceFor({ ua: ANDROID, touch: 5, renderer: 'Adreno (TM) 830', graphics: { quality: 'medium' } }), { tier: 2, hero: 0, other: 0 });
  assert.deepEqual(await deviceFor({ ua: WIN, renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)' }), { tier: 3, hero: 0, other: 0 });
});
