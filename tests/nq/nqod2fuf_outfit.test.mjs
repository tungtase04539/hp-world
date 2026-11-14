await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {makeHumanoid} = await import('../../js/character.js');
const {createNqUniform} = await import('../../js/nq/role/uniform.js');

function graduation(t, {gender, fallback = false, api = true, accept = true}) {
  const rig = makeHumanoid(), original = rig.mesh.material;
  let extras = [], extrasCalls = 0;
  const status = {loading: false, override: {key: null, error: null}};
  Object.assign(rig, {gender, n1Fallback: fallback, n1SelectedReady: true, n1Loading: false,
    n1Status: () => status,
    setNqExtras(list) { extras = [...list]; extrasCalls++; },
  });
  if (api) rig.setCostumeOverride = key => {
    status.override.key = key;
    // A body release disposes its attached cosmetic controller.
    if (key === null) extras = [];
    return key === null || accept;
  };
  const control = createNqUniform({rig, getRole: () => 'student', getPlayer: () => ({}), storage: null});
  t.after(() => {
    control.dispose();
    rig.mesh.skeleton.dispose(); rig.mesh.geometry.dispose(); original.dispose();
    rig.blob.geometry.dispose(); rig.blob.material.dispose();
  });
  return {rig, status, control, extras: () => extras, extrasCalls: () => extrasCalls};
}

test('NQOD2FUF graduation shader fallbacks keep the cap for both genders', t => {
  for (const gender of ['male', 'female']) {
    for (const options of [{fallback: true}, {api: false}, {accept: false}]) {
      const f = graduation(t, {gender, ...options});
      f.control.setLook('cn');
      assert.equal(f.control.state().mode, 'shader');
      assert.deepEqual(f.control.state().extras, ['cap']);
      assert.deepEqual(f.extras(), ['cap']);
      assert.match(f.rig.mesh.material.customProgramCacheKey(), /-nq-uniform-v1$/);
      f.control.remove();
      assert.deepEqual(f.extras(), []);
    }
  }
});

test('NQOD2FUF graduation reapplies the cap when the same look degrades to shader', t => {
  for (const gender of ['male', 'female']) {
    const f = graduation(t, {gender});
    f.control.setLook('cn');
    assert.equal(f.control.state().mode, 'costume');
    assert.deepEqual(f.extras(), ['cap']);
    f.status.override.error = 'optional graduation body unavailable';
    f.control.tick(.25);
    assert.equal(f.control.state().mode, 'shader');
    assert.deepEqual(f.control.state().extras, ['cap']);
    assert.deepEqual(f.extras(), ['cap'], 'the released body must not take the fallback cap with it');
    const calls = f.extrasCalls();
    for (let i = 0; i < 20; i++) f.control.tick(.25);
    assert.equal(f.extrasCalls(), calls, 'settled shader ticks do not rebuild cosmetics');
    f.control.setLook('hs');
    assert.deepEqual(f.extras(), [], 'leaving graduation clears the cap');
  }
});
