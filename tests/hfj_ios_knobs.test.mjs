// HOTFIX J (18/11): iPhone/iPad mặc định tắt thành phố chân trời + ảnh mặt tiền thật; máy khác giữ nguyên.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const hlod = (ios, q) => { const v = new URLSearchParams(q).get('hlod'); return ios ? v === '1' : v !== '0'; };
const fi = (ios, q) => { const v = new URLSearchParams(q).get('facadeImages'); return ios ? v === 'on' : v !== 'off'; };
test('horizon city: iOS off by default, ?hlod=1 on; others unchanged', () => {
  assert.ok(src('js/horizon_city.js').includes("const enabled=_IOS?_hlod==='1':_hlod!=='0';"));
  assert.equal(hlod(true, ''), false); assert.equal(hlod(true, '?hlod=1'), true);
  assert.equal(hlod(false, ''), true); assert.equal(hlod(false, '?hlod=0'), false);
});
test('facade images: iOS off by default, ?facadeImages=on on; others unchanged', () => {
  assert.ok(src('js/citygen.js').includes("(_IOS ? _fi === 'on' : _fi !== 'off')"));
  assert.equal(fi(true, ''), false); assert.equal(fi(true, '?facadeImages=on'), true);
  assert.equal(fi(false, ''), true); assert.equal(fi(false, '?facadeImages=off'), false);
});
