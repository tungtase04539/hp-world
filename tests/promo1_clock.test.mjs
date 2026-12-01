// PROMO1 — đồng hồ ảo tools/promo/clock.mjs chạy trong cửa sổ giả: dãy dt tất định, thứ tự rAF, hẹn giờ ảo, Date, rebase/reseed,
// tab ẩn không làm đứng vòng lặp, CSS animation được đẩy bằng tay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installPromoClock, nextMark } from '../tools/promo/clock.mjs';
import { fakeWindow } from './promo1_fake_window.mjs';

test('hàm tự chứa: tuần tự hoá bằng toString() rồi dựng lại vẫn chạy (cách Playwright addInitScript dùng)', () => {
  const rebuilt = new Function('return (' + installPromoClock.toString() + ')')();
  const win = fakeWindow(), clock = rebuilt({ seed: 3 }, win);
  assert.equal(win.__promoClock, clock); assert.equal(clock.mode, 'free');
  clock.engage(60); assert.equal(clock.step().callbacks, 0);
  clock.dispose();
});

test('chế độ tự chạy: rAF theo vsync thật; tab ẩn (rAF đứng) thì bơm dự phòng vẫn chạy khung', () => {
  const win = fakeWindow(), clock = installPromoClock({ freePumpMs: 50 }, win);
  const seen = [];
  const loop = (ts) => { seen.push(ts); win.requestAnimationFrame(loop); };
  win.requestAnimationFrame(loop);
  win.t.advance(10); win.t.vsync(); win.t.advance(10); win.t.vsync();
  assert.equal(seen.length, 2); assert.equal(seen[1] - seen[0], 10);
  const before = seen.length;
  win.t.rafs.clear();                                                   // trình duyệt bóp rAF của tab ẩn: không còn vsync
  win.t.advance(400);
  assert.ok(seen.length - before >= 4, `bơm dự phòng phải chạy ≥ 4 khung trong 400 ms, được ${seen.length - before}`);
  clock.dispose();
});

test('document luôn "đang hiển thị" và visibilitychange bị chặn ở pha capture', () => {
  const win = fakeWindow(); installPromoClock({}, win).dispose();
  assert.equal(win.document.hidden, false); assert.equal(win.document.visibilityState, 'visible'); assert.equal(win.document.hasFocus(), true);
  const l = win.t.docListeners.find((x) => x.type === 'visibilitychange');
  assert.ok(l && l.capture === true);
  let stopped = false; l.fn({ stopImmediatePropagation() { stopped = true; } });
  assert.ok(stopped);
});

test('chế độ bước: mỗi step = đúng 1000/fps ms, không phụ thuộc thời gian thật; dt tất định từng bit giữa hai lần chạy', () => {
  const run = (jitter) => {
    const win = fakeWindow(), clock = installPromoClock({}, win), dts = [], stamps = [];
    let last = null;
    const animate = (ts) => { win.requestAnimationFrame(animate); const now = win.performance.now(); if (last !== null) dts.push(now - last); last = now; stamps.push(ts); };
    win.requestAnimationFrame(animate);
    win.t.advance(123.4); clock.engage(60);
    clock.rebase({ perfMs: 3600000, wallMs: Date.UTC(2026, 10, 20) });
    last = null; dts.length = 0; stamps.length = 0;                      // chỉ so phần sau mốc cố định (trước đó là thời gian thật)
    for (let i = 0; i < 240; i++) { win.t.advance(jitter(i)); assert.equal(clock.step().callbacks, 1); }
    clock.dispose();
    return { dts, stamps, now: win.performance.now(), date: win.Date.now() };
  };
  const a = run(() => 3), b = run((i) => 5 + (i * 37) % 900);           // lần 2: mỗi khung "render" lâu tới 0,9 s thật
  assert.deepEqual(a.dts, b.dts); assert.deepEqual(a.stamps, b.stamps);
  assert.equal(a.now, 3600000 + 240 * (1000 / 60)); assert.equal(a.now, b.now); assert.equal(a.date, b.date);
  assert.equal(a.dts.length, 239);
  for (const d of a.dts) assert.ok(Math.abs(d - 1000 / 60) < 1e-6, `dt ${d}`);
  assert.equal(a.stamps[a.stamps.length - 1], a.now, 'ts của rAF = performance.now ảo');
  assert.equal(a.date, Date.UTC(2026, 10, 20) + 240 * (1000 / 60));
});

