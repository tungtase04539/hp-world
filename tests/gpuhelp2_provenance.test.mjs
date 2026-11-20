await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const path = await import('node:path');
const { beforeGPUHELP2, GPUHELP2_PINS, gpuhelp2Sha } = await import('./gpuhelp2_oracles.mjs');
const root = process.env.GPUHELP2_ROOT || process.cwd();
for (const [file, pin] of Object.entries(GPUHELP2_PINS)) test('GPUHELP2 exact source provenance: ' + file, () => {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  assert.equal(gpuhelp2Sha(source), pin.after, 'only the reviewed GPUHELP2 bytes');
  assert.equal(gpuhelp2Sha(beforeGPUHELP2(source, file)), pin.before, 'undo restores every byte of the owner-pinned base');
  assert.notEqual(gpuhelp2Sha(beforeGPUHELP2(source + '\n// unexpected mutation\n', file)), pin.before);
});
