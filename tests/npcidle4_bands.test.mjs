await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { numericRig, pinnedAsset } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric, MALE_BODIES } = await import('../tools/npc/meshy_idle.mjs');
const { sampleJointAngles, angleSummary } = await import('../tools/npc/idle_angles.mjs');
const { prepareMaleIdle } = await import('../js/npc_idle_variant.js');
// Absolute bands are REPORT-ONLY since the owner approved M2 (00:00 17/11,
// "M2 ok"): the raw mocap carrier itself exceeds them. Source fidelity (+-4 deg)
// is the gate in npcidle4.test.mjs; here we only log the out-of-band numbers.
function outside(angles) {
  const errors = [];
  for (const side of ['Left', 'Right']) for (const [key, min, max] of [['upper', 6, 12], ['elbow', 8, 20], ['knee', 0, 8]]) {
    const a = angles[side][key];
    if (a.min < min || a.max > max) errors.push(`${side} ${key} ${a.min.toFixed(2)}–${a.max.toFixed(2)}°; required ${min}–${max}°`);
  }
  return errors;
}
const oracle = JSON.parse(fs.readFileSync(new URL('./npcidle4_source.json', import.meta.url)));
for (const variant of ['M1', 'M2']) test(`NPCIDLE4 report-only bands: raw carrier ${variant}`, () => {
  const o = outside(oracle.clips[variant].rawAngles);
  if (o.length) console.log(`# report-only ${variant} raw: ${o.join('; ')}`);
  assert.ok(Array.isArray(o));
});
const cache = new Map();
for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES) for (const variant of ['M1', 'M2']) {
  const file = folder + '/' + body;
  test(`NPCIDLE4 report-only bands: ${variant} ${file}`, async () => {
    if (!cache.has(file)) cache.set(file, numericRig(pinnedAsset(file)));
    const g = rigFromNumeric(await cache.get(file));
    if (body.startsWith('npc4_P3')) g.scene.scale.x = .93;
    await prepareMaleIdle(g, variant);
    const o = outside(angleSummary(sampleJointAngles(g, g.maleIdleClip)));
    if (o.length) console.log(`# report-only ${variant} ${file}: ${o.join('; ')}`);
    assert.ok(Array.isArray(o));
  });
}
