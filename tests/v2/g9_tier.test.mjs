import test from 'node:test';
import assert from 'node:assert/strict';
await import('../net/register.mjs');
globalThis.location.search = '?v2=0';
const THREE = await import('three');
const economy = await import('../../js/shared/economy.js');
const { init } = await import('../../js/v2/registry.js');
const { APPEARANCE_BYTES } = await import('../../js/shared/codec.js');
const { decodeAppearance, encodeAppearance, createRemoteAvatars } = await import('../../js/net/remote_avatars.js');
const { BIKE_PAINT, kitMaterial } = await import('../../js/models_kit.js');
const { MODE, SFLAG } = await import('../../js/shared/constants.js');
const { packState } = await import('../../js/shared/quant.js');

test('G9 tier helpers keep eight bytes, lower paint bits and every other field without mutating input', () => {
  assert.equal(typeof economy.withVehicleTier, 'function');
  assert.equal(typeof economy.vehicleTierOf, 'function');
  assert.equal(APPEARANCE_BYTES, 8);
  for (let byte = 0; byte < 256; byte++) for (let tier = 0; tier < economy.TIERS.length; tier++) {
    const before = Uint8Array.of(200, 72, 39, byte, 32, 255, 0xa7, 9);
    const result = economy.withVehicleTier(before, tier);
    assert.equal(result.length, APPEARANCE_BYTES);
    assert.equal(economy.vehicleTierOf(result), tier);
    assert.equal(result[3] & 63, byte & 63);
    assert.equal(before[3], byte);
    for (let i = 0; i < 8; i++) if (i !== 3) assert.equal(result[i], before[i]);
  }
  assert.equal(economy.vehicleTierOf(null), 0);
  for (const tier of [-1, 4, 1.5, NaN, '2']) assert.throws(() => economy.withVehicleTier(new Uint8Array(8), tier), /tier/);
});

test('G9 tier decode preserves legacy appearance with clear bits, and the entire random paint byte while disabled', () => {
  assert.equal(typeof economy.withVehicleTier, 'function');
  try {
    for (let byte = 0; byte < 256; byte++) {
      const input = encodeAppearance({ seed: 200, hat: 'cap', shirt: 3, height: 1, shorts: true });
      input[3] = byte;
      init({ v2: { search: '?v2=0' } });
      const disabled = decodeAppearance(input);
      assert.equal(disabled.paint, BIKE_PAINT[byte % BIKE_PAINT.length]);
      assert.equal(disabled.vehicleTier, 0);
      input[3] &= 63;
      const legacy = decodeAppearance(input);
      init({ v2: { search: '?v2=1' } });
      for (let tier = 0; tier < economy.TIERS.length; tier++) {
        const enabled = decodeAppearance(economy.withVehicleTier(input, tier));
        assert.deepEqual({ ...enabled, vehicleTier: 0 }, legacy);
        assert.equal(enabled.vehicleTier, tier);
      }
    }
  } finally { init({ v2: { search: '?v2=0' } }); }
});

function render(t, enabled, tiers, car = false, far = false) {
  init({ v2: { search: enabled ? '?v2=1' : '?v2=0' } });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 3000);
  camera.position.set(0, 10, 20); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
  const remote = createRemoteAvatars({ scene, camera, tier: 3 });
  t.after(() => { remote.dispose(); init({ v2: { search: '?v2=0' } }); });
  tiers.forEach((tier, i) => remote.enter(100 + i,
    { x: i * 3, z: far ? -70 : 0, y: 2, yaw: 0, spd: 0, state: packState(MODE.MOTO, car ? SFLAG.CARGO : 0) },
    economy.withVehicleTier(encodeAppearance({ shirt: 3, paint: 5 }), tier), 0));
  for (let i = 0; i < 3; i++) remote.frame(1 / 60, 100 + i * 17, camera.position);
  assert.equal(remote.stats().errors ?? 0, 0);
  return { scene, remote, mesh: scene.getObjectByName(car ? 'mp_car' : far ? 'mp_bike_far' : 'mp_bike') };
}

