// tests/net/entrypoint.test.mjs — D2-13 (DOT2_SPEC §D2-13): điểm vào cho nạp trước (#khu= / hp3d.lastPos / tâm).
//   node --import ./tests/net/register.mjs --test tests/net/entrypoint.test.mjs
// Hàm THUẦN: hash + chuỗi JSON của hp3d.lastPos + danh sách SPAWNS vào, {x, z, src} ra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { entryPoint, LAST_POS_MAX_AGE_MS } from '../../js/entrypoint.js';
import { SPAWNS } from '../../js/shared/spawns.js';
import { PLAY_RADIUS } from '../../js/shared/constants.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n?/g, '\n');

const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;
const CENTER = { x: 0, z: 0, src: 'center' };
const last = (x, z, t = NOW) => JSON.stringify({ x, z, t });

test('entryPoint: #khu=<id> hợp lệ → đúng toạ độ SPAWNS, src "khu" (mọi khu, id không phân biệt hoa/thường)', () => {
  for (const sp of SPAWNS) {
    assert.deepEqual(entryPoint('#khu=' + sp.id, null, SPAWNS), { x: sp.x, z: sp.z, src: 'khu' }, sp.id);
    assert.deepEqual(entryPoint('#khu=' + sp.id.toUpperCase(), null, SPAWNS), { x: sp.x, z: sp.z, src: 'khu' }, sp.id + ' hoa');
    // Có link khu thì KHÔNG dùng vị trí cuối (dù vị trí cuối hợp lệ).
    assert.deepEqual(entryPoint('#khu=' + sp.id, last(500, 500), SPAWNS), { x: sp.x, z: sp.z, src: 'khu' }, sp.id + ' + lastPos');
  }
});

test('entryPoint: danh sách spawns truyền vào được dùng (không hard-code SPAWNS)', () => {
  const fake = [{ id: 'x', x: 123.5, z: -456.25 }, { id: 'y', x: 1, z: 2 }];
  assert.deepEqual(entryPoint('#khu=x', null, fake), { x: 123.5, z: -456.25, src: 'khu' });
  assert.deepEqual(entryPoint('#khu=Y', null, fake), { x: 1, z: 2, src: 'khu' });
  assert.deepEqual(entryPoint('#khu=opera', null, fake), CENTER, 'id ngoài danh sách ⇒ tâm');
  assert.deepEqual(entryPoint('#khu=' + SPAWNS[0].id, null), { x: SPAWNS[0].x, z: SPAWNS[0].z, src: 'khu' },
    'thiếu tham số spawns ⇒ dùng SPAWNS');
  // spawn hỏng (thiếu/không hữu hạn toạ độ) ⇒ tâm, không trả NaN
  assert.deepEqual(entryPoint('#khu=bad', null, [{ id: 'bad', x: NaN, z: 0 }]), CENTER);
  assert.deepEqual(entryPoint('#khu=bad', null, [{ id: 'bad' }]), CENTER);
});

test('entryPoint: hash lạ / #khu sai / #meet= → tâm (0,0), KHÔNG rơi về vị trí cuối', () => {
  const validLast = last(10, 20);
  for (const h of ['#khu=nowhere', '#khu=', '#khu=opera&x=1', '#khu=opera extra', '#khu=a-b', '#meet=ABCD2345XY',
    '#meet=abcd', '#foo', '#', 'opera', ' #khu=opera']) {
    assert.deepEqual(entryPoint(h, validLast, SPAWNS), CENTER, JSON.stringify(h));
  }
  assert.deepEqual(entryPoint(undefined, validLast, SPAWNS), { x: 10, z: 20, src: 'last' }, 'undefined = không có hash');
  assert.deepEqual(entryPoint(null, validLast, SPAWNS), { x: 10, z: 20, src: 'last' }, 'null = không có hash');
});

test('entryPoint: không có link + hp3d.lastPos hợp lệ → src "last", giữ nguyên toạ độ', () => {
  assert.deepEqual(entryPoint('', last(10, 20), SPAWNS), { x: 10, z: 20, src: 'last' });
  assert.deepEqual(entryPoint('', last(-1179.8, 150.6), SPAWNS), { x: -1179.8, z: 150.6, src: 'last' });
  assert.deepEqual(entryPoint('', last(0, 0), SPAWNS), { x: 0, z: 0, src: 'last' }, 'gốc toạ độ vẫn là vị trí cũ hợp lệ');
  assert.deepEqual(entryPoint('', last(PLAY_RADIUS - 0.5, 0), SPAWNS), { x: PLAY_RADIUS - 0.5, z: 0, src: 'last' });
});