test('không engage thì không step; fps ngoài 20–60 bị từ chối (dt game kẹp 0,05 s, trần khung 60)', () => {
  const win = fakeWindow(), clock = installPromoClock({}, win);
  assert.throws(() => clock.step(), /engage/);
  assert.throws(() => clock.engage(10), RangeError); assert.throws(() => clock.engage(120), RangeError);
  clock.engage(30); assert.equal(clock.fps, 30); assert.throws(() => clock.engage(60), /fps khác/);
  const t0 = win.performance.now(); clock.step(); assert.ok(Math.abs(win.performance.now() - t0 - 1000 / 30) < 1e-9);
  clock.dispose();
});

test('thứ tự rAF: FIFO; callback đăng ký TRONG khung chạy ở khung sau; cancel có hiệu lực; khi bước thì vsync thật vô hiệu', () => {
  const win = fakeWindow(), clock = installPromoClock({}, win), order = [];
  clock.engage(60);
  win.requestAnimationFrame(() => { order.push('a'); win.requestAnimationFrame(() => order.push('a2')); });
  const idB = win.requestAnimationFrame(() => order.push('b'));
  win.requestAnimationFrame(() => order.push('c'));
  win.cancelAnimationFrame(idB);
  win.t.advance(500); win.t.vsync();
  assert.deepEqual(order, [], 'chưa step thì không callback nào chạy, dù thời gian thật trôi');
  assert.equal(clock.step().callbacks, 2); assert.deepEqual(order, ['a', 'c']);
  assert.equal(clock.step().callbacks, 1); assert.deepEqual(order, ['a', 'c', 'a2']);
  assert.equal(clock.step().callbacks, 0);
  clock.dispose();
});

test('lỗi trong một callback không làm mất các callback khác và được ghi lại', () => {
  const win = fakeWindow(), clock = installPromoClock({}, win); let ran = 0;
  clock.engage(60);
  win.requestAnimationFrame(() => { throw new Error('boom'); }); win.requestAnimationFrame(() => { ran++; });
  clock.step(); assert.equal(ran, 1); assert.equal(clock.errors.length, 1); assert.match(clock.errors[0], /boom/);
  clock.dispose();
});

test('hẹn giờ ảo: tới hạn theo thời gian ẢO, đúng thứ tự hạn, trước rAF của nhịp; setInterval lặp; clear huỷ được', () => {
  const win = fakeWindow(), clock = installPromoClock({}, win), log = [];
  clock.engage(60);
  win.setTimeout(() => log.push('t50'), 50);
  win.setTimeout(() => log.push('t20'), 20);
  const dead = win.setTimeout(() => log.push('dead'), 10); win.clearTimeout(dead);
  const iv = win.setInterval(() => log.push('iv'), 30);
  win.requestAnimationFrame(function f() { log.push('raf'); win.requestAnimationFrame(f); });
  win.t.advance(5000);                                                  // thời gian thật trôi 5 s: KHÔNG hẹn giờ ảo nào chạy
  assert.deepEqual(log, []);
  clock.step(); assert.deepEqual(log, ['raf']);                          // 16,7 ms
  clock.step(); assert.deepEqual(log, ['raf', 't20', 'iv', 'raf']);      // 33,3 ms: t20 (hạn 20) trước iv (hạn 30), rồi mới tới rAF
  clock.step(); clock.step();                                            // 66,7 ms
  assert.deepEqual(log.slice(4), ['t50', 'raf', 'iv', 'raf']);
  win.clearInterval(iv); const n = log.filter((x) => x === 'iv').length;
  for (let i = 0; i < 10; i++) clock.step();
  assert.equal(log.filter((x) => x === 'iv').length, n);
  // hẹn 0 ms: chạy ở tác vụ kế tiếp (qua hẹn giờ gốc), không cần chờ step — bộ nạp asset "nhường lượt" không bị kẹt
  win.setTimeout(() => log.push('zero'), 0); assert.equal(log.includes('zero'), false);
  win.t.advance(1); assert.equal(log.includes('zero'), true);
  clock.dispose();
});

test('--native-timers: không ảo hoá hẹn giờ', () => {
  const win = fakeWindow(), native = win.setTimeout, clock = installPromoClock({ timers: false }, win);
  assert.equal(win.setTimeout, native); clock.dispose();
});

