import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRTPool } from '../js/gfx/rtpool.js';
import { initGfx2 } from '../js/gfx/index.js';
import { registerWarm, listWarm } from '../js/gfx/warmup.js';
import { SceneAOPass } from '../js/post.js';
import { Scene, PerspectiveCamera } from 'three';

const materials = [['aoMat', 'ao'], ['blurMat', 'blur'], ['compMat', 'comp'], ['copyMat', 'copy']];
const targetNames = ['sceneRT', 'aoRT', 'blurRT'];
function rig(t) {
  const pass = new SceneAOPass(new Scene(), new PerspectiveCamera(), { samples: 0 });
  const counts = { setSize: 0, resizeDisposals: 0, targetDisposals: 0, materialDisposals: 0, depthDisposals: 0 };
  let sizing = false;
  for (const name of targetNames) {
    const rt = pass[name], size = rt.setSize, dispose = rt.dispose;
    rt.setSize = function (...args) {
      counts.setSize++; sizing = true;
      try { return size.apply(this, args); } finally { sizing = false; }
    };
    rt.dispose = function () {
      counts[sizing ? 'resizeDisposals' : 'targetDisposals']++;
      return dispose.call(this);
    };
  }
  for (const [name] of materials) pass[name].addEventListener('dispose', () => counts.materialDisposals++);
  pass.sceneRT.depthTexture.addEventListener('dispose', () => counts.depthDisposals++);
  const release = () => {
    for (const name of targetNames) pass[name].dispose();
    pass.sceneRT.depthTexture.dispose();
    for (const [name] of materials) pass[name].dispose();
    pass.quad.dispose();
  };
  t.after(release);
  return { pass, counts };
}
function physical(pass) { return targetNames.map(name => [pass[name].width, pass[name].height]); }
function rectangles(pass) { return targetNames.map(name => pass[name].viewport.toArray()); }
function passState(pass) {
  return {
    targets: targetNames.map(name => {
      const rt = pass?.[name];
      return { rt, width: rt?.width, height: rt?.height, viewport: rt?.viewport?.toArray?.(),
        scissor: rt?.scissor?.toArray?.(), scissorTest: rt?.scissorTest, samples: rt?.samples,
        texture: rt?.texture, image: { ...rt?.texture?.image }, type: rt?.texture?.type,
        format: rt?.texture?.format, minFilter: rt?.texture?.minFilter, magFilter: rt?.texture?.magFilter };
    }),
    materials: materials.map(([name]) => {
      const mat = pass?.[name];
      return { mat, name: mat?.name, fragmentShader: mat?.fragmentShader, vertexShader: mat?.vertexShader,
        defines: { ...mat?.defines }, uniforms: mat?.uniforms,
        entries: Object.entries(mat?.uniforms ?? {}).map(([key, uniform]) => ({ key, uniform,
          value: uniform?.value, data: uniform?.value?.toArray?.() ?? uniform?.value })) };
    }),
  };
}
function state(pool, ...rigs) {
  return { describe: pool.describe(), targets: [...pool.targets], array: pool.targets,
    passes: rigs.map(({ pass, counts }) => ({ pass: passState(pass), counts: { ...counts } })) };
}
function checkMath(pass, maxW, maxH, w, h) {
  const aw = Math.ceil(maxW / 2), ah = Math.ceil(maxH / 2), hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
  assert.deepEqual(physical(pass), [[maxW, maxH], [aw, ah], [aw, ah]]);
  assert.deepEqual(rectangles(pass), [[0, 0, w, h], [0, 0, hw, hh], [0, 0, hw, hh]]);
  for (const name of targetNames) {
    assert.deepEqual(pass[name].scissor.toArray(), pass[name].viewport.toArray());
    assert.equal(pass[name].scissorTest, true);
  }
  for (const [name] of materials) {
    const u = pass[name].uniforms;
    assert.deepEqual(u.uUvScale.value.toArray(), [w / maxW, h / maxH]);
    assert.deepEqual(u.uAoUvScale.value.toArray(), [hw / aw, hh / ah]);
    assert.deepEqual(u.uPoolTexel.value.toArray(), [1 / maxW, 1 / maxH]);
    assert.deepEqual(u.uAoPoolTexel.value.toArray(), [1 / aw, 1 / ah]);
  }
  for (const [name, key, value] of [
    ['aoMat', 'uFullTexel', [1 / w, 1 / h]], ['blurMat', 'uTexel', [1 / hw, 1 / hh]],
    ['compMat', 'uHalfTexel', [1 / hw, 1 / hh]], ['compMat', 'uFullTexel', [1 / w, 1 / h]],
  ]) assert.deepEqual(pass[name].uniforms[key].value.toArray(), value);
}
function warmRegistry(t, prefix, hook = () => {}) {
  const rawRemovers = [], events = [];
  t.after(() => rawRemovers.forEach(remove => remove()));
  return { events, onMaterials(mat, key) {
    hook(mat, key);
    const remove = registerWarm({ id: `${prefix}.${key}`, material: mat, targets: ['post'] });
    rawRemovers.push(remove);
    events.push(['add', mat, key]);
    return () => { events.push(['remove', mat, key]); remove(); };
  }, entries: () => listWarm().filter(entry => entry.id.startsWith(`${prefix}.`)) };
}

