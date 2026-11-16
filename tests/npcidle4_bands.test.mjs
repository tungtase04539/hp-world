await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { numericRig, pinnedAsset } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric, MALE_BODIES } = await import('../tools/npc/meshy_idle.mjs');
const { sampleJointAngles, angleSummary } = await import('../tools/npc/idle_angles.mjs');
const { prepareMaleIdle } = await import('../js/npc_idle_variant.js');
// These are the task's absolute bands, separate from source fidelity. The raw
// carrier itself violates them. Keep the gate red until the owner resolves the
// source-preservation/straightening conflict; never silently widen the bands.
function outside(angles) {
  const errors = [];
  for (const side of ['Left', 'Right']) for (const [key, min, max] of [['upper', 6, 12], ['elbow', 8, 20], ['knee', 0, 8]]) {
    const a = angles[side][key];
    if (a.min < min || a.max > max) errors.push(`${side} ${key} ${a.min.toFixed(2)}–${a.max.toFixed(2)}°; required ${min}–${max}°`);
  }
  return errors;
}
const oracle = JSON.parse(fs.readFileSync(new URL('./npcidle4_source.json', import.meta.url)));
for (const variant of ['M1', 'M2']) test(`NPCIDLE4 required relaxed bands: raw carrier ${variant}`, () => {
  assert.deepEqual(outside(oracle.clips[variant].rawAngles), []);
});
const cache = new Map();
for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES) for (const variant of ['M1', 'M2']) {
  const file = folder + '/' + body;
  test(`NPCIDLE4 required relaxed bands: ${variant} ${file}`, async () => {
    if (!cache.has(file)) cache.set(file, numericRig(pinnedAsset(file)));
    const g = rigFromNumeric(await cache.get(file));
    if (body.startsWith('npc4_P3')) g.scene.scale.x = .93;
    await prepareMaleIdle(g, variant);
    assert.deepEqual(outside(angleSummary(sampleJointAngles(g, g.maleIdleClip))), []);
  });
}
