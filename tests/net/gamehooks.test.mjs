// tests/net/gamehooks.test.mjs — D1-2 (DOT1_SPEC §2.9): móc trò chơi js/gamehooks.js + khung client.
//   node --import ./tests/net/register.mjs --test tests/net/gamehooks.test.mjs
// Kiểm: on/emit/off, lỗi listener bị nuốt (cảnh báo MỘT lần), addInteraction/interactions lọc mục hỏng,
// setPose/pose (một provider, dữ liệu hỏng = null), từ điển Đợt 1 gộp được vào t()/tf(), và các tệp khung
// (index.html, manifest.json, css/style.css, js/dot1.js, 10 tệp khung) có đúng thứ §2.9 yêu cầu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as hooks from '../../js/gamehooks.js';
import { VI, EN } from '../../js/i18n_dot1.js';
import { t, tf } from '../../js/i18n.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// Nuốt console.warn trong lúc chạy để test không bẩn đầu ra; trả lại nguyên trạng.
function quietly(fn) {
  const orig = console.warn;
  const warns = [];
  console.warn = (...a) => { warns.push(a); };
  try { fn(); } finally { console.warn = orig; }
  return warns;
}

test('on/emit/off: gọi đúng thứ tự, truyền tham số, gỡ được và gọi gỡ nhiều lần vô hại', () => {
  const seen = [];
  const offA = hooks.on('frame', (a, b) => seen.push(['a', a, b]));
  const offB = hooks.on('frame', (a, b) => seen.push(['b', a, b]));
  hooks.emit('frame', 1, 'x');
  assert.deepEqual(seen, [['a', 1, 'x'], ['b', 1, 'x']]);
  offA(); offA();                       // gỡ hai lần không ném
  hooks.emit('frame', 2);
  assert.deepEqual(seen.slice(2), [['b', 2, undefined]]);
  offB();
  hooks.emit('frame', 3);
  assert.equal(seen.length, 3);
  // emit móc chưa ai đăng ký: không ném
  assert.doesNotThrow(() => hooks.emit('khong-co-moc-nay', 1));
  // on với fn không phải hàm: trả hàm gỡ rỗng, không ném
  assert.equal(typeof hooks.on('frame', null), 'function');
});

test('listener ném lỗi bị nuốt, không chặn listener khác, chỉ cảnh báo MỘT lần cho mỗi fn', () => {
  const ok = [];
  const bad = () => { throw new Error('hỏng có chủ ý'); };
  const offBad = hooks.on('prompt', bad);
  const offOk = hooks.on('prompt', (v) => ok.push(v));
  const warns = quietly(() => { hooks.emit('prompt', 1); hooks.emit('prompt', 2); });
  assert.deepEqual(ok, [1, 2], 'listener lành vẫn chạy sau listener lỗi');
  assert.equal(warns.length, 1, 'mỗi fn chỉ cảnh báo một lần');
  offBad(); offOk();
});

test('listener tự gỡ mình giữa emit không làm hỏng lượt emit', () => {
  const calls = [];
  const off = hooks.on('camera', () => { calls.push(1); off(); });
  const off2 = hooks.on('camera', () => calls.push(2));
  assert.doesNotThrow(() => hooks.emit('camera'));
  assert.deepEqual(calls, [1, 2]);
  off2();
});

test('interactions: gộp provider, bỏ mục thiếu run/d không hữu hạn, provider lỗi không chặn provider khác', () => {
  const seen = [];
  const offA = hooks.addInteraction((pos, ctx) => {
    seen.push([pos, ctx]);
    return [
      { kind: 'bench', d: 1.5, run() {} },
      { kind: 'thieu-run', d: 0.1 },              // bỏ: không có run
      { kind: 'd-hong', d: NaN, run() {} },       // bỏ: d không hữu hạn
      { kind: 'd-vo-cuc', d: Infinity, run() {} } // bỏ: d không hữu hạn
    ];
  });
  const offB = hooks.addInteraction(() => { throw new Error('provider hỏng'); });
  const offC = hooks.addInteraction(() => ({ khongPhaiMang: true }));
  let list;
  quietly(() => { list = hooks.interactions({ x: 3, z: 4 }, { tag: 'ctx' }); });
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, 'bench');
  assert.deepEqual(seen, [[{ x: 3, z: 4 }, { tag: 'ctx' }]]);
  offA(); offB(); offC();
  assert.deepEqual(hooks.interactions({ x: 0, z: 0 }, {}), []);
  // addInteraction với fn không phải hàm: không ném
  assert.equal(typeof hooks.addInteraction(undefined), 'function');
});