test('NX242 replacement restores physical targets at the same output size', t => {
  const pool = createRTPool({ maxRenderMP: .9 }), targets = pool.targets;
  const a = rig(t), b = rig(t);
  t.after(() => pool.dispose?.());
  pool.attach(a.pass);
  pool.resize(640, 360);
  pool.setScale(.6);
  pool.attach(b.pass);
  pool.resize(640, 360);
  t.diagnostic(JSON.stringify({ targetCount: targets.length, physical: physical(b.pass), viewport: rectangles(b.pass) }));
  assert.equal(targets.length, 3, 'only the current pass targets are retained');
  assert.equal(pool.targets, targets, 'the public array identity stays stable');
  assert.deepEqual(targets, targetNames.map(name => b.pass[name]));
  assert.ok(targetNames.every(name => !targets.includes(a.pass[name])));
  assert.deepEqual(physical(b.pass), [[640, 360], [320, 180], [320, 180]]);
  assert.deepEqual(rectangles(b.pass), [[0, 0, 384, 216], [0, 0, 192, 108], [0, 0, 192, 108]]);
  assert.equal(a.counts.targetDisposals + b.counts.targetDisposals, 0);
  assert.equal(a.counts.materialDisposals + b.counts.materialDisposals, 0);
});

test('NX242 exact allocation counts, stable identities and caller resource ownership', t => {
  const registry = warmRegistry(t, 'nx242.counts'), pool = createRTPool(registry), targets = pool.targets;
  const a = rig(t), b = rig(t), before = passState(a.pass), rows = [];
  t.after(() => pool.dispose());
  function row(op, expected) {
    const actual = [a.counts.setSize, b.counts.setSize, a.counts.resizeDisposals, b.counts.resizeDisposals,
      a.counts.targetDisposals + b.counts.targetDisposals, a.counts.materialDisposals + b.counts.materialDisposals,
      pool.revision, targets.length, registry.entries().length];
    assert.deepEqual(actual, expected, op);
    rows.push({ op, aSetSize: actual[0], bSetSize: actual[1], aResizeDisposals: actual[2], bResizeDisposals: actual[3],
      targetDisposals: actual[4], materialDisposals: actual[5], revision: actual[6], targets: actual[7], registrations: actual[8] });
  }
  pool.attach(a.pass); row('attach A', [3, 0, 0, 0, 0, 0, 1, 3, 4]);
  for (let i = 0; i < materials.length; i++) {
    const [name, key] = materials[i], original = before.materials[i];
    assert.equal(a.pass[name].fragmentShader, original.fragmentShader);
    assert.equal(a.pass[name].vertexShader, original.vertexShader);
    assert.deepEqual(a.pass[name].defines, original.defines);
    assert.equal(a.pass[name].name, `X0d.dynres.${key}`);
    assert.equal(a.pass[name].uniforms, original.uniforms);
    for (const entry of original.entries) assert.equal(a.pass[name].uniforms[entry.key], entry.uniform);
  }
  for (let i = 0; i < targetNames.length; i++) {
    const rt = a.pass[targetNames[i]], original = before.targets[i];
    for (const key of ['samples', 'type', 'format', 'minFilter', 'magFilter'])
      assert.equal(key === 'samples' ? rt[key] : rt.texture[key], original[key]);
  }
  pool.resize(640, 360); row('resize 640x360', [6, 0, 3, 0, 0, 0, 2, 3, 4]);
  for (const scale of [.5, .6, 1]) {
    pool.setScale(scale); row(`scale ${scale}`, [6, 0, 3, 0, 0, 0, 2, 3, 4]);
    checkMath(a.pass, 640, 360, Math.floor(640 * scale), Math.floor(360 * scale));
  }
  const attached = state(pool, a, b), events = [...registry.events], warm = registry.entries();
  const uniformRefs = materials.map(([name]) => Object.entries(a.pass[name].uniforms).map(([key, uniform]) => [key, uniform, uniform.value]));
  pool.attach(a.pass); row('same attach A', [6, 0, 3, 0, 0, 0, 2, 3, 4]);
  assert.deepEqual(state(pool, a, b), attached);
  assert.deepEqual(registry.events, events); assert.deepEqual(registry.entries(), warm);
  for (let i = 0; i < materials.length; i++) for (const [key, uniform, value] of uniformRefs[i]) {
    assert.equal(a.pass[materials[i][0]].uniforms[key], uniform);
    assert.equal(a.pass[materials[i][0]].uniforms[key].value, value);
  }
  pool.attach(b.pass); row('rebind B', [6, 3, 3, 3, 0, 0, 3, 3, 4]);
  assert.deepEqual(registry.entries().map(entry => entry.material), materials.map(([name]) => b.pass[name]));
  assert.ok(registry.events.slice(4, 8).every(([op]) => op === 'remove'), 'release all old IDs before registering replacements');
  assert.deepEqual(passState(a.pass), attached.passes[0].pass);
  pool.resize(640, 360); row('same output', [6, 3, 3, 3, 0, 0, 3, 3, 4]);
  pool.resize(641, 361); row('physical resize', [6, 6, 3, 6, 0, 0, 4, 3, 4]);
  pool.dispose(); row('dispose', [6, 6, 3, 6, 0, 0, 4, 0, 0]);
  pool.dispose(); row('repeat dispose', [6, 6, 3, 6, 0, 0, 4, 0, 0]);
  assert.equal(pool.targets, targets); assert.equal(pool.describe().internalW, 0); assert.equal(pool.describe().internalH, 0);
  assert.equal(registry.events.filter(([op]) => op === 'remove').length, 8);
  pool.setScale(.5); pool.resize(320, 180); pool.apply();
  assert.equal(a.counts.setSize, 6); assert.equal(b.counts.setSize, 6); assert.equal(pool.revision, 4);
  t.diagnostic(`NX242_COUNTERS ${JSON.stringify(rows)}`);
  t.after(() => {
    for (const r of [a, b]) assert.deepEqual([r.counts.targetDisposals, r.counts.materialDisposals, r.counts.depthDisposals], [3, 4, 1]);
  });
});

