// node --import ./tests/net/register.mjs --test tests/net/emote_anim.test.mjs — D1-17a (cử chỉ của mình)
// Kiểm dữ liệu 24 cử chỉ (js/emote_anim.js) + character playEmote/tickEmote/stopEmote + nối dây js/ui/wardrobe.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMOTE_ANIM } from '../../js/emote_anim.js';
import { EMOTES } from '../../js/shared/emotes.js';

const BONES = ['hips', 'torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];
const BONE = new Set(BONES);
const IDS = EMOTES.map((e) => e.id);

test('EMOTE_ANIM: đủ 24 id, cờ loop khớp js/shared/emotes.js', () => {
  assert.deepEqual(Object.keys(EMOTE_ANIM).map(Number).sort((a, b) => a - b), IDS);
  for (const e of EMOTES) {
    const a = EMOTE_ANIM[e.id];
    assert.ok(a && typeof a === 'object', `thiếu id ${e.id}`);
    assert.equal(a.loop, e.loop, `id ${e.id}: cờ loop`);
    assert.ok(Array.isArray(a.keys) && a.keys.length >= 2, `id ${e.id}: cần ≥ 2 khoá`);
  }
});

test('khoá: khoá đầu t = 0, t tăng dần, xương hợp lệ, góc hữu hạn |góc| ≤ π', () => {
  for (const e of EMOTES) {
    const keys = EMOTE_ANIM[e.id].keys;
    assert.equal(keys[0].t, 0, `id ${e.id}: khoá đầu t = 0`);
    for (let i = 1; i < keys.length; i++) assert.ok(keys[i].t > keys[i - 1].t, `id ${e.id}: t phải tăng dần`);
    for (const k of keys) {
      const names = Object.keys(k.bones);
      assert.ok(names.length > 0, `id ${e.id}: khoá rỗng`);
      for (const n of names) {
        assert.ok(BONE.has(n), `id ${e.id}: xương lạ "${n}"`);
        for (const r of k.bones[n]) assert.ok(Number.isFinite(r) && Math.abs(r) <= Math.PI, `id ${e.id}/${n}: góc ${r}`);
      }
    }
  }
});

test('một lần: khoá cuối ≤ durMs/1000; lặp: chu kỳ dương và khoá cuối trùng tư thế khoá đầu', () => {
  for (const e of EMOTES) {
    const keys = EMOTE_ANIM[e.id].keys, last = keys[keys.length - 1];
    if (e.loop) {
      assert.ok(last.t > 0, `id ${e.id}: chu kỳ phải > 0`);
      assert.deepEqual(last.bones, keys[0].bones, `id ${e.id}: khoá cuối phải trùng khoá đầu`);
    } else {
      assert.ok(last.t <= e.durMs / 1000 + 1e-9, `id ${e.id}: ${last.t}s > ${e.durMs / 1000}s`);
    }
  }
});

test('character: playEmote/tickEmote/emoteId/stopEmote trên bộ xương thật (11 xương)', async () => {
  const { makeHumanoid } = await import('../../js/character.js');
  const c = makeHumanoid();
  const base = BONES.map((n) => [c[n].rotation.x, c[n].rotation.y, c[n].rotation.z]);
  const atBase = (msg) => BONES.forEach((n, i) => {
    const r = c[n].rotation;
    assert.ok(Math.abs(r.x - base[i][0]) < 1e-9 && Math.abs(r.y - base[i][1]) < 1e-9 && Math.abs(r.z - base[i][2]) < 1e-9, `${msg}: xương ${n}`);
  });

  assert.equal(c.emoteId(), 0);
  for (const bad of [0, 25, '1', 1.5, null, undefined, {}]) assert.equal(c.playEmote(bad), false, `id hỏng ${String(bad)}`);

  assert.equal(c.playEmote(1), true);
  assert.equal(c.emoteId(), 1);
  c.tickEmote(0.3);
  assert.equal(c.emoteId(), 1);
  for (const n of BONES) {
    const r = c[n].rotation;
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.z), `xương ${n} không hữu hạn`);
  }
  assert.ok(c.armR.rotation.z < -1, `vẫy tay: armR.z = ${c.armR.rotation.z}`);   // tay phải đã giơ lên
  for (let i = 0; i < 150; i++) c.tickEmote(1 / 60);   // 2,5 s > 2 s
  assert.equal(c.emoteId(), 0);
  atBase('một lần hết phải trả tư thế đế');

  assert.equal(c.playEmote(6), true);                  // nhún nhảy = cử chỉ lặp
  for (let i = 0; i < 600; i++) c.tickEmote(1 / 60);   // 10 s = nhiều chu kỳ
  assert.equal(c.emoteId(), 6);
  c.stopEmote();
  assert.equal(c.emoteId(), 0);
  for (let i = 0; i < 20; i++) c.tickEmote(1 / 60);
  atBase('stopEmote phải trả tư thế đế');

  // Ngồi ghế: main.js bỏ animate() nhưng tickEmote vẫn phải chạy (doze 23) và trả đúng tư thế NGỒI.
  c.sit(true);
  const sitBase = BONES.map((n) => [c[n].rotation.x, c[n].rotation.y, c[n].rotation.z]);
  assert.equal(c.playEmote(23), true);
  for (let i = 0; i < 120; i++) c.tickEmote(1 / 60);
  assert.equal(c.emoteId(), 23, 'cử chỉ lặp khi ngồi phải chạy tiếp');
  assert.ok(Math.abs(c.head.rotation.x - sitBase[2][0]) > 0.05, 'ngủ gật phải gật đầu');
  c.stopEmote();
  for (let i = 0; i < 20; i++) c.tickEmote(1 / 60);
  BONES.forEach((n, i) => {
    const r = c[n].rotation;
    assert.ok(Math.abs(r.x - sitBase[i][0]) < 1e-9 && Math.abs(r.y - sitBase[i][1]) < 1e-9 && Math.abs(r.z - sitBase[i][2]) < 1e-9, `tư thế ngồi: xương ${n}`);
  });
  c.sit(false);

  for (const e of EMOTES) {                            // mọi cử chỉ chơi được, không ném, không kẹt
    assert.equal(c.playEmote(e.id), true, `id ${e.id}`);
    c.tickEmote(0.05);
    c.stopEmote();
    c.tickEmote(0.2);
    assert.equal(c.emoteId(), 0, `id ${e.id} không dừng`);
  }
  assert.doesNotThrow(() => c.tickEmote(undefined));
  assert.doesNotThrow(() => c.tickEmote(-1));
});