test('setPose/pose: chỉ một provider (gọi lại = thay), dữ liệu hỏng hoặc lỗi → null', () => {
  hooks.setPose((ctx) => (ctx.ok ? { x: 10, z: 20, yaw: 1, sit: true } : null));
  assert.deepEqual(hooks.pose({ ok: true }), { x: 10, z: 20, yaw: 1, sit: true });
  assert.equal(hooks.pose({ ok: false }), null);

  hooks.setPose(() => ({ x: 1, z: 2, yaw: 0, sit: false }));   // thay provider cũ
  assert.equal(hooks.pose({ ok: false }).x, 1, 'provider sau thay provider trước');

  hooks.setPose(() => ({ x: NaN, z: 0 }));                     // dữ liệu hỏng = như không có tư thế
  assert.equal(hooks.pose({}), null);
  hooks.setPose(() => { throw new Error('pose hỏng'); });
  quietly(() => assert.equal(hooks.pose({}), null));

  hooks.setPose(null);                                         // bỏ provider
  assert.equal(hooks.pose({}), null);
  hooks.setPose('không phải hàm');
  assert.equal(hooks.pose({}), null);
});

// Đúng danh sách khoá §3 D1-13…D1-23 (đếm 128). Kiểm HIỆN DIỆN (không cấm thêm khoá do Opus bổ sung sau).
const REQUIRED_KEYS = [
  // D1-13
  'socialOff', 'actRes_5', 'actRes_6', 'actRes_7',
  'chatRej_11', 'chatRej_12', 'chatRej_13', 'chatRej_14', 'chatMode_7', 'chatMode_8', 'chatMode_9',
  // D1-14
  'ctxMount', 'ctxBoat', 'ctxCyclo', 'ctxDismount', 'ctxTalk', 'ctxRead', 'ctxSit', 'ctxStand', 'ctxUse',
  'touchJump', 'touchHorn', 'touchThrottle', 'autoRunOn',
  // D1-15
  'chanSay', 'chanBench', 'chanDm', 'dmFrom', 'dmTo',
  // D1-16
  'wheelOpenHint', 'wheelKeyHint', 'wheelSector_greet', 'wheelSector_along', 'wheelSector_food',
  'wheelSector_feel', 'wheelSector_outing', 'wheelSector_help', 'wheelSector_emotes', 'wheelSector_recent',
  // D1-17b
  'rpTitle', 'rpNote', 'rpOutfit', 'rpProp', 'rpWear', 'rpHold', 'rpTag', 'rpBtn',
  // D1-19
  'frTab', 'frEmpty', 'frOnline', 'frOffline', 'frNear', 'frMsg', 'frRemove', 'frRemoveAsk',
  'frCodeTitle', 'frCodeNote', 'frCodeMake', 'frCodeEnter', 'frCodeOk', 'frShowArea', 'frCameOnline',
  'mpErr_friend_code_invalid', 'mpErr_friend_limit', 'mpErr_friend_exists', 'mpErr_friend_denied',
  'teaInvite', 'frBlock', 'frReport', 'frBlockAsk', 'frShowOnline', 'frTeaPref', 'frHideEmotes', 'frPrivacy',
  'frAdultTitle', 'frAdultBody', 'frAdultOk', 'frCancel',
  'teaSent', 'teaIncoming', 'teaAccept', 'teaLater', 'teaAccepted', 'teaDeclined', 'teaExpired', 'teaDenied',
  'dmPresetOnly', 'dmNotAllowed', 'trustTitle', 'trustLevel_0', 'trustLevel_1', 'trustLevel_2',
  'trustNow', 'trustNext', 'trustMax', 'trustAgeNote', 'trustHelp',
  // D1-20
  'shareBtn', 'shareTitle', 'shareExact', 'shareAreaMinor', 'shareAreaPick', 'shareMake', 'shareCopy',
  'shareCopied', 'shareSend', 'shareText', 'meetMine', 'meetRevoke', 'meetRevoked', 'meetIgnored',
  'shareSolo', 'inviteBanner', 'inviteGo', 'mpErr_meet_not_found', 'mpErr_bad_place', 'mpErr_not_in_world',
  'installBtn', 'installIosTitle', 'installIosBody', 'installIosOk', 'fullscreenBtn',
  // D1-21
  'benchTitle', 'benchFree', 'benchPreset', 'benchJoined', 'benchBusy',
  // D1-23
  'setVibrate',
];