test('entryPoint: vị trí ngoài vùng chơi / quá 30 ngày / ở tương lai → tâm', () => {
  assert.deepEqual(entryPoint('', last(PLAY_RADIUS + 0.5, 0), SPAWNS), CENTER, 'ngoài PLAY_RADIUS');
  assert.deepEqual(entryPoint('', last(0, -PLAY_RADIUS - 0.5), SPAWNS), CENTER);
  assert.deepEqual(entryPoint('', last(5000, 5000), SPAWNS), CENTER);
  assert.deepEqual(entryPoint('', last(1, 2, NOW - 29 * DAY), SPAWNS), { x: 1, z: 2, src: 'last' }, '29 ngày còn hợp lệ');
  assert.deepEqual(entryPoint('', last(1, 2, NOW - 31 * DAY), SPAWNS), CENTER, '31 ngày = quá cũ');
  assert.deepEqual(entryPoint('', last(1, 2, NOW - LAST_POS_MAX_AGE_MS - DAY), SPAWNS), CENTER, 'hơn 30 ngày');
  assert.deepEqual(entryPoint('', last(1, 2, NOW + DAY), SPAWNS), CENTER, 'tương lai = đồng hồ đổi, không tin');
});

test('entryPoint: hp3d.lastPos hỏng/thiếu/kiểu sai → tâm, không ném', () => {
  for (const v of [null, undefined, '', '{', 'null', '[]', '{"x":1}', '{"x":1,"z":2}', '{"x":1,"z":2,"t":"hôm qua"}',
    '{"x":"1","z":"2","t":0}', '{"x":1,"z":2,"t":null}', '{"x":1,"z":2,"t":{}}', '{"x":null,"z":2,"t":0}',
    '{"x":1e999,"z":2,"t":0}', 42, true, [{ x: 1, z: 2, t: NOW }]]) {
    assert.deepEqual(entryPoint('', v, SPAWNS), CENTER, JSON.stringify(v));
  }
  // t = 0 là hợp lệ về KIỂU nhưng đã quá 30 ngày ⇒ tâm (không phải "t = 0 nghĩa là chưa có")
  assert.deepEqual(entryPoint('', last(1, 2, 0), SPAWNS), CENTER);
});

test('js/assets.js: nạp trước lấy TÂM từ entryPoint (location.hash + hp3d.lastPos, try/catch); bán kính/số song song/danh sách KHÔNG đổi', () => {
  const src = read('../../js/assets.js');
  assert.match(src, /import \{ entryPoint \} from '\.\/entrypoint\.js';/);
  assert.match(src, /localStorage\.getItem\('hp3d\.lastPos'\)/);
  // đọc đồng bộ lúc nạp module: không await trong khối ENTRY
  const entry = /const ENTRY = \(\(\) => \{([\s\S]*?)\}\)\(\);/.exec(src);
  assert.ok(entry, 'thiếu khối ENTRY');
  assert.doesNotMatch(entry[1], /\bawait\b/);
  assert.match(entry[1], /entryPoint\(hash, last, SPAWNS\)/);
  // tâm của phép so PRELOAD_RADIUS = điểm vào
  assert.match(src, /const isCentral = \(def\.x - ENTRY\.x\) \* \(def\.x - ENTRY\.x\) \+ \(def\.z - ENTRY\.z\) \* \(def\.z - ENTRY\.z\) < PRELOAD_RADIUS \* PRELOAD_RADIUS;/);
  // thứ tự gợi ý theo khoảng cách (giữ nguyên danh sách khi điểm vào = tâm)
  assert.match(src, /const HINTS = ENTRY\.src === 'center' \? PRELOAD_HINT : PRELOAD_HINT\.slice\(\)\.sort/);
  // bán kính + số song song + danh sách mô hình y nguyên
  assert.ok(src.includes('const PRELOAD_RADIUS = GRAPHICS.data ? 220 : IS_MOBILE ? 320 : 950;'));
  assert.ok(src.includes('const PRELOAD_PARALLEL = IS_MOBILE ? 1 : 4;'));
  assert.ok(src.includes(`const PRELOAD_HINT = ['assets/nhahat.glb', 'assets/quanhoa.glb', 'assets/lechan.glb', 'assets/nhatho.glb', 'assets/buudien.glb',
  'assets/baotang.glb', 'assets/ga.glb', 'assets/thptnq.glb', 'assets/dennghe.glb', 'assets/nhnn.glb'];`));
});

