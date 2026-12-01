// node --import ./tests/net/register.mjs --test tests/net/touchmath.test.mjs
// D1-14 — js/ui/touchmath.js: toán thuần của điều khiển chạm thế hệ 2 (vùng chạm, joystick, tự chạy,
// khoá i18n nút ngữ cảnh, thanh ga/phanh). Kèm kiểm cấu trúc DOM/CSS theo đúng hợp đồng §D1-14.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOUCH, zoneOf, joyVector, autoRunStep, contextKey, throttleFromSlider } from '../../js/ui/touchmath.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b} (±${eps})`);

test('TOUCH: đúng hằng số §0.1 và đóng băng', () => {
  assert.ok(Object.isFrozen(TOUCH));
  assert.deepEqual({ ...TOUCH }, {
    JOY_R: 60, DEAD: 0.12, RUN: 0.85, AUTORUN_FWD: 0.9, AUTORUN_MS: 1000,
    MIN_TARGET: 48, CTX_SIZE: 72, JUMP_SIZE: 56, TOP_BAR: 64,
  });
});

test('zoneOf: dải trên cùng là UI; nửa trái joy; nửa phải cam', () => {
  assert.equal(zoneOf(10, 0, 390, 844), 'ui');
  assert.equal(zoneOf(300, TOUCH.TOP_BAR - 1, 390, 844), 'ui');
  assert.equal(zoneOf(10, TOUCH.TOP_BAR, 390, 844), 'joy');      // đúng biên: KHÔNG còn là dải trên
  assert.equal(zoneOf(194, 400, 390, 844), 'joy');               // x < vw/2
  assert.equal(zoneOf(195, 400, 390, 844), 'cam');               // x = vw/2 → nửa phải
  assert.equal(zoneOf(380, 400, 390, 844), 'cam');
  assert.equal(zoneOf(NaN, 400, 390, 844), 'ui');                // dữ liệu lạ: đóng
});

test('zoneOf: hình chữ nhật HUD, biên tính là TRONG', () => {
  const r = [{ left: 100, top: 100, right: 200, bottom: 200 }];
  assert.equal(zoneOf(100, 100, 400, 800, r), 'ui');   // góc trên-trái
  assert.equal(zoneOf(200, 200, 400, 800, r), 'ui');   // góc dưới-phải
  assert.equal(zoneOf(150, 150, 400, 800, r), 'ui');   // trong
  assert.equal(zoneOf(99.9, 150, 400, 800, r), 'joy');
  assert.equal(zoneOf(200.1, 150, 400, 800, r), 'cam');
  assert.equal(zoneOf(150, 99.9, 400, 800, r), 'joy');
  assert.equal(zoneOf(150, 200.1, 400, 800, r), 'joy');
  // HUD nằm ở nửa phải vẫn là UI (nút/khung chat bên phải phải chạm được)
  assert.equal(zoneOf(350, 300, 400, 800, [{ left: 300, top: 250, right: 400, bottom: 350 }]), 'ui');
  assert.equal(zoneOf(150, 150, 400, 800, null), 'joy');        // hudRects lạ: bỏ qua
});

test('joyVector: hướng, kẹp bán kính, vùng chết, cờ chạy', () => {
  let v = joyVector(0, 0, 0, -60);
  assert.equal(v.x, 0); near(v.y, 1); near(v.mag, 1);
  assert.equal(v.run, true);
  v = joyVector(0, 0, 60, 0);                    // phải = +x
  near(v.x, 1); near(v.y, 0); assert.equal(v.run, true);
  v = joyVector(0, 0, 0, 60);                    // xuống = y âm
  near(v.y, -1);
  v = joyVector(0, 0, 30, 0);                    // nửa bán kính = 0,5
  near(v.x, 0.5); near(v.mag, 0.5); assert.equal(v.run, false);
  v = joyVector(0, 0, 120, 0);                   // ra ngoài: kẹp về 1
  near(v.x, 1); near(v.mag, 1);
  v = joyVector(0, 0, 120, 120);                 // chéo ra ngoài: vẫn trên đường tròn đơn vị
  near(v.mag, 1); near(v.x, Math.SQRT1_2);
  v = joyVector(0, 0, 7.19, 0);                  // dưới vùng chết 0,12·60 = 7,2 px
  assert.deepEqual(v, { x: 0, y: 0, mag: 0, run: false });
  v = joyVector(0, 0, 7.21, 0);
  assert.ok(v.mag > 0);
  // Bán kính lạ → dùng JOY_R
  near(joyVector(0, 0, 30, 0, 0).x, 0.5);
  near(joyVector(0, 0, 30, 0, NaN).x, 0.5);
});