test('wardrobe: nối cử chỉ, tự dừng khi đi > 0,5 m / lên xe, gửi EMOTE 0 chỉ cho cử chỉ lặp', async () => {
  const hooks = await import('../../js/gamehooks.js');
  const { init } = await import('../../js/ui/wardrobe.js');
  let cur = 0;
  const player = {
    playEmote(id) { cur = id; return true; },
    stopEmote() { cur = 0; },
    tickEmote() {},
    emoteId() { return cur; },
  };
  const social = {
    sent: 0, listeners: {},
    stopEmote() { this.sent++; },
    myNetId: () => 7,
    on(evt, fn) { this.listeners[evt] = fn; },
  };
  const ctx = { player, pState: { pos: { x: 0, z: 0 } }, net: { social } };
  init(ctx);

  hooks.emit('emote', 6);                    // 6 = nhún nhảy (lặp)
  assert.equal(cur, 6);
  hooks.emit('frame', 1 / 60);
  assert.equal(social.sent, 0, 'chưa rời chỗ thì chưa gửi EMOTE 0');
  ctx.pState.pos.x = 0.6;                    // đi 0,6 m > 0,5 m
  hooks.emit('frame', 1 / 60);
  assert.equal(cur, 0);
  assert.equal(social.sent, 1, 'cử chỉ lặp phải gửi EMOTE 0');

  hooks.emit('emote', 1);                    // 1 = vẫy tay (một lần)
  hooks.emit('mount', {});
  assert.equal(cur, 0);
  assert.equal(social.sent, 1, 'cử chỉ một lần không gửi EMOTE 0');

  hooks.emit('emote', 16);                   // 16 = quạt mát (lặp)
  hooks.emit('mount', null);
  assert.equal(social.sent, 2, 'lên xe dừng cử chỉ lặp');

  hooks.emit('emote', 6);                    // máy chủ tự dừng: EVENT EMOTE [myNetId, 0]
  social.listeners.emote({ netId: 7, id: 0 });
  assert.equal(cur, 0);
  assert.equal(social.sent, 2, 'EVENT của máy chủ không gửi lại EMOTE 0');

  hooks.emit('emote', 6);                    // EMOTE 0 của NGƯỜI KHÁC không dừng cử chỉ của mình
  social.listeners.emote({ netId: 8, id: 0 });
  assert.equal(cur, 6);
});