test('G9 remote bikes, far bikes and cars batch all tiers with exact colour/material values and one buffer attribute', t => {
  assert.equal(typeof economy.withVehicleTier, 'function');
  for (const [car, far] of [[false, false], [false, true], [true, false]]) {
    const { mesh } = render(t, true, [0, 1, 2, 3], car, far);
    assert.equal(mesh.count, 4);
    const style = mesh.geometry.getAttribute('aVehicleStyle');
    assert.ok(style, 'style belongs to the existing instanced mesh');
    assert.equal(style.itemSize, 4);
    assert.equal(style.data.stride, 32);
    for (let i = 0; i < 4; i++) {
      const row = economy.TIERS[i], colour = new THREE.Color(row.color), emission = new THREE.Color(row.emissive);
      if (i === 0) {   // tầng 0 giữ sơn riêng của người chơi (BIKE_PAINT), cờ kiểu -1
        const legacy = new THREE.Color(decodeAppearance(economy.withVehicleTier(encodeAppearance({ shirt: 3, paint: 5 }), 0)).paint);
        for (const [value, expected] of [[mesh.instanceColor.getX(i), legacy.r], [mesh.instanceColor.getY(i), legacy.g], [mesh.instanceColor.getZ(i), legacy.b], [style.getX(i), -1]]) assert.ok(Math.abs(value - expected) < 1e-6, `legacy ${car}/${far} ${value} vs ${expected}`);
        continue;
      }
      for (const [value, expected] of [[mesh.instanceColor.getX(i), colour.r], [mesh.instanceColor.getY(i), colour.g], [mesh.instanceColor.getZ(i), colour.b],
        [style.getX(i), row.metalness], [style.getY(i), emission.r], [style.getZ(i), emission.g], [style.getW(i), emission.b]]) assert.ok(Math.abs(value - expected) < 1e-6);
    }
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /attribute vec4 aVehicleStyle/);
    assert.match(shader.fragmentShader, /vVehicleStyle\.x/);
    assert.match(shader.fragmentShader, /vVehicleStyle\.yzw/);
    assert.doesNotMatch(shader.fragmentShader, /#include <metalnessmap_fragment>/);
  }
});

test('G9 enabling mixed tiers adds no mesh or draw call per tier; disabled renderer retains the original material and stride', t => {
  assert.equal(typeof economy.withVehicleTier, 'function');
  const single = render(t, true, [2]);
  const mixed = render(t, true, [0, 1, 2, 3]);
  assert.equal(single.remote.stats().drawCalls, mixed.remote.stats().drawCalls);
  assert.equal(single.scene.children.length, mixed.scene.children.length);
  const off = render(t, false, [2]);
  assert.equal(off.mesh.geometry.getAttribute('aVehicleStyle'), undefined);
  assert.equal(off.mesh.instanceColor.data.stride, 28);
  assert.equal(off.mesh.material, kitMaterial({ name: 'veh', shirts: true, std: true }));
});

test('G9 URL flag enables remote tiers when net.attach precedes the asynchronous registry init', t => {
  const previous = globalThis.location;
  try {
    globalThis.location = { search: '?v2=1' };
    const early = render(t, false, [2]);
    assert.equal(early.mesh.geometry.getAttribute('aVehicleStyle')?.data.stride, 32);
    assert.ok(Math.abs(early.mesh.instanceColor.getX(0) - new THREE.Color(economy.TIERS[2].color).r) < 1e-6);
    globalThis.location.search = '?v2=0';
    const off = render(t, false, [2]);
    assert.equal(off.mesh.geometry.getAttribute('aVehicleStyle'), undefined);
    assert.equal(off.mesh.instanceColor.data.stride, 28);
  } finally {
    if (previous === undefined) delete globalThis.location;
    else globalThis.location = previous;
    init({ v2: { search: '?v2=0' } });
  }
});