test('NX242 remembers resize/cap/scale before attach and preserves odd/zero rounding', t => {
  const pool = createRTPool(), a = rig(t);
  t.after(() => pool.dispose());
  pool.resize(641.9, 361.9); pool.setScale(.5);
  assert.equal(pool.revision, 0); assert.deepEqual(pool.targets, []);
  pool.attach(a.pass);
  checkMath(a.pass, 641, 361, 320, 180);
  assert.equal(a.counts.setSize, 3); assert.equal(pool.revision, 1);
  for (const [scale, w, h] of [[.6, 384, 216], [1, 641, 361]]) {
    pool.setScale(scale); checkMath(a.pass, 641, 361, w, h);
  }
  assert.equal(a.counts.setSize, 3); assert.equal(pool.revision, 1);
  pool.resize(640, 360); pool.setCap(.0576);
  checkMath(a.pass, 320, 180, 320, 180);
  assert.equal(a.counts.setSize, 9); assert.equal(pool.revision, 3);
  const capped = state(pool, a); pool.setCap(.0576); pool.resize(640, 360);
  assert.deepEqual(state(pool, a), capped);
  pool.setCap(.9); assert.equal(a.counts.setSize, 12); assert.equal(pool.revision, 4);
  pool.resize(0, 0); checkMath(a.pass, 1, 1, 1, 1);
  assert.equal(a.counts.setSize, 15); assert.equal(pool.revision, 5);
  pool.setCap(.8); assert.equal(a.counts.setSize, 15); assert.equal(pool.revision, 5);
  for (const [input, scale] of [[-10, .01], [0, .01], [10, 1], [.5, .5]]) {
    assert.equal(pool.setScale(input), scale); assert.equal(pool.scale, scale);
    checkMath(a.pass, 1, 1, 1, 1);
  }
  assert.equal(a.counts.setSize, 15); assert.equal(pool.revision, 5);
  pool.resize(0, 361); checkMath(a.pass, 1, 361, 1, 180);
  pool.resize(641, 0); checkMath(a.pass, 641, 1, 320, 1);
  assert.equal(a.counts.setSize, 21); assert.equal(pool.revision, 7);
});