// Chạy THẬT js/assets.js trong node: Worker/fetch giả, ?lmproc=off (để mọi model gợi ý còn sống) → ghi thứ tự request.
test('js/assets.js: điểm vào = tâm giữ NGUYÊN thứ tự gốc; #khu= / vị trí cuối đổi thứ tự theo khoảng cách', async () => {
  const saved = {
    location: globalThis.location, localStorage: globalThis.localStorage,
    fetch: globalThis.fetch, Worker: globalThis.Worker,
  };
  const run = async (tag, hash, lastJson) => {
    const calls = [];
    const note = (u) => calls.push(String(u).replace(/^https?:\/\/[^/]+\//, ''));
    globalThis.location = { hash, search: '?lmproc=off', hostname: 'localhost', href: 'http://localhost/', pathname: '/' };
    globalThis.localStorage = { getItem: (k) => (k === 'hp3d.lastPos' ? lastJson : null) };
    // Worker giả: meshopt tạo worker lúc nạp module; worker TẢI của assets.js gửi {id, url} → ghi lại ĐÚNG THỨ TỰ.
    globalThis.Worker = class {
      constructor() { this.onmessage = null; }
      postMessage(m) { if (m && typeof m === 'object' && m.id != null && m.url) note(m.url); }
      terminate() { }
    };
    globalThis.fetch = (u) => { note(u); return new Promise(() => { }); };
    await import('../../js/assets.js?case=' + tag);
    return calls;
  };
  try {
    // A/B: điểm vào = tâm ⇒ y hệt danh sách gốc (đã lọc IP_REMOVED; ?lmproc=off nên GLB chưa bị địa danh tự dựng thay)
    assert.deepEqual(await run('center', '', null),
      ['assets/nhahat.glb', 'assets/lechan.glb', 'assets/nhatho.glb', 'assets/buudien.glb', 'assets/ga.glb', 'assets/nhnn.glb'],
      'điểm vào = tâm phải giữ nguyên thứ tự trước D2-13');
    // #khu=ga: GA gần điểm vào nhất → tải trước
    assert.deepEqual(await run('khu-ga', '#khu=ga', null),
      ['assets/ga.glb', 'assets/nhahat.glb', 'assets/lechan.glb', 'assets/nhatho.glb', 'assets/buudien.glb', 'assets/nhnn.glb']);
    // vị trí cuối ở Hồ Tam Bạc: Lê Chân gần nhất → tải trước (không còn thứ tự gốc)
    assert.deepEqual(await run('last-tambac', '', last(-909.6, 339.3, Date.now())),
      ['assets/lechan.glb', 'assets/nhahat.glb', 'assets/nhatho.glb', 'assets/nhnn.glb', 'assets/buudien.glb', 'assets/ga.glb']);
  } finally {
    globalThis.location = saved.location; globalThis.localStorage = saved.localStorage;
    globalThis.fetch = saved.fetch; globalThis.Worker = saved.Worker;
  }
});

test('entryPoint: THUẦN — gọi lại cho cùng kết quả, không sửa spawns, kết quả chỉ có {x,z,src}', () => {
  const copy = SPAWNS.map((s) => ({ ...s }));
  const a = entryPoint('#khu=' + SPAWNS[2].id, last(1, 2), SPAWNS);
  const b = entryPoint('#khu=' + SPAWNS[2].id, last(1, 2), SPAWNS);
  assert.deepEqual(a, b);
  assert.deepEqual(SPAWNS.map((s) => ({ ...s })), copy, 'không sửa danh sách spawns');
  assert.deepEqual(Object.keys(a).sort(), ['src', 'x', 'z']);
  assert.equal(typeof a.x, 'number');
  assert.equal(typeof a.z, 'number');
});
