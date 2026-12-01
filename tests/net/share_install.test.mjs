// tests/net/share_install.test.mjs — D1-20: installMode/isIOS, link khu tĩnh, hộp chia sẻ + băng mời (DOM giả).
//   node --import ./tests/net/register.mjs --test tests/net/share_install.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as install from '../../js/ui/install.js';
import * as share from '../../js/ui/share.js';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { t } from '../../js/i18n.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPADOS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const CRIOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1';
const FXIOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/605.1.15';
const EDGIOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/120.0 Mobile/15E148 Safari/605.1.15';

function useDom() {
  const doc = makeDocument();
  globalThis.document = doc;
  globalThis.localStorage = makeStorage();
  globalThis.location = { href: 'https://x/game/index.html?qa=1#meet=ABCD2345XY', pathname: '/game/index.html', search: '?qa=1' };
  return doc;
}

// Ngân sách (DOT1_SPEC §0 luật 9): mục tiêu 3,5 KB gzip cho share.js + install.js; phần giao diện hộp thoại
// chiếm phần lớn nên trần tạm ghi ở đây, số đo thật in ra cho Opus (xem specGaps).
test('installMode: installed > prompt > ios-hint > none', () => {
  assert.equal(install.installMode({ ua: WINDOWS }), 'none');
  assert.equal(install.installMode({ ua: ANDROID }), 'none');
  assert.equal(install.installMode({ ua: ANDROID, hasPrompt: true }), 'prompt');
  assert.equal(install.installMode({ ua: IPHONE, hasPrompt: true }), 'prompt', 'hasPrompt đứng trước ios-hint');
  assert.equal(install.installMode({ ua: IPHONE }), 'ios-hint');
  assert.equal(install.installMode({ ua: IPAD }), 'ios-hint');
  assert.equal(install.installMode({ ua: IPHONE, standalone: true, hasPrompt: true }), 'installed');
  assert.equal(install.installMode({ ua: WINDOWS, installed: true }), 'installed');
  assert.equal(install.installMode({ ua: IPADOS_MAC, maxTouchPoints: 5 }), 'ios-hint', 'iPadOS 13+ giả UA Macintosh');
  assert.equal(install.installMode({ ua: IPADOS_MAC, maxTouchPoints: 0 }), 'none');
  assert.equal(install.installMode({ ua: CRIOS }), 'none', 'Chrome trên iPhone không phải Safari');
  assert.equal(install.installMode({ ua: FXIOS }), 'none');
  assert.equal(install.installMode({ ua: EDGIOS }), 'none');
  assert.equal(install.installMode({ userAgent: IPHONE }), 'ios-hint', 'nhận cả dạng navigator');
  assert.equal(install.installMode({}), 'none');
  assert.equal(install.installMode(), 'none');
});