test('autoRunStep: giữ đẩy lên ≥ 0,9 đủ 1 s mới khoá; kéo lùi mở khoá', () => {
  const st = { since: 0, locked: false };
  autoRunStep(st, 0.89, 0);                       // chưa đủ ngưỡng
  autoRunStep(st, 0.95, 500);                     // bắt đầu đếm từ 500
  assert.equal(st.locked, false);
  autoRunStep(st, 0.95, 1499);                    // 999 ms
  assert.equal(st.locked, false);
  autoRunStep(st, 0.95, 1500);                    // đúng 1000 ms → khoá
  assert.equal(st.locked, true);
  autoRunStep(st, 0.95, 3000);                    // vẫn khoá
  assert.equal(st.locked, true);
  autoRunStep(st, -0.01, 3100);                   // kéo lùi → mở
  assert.equal(st.locked, false);
  assert.equal(st.since, 0);
});

test('autoRunStep: thả tay (fwd dưới ngưỡng) đếm lại, mốc 0 vẫn là mốc thật', () => {
  const st = { since: 0, locked: false };
  autoRunStep(st, 0.95, 0);                       // bắt đầu đúng mốc 0
  autoRunStep(st, 0.95, 600);
  autoRunStep(st, 0.2, 700);                      // thả tay: đồng hồ về 0
  assert.equal(st.since, 0);
  autoRunStep(st, 0.95, 5000);                    // đếm lại từ 5000
  autoRunStep(st, 0.95, 5999);
  assert.equal(st.locked, false);
  autoRunStep(st, 0.95, 6000);
  assert.equal(st.locked, true);
  // st có sẵn mốc > 0 (test/người gọi đặt) thì tôn trọng
  const seeded = { since: 1000, locked: false };
  autoRunStep(seeded, 0.95, 1500);
  assert.equal(seeded.locked, false);
  autoRunStep(seeded, 0.95, 2000);
  assert.equal(seeded.locked, true);
  // Đầu vào hỏng: không ném
  assert.equal(autoRunStep(null, 1, 0), null);
  assert.equal(autoRunStep(undefined, 1, 0), undefined);
});

test('contextKey: đúng bảng khoá §D1-14', () => {
  assert.equal(contextKey(null), null);
  assert.equal(contextKey(undefined), null);
  assert.equal(contextKey({ kind: 'dismount' }), 'ctxDismount');
  assert.equal(contextKey({ kind: 'mount', v: { type: 'motorbike' } }), 'ctxMount');
  assert.equal(contextKey({ kind: 'mount', v: { type: 'boat' } }), 'ctxBoat');
  assert.equal(contextKey({ kind: 'mount', v: { type: 'cyclo' } }), 'ctxCyclo');
  assert.equal(contextKey({ kind: 'mount' }), 'ctxMount');
  assert.equal(contextKey({ kind: 'npc' }), 'ctxTalk');
  assert.equal(contextKey({ kind: 'info' }), 'ctxRead');
  assert.equal(contextKey({ kind: 'bench' }), 'ctxSit');
  assert.equal(contextKey({ kind: 'stand' }), 'ctxStand');
  assert.equal(contextKey({ kind: 'lawn' }), 'ctxUse');
  assert.equal(contextKey({}), 'ctxUse');
});

