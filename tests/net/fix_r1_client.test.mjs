// node --import ./tests/net/register.mjs --test tests/net/fix_r1_client.test.mjs — Đợt 1 vòng sửa 1 (22/10/2026), client.
//   wheel: ô cử chỉ của bảng 💬 dựng khi đang trên xe vẫn dùng được sau khi xuống xe; chơi một mình chạm 💬 mở bánh xe.
//   wardrobe: cử chỉ trên xe không tự dừng vì xe chạy; LOOK của chính mình áp lên nhân vật; máy chủ từ chối → trả đồ cũ.
//   touch / net / css: khung chat ĐÓNG không phải vùng chết của joystick; 💬 hiện khi chơi một mình; nút tên ghế đá ≥ 32 px.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { emit, on } from '../../js/gamehooks.js';
import { ACTION, ACTION_RESULT } from '../../js/shared/protocol.js';

globalThis.localStorage = makeStorage();
globalThis.document = makeDocument();
globalThis.window = { innerWidth: 800, innerHeight: 600, addEventListener() { }, removeEventListener() { } };
const H = {};
document.addEventListener = (type, fn) => { (H[type] || (H[type] = [])).push(fn); };
const fireDoc = (type, ev) => { for (const fn of H[type] || []) fn(ev); };
const byId = (id) => document.getElementById(id);
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const phrases = document.createElement('div'); phrases.id = 'chatPhrases'; document.body.appendChild(phrases);
const phrasesBody = document.createElement('div'); phrasesBody.id = 'chatPhrasesBody'; document.body.appendChild(phrasesBody);

test('wheel: ô cử chỉ dựng khi đang trên xe — xuống xe thì bỏ khoá, bỏ lớp off và bấm được', async () => {
  const wheel = await import('../../js/ui/wheel.js?r1a=1');
  const sent = [];
  const ctx = { net: { chat: () => ({ sendPhrase: () => true }), social: { enabled: () => true, emote: (id) => sent.push(id) } },
    pState: { mounted: { type: 'moto' } }, ui: { toast() { } } };
  wheel.init(ctx);
  wheel.openWheel(300, 300);                       // dựng #wheelEmotes MỘT lần, lúc đang trên xe máy
  wheel.closeWheel();
  const bow = byId('wheelEmotes').children[1].children[1];   // cử chỉ 2 (Cúi chào): chỉ đi bộ
  assert.equal(bow.disabled, true);
  assert.equal(bow.classList.contains('off'), true);
  delete ctx.pState.mounted;                       // xuống xe
  wheel.openWheel(300, 300);                       // prepare() → labelPhraseEmotes()
  wheel.closeWheel();
  assert.equal(bow.disabled, false);
  assert.equal(bow.classList.contains('off'), false, 'không còn mờ như bị khoá');
  bow.click();
  assert.deepEqual(sent, [2], 'bấm được (trước đây nút không có listener)');
});

test('wheel: chơi một mình (không chat) — chạm nhanh 💬 mở bánh xe chỉ có Cử chỉ + Gần đây; chạm lần nữa thì đóng', async () => {
  for (const k of Object.keys(H)) H[k].length = 0;
  const wheel = await import('../../js/ui/wheel.js?r1b=1');
  const btn = document.createElement('button'); btn.id = 'btnChat'; document.body.appendChild(btn);
  wheel.init({ net: { chat: () => null, social: { enabled: () => false } }, pState: {}, ui: {} });
  const ev = (type) => ({ type, target: btn, pointerId: 1, clientX: 10, clientY: 10, preventDefault() { }, stopPropagation() { }, stopImmediatePropagation() { } });
  fireDoc('pointerdown', ev('pointerdown'));
  fireDoc('pointerup', ev('pointerup'));
  fireDoc('click', ev('click'));
  assert.equal(byId('wheel').classList.contains('hidden'), false, 'bánh xe mở');
  assert.equal(byId('wheelRing').children.length, 2, 'chỉ Cử chỉ + Gần đây (không câu, không chat)');
  fireDoc('pointerdown', ev('pointerdown'));
  fireDoc('pointerup', ev('pointerup'));
  fireDoc('click', ev('click'));
  assert.equal(byId('wheel').classList.contains('hidden'), true, 'chạm 💬 lần nữa = đóng');
});

test('net.js: nút 💬 hiện khi chơi một mình đã vào game', () => {
  const s = src('js/net/net.js');
  assert.match(s, /btnChat\.classList\.toggle\('hidden', !\(mode === 'solo' && started\)\)/);
});