test('i18n Đợt 1: VI và EN cùng bộ khoá, đủ chuỗi, không dùng {N}/{F}', () => {
  assert.equal(REQUIRED_KEYS.length, 128, 'danh sách khoá §3 phải đúng 128 mục');
  for (const k of REQUIRED_KEYS) {
    assert.ok(k in VI, `VI thiếu khoá §3: ${k}`);
    assert.ok(k in EN, `EN thiếu khoá §3: ${k}`);
  }
  const viKeys = Object.keys(VI).sort();
  const enKeys = Object.keys(EN).sort();
  assert.deepEqual(enKeys, viKeys, 'VI và EN phải có đúng cùng bộ khoá');
  assert.ok(viKeys.length >= 100, `quá ít khoá Đợt 1: ${viKeys.length}`);
  for (const k of viKeys) {
    assert.equal(typeof VI[k], 'string', `VI.${k} phải là chuỗi`);
    assert.equal(typeof EN[k], 'string', `EN.${k} phải là chuỗi`);
    assert.ok(VI[k].trim().length > 0, `VI.${k} rỗng`);
    assert.ok(EN[k].trim().length > 0, `EN.${k} rỗng`);
  }
  // Luật chỗ trống §D1-2: {N}/{F} là biến chung của quests.setVars — Đợt 1 KHÔNG được dùng.
  const allowed = new Set(['NAME', 'PLACE', 'ROLE', 'LEVEL', 'MIN', 'HOURS']);
  for (const k of viKeys) {
    for (const v of [VI[k], EN[k]]) {
      for (const m of v.matchAll(/\{(\w+)\}/g)) {
        assert.ok(!['N', 'F'].includes(m[1]), `${k} dùng biến cấm {${m[1]}}`);
        assert.ok(allowed.has(m[1]), `${k} dùng chỗ trống lạ {${m[1]}}`);
      }
    }
  }
});

test('i18n Đợt 1: t()/tf() nhìn thấy khoá mới (đã gộp vào js/i18n.js)', () => {
  assert.equal(t('ctxSit'), 'Ngồi');
  assert.equal(t('chanSay'), 'Quanh đây');
  assert.equal(t('frTab'), 'Bạn bè');
  assert.equal(tf('chanDm', { NAME: 'Lan' }), 'Riêng: Lan');
  assert.equal(tf('dmTo', { NAME: 'Minh' }), 'Bạn → Minh');
  assert.equal(tf('trustNext', { LEVEL: 'Người quen', MIN: 40, HOURS: 12 }),
    'Để lên mức Người quen: chơi thêm khoảng 40 phút và chờ thêm khoảng 12 giờ, không vi phạm.');
  assert.equal(tf('rpTag', { ROLE: 'Đầu bếp' }), 'Đang nhập vai: Đầu bếp');
  // Khoá Đợt 0 vẫn nguyên (không bị gộp đè)
  assert.equal(t('chatSend'), 'Gửi');
});

test('index.html: đủ 7 link CSS khung + 2 ô HUD ẩn mặc định', () => {
  const html = read('../../index.html');
  for (const f of ['touch.css', 'chat_dot1.css', 'wheel.css', 'wardrobe.css', 'friends.css', 'share.css', 'bench.css']) {
    assert.match(html, new RegExp(`<link[^>]+href="css/${f.replace('.', '\\.')}"`), `thiếu link css/${f}`);
  }
  for (const id of ['btnWardrobe', 'btnShare']) {
    const tag = new RegExp(`<button[^>]+id="${id}"[^>]*>`).exec(html);
    assert.ok(tag, `thiếu #${id} trong index.html`);
    assert.match(tag[0], /class="hidden"/, `#${id} phải ẩn mặc định`);
  }
  assert.match(html, /id="btnWardrobe"[^>]*>👕</);
  assert.match(html, /id="btnShare"[^>]*>📍</);
});

test('css/style.css: #btnWardrobe/#btnShare có vùng chạm ≥ 48 px, không co giãn', () => {
  const css = read('../../css/style.css');
  const m = /#topRight #btnWardrobe,\s*#topRight #btnShare\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'thiếu luật vị trí #btnWardrobe/#btnShare trong css/style.css');
  assert.match(m[1], /min-width:\s*48px/);
  assert.match(m[1], /min-height:\s*48px/);
  assert.match(m[1], /flex:\s*0 0 auto/);
});

test('manifest.json có "id": "./" (PWA) và vẫn giữ start_url/scope', () => {
  const man = JSON.parse(read('../../manifest.json'));
  assert.equal(man.id, './');
  assert.equal(man.start_url, './');
  assert.equal(man.scope, './');
});