test('NX242 cap changes before attachment size every replacement immediately', t => {
  const pool = createRTPool(), a = rig(t), b = rig(t);
  t.after(() => pool.dispose());
  pool.resize(640, 360); pool.setCap(.0576); pool.setScale(.6);
  assert.equal(pool.revision, 0);
  pool.attach(a.pass); checkMath(a.pass, 320, 180, 192, 108);
  pool.attach(b.pass); checkMath(b.pass, 320, 180, 192, 108);
  assert.equal(a.counts.setSize, 3); assert.equal(b.counts.setSize, 3); assert.equal(pool.revision, 2);
});

test('NX242 numeric validation rejects atomically with complete state snapshots', t => {
  const registry = warmRegistry(t, 'nx242.numbers'), pool = createRTPool(registry), a = rig(t);
  t.after(() => pool.dispose());
  pool.attach(a.pass); pool.resize(641, 361); pool.setScale(.6);
  for (const invalid of [NaN, Infinity, -Infinity, -1, undefined, null, '640']) {
    for (const dimensions of [[invalid, 999], [999, invalid]]) {
      const before = state(pool, a), warm = registry.entries(), events = [...registry.events];
      assert.throws(() => pool.resize(...dimensions), RangeError);
      assert.deepEqual(state(pool, a), before); assert.deepEqual(registry.entries(), warm); assert.deepEqual(registry.events, events);
    }
  }
  for (const invalid of [NaN, Infinity, -Infinity, 0, -1, null, '1']) {
    const before = state(pool, a);
    assert.throws(() => pool.setCap(invalid), RangeError);
    assert.throws(() => createRTPool({ maxRenderMP: invalid }), RangeError);
    assert.deepEqual(state(pool, a), before);
  }
  for (const invalid of [NaN, Infinity, -Infinity, undefined, null, '1']) {
    const before = state(pool, a);
    assert.throws(() => pool.setScale(invalid), RangeError);
    assert.deepEqual(state(pool, a), before);
  }
  assert.throws(() => pool.setCap(undefined), RangeError);
  pool.resize(640, 360); checkMath(a.pass, 640, 360, 384, 216);
  const empty = createRTPool(), before = state(empty);
  assert.throws(() => empty.resize(900, NaN), RangeError);
  assert.throws(() => empty.setCap(NaN), RangeError);
  assert.throws(() => empty.setScale(NaN), RangeError);
  assert.deepEqual(state(empty), before); empty.dispose();
});

