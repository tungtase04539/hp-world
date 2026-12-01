import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { envSkip, gitHas, cmdHas } from '../helpers/env_gate.mjs';

const script = fileURLToPath(new URL('../../tools/char/n2/b2_build.py', import.meta.url));
const root = 'C:/Users/Admin/hp-world-work/char';
const catalog = JSON.parse(readFileSync(new URL('../../tools/char/n2/wardrobe.json', import.meta.url)));
const b2Gate = ({ local = false, python = false, git = false } = {}) => envSkip('N2 B2 inputs', {
  missing: [...(local && !existsSync(root) ? [root] : []), ...(python && !cmdHas('python') ? ['python'] : []), ...(git && !gitHas(catalog.asset_commit) ? [`Git commit ${catalog.asset_commit}`] : [])],
  owner: 'N2 B2', hint: 'restore the character build root and pinned assets commit; provide python with numpy and Pillow for Python cases',
});
test('B2 catalog keeps stable cosmetic IDs and leaves N3 economy unassigned', () => {
  assert.equal(catalog.method, 'B');
  assert.equal(catalog.production_enabled, false);
  assert.equal(catalog.cosmetic_only, true);
  assert.deepEqual(catalog.gameplay_modifiers, {});
  assert.equal(catalog.real_money_purchase, false);
  assert.equal(catalog.purchase_currency, 'in_game_only');
  assert.equal(catalog.rarity_status, 'awaiting_N3_spec');
  assert.equal(catalog.outfits.length, 8);
  assert.equal(new Set(catalog.outfits.map(x => x.id)).size, 8);
  for (const item of catalog.outfits) {
    assert.equal(item.id, `n2_${item.key}`);
    assert.ok(!item.name.vi.includes('?'));
    assert.equal(item.rarity, null);
    assert.equal(item.price, null);
    assert.equal(item.wheel_weight, null);
    for (const sex of ['male', 'female']) {
      assert.equal(item.variants[sex].full, `assets/n2/${item.key}_${sex}.glb`);
      assert.equal(item.variants[sex].lite, `assets_lite/n2/${item.key}_${sex}.glb`);
    }
  }
});
test('B2 pinned local assets commit contains every exact full/lite blob', { skip: b2Gate({ local: true, git: true }) }, () => {
  assert.match(catalog.asset_commit, /^[0-9a-f]{40}$/);
  for (const item of catalog.outfits) for (const variant of Object.values(item.variants)) for (const name of Object.values(variant)) {
    const expected = spawnSync('git', ['hash-object', `${root}/n2_b2/${name}`], {encoding:'utf8'});
    const actual = spawnSync('git', ['rev-parse', `${catalog.asset_commit}:${name}`], {encoding:'utf8'});
    assert.equal(expected.status, 0);
    assert.equal(actual.status, 0);
    assert.equal(actual.stdout.trim(), expected.stdout.trim(), name);
  }
});
function python(args) {
  const r = spawnSync('python', args, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

test('B2 protects any triangle corner strictly above .30 joint weight', { skip: b2Gate({ python: true }) }, () => {
  python(['-c', `
import sys
sys.path.insert(0, ${JSON.stringify(script.replace(/\\/g, '/').replace(/\/b2_build.py$/, ''))})
from b2_build import *
j=np.array([[0,1],[0,1],[0,1],[0,1]])
w=np.array([[.30,.70],[.31,.69],[0,1],[.8,.2]])
mask=protected_mask(j,w,['Head','Spine'],np.array([[0,2,2],[0,1,2],[3,2,0]]))
assert mask.tolist()==[False,True,True], mask
`]);
});

test('B2 repack removes dead bytes and retains strided accessor values', { skip: b2Gate({ python: true }) }, () => {
  python(['-c', `
import sys
sys.path.insert(0, ${JSON.stringify(script.replace(/\\/g, '/').replace(/\/b2_build.py$/, ''))})
from b2_build import *
m=GLB.__new__(GLB)
m.g={'bufferViews':[], 'accessors':[], 'images':[]}
m.bin=bytearray()
m.view(b'obsolete image payload' * 100)
v=m.view(np.array([[1,2,99],[3,4,99]],dtype='<f4').tobytes())
m.g['bufferViews'][v]['byteStride']=12
m.g['accessors']=[{'bufferView':v,'componentType':5126,'type':'VEC2','count':2}]
expected=m.array(0)
repack(m)
assert len(m.bin)==24, len(m.bin)
assert np.array_equal(m.array(0),expected)
assert m.g['bufferViews'][0]['byteStride']==12
`]);
});

for (const outfit of ['phuong_do', 'hai_dang', 'long_van', 'anh_trang_bien', 'pho_cang', 'cong_so', 'tet', 'trung_thu']) {
  for (const sex of ['male', 'female']) {
    for (const [tier, lite] of [['assets', false], ['assets_lite', true]]) {
      const output = `${root}/n2_b2/${tier}/n2/${outfit}_${sex}.glb`;
      test(`B2 independent audit ${outfit} ${sex} ${tier}`, { skip: b2Gate({ local: true, python: true }) }, () => {
        assert.ok(existsSync(output), `Missing required artifact: ${output}`);
        const result = JSON.parse(python([script, '--audit', `${root}/n2/${sex}_N1.glb`, output, ...(lite ? ['--lite'] : [])]));
        assert.equal(result.clips.length, 10);
        assert.equal(result.geometry_skin_animation_exact, true);
        assert.equal(result.identity_pbr_verified, true);
        assert.ok(result.protected_triangles > 0);
      });
    }
  }
}