test('throttleFromSlider: chết 8 %, tuyến tính tới 1 ở 40 %, kẹp, đúng dấu', () => {
  const H = 600;
  assert.equal(throttleFromSlider(0, H), 0);
  assert.equal(throttleFromSlider(-47, H), 0);          // < 0,08·H
  assert.equal(throttleFromSlider(47, H), 0);
  assert.equal(throttleFromSlider(-48, H), 0);          // đúng mép vùng chết
  near(throttleFromSlider(-144, H), 0.5);               // (144 − 48)/192
  near(throttleFromSlider(144, H), -0.5);
  near(throttleFromSlider(-240, H), 1);                 // 0,4·H
  near(throttleFromSlider(-400, H), 1);                 // kẹp trên
  near(throttleFromSlider(240, H), -1);
  near(throttleFromSlider(400, H), -1);                 // kẹp dưới
  assert.equal(throttleFromSlider(-100, 0), 0);         // H hỏng
  assert.equal(throttleFromSlider(NaN, H), 0);
});

test('js/ui/touch.js: early()/init() không ném khi DOM tối thiểu (node)', async () => {
  const mod = await import('../../js/ui/touch.js');
  assert.doesNotThrow(() => mod.early({}));
  assert.doesNotThrow(() => mod.init());
});

test('index.html + css/touch.css + js/ui/touch.js: đủ khối điều khiển §D1-14', () => {
  const html = read('../../index.html');
  for (const id of ['touchControls', 'joystick', 'joyKnob', 'ctxBtn', 'btnJumpT', 'btnHorn', 'throttle', 'throttleKnob']) {
    assert.ok(html.includes(`id="${id}"`), `index.html thiếu #${id}`);
  }
  const css = read('../../css/touch.css');
  for (const s of ['touch-action: none', '-webkit-user-select: none', 'user-select: none',
    '-webkit-touch-callout: none', '-webkit-tap-highlight-color: transparent']) {
    assert.ok(css.includes(s), `css/touch.css thiếu "${s}"`);
  }
  assert.match(css, /#ctxBtn\s*\{[^}]*min-width:\s*56px/);
  assert.match(css, /#ctxBtn\s*\{[^}]*height:\s*56px/);
  assert.match(css, /\.u3-touch-action\s*\{[^}]*width:\s*48px/);
  assert.match(css, /#throttle\s*\{[^}]*height:\s*40vh/);
  const js = read('../../js/ui/touch.js');
  assert.match(js, /pointerType !== 'touch'/);
  assert.match(js, /passive: false/);
  assert.match(js, /gesturestart/);
  assert.ok(js.includes('#chatBox, #chatForm'), 'thiếu danh sách HUD bỏ qua của §D1-14');
  assert.match(js, /export function init\(\)\s*\{\s*\}/);   // giữ hợp đồng khung §2.9
});

test('mounted square axes hold throttle through full steering and have independent dead zones', async () => {
  const { driveStick, driveDrag } = await import('../../js/ui/touchmath.js');
  const out = {};
  const at = (x,y) => driveStick(0,0,x*60,-y*60,out);
  const rad = d => d*Math.PI/180;
  for(const angle of [10,-5]){
    const v = at(Math.cos(rad(angle)),Math.sin(rad(angle)));
    assert.ok(v.steer>=.9);assert.equal(v.throttle,1);
  }
  assert.equal(at(5/60,1).steer,0);assert.equal(out.throttle,1);
  assert.equal(at(.1,.2).throttle,0);assert.equal(at(.101,0).throttle,1);
  assert.equal(at(1,-.35).throttle,1);assert.ok(at(1,-.351).throttle<0);
  assert.equal(at(0,0).throttle,0);
  const pointer={};
  for(const dx of [5,-7,3,7])assert.equal(driveDrag(pointer,dx,0),false);
  assert.equal(driveDrag(pointer,8,0),true);assert.equal(driveDrag(pointer,1,0),true);
});