test('wardrobe: cử chỉ trên xe không tự dừng khi xe chạy; đi bộ quá 0,5 m thì dừng', async () => {
  const wr = await import('../../js/ui/wardrobe.js?r1c=1');
  let playing = 0, stops = 0;
  const P = {
    playEmote: (id) => { playing = id; return true; }, emoteId: () => playing, stopEmote: () => { playing = 0; stops++; },
    tickEmote() { }, outfitId: () => 0, propId: () => 0, setOutfit() { }, setProp() { },
  };
  const pState = { pos: { x: 0, z: 0 }, mounted: { type: 'moto' } };
  wr.init({ player: P, pState, net: {} });
  emit('emote', 1);
  for (let i = 1; i <= 10; i++) { pState.pos.x = i * 0.3; emit('frame', 1 / 60); }   // xe chạy 3 m
  assert.equal(playing, 1, 'trên xe: vẫn vẫy tay');
  assert.equal(stops, 0);
  pState.mounted = null;                          // (thật ra on('mount') đã dừng; ở đây chỉ kiểm luật 0,5 m đi bộ)
  emit('emote', 1);
  pState.pos.x += 0.8; emit('frame', 1 / 60);
  assert.equal(playing, 0, 'đi bộ quá 0,5 m: tự dừng');
});

test('wardrobe: LOOK của CHÍNH mình áp lên nhân vật; máy chủ từ chối đổi đồ → trả đồ cũ', async () => {
  const wr = await import('../../js/ui/wardrobe.js?r1d=1');
  const worn = [];
  const P = { playEmote: () => true, emoteId: () => 0, stopEmote() { }, tickEmote() { }, outfitId: () => 0, propId: () => 0,
    setOutfit: (id) => { worn.push(['o', id]); return true; }, setProp: (id) => { worn.push(['p', id]); return true; } };
  const handlers = {};
  let answer = ACTION_RESULT.OK;
  const actions = [];
  const social = { enabled: () => true, myNetId: () => 7, on: (n, fn) => { (handlers[n] || (handlers[n] = [])).push(fn); },
    action: (type, target, arg) => { actions.push([type, arg]); return Promise.resolve(answer); } };
  wr.init({ player: P, pState: { pos: { x: 0, z: 0 } }, net: { social } });
  const bytes = new Uint8Array(8); bytes[4] = 5; bytes[7] = 2;
  for (const fn of handlers.look || []) fn({ netId: 9, bytes });            // người khác: bỏ qua
  assert.deepEqual(worn, []);
  for (const fn of handlers.look || []) fn({ netId: 7, bytes });            // của mình: mặc
  assert.deepEqual(worn, [['o', 5], ['p', 2]]);
  // chọn lại đúng đồ máy chủ đang giữ = không làm gì (trước đây localStorage cũ làm nó gửi sai)
  wr.openWardrobe();
  const outfitBtn = (id) => document.body.descendants().find((e) => e.rpId === id && e.parentNode && e.parentNode.className === 'rpGrid'
    && e.parentNode.parentNode && e.parentNode.parentNode.children[0].className === 'rpSecTitle'
    && e.parentNode === byId('rpPanel').children.find(section => section.children?.[0]?.className === 'rpSecTitle').children[1]);
  worn.length = 0;
  outfitBtn(5).click();
  assert.deepEqual(actions, [], 'đồ 5 đang mặc rồi');
  answer = ACTION_RESULT.RATE;
  outfitBtn(3).click();
  assert.deepEqual(actions, [[ACTION.OUTFIT, 3]]);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(worn, [['o', 3], ['o', 5]], 'bị từ chối → mặc lại đồ 5');
});

test('touch.js: khung chat ĐÓNG và nhãn #prompt không phải vùng chết của joystick', () => {
  const s = src('js/ui/touch.js');
  const ids = /const HUD_IDS = \[([^\]]*)\]/.exec(s)[1];
  assert.doesNotMatch(ids, /'prompt'/);
  assert.match(s, /el\.id === 'chatBox' && !el\.classList\.contains\('open'\)\) return;/);
});

test('css: nút tên dòng ghế đá ≥ 32 px trên cảm ứng (lối vào Báo cáo/Chặn)', () => {
  const css = src('css/chat_dot1.css');
  assert.match(css, /body\.touch \.chatLine\.bench \.chatName\.chatTag \{[^}]*min-height:\s*32px/);
});

void on;
