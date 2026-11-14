await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {makeHumanoid} = await import('../../js/character.js');
const {createNqUniform} = await import('../../js/nq/role/uniform.js');
const {drawUniformBadge, uniformBadgeCanvas} = await import('../../js/nq/tex/uniform_badge.js');
const {contentTable, contentText, uiPlain} = await import('../../js/shared/ui_text.js');
const {compileRules, releaseText, checkContent} = await import('../../tools/build_pages.mjs');

const rules = compileRules(JSON.parse(readFileSync(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8')));
const fixtures = contentTable({badge: {vi: 'THPT Ngo\u0302 Quye\u0302\u0300n', en: 'School patch'}}, 'content/nq/nq19_fixture.json');
const makeCanvas = () => ({getContext: () => new Proxy({}, {get: (target, key) => key in target ? target[key] : key === 'measureText' ? () => ({width: 100}) : () => {}, set: (target, key, value) => (target[key] = value, true)})});
function setup(extra = {}) {
  const rig = makeHumanoid(), calls = [];
  let active = null;
  const original = function(...args) { assert.equal(this, rig); calls.push(args[0]); active = args[0]; return args.length > 1 ? args[1] : Promise.resolve(); };
  rig.setClubUniform = original;
  const options = {rig, getRole: () => 'student', getPlayer: () => ({x: 0, z: 0, mounted: false}), inSchool: () => true, storage: null, makeCanvas, ...extra};
  return {rig, calls, original, options, active: () => active};
}
const A = {color: '#123456'}, B = {color: '#654321'};

test('NQ19: local controller preserves other rigs, stays worn outside/mounted and removes for guests', () => {
  for (const role of ['student', 'alumni']) {
    for (const change of ['outside', 'mounted', 'guest']) {
      const rig = makeHumanoid(), remote = makeHumanoid(), before = rig.mesh.material, untouched = remote.mesh.material;
      let currentRole = role, inside = true, mounted = false;
      const u = createNqUniform({rig, getRole: () => currentRole, getPlayer: () => ({x: 0, z: 0, mounted}), inSchool: () => inside, storage: null, makeCanvas});
      u.tick(.3); assert.equal(u.isWorn(), true); assert.notEqual(rig.mesh.material, before);
      assert.equal(remote.mesh.material, untouched);
      if (change === 'outside') inside = false;
      if (change === 'mounted') mounted = true;
      if (change === 'guest') currentRole = 'guest';
      u.tick(.3); assert.equal(u.isWorn(), change !== 'guest');
      if (change === 'guest') assert.equal(rig.mesh.material, before); else assert.notEqual(rig.mesh.material, before);
      assert.equal(remote.mesh.material, untouched); u.dispose();
    }
  }
});

test('NQ19 badge: release text passes checkContent', () => {
  for (const path of ['js/nq/tex/uniform_badge.js', 'js/nq/role/uniform.js']) {
    const src = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
    assert.deepEqual(checkContent(path, releaseText(path, src).check, rules, src).errors, [], path);
  }
});

test('NQ19 badge: plain strings and forged text throw TypeError before drawing', () => {
  for (const value of ['plain string', null, undefined, 42, {toString: () => 'forged'}]) {
    const ops = [], ctx = new Proxy({}, {get: (_, key) => (...args) => ops.push([key, ...args]), set: (_, key, value) => (ops.push([key, value]), true)});
    assert.throws(() => drawUniformBadge(ctx, value), TypeError);
    assert.deepEqual(ops, []);
  }
});

test('NQ19 badge: tagged fixture draws NFC text and labels the canvas from content', () => {
  const drawn = [], attrs = [], canvas = makeCanvas(), ctx = canvas.getContext('2d');
  ctx.fillText = (...args) => drawn.push(args);
  canvas.getContext = () => ctx;
  canvas.setAttribute = (...args) => attrs.push(args);
  const t = contentText(fixtures, 'badge', 'vi');
  assert.equal(uniformBadgeCanvas(t, {makeCanvas: () => canvas}), canvas);
  assert.equal(drawn[0][0], uiPlain(t));
  assert.ok(drawn[0][0].includes('\u00f4')); assert.ok(drawn[0][0].includes('\u1ec1'));
  assert.deepEqual(drawn[0].slice(1), [128, 48, 224]);
  assert.ok(attrs.some(([key, value]) => key === 'aria-label' && value === 'THPT Ng\u00f4 Quy\u1ec1n'));
});

test('NQ19: club A set before wear is restored on remove', async () => {
  const s = setup();
  await s.rig.setClubUniform(A);
  const u = createNqUniform({...s.options, getClubBadge: () => A});
  u.wear(); assert.equal(s.active(), null);
  u.remove(); await Promise.resolve();
  assert.equal(s.active(), A);
  assert.equal(u.stats().clubSource, 'getter');
  u.dispose(); assert.equal(s.rig.setClubUniform, s.original);
});

test('NQ19: initialClubBadge restores state set before construction', async () => {
  const s = setup(); await s.rig.setClubUniform(A);
  const u = createNqUniform({...s.options, initialClubBadge: A});
  u.wear(); u.remove(); await Promise.resolve();
  assert.equal(s.active(), A); assert.equal(u.stats().clubSource, 'initial');
  u.dispose();
});

test('NQ19: removal samples the latest injected club state before initial state', async () => {
  const s = setup(); let state = A;
  await s.rig.setClubUniform(A);
  const u = createNqUniform({...s.options, getClubBadge: () => state, initialClubBadge: A});
  u.wear(); state = B; u.remove(); await Promise.resolve();
  assert.equal(s.active(), B); assert.equal(u.stats().clubSource, 'getter');
  u.dispose();
});

test('NQ19: construction observer passes through calls and observes A before wear', async () => {
  const s = setup(), descriptor = Object.getOwnPropertyDescriptor(s.rig, 'setClubUniform');
  const u = createNqUniform(s.options), result = {};
  assert.equal(s.rig.setClubUniform(A, result), result);
  assert.equal(s.active(), A); assert.deepEqual(s.calls, [A]);
  u.wear(); u.remove(); await Promise.resolve();
  assert.equal(s.active(), A); assert.equal(u.stats().clubSource, 'observed');
  u.dispose(); assert.deepEqual(Object.getOwnPropertyDescriptor(s.rig, 'setClubUniform'), descriptor);
});

test('NQ19: observed B during wear wins over getter and initial state', async () => {
  const s = setup(), u = createNqUniform({...s.options, getClubBadge: () => A, initialClubBadge: A});
  await s.rig.setClubUniform(A); u.wear(); await s.rig.setClubUniform(B);
  u.remove(); await Promise.resolve();
  assert.deepEqual(s.calls, [A, null, null, B]);
  assert.equal(s.active(), B); assert.equal(u.stats().clubSource, 'observed');
  u.dispose();
});

test('NQ19: observed null beats getter and initial state', async () => {
  const s = setup(), u = createNqUniform({...s.options, getClubBadge: () => A, initialClubBadge: B});
  await s.rig.setClubUniform(null); u.wear(); u.remove(); await Promise.resolve();
  assert.equal(s.active(), null); assert.equal(u.stats().clubSource, 'observed');
  u.dispose();
});

test('NQ19: getter null beats initial state and unknown state restores null', async () => {
  for (const [extra, source, expected] of [
    [{getClubBadge: () => null, initialClubBadge: A}, 'getter', null], [{}, 'none', null],
    [{getClubBadge: () => undefined, initialClubBadge: A}, 'initial', A], [{getClubBadge: () => undefined}, 'none', null],
  ]) {
    const s = setup(), u = createNqUniform({...s.options, ...extra});
    u.wear(); u.remove(); u.remove(); await Promise.resolve();
    assert.equal(s.active(), expected); assert.equal(u.stats().clubSource, source);
    assert.deepEqual(s.calls, [null, expected]);
    u.dispose();
  }
});

test('NQ19: observer remains between wears and dispose restores inherited or absent method', async () => {
  const s = setup(), originalDescriptor = {value: s.original, writable: true, enumerable: false, configurable: true};
  Object.defineProperty(s.rig, 'setClubUniform', originalDescriptor);
  const u = createNqUniform(s.options);
  await s.rig.setClubUniform(A); u.wear(); u.remove();
  await s.rig.setClubUniform(B); u.wear(); u.remove(); await Promise.resolve();
  assert.equal(s.active(), B); assert.equal(u.stats().clubSource, 'observed');
  u.dispose(); u.dispose(); assert.deepEqual(Object.getOwnPropertyDescriptor(s.rig, 'setClubUniform'), originalDescriptor);
  const inherited = setup(); delete inherited.rig.setClubUniform;
  const prototype = Object.create(Object.getPrototypeOf(inherited.rig));
  Object.defineProperty(prototype, 'setClubUniform', {value: inherited.original, writable: true, configurable: true});
  Object.setPrototypeOf(inherited.rig, prototype);
  const v = createNqUniform(inherited.options);
  assert.ok(Object.hasOwn(inherited.rig, 'setClubUniform')); v.dispose();
  assert.equal(Object.hasOwn(inherited.rig, 'setClubUniform'), false); assert.equal(inherited.rig.setClubUniform, inherited.original);
  const rig = makeHumanoid(), empty = createNqUniform({...s.options, rig});
  empty.wear(); empty.dispose(); assert.equal(rig.setClubUniform, undefined); assert.equal(Object.hasOwn(rig, 'setClubUniform'), false);
});
