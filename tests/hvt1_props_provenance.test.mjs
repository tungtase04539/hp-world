await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { createHash } = await import('node:crypto');
const source = readFileSync(new URL('../js/props.js', import.meta.url), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex');
const changes = [
  ["    // HVT1: authored parking lots share the rule; detach their two prebuilt body colliders.\n    if (gateClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95))) {\n      for (const d of [-1.3, 1.3]) {\n        const x = c.x + Math.sin(c.heading) * d, z = c.z + Math.cos(c.heading) * d;\n        const hit = ctx.colliders?.find(q => q.r === .85 && Math.hypot(q.x - x, q.z - z) < .01);\n        if (hit) hit.x = hit.z = 1e7;\n      }\n      continue;\n    }\n", ''],
  ["import { gateClearanceAt } from './gate_clearance.js'; // HVT1\n", ''],
  ['  const avoid = (x, z) => !!gateClearanceAt(x, z, .35) || !!ctx.avoid?.(x, z); // HVT1\n', '  const avoid = ctx.avoid || (() => false);\n'],
  ['    if (gateClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95))) continue; // HVT1: whole parked body\n', ''],
];
function undo(s) {
  for (const [added, old] of changes) {
    assert.equal(s.split(added).length, 2, 'one reviewed HVT1 addition');
    s = s.replace(added, old);
  }
  return s;
}
test('HVT1: props repin is exactly the four gate-clearance edits on the pinned hotfix base', () => {
  assert.equal(sha(undo(source)), 'b2eb6af2241097f432d70a38c810ba47224f50ca0808f03c11d63d1f374950aa');
  const pins = JSON.parse(readFileSync(new URL('./fixtures/SENS1_preservation.json', import.meta.url)));
  assert.equal(sha(source), pins.files['js/props.js']);
  assert.notEqual(sha(undo(source + '\n// unrelated mutation\n')), 'b2eb6af2241097f432d70a38c810ba47224f50ca0808f03c11d63d1f374950aa');
  assert.throws(() => undo(source.replace(changes[0][0], '')));
});
