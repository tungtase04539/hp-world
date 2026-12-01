// NQVERIFY1 M1 (18/11): đang có tuyến tới nơi A, chọn địa điểm B trên bản đồ rồi bấm nút Chỉ đường chính
// ⇒ phải dẫn tới B (địa điểm VỪA CHỌN). Đích đặt SAU khi chọn thẻ (chạm ghim, thẻ tự đặt đích…) thì giữ nguyên.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../js/map2/index.js', import.meta.url), 'utf8');
const start = source.indexOf("$('map2Go').onclick=");
const body = source.slice(start, source.indexOf("\n  $('map2Ride')", start));

function run(state, { accept = true } = {}) {
  const calls = { route: 0, close: 0, need: 0, set: [] };
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, { classList: { remove() {}, add() { if (id === 'map2Search') calls.need++; } }, focus() {}, click() { if (id === 'phoneClose') calls.close++; } });
    return elements.get(id);
  };
  // giống setDestination thật: nhận ⇒ ghi đích + hạ cờ placeFresh; từ chối ⇒ giữ nguyên
  const set = p => { calls.set.push(p); if (!accept) return false; state.destination = { x: p.x, z: p.z, label: p.label }; state.placeFresh = false; return true; };
  new Function('$', 'state', 'setDestination', 'makeRoute', 'drawLarge', 'document', 'focusText', body)(get, state, set, () => { calls.route++; }, () => {}, { getElementById: get }, () => false);
  get('map2Go').onclick();
  return calls;
}

const A = { x: 40, z: 54, label: 'Nhà hát lớn' };
const B = { x: -183.16, z: 248.28, name: 'Trường THPT Ngô Quyền', id: 'thptnq' };

test('mã nguồn: chọn thẻ địa điểm bật cờ, đặt đích hạ cờ', () => {
  assert.equal(start > 0, true, 'không tìm thấy handler map2Go');
  assert.match(source, /function showPlace\(item\) \{ state\.place=item; state\.placeFresh=true;/);
  const sd = source.slice(source.indexOf('export function setDestination(p)'), source.indexOf('export function setTravelSpeed'));
  assert.match(sd, /state\.destination=\{[^\n]+\n state\.placeFresh=false;/);
});

test('đang có tuyến A, vừa chọn B ⇒ Chỉ đường dẫn tới B', () => {
  const state = { destination: { ...A }, place: B, placeFresh: true };
  const c = run(state);
  assert.deepEqual([state.destination.x, state.destination.z], [B.x, B.z]);
  assert.equal(state.destination.label, B.name);
  assert.equal(c.route, 1); assert.equal(c.close, 1);
});

test('thẻ B chọn trước, đích A đặt sau ⇒ giữ A', () => {
  const state = { destination: { ...A }, place: B, placeFresh: false };
  const c = run(state);
  assert.deepEqual([state.destination.x, state.destination.z], [A.x, A.z]);
  assert.equal(c.set.length, 0); assert.equal(c.route, 1); assert.equal(c.close, 1);
});

test('chưa có tuyến, đã chọn B ⇒ dẫn tới B (hành vi HOTFIX-L giữ nguyên)', () => {
  const state = { destination: null, place: B };
  const c = run(state);
  assert.deepEqual([state.destination.x, state.destination.z], [B.x, B.z]);
  assert.equal(c.close, 1);
});

test('B bị từ chối (ngoài vùng dựng) khi đang có tuyến A ⇒ không lặng lẽ dẫn tới A, không đóng bản đồ', () => {
  const state = { destination: { ...A }, place: B, placeFresh: true };
  const c = run(state, { accept: false });
  assert.deepEqual([state.destination.x, state.destination.z], [A.x, A.z]);
  assert.equal(c.route, 0); assert.equal(c.close, 0);
});

test('chưa chọn gì ⇒ ô tìm sáng viền, không đặt đích', () => {
  const state = { destination: null, place: null };
  const c = run(state);
  assert.equal(state.destination, null); assert.equal(c.need, 1); assert.equal(c.close, 0);
});
