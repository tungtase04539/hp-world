import test from 'node:test';
import assert from 'node:assert/strict';
import { selectExpFacades, expFacadeType, EXP_FACADE_TYPES, EXP_FACADE_BUDGET } from '../js/exp_facade.js';
import { buildFacadeAtlas } from '../js/facade_atlas.js';

const footprint = (x, z, w = 6, d = 12) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const building = (id, type, x, z, height = 16) => ({ id, type, footprint: footprint(x, z), height });

test('8 loại dùng đúng ô atlas có sẵn, tên biển chung và ngân sách từng TIER', () => {
  const { MOD } = buildFacadeAtlas(8, { layoutOnly: true });
  for (const tier of [1, 2, 3]) for (const type of EXP_FACADE_TYPES) {
    const [f] = selectExpFacades([building(type, type, 20, 30, type === 'chung_cu_cao' ? 48 : 16)], { tier });
    assert.equal(f.style.type, type);
    assert.ok(f.triangles <= EXP_FACADE_BUDGET[tier]);
    assert.equal(f.triangles, f.quads.length * 2 + f.roof.triangles + f.details.reduce((n, d) => n + d.triangles, 0));
    assert.equal(f.roof.module, MOD[f.style.roof]);
    for (const q of f.quads) {
      assert.ok(Number.isInteger(q.ground) && Number.isInteger(q.upper));
      assert.ok(q.bayWidth >= 2 && q.bayWidth <= 5);
    }
    if (tier === 1) assert.equal(f.details.length, 0);
    if (f.style.label) assert.ok(['Trung tâm thương mại', 'Cây xăng', 'Trường học', 'Nhà xưởng'].includes(f.style.label));
  }
});

test('dãy nhà liền kề nhận biến thể khác, ổn định khi tráo thứ tự và qua biên ô', () => {
  const blocks = Array.from({ length: 15 }, (_, i) => building(`n${i}`, 'nha_ong', 245 + 6 * i, 10));
  const first = selectExpFacades(blocks), reverse = selectExpFacades([...blocks].reverse()).reverse();
  assert.deepEqual(first, reverse);
  for (let i = 1; i < first.length; i++) {
    const visible = s => [s.upper, s.ground, s.roof, s.balcony, s.wallTint].join('/');
    assert.notEqual(visible(first[i].style), visible(first[i - 1].style));
  }
  assert.ok(new Set(first.map(x => `${x.style.upper}/${x.style.ground}/${x.style.balcony}`)).size >= 5);
});

test('loại từ chiều cao và khu Nguyễn Văn Linh, không lấy tên kinh doanh từ dữ liệu', () => {
  assert.equal(expFacadeType({ type: 'chung cư', height: 32 }), 'chung_cu_cao');
  assert.equal(expFacadeType({ type: 'house', height: 16, street: 'Nguyễn Văn Linh' }), 'nha_pho_moi');
  assert.equal(expFacadeType({ type: 'house', height: 16, zone: 'nguyen_van_linh' }), 'nha_pho_moi');
  const [f] = selectExpFacades([{ ...building('mall', 'commercial', 0, 0), name: 'AEON' }]);
  assert.equal(f.style.label, 'Trung tâm thương mại');
  assert.ok(!JSON.stringify(f).includes('AEON'));
});

test('nhận trực tiếp bản ghi EXP-DATA với p/kind/holes, đếm đủ tường sân trong', () => {
  const [f] = selectExpFacades([{
    id: 'osm:way:42', kind: 'school', p: footprint(0, 0, 30, 30),
    holes: [footprint(10, 10, 6, 6)], height: 13.2,
  }]);
  assert.equal(f.style.type, 'truong_hoc');
  assert.equal(f.quads.length, 8);
  assert.equal(f.roof.triangles, 8);
  assert.equal(f.triangles, 24);
  assert.equal(f.quads.filter(q => q.ring === 1).length, 4);
});

test('footprint và cao độ sai bị từ chối', () => {
  assert.throws(() => selectExpFacades([{ type: 'house', height: 10, footprint: [[0, 0], [1, 0]] }]));
  assert.throws(() => selectExpFacades([{ type: 'house', height: NaN, footprint: footprint(0, 0) }]));
  assert.throws(() => selectExpFacades([{ type: 'house', height: 10, footprint: footprint(0, 0), frontEdge: 8 }]));
  assert.throws(() => selectExpFacades([building('a', 'house', 0, 0)], { tier: 4 }));
});