// Luật solo/online (phiên chính 23/10): module dùng được khi chơi một mình import TĨNH; ui/friends (chỉ online) import
// ĐỘNG khi có net; module tĩnh không được kéo js/net/* (tools/qa/mp2_nonet.mjs đo trong trình duyệt).
test('js/dot1.js: import TĨNH 9 module solo + import ĐỘNG ui/friends, export initDot1Early/initDot1', () => {
  const src = read('../../js/dot1.js');
  for (const p of ['./ui/touch.js', './ui/wheel.js', './ui/wardrobe.js', './ui/share.js',
    './ui/install.js', './ui/bench.js', './benches.js', './vehfx.js', './potholes.js']) {
    assert.ok(src.includes(`from '${p}'`), `dot1.js thiếu import ${p}`);
    assert.doesNotMatch(read('../../js/' + p.slice(2)), /from '(\.\.\/)?(\.\/)?net\//, `${p} (tĩnh) không được import js/net`);
  }
  assert.ok(!src.includes("from './ui/friends.js'"), 'ui/friends phải import động');
  assert.ok(src.includes("import('./ui/friends.js')"), 'dot1.js thiếu import động ./ui/friends.js');
  assert.match(src, /export function initDot1Early/);
  assert.match(src, /export function initDot1/);
  for (const f of ['js/ui/touch.js', 'js/ui/wheel.js', 'js/ui/wardrobe.js', 'js/ui/friends.js', 'js/ui/share.js',
    'js/ui/install.js', 'js/ui/bench.js', 'js/benches.js', 'js/vehfx.js', 'js/potholes.js']) {
    const body = read('../../' + f);
    // khung D1-2 = `export function init() {}`; WP sau điền thân → `export function init(ctx) {…}` (D1-17a wardrobe)
    assert.match(body, /export function init\((ctx)?\)\s*\{/, `${f} phải export init()`);
  }
});

test('js/dot1.js: initDot1Early/initDot1 gọi được với ctx giả (khung), không ném', async () => {
  const dot1 = await import('../../js/dot1.js');
  const early = { ui: {}, net: null, input: {}, isTouch: () => false };
  assert.doesNotThrow(() => dot1.initDot1Early(early));
  assert.doesNotThrow(() => dot1.initDot1({
    ...early, scene: {}, camera: {}, renderer: {}, pState: {}, player: {}, vehicles: [], world: {},
    surfaceY() { return 0; }, place() {}, audio: {}, tier: 1,
  }));
  assert.doesNotThrow(() => dot1.initDot1Early(undefined));   // ctx thiếu: module khung bỏ qua, không ném
});

test('js/dot1.js: có net → nạp động ui/friends và gọi init(ctx) sau khi thế giới xong', async () => {
  const dot1 = await import('../../js/dot1.js');
  const seen = [];
  const net = { social: { on(ev) { seen.push(ev); } } };
  const early = { ui: {}, net, input: {}, isTouch: () => false };
  dot1.initDot1Early(early);
  dot1.initDot1({ ...early, scene: {}, camera: {}, renderer: {}, pState: {}, player: {}, vehicles: [], world: {},
    surfaceY() { return 0; }, place() {}, audio: {}, tier: 1 });
  for (let i = 0; i < 50 && !seen.includes('friend'); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(seen.includes('friend') && seen.includes('dm'), 'ui/friends.init phải đăng ký social.on(friend/dm): ' + seen);
});

test('js/main.js: gọi đủ móc §2.9, tư thế người lái, pState.sit và móc QA có cổng qaAllowed', () => {
  const src = read('../../js/main.js');
  for (const s of [
    'initDot1Early({ ui, net, input, isTouch: () => input.isTouch })',
    'initDot1(gameCtx)',
    "gamehooks.emit('worldReady', gameCtx)",
    "gamehooks.emit('frame', dt, time, gameCtx)",
    "gamehooks.emit('prompt', act)",
    "gamehooks.emit('camera', camera, pState.mounted, dt)",
    "gamehooks.emit('mount', v)",
    "gamehooks.emit('mount', null)",
    "gamehooks.pose(gameCtx)",
    "gamehooks.interactions(pState.pos, gameCtx)",
    "player.group.rotation.order = 'YXZ'",
    'v.pitch ?? 0',
    'v.lean ?? 0',
    'sit: false',
    'if (qaAllowed())',
    '__hp.camYaw',
    '__hp.camDist',
    '__hp.hooks',
    '__hp.vehicle',
  ]) assert.ok(src.includes(s), `main.js thiếu: ${s}`);
});
