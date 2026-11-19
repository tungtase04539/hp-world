import assert from 'node:assert/strict';

export const HVT1_PROP_CHANGES = [
  ["    // HVT1: authored parking lots share the rule; detach their two prebuilt body colliders.\n    if (gateClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95))) {\n      for (const d of [-1.3, 1.3]) {\n        const x = c.x + Math.sin(c.heading) * d, z = c.z + Math.cos(c.heading) * d;\n        const hit = ctx.colliders?.find(q => q.r === .85 && Math.hypot(q.x - x, q.z - z) < .01);\n        if (hit) hit.x = hit.z = 1e7;\n      }\n      continue;\n    }\n", ''],
  ["import { gateClearanceAt } from './gate_clearance.js'; // HVT1\n", ''],
  ['  const avoid = (x, z) => !!gateClearanceAt(x, z, .35) || !!ctx.avoid?.(x, z); // HVT1\n', '  const avoid = ctx.avoid || (() => false);\n'],
  ['    if (gateClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95))) continue; // HVT1: whole parked body\n', ''],
];
export function beforeHvt1Props(s) {
  for (const [added, old] of HVT1_PROP_CHANGES) {
    assert.equal(s.split(added).length, 2, 'one reviewed HVT1 addition');
    s = s.replace(added, old);
  }
  return s;
}
