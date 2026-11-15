await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.argv.includes('--probe')) {
  const q = await import('../../tools/qa/thcsnq2.mjs');
  const a = await q.schoolSnapshot();
  const report = q.assertArchitecture(a);
  const flattened = q.mutationCopy(a), canopy = flattened.info.features.find(f => f.kind === 'g1-canopy');
  for (const span of canopy.spans) {
    const b = flattened.buffers.get(span.key);
    for (const i of b.i.slice(span.start, span.start + span.count)) b.p[i * 3 + 1] = a.k.F.y0 + 3.8;
  }
  assert.throws(() => q.assertCanopy(flattened), /physical canopy crown rise/);
  const blocked = q.mutationCopy(a), ring = [[-20, -1], [-15, -1], [-15, 1], [-20, 1]].map(p => a.k.toWorld(...p));
  blocked.pend.solids.push({ ring, h: 3 }); assert.throws(() => q.assertPassage(blocked), /G2->yard/);
  const duplicate = q.mutationCopy(a);
  for (const feature of a.info.features.filter(f => f.kind.startsWith('g1-'))) for (const span of feature.spans) {
    const original = a.buffers.get(span.key), copy = duplicate.buffers.get(span.key);
    copy.i.push(...original.i.slice(span.start, span.start + span.count));
  }
  assert.throws(() => q.assertBuffers(duplicate), /duplicate coincident triangle/);
  const event = q.mutationCopy(a), cv = event.canvases.find(c => c.operations.some(o => o.args[0] === q.SURVEY.words[0]));
  cv.operations.push({ op: 'fillText', args: ['30', 20, 20, 40] }); assert.throws(() => q.assertSigns(event), /official public name only/);
  console.log('THCSNQ2_PHOTOS ' + JSON.stringify({ tier: a.tier, ...report, mutationsRejected: 4 }));
} else for (const tier of [0, 1, 2, 3]) test(`THCSNQ2 T${tier}: photo forms, indexed openings, original canvas and four negative controls`, () => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--probe'], {
    env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 60000, maxBuffer: 8 << 20,
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