test('Date: lệch epoch từ lúc nạp trang, new Date() theo đồng hồ ảo, vẫn là Date thật (instanceof, UTC, có tham số)', () => {
  const win = fakeWindow(), NativeDate = win.Date, epoch = Date.UTC(2026, 10, 19, 23, 40), clock = installPromoClock({ epochMs: epoch }, win);
  assert.equal(win.Date.now(), epoch);
  win.t.advance(2000); assert.equal(win.Date.now(), epoch + 2000, 'tự chạy: Date trôi theo thời gian thật từ epoch');
  clock.engage(60); win.t.advance(60000); assert.equal(win.Date.now(), epoch + 2000, 'đã bước: thời gian thật không còn ảnh hưởng');
  clock.step(); clock.step();
  const d = new win.Date();
  assert.equal(d.getTime(), Math.floor(epoch + 2000 + 2000 / 60), 'Date giữ mili giây nguyên');
  assert.ok(d instanceof NativeDate); assert.equal(new win.Date(2020, 0, 2).getFullYear(), 2020); assert.equal(win.Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1));
  clock.dispose();
});

test('rebase chỉ tiến; reseed cho chuỗi Math.random lặp lại; release trả về tự chạy không lùi đồng hồ', () => {
  const win = fakeWindow(), clock = installPromoClock({ seed: 42 }, win);
  const first = [win.Math.random(), win.Math.random()];
  assert.ok(first.every((v) => v >= 0 && v < 1) && first[0] !== first[1]);
  clock.engage(60); for (let i = 0; i < 7; i++) clock.step();
  const perf = win.performance.now();
  assert.throws(() => clock.rebase({ perfMs: perf - 1 }), /lùi/);
  assert.throws(() => clock.rebase({ wallMs: win.Date.now() - 1 }), /lùi/);
  const mark = nextMark(perf, 3600000); assert.ok(mark > perf && mark % 3600000 === 0);
  clock.rebase({ perfMs: mark }); assert.equal(win.performance.now(), mark);
  clock.reseed(42); assert.deepEqual([win.Math.random(), win.Math.random()], first);
  clock.reseed(43); assert.notEqual(win.Math.random(), first[0]);
  const wall = win.Date.now(); let fired = 0; win.setTimeout(() => fired++, 40);
  clock.release(); assert.equal(clock.mode, 'free'); assert.ok(win.Date.now() >= wall);
  win.t.advance(41); assert.equal(fired, 1, 'hẹn giờ ảo còn lại thành hẹn giờ thật');
  assert.equal(nextMark(600000, 600000), 1200000);
  clock.dispose();
});

test('simDt: hold = 0, sim = 1/fps, ngoài chế độ bước = null (runtime trả getDelta gốc)', () => {
  const win = fakeWindow(), clock = installPromoClock({}, win);
  assert.equal(clock.simDt, null);
  clock.engage(60); clock.step({ sim: false }); assert.equal(clock.simDt, 0);
  clock.step(); assert.ok(Math.abs(clock.simDt - 1 / 60) < 1e-12);
  clock.release(); assert.equal(clock.simDt, null); clock.dispose();
});

test('CSS animation: lần đầu thấy thì tạm dừng, mỗi step đẩy currentTime đúng 1 nhịp, hết thời lượng thì finish()', () => {
  const win = fakeWindow(), clock = installPromoClock({ cssAnimations: true }, win);
  const anim = { currentTime: 0, playState: 'running', playbackRate: 1, paused: 0, finished: 0, pause() { this.paused++; this.playState = 'paused'; }, finish() { this.finished++; this.playState = 'finished'; },
    effect: { getComputedTiming: () => ({ endTime: 40 }) } };
  win.t.animations.push(anim);
  clock.engage(60);
  assert.equal(clock.step().css, 1); assert.equal(anim.paused, 1); assert.ok(Math.abs(anim.currentTime - 1000 / 60) < 1e-9);
  clock.step(); assert.ok(Math.abs(anim.currentTime - 2000 / 60) < 1e-9); assert.equal(anim.finished, 0);
  clock.step(); assert.equal(anim.finished, 1, 'vượt 40 ms ⇒ finish (bắn transitionend/animationend)');
  clock.dispose();
});