test('NX242 complete pass and shader validation precedes changes to either pass or registrations', t => {
  const registry = warmRegistry(t, 'nx242.shape'), pool = createRTPool(registry), a = rig(t), b = rig(t);
  t.after(() => pool.dispose());
  pool.attach(a.pass); pool.resize(641, 361); pool.setScale(.6);
  const p = b.pass;
  const readOnlyTarget = Object.freeze({ ...p.sceneRT });
  const readOnlyScissorTest = Object.defineProperty({ ...p.sceneRT }, 'scissorTest', { value: false, writable: false });
  const invalidPasses = [null, {}, [], { ...p, sceneRT: null }, { ...p, aoRT: p.sceneRT },
    { ...p, blurRT: { ...p.blurRT, setSize: null } }, { ...p, aoRT: { ...p.aoRT, width: NaN } },
    { ...p, sceneRT: { ...p.sceneRT, viewport: {} } }, { ...p, blurRT: { ...p.blurRT, scissor: null } },
    { ...p, aoMat: { ...p.aoMat, uniforms: {} } }, { ...p, blurMat: { ...p.blurMat, uniforms: { uTexel: { value: {} } } } },
    { ...p, compMat: { ...p.compMat, uniforms: { ...p.compMat.uniforms, uHalfTexel: null } } },
    { ...p, compMat: { ...p.compMat, uniforms: { ...p.compMat.uniforms, uFullTexel: null } } },
    { ...p, copyMat: null }, { ...p, copyMat: { ...p.copyMat, fragmentShader: 1 } },
    { ...p, copyMat: { ...p.copyMat, uniforms: Object.freeze({ ...p.copyMat.uniforms }) } },
    { ...p, sceneRT: readOnlyTarget }, { ...p, sceneRT: readOnlyScissorTest },
    { ...p, aoRT: { ...p.aoRT, viewport: Object.freeze(p.aoRT.viewport.clone()) } },
    { ...p, blurRT: { ...p.blurRT, scissor: Object.freeze(p.blurRT.scissor.clone()) } },
    { ...p, aoMat: { ...p.aoMat, uniforms: { ...p.aoMat.uniforms, uFullTexel: { value: Object.freeze(p.aoMat.uniforms.uFullTexel.value.clone()) } } } }];
  for (const candidate of invalidPasses) {
    const before = state(pool, a, b), candidateBefore = passState(candidate), warm = registry.entries(), events = [...registry.events];
    assert.throws(() => pool.attach(candidate), TypeError);
    assert.deepEqual(state(pool, a, b), before); assert.deepEqual(passState(candidate), candidateBefore);
    assert.deepEqual(registry.entries(), warm); assert.deepEqual(registry.events, events);
  }
  for (const shaders of [null, [], 'shader', { copy: 1 }, { ao: 'valid', blur: false }, { comp: {} }, { copy: '' }]) {
    for (const pass of [a.pass, b.pass]) {
      const before = state(pool, a, b), warm = registry.entries(), events = [...registry.events];
      assert.throws(() => pool.attach(pass, shaders), TypeError);
      assert.deepEqual(state(pool, a, b), before); assert.deepEqual(registry.entries(), warm); assert.deepEqual(registry.events, events);
    }
  }
  const shaders = { ao: 'ao override', blur: 'blur override', comp: 'comp override', copy: 'copy override' };
  pool.attach(b.pass, shaders);
  for (const [name, key] of materials) assert.equal(b.pass[name].fragmentShader, shaders[key]);
  const before = state(pool, a, b), events = [...registry.events];
  pool.attach(b.pass, shaders);
  assert.deepEqual(state(pool, a, b), before); assert.deepEqual(registry.events, events);
});

test('NX242 failed replacement releases partial registrations and restores the old active set', t => {
  let rejected;
  const failure = Error('injected registration failure');
  const registry = warmRegistry(t, 'nx242.rollback', mat => { if (mat === rejected) throw failure; });
  const pool = createRTPool(registry), a = rig(t), b = rig(t);
  t.after(() => pool.dispose());
  pool.attach(a.pass); pool.resize(640, 360); pool.setScale(.6);
  for (let index = 0; index < materials.length; index++) {
    rejected = b.pass[materials[index][0]];
    const before = state(pool, a, b), warm = registry.entries(), eventStart = registry.events.length;
    assert.throws(() => pool.attach(b.pass, { copy: 'temporary override' }), error => error === failure);
    assert.deepEqual(state(pool, a, b), before); assert.deepEqual(registry.entries(), warm);
    const events = registry.events.slice(eventStart);
    assert.deepEqual(events.map(([op]) => op), [...Array(4).fill('remove'), ...Array(index).fill('add'),
      ...Array(index).fill('remove'), ...Array(4).fill('add')]);
    assert.equal(b.counts.setSize, 0, 'registration failure cannot allocate the candidate');
  }
  rejected = null; pool.attach(b.pass); checkMath(b.pass, 640, 360, 384, 216);
  assert.equal(pool.revision, 3); assert.equal(registry.entries().length, 4);
  pool.dispose(); assert.deepEqual(registry.entries(), []);
  assert.equal(a.counts.targetDisposals + b.counts.targetDisposals + a.counts.materialDisposals + b.counts.materialDisposals, 0);
});

test('NX242 failed first registration leaves an empty pool reusable and void callbacks remain supported', t => {
  const a = rig(t), beforePass = passState(a.pass);
  let fail = true, released = 0;
  const registry = warmRegistry(t, 'nx242.first', (_mat, key) => { if (fail && key === 'comp') throw Error('first registration'); });
  const pool = createRTPool(registry), before = state(pool, a);
  t.after(() => pool.dispose());
  assert.throws(() => pool.attach(a.pass), /first registration/);
  assert.deepEqual(state(pool, a), before); assert.deepEqual(passState(a.pass), beforePass);
  assert.deepEqual(registry.entries(), []);
  fail = false; pool.attach(a.pass); assert.equal(registry.entries().length, 4);
  pool.dispose(); pool.dispose(); assert.deepEqual(registry.entries(), []);
  pool.attach(a.pass); assert.equal(pool.revision, 2); pool.dispose();
  const optional = createRTPool({ onMaterials: () => { released++; } });
  optional.attach(a.pass); optional.attach(a.pass); optional.dispose(); optional.dispose();
  assert.equal(released, 4);
});