test('G9 noibo admission preserves all 12 tier-0 paints on nearby bikes, far bikes and cars', async () => {
  const { register } = await import('../../server/src/social/appearance.js');
  const { register: registerV2 } = await import('../../server/src/game/v2/registry.js');
  const admits = [], stops = [];
  register({ config: { v2: { enabled: true } } }, { onAction() {}, onAdmit: fn => admits.push(fn) });
  await registerV2({ config: { v2: { enabled: true } }, provide() {}, onStop: fn => stops.push(fn) });
  try {
    init({ v2: { search: '?v2=1' } });
    assert.equal(BIKE_PAINT.length, 12);
    assert.equal(admits.length, 1);
    const appearances = BIKE_PAINT.map((_, paint) => {
      const input = economy.withVehicleTier(encodeAppearance({ seed: 17, shirt: 3, paint }), 3);
      for (const info of [{ resumed: true }, { takeover: true }]) {
        const entity = { appearance: input.slice() };
        admits[0]({ entity }, info);
        assert.deepEqual(entity.appearance, input, 'reconnect keeps the authoritative entity bytes');
      }
      const entity = { appearance: input.slice() }, bytes = entity.appearance;
      admits[0]({ entity }, {});
      // Noibo updates the entity in place, preserving b3's low six bits and
      // every other byte; admission does not rewrite the stored guest profile.
      assert.equal(entity.appearance, bytes);
      assert.equal(bytes[3], input[3] & 63);
      assert.equal(economy.vehicleTierOf(bytes), 0);
      for (let i = 0; i < 8; i++) if (i !== 3) assert.equal(bytes[i], input[i]);
      assert.equal(decodeAppearance(bytes).paint, BIKE_PAINT[paint]);
      return bytes;
    });
    for (const [car, far] of [[false, false], [false, true], [true, false]]) {
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 3000);
      camera.position.set(0, 10, 20); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
      const remote = createRemoteAvatars({ scene, camera, tier: 3 });
      try {
        appearances.forEach((bytes, i) => remote.enter(i + 1,
          { x: i % 4 - 1.5, z: far ? -70 : -Math.floor(i / 4), y: 2, yaw: 0, spd: 0,
            state: packState(MODE.MOTO, car ? SFLAG.CARGO : 0) }, bytes, 0));
        for (let i = 0; i < 3; i++) remote.frame(1 / 60, 100 + i * 17, camera.position);
        const mesh = scene.getObjectByName(car ? 'mp_car' : far ? 'mp_bike_far' : 'mp_bike');
        assert.equal(mesh.count, 12);
        assert.equal(mesh.material.defines?.KIT_SHIRTS, '', 'tier material keeps rider shirt colours independent of paint');
        const style = mesh.geometry.getAttribute('aVehicleStyle');
        const actual = [];
        for (let i = 0; i < 12; i++) {
          assert.equal(style.getX(i), -1, 'tier 0 uses the original material');
          actual.push([mesh.instanceColor.getX(i), mesh.instanceColor.getY(i), mesh.instanceColor.getZ(i)]);
        }
        // Instance order follows visibility sorting, rather than admission order.
        for (const paint of BIKE_PAINT) {
          const colour = new THREE.Color(paint);
          assert.equal(actual.filter(rgb => rgb.every((v, i) => Math.abs(v - [colour.r, colour.g, colour.b][i]) < 1e-6)).length, BIKE_PAINT.filter(value => value === paint).length,
            `${car ? 'car' : far ? 'far bike' : 'bike'} retains ${paint}`);
        }
        assert.equal(remote.stats().errors ?? 0, 0);
      } finally { remote.dispose(); }
    }
  } finally {
    for (const stop of stops.reverse()) stop();
    init({ v2: { search: '?v2=0' } });
  }
});
