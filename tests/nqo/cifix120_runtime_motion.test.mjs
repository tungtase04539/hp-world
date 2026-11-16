await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const THREE = await import('../../lib/three.module.js');
const { bundleModel } = await import('../fixtures/nqoc/synthetic.mjs');
const { writeGlb } = await import('../../tools/lib/glb_io.mjs');
const { runtimeMotionMetrics } = await import('../../tools/char/nqo/runtime_motion.mjs');

// All vertices follow a foot 4 cm below ground: the production sole lift has
// an independent numeric oracle, including its deliberate seated bypass.
function footModel() {
  const model = bundleModel(4), g = model.json;
  const primitive = g.meshes[0].primitives[0];
  const joints = g.accessors[primitive.attributes.JOINTS_0];
  const weights = g.accessors[primitive.attributes.WEIGHTS_0];
  const jointView = g.bufferViews[joints.bufferView];
  const weightView = g.bufferViews[weights.bufferView];
  const foot = g.skins[0].joints.findIndex(i => g.nodes[i].name === 'LeftFoot');
  g.nodes[g.skins[0].joints[foot]].translation = [0, -.04, 0];
  for (let i = 0; i < joints.count; i++) for (let k = 0; k < 4; k++) {
    model.bin.writeUInt16LE(k === 0 ? foot : 0, jointView.byteOffset + i * 8 + k * 2);
    model.bin.writeFloatLE(k === 0 ? 1 : 0, weightView.byteOffset + i * 16 + k * 4);
  }
  return model;
}

test('CIFIX120 authored Idle and all eight clips retain production sole and seated behavior', async () => {
  const model = footModel(), before = writeGlb(model);
  const { motion } = await runtimeMotionMetrics(model);
  assert.deepEqual(Object.keys(motion), ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand']);
  for (const [name, result] of Object.entries(motion)) {
    const seated = ['SitDown', 'Sit'].includes(name);
    assert.equal(result.finite, true, name);
    assert.equal(result.duration, 2, name);
    assert.equal(result.samples, 61, name);
    assert.ok(Math.abs(result.minFeetSurfaceM - (seated ? -.04 : 0)) < 1e-6, name);
    for (const lift of Object.values(result.soleLiftM)) assert.ok(Math.abs(lift - (seated ? 0 : .04)) < 1e-6, name);
    assert.equal(result.hipsHorizontalDriftM, 0, name);
  }
  assert.deepEqual(writeGlb(model), before);
});

test('CIFIX120 CPU audit measures the supplied Idle through its endpoint without a player variant', async () => {
  const model = footModel(), before = writeGlb(model);
  const idle = new THREE.AnimationClip('Idle', 1, [new THREE.VectorKeyframeTrack(
    'Hips.position', [0, .5, 1], [0, 0, 0, .04, 0, 0, .12, 0, 0],
  )]);
  const clipBefore = THREE.AnimationClip.toJSON(idle);
  const { motion } = await runtimeMotionMetrics(model, { clips: [idle], only: ['Idle'] });
  assert.deepEqual(Object.keys(motion), ['Idle']);
  assert.equal(motion.Idle.duration, 1);
  assert.equal(motion.Idle.samples, 31);
  assert.ok(Math.abs(motion.Idle.hipsHorizontalDriftM - .12) < 1e-6, 'authored endpoint survives fade and does not wrap');
  assert.ok(Math.abs(motion.Idle.minFeetSurfaceM) < 1e-6);
  assert.ok(Math.abs(motion.Idle.soleLiftM.max - .04) < 1e-6);
  assert.deepEqual(THREE.AnimationClip.toJSON(idle), clipBefore);
  assert.deepEqual(writeGlb(model), before);
});