test('isIOS: iPhone/iPad/iPod + Macintosh cần maxTouchPoints > 1; js/vehfx.js gọi isIOS(navigator)', () => {
  assert.equal(install.isIOS({ ua: IPHONE }), true);
  assert.equal(install.isIOS({ ua: IPAD }), true);
  assert.equal(install.isIOS({ ua: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' }), true);
  assert.equal(install.isIOS({ ua: IPADOS_MAC, maxTouchPoints: 5 }), true);
  assert.equal(install.isIOS({ ua: IPADOS_MAC, maxTouchPoints: 0 }), false);
  assert.equal(install.isIOS({ ua: ANDROID, maxTouchPoints: 5 }), false);
  assert.equal(install.isIOS({ ua: WINDOWS }), false);
  assert.equal(install.isIOS({ userAgent: IPHONE, maxTouchPoints: 5 }), true);
  assert.equal(install.isIOS({ userAgent: WINDOWS, maxTouchPoints: 0 }), false);
  assert.equal(install.isIOS(), false);
});

test('staticLink: bỏ hash cũ, gắn #khu= (link khu tĩnh, không bao giờ có toạ độ)', () => {
  assert.equal(share.staticLink('https://x/game#meet=ABCD2345XY', 'tambac'), 'https://x/game#khu=tambac');
  assert.equal(share.staticLink('https://x/game?qa=1', 'ga'), 'https://x/game?qa=1#khu=ga');
  assert.equal(share.staticLink('', 'opera'), '#khu=opera');
  assert.equal(share.staticLink(null, 'ga'), '#khu=ga');
});

test('share: chơi một mình — 📍 mở hộp, chọn khu rồi tạo link #khu=', () => {
  const doc = useDom();
  const btn = doc.createElement('button');
  btn.id = 'btnShare'; btn.className = 'hidden';
  doc.getElementById('topRight').appendChild(btn);
  share.init({ net: null, place() { }, ui: { toast() { } } });
  assert.equal(btn.classList.contains('hidden'), false, 'phải bỏ ẩn nút 📍');
  btn.click();
  const box = doc.getElementById('shareDlg');
  assert.ok(box, 'phải dựng hộp chia sẻ');
  assert.equal(box.classList.contains('hidden'), false);
  assert.equal(box.getAttribute('data-hud'), '1', 'joystick chạm phải bỏ qua hộp');
  assert.ok(box.querySelector('.sdClose'), 'có nút đóng ✕');
  const places = box.querySelectorAll('.sdPlace');
  assert.equal(places.length, 9, 'đủ 9 khu công cộng'); // SPAWN1 task 1: include the school yard.
  for (const p of places) assert.equal(p.classList.contains('on'), false, 'không chọn sẵn khu nào');
  const make = box.querySelector('.sdMake');
  assert.equal(make.disabled, true, 'chưa chọn khu thì chưa tạo được link');
  places[2].click();
  assert.equal(make.disabled, false, 'chọn khu xong mới bật nút');
  make.click();
  const inp = box.querySelector('.sdUrl');
  assert.ok(inp, 'phải có ô link chỉ đọc');
  assert.equal(inp.readOnly, true);
  assert.equal(inp.value, 'https://x/game/index.html?qa=1#khu=tambac', 'link khu tĩnh, bỏ hash meet cũ');
  assert.match(box.textContent, new RegExp(t('shareSolo').slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('share.early: link #khu= hiện băng "Bạn được rủ tới" + nút Tới đó', () => {
  const doc = useDom();
  share.early({ net: { social: { invite: () => ({ khu: 'tambac' }) } } });
  const b = doc.getElementById('inviteBanner');
  assert.ok(b, 'phải có băng mời trên màn tiêu đề');
  assert.match(b.textContent, /Hồ Tam Bạc/);
  assert.ok(b.querySelector('.inviteGo'), 'có nút "Tới đó"');
});

test('share.early: link #meet= hỏi GET /v1/meet/:code (không token) rồi hiện tên khu', async () => {
  const doc = useDom();
  let got = null;
  const net = {
    social: {
      invite: () => ({ meet: 'ABCD2345XY' }),
      http: { meetResolve: async (code) => { got = code; return { ok: true, kind: 'area', place: { id: 'ga', name: 'Ga Hải Phòng' } }; } },
    },
  };
  share.early({ net });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(got, 'ABCD2345XY');
  const b = doc.getElementById('inviteBanner');
  assert.ok(b);
  assert.match(b.textContent, /Ga Hải Phòng/);
});

test('share.early: link hết hạn → câu mpErr_meet_not_found, vẫn vào thành phố bình thường', async () => {
  const doc = useDom();
  share.early({ net: { social: { invite: () => ({ meet: 'ZZZZ2345XY' }), http: { meetResolve: async () => ({ ok: false, error: 'meet_not_found' }) } } } });
  await new Promise((r) => setTimeout(r, 0));
  const b = doc.getElementById('inviteBanner');
  assert.ok(b);
  assert.match(b.textContent, new RegExp(t('mpErr_meet_not_found').slice(0, 18)));
  assert.equal(b.querySelector('.inviteGo'), null, 'link lỗi thì không có nút "Tới đó"');
});

test('install.early: beforeinstallprompt → nút Cài; iOS → thẻ hướng dẫn MỘT lần; không fullscreen trên iOS', () => {
  const doc = useDom();
  const handlers = {};
  globalThis.window = { addEventListener: (type, fn) => { handlers[type] = fn; }, matchMedia: () => ({ matches: false }) };
  let prompted = 0;
  install.early({ isTouch: () => false });
  assert.equal(doc.getElementById('installBtn'), null, 'chưa có beforeinstallprompt thì chưa hiện nút');
  handlers.beforeinstallprompt({ preventDefault() { }, prompt() { prompted++; return Promise.resolve(); } });
  const b = doc.getElementById('installBtn');
  assert.ok(b, 'có beforeinstallprompt → hiện nút cài');
  assert.equal(b.textContent, 'Cài Phố Cảng');
  b.click();
  assert.equal(prompted, 1);
  assert.equal(b.classList.contains('hidden'), true, 'bấm cài xong thì ẩn nút');

  doc.documentElement.requestFullscreen = () => { throw new Error('không được gọi fullscreen khi chưa xác nhận iOS'); };
  install.early({ isTouch: () => true });
  assert.ok(doc.getElementById('fsBtn'), 'máy cảm ứng không iOS → có nút Toàn màn hình');

  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: IPHONE, maxTouchPoints: 5 }, configurable: true });
  const doc2 = useDom();
  doc2.documentElement.requestFullscreen = () => { throw new Error('KHÔNG được gọi requestFullscreen trên iPhone'); };
  install.early({ isTouch: () => true });
  assert.equal(doc2.getElementById('fsBtn'), null, 'iPhone: không có nút toàn màn hình');
  const hint = doc2.getElementById('iosHint');
  assert.ok(hint, 'iPhone Safari → thẻ hướng dẫn thêm vào màn hình chính');
  assert.equal(globalThis.localStorage.getItem('hp3d.iosHint'), '1', 'đánh dấu đã nhắc một lần');
  hint.querySelector('.iosOk').click();
  assert.equal(doc2.getElementById('iosHint'), null, 'bấm Đã hiểu thì đóng thẻ');
  const doc3 = makeDocument();   // "tải lại trang": localStorage cũ vẫn còn cờ hp3d.iosHint
  globalThis.document = doc3;
  install.early({ isTouch: () => true });
  assert.equal(doc3.getElementById('iosHint'), null, 'tải lại lần sau không nhắc nữa');
  assert.equal(doc3.getElementById('fsBtn'), null, 'iPhone: vẫn không có fullscreen');
});