test('NX242 a real warm-ID collision rolls back without removing the caller registration', t => {
  const a = rig(t), b = rig(t), rawRemovers = [], prefix = 'nx242.collision';
  const pool = createRTPool({ onMaterials(mat, key) {
    const owner = mat === b.pass[materials.find(([, k]) => k === key)[0]] ? 'b' : 'a';
    const remove = registerWarm({ id: `${prefix}.${owner}.${key}`, material: mat, targets: ['post'] });
    rawRemovers.push(remove); return remove;
  } });
  t.after(() => { pool.dispose(); rawRemovers.forEach(remove => remove()); });
  pool.attach(a.pass); pool.resize(640, 360); pool.setScale(.6);
  const removeBlocker = registerWarm({ id: `${prefix}.b.comp`, material: b.pass.compMat, targets: ['post'] });
  t.after(removeBlocker);
  const before = state(pool, a, b), warm = listWarm();
  assert.throws(() => pool.attach(b.pass), /Warm id already registered/);
  assert.deepEqual(state(pool, a, b), before);
  assert.deepEqual([...listWarm()].sort((x, y) => x.id.localeCompare(y.id)), [...warm].sort((x, y) => x.id.localeCompare(y.id)));
  removeBlocker(); pool.attach(b.pass); checkMath(b.pass, 640, 360, 384, 216);
  pool.dispose(); assert.equal(listWarm().filter(entry => entry.id.startsWith(prefix)).length, 0);
});

test('NX242 actual initGfx2 sceneOpts dynres pool owns only its four active warm IDs', t => {
  const baseline = listWarm(), gfx = initGfx2({ params: new URLSearchParams('gfx2=core'),
    device: { TIER: 3, IS_MOBILE: false, IS_IOS: false, SOFTWARE_GL: false, GFX: { ao: true } } });
  const opts = gfx.sceneOpts(), pool = opts.dynres;
  t.after(() => pool.dispose());
  const a = new SceneAOPass(new Scene(), new PerspectiveCamera(), opts);
  const b = rig(t);
  t.after(() => { for (const name of targetNames) a[name].dispose(); a.sceneRT.depthTexture.dispose();
    for (const [name] of materials) a[name].dispose(); a.quad.dispose(); });
  const active = () => listWarm().filter(entry => !baseline.some(old => old.id === entry.id));
  const first = active(), shaders = Object.fromEntries(materials.map(([name, key]) => [key, a[name].fragmentShader]));
  assert.equal(first.length, 4); assert.equal(new Set(first.map(entry => entry.id)).size, 4);
  for (const entry of first) {
    assert.deepEqual(entry.targets, ['post']);
    assert.deepEqual(entry.profiles, entry.id.endsWith('.copy') ? null : ['T3', 'T2']);
  }
  pool.resize(640, 360); pool.setScale(.6);
  const before = state(pool), uniforms = materials.map(([name]) => Object.values(a[name].uniforms));
  pool.attach(a, shaders); assert.deepEqual(state(pool), before); assert.deepEqual(active(), first);
  for (let i = 0; i < materials.length; i++) assert.deepEqual(Object.values(a[materials[i][0]].uniforms), uniforms[i]);
  pool.attach(b.pass, shaders); pool.resize(640, 360); checkMath(b.pass, 640, 360, 384, 216);
  assert.deepEqual(active().map(entry => entry.id), first.map(entry => entry.id));
  assert.deepEqual(active().map(entry => entry.material), materials.map(([name]) => b.pass[name]));
  pool.dispose(); pool.dispose(); assert.deepEqual(listWarm(), baseline);
  assert.equal(b.counts.targetDisposals + b.counts.materialDisposals, 0);
});

test('NX242 Provides symbols and compatible methods are present', () => {
  const source = readFileSync(new URL('../js/gfx/rtpool.js', import.meta.url), 'utf8');
  for (const pattern of ['export function createRTPool\\(', 'function attach\\(', 'function setCap\\(', 'function dispose\\('])
    assert.match(source, new RegExp(pattern, 'm'));
  const pool = createRTPool();
  for (const name of ['attach', 'resize', 'apply', 'setScale', 'setCap', 'describe', 'dispose']) assert.equal(typeof pool[name], 'function', name);
  pool.dispose();
});
