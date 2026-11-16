// Reproduce the two reviewed captures from the attached idle_b directory only.
// No network, synthesized poses, authored-bone edits or asset/pin changes.
import fs from 'node:fs';
import path from 'node:path';
import { extractCandidates, SHORTLIST } from './meshy_idle.mjs';
const [inputs, output] = process.argv.slice(2);
if (!inputs || !output) throw Error('usage: node tools/npc/align_idle_legs.mjs INPUTS OUT [--ship]');
fs.mkdirSync(output, { recursive: true });
const candidates = await extractCandidates(inputs, { folders: ['idle_b'], alignLegs: true });
for (const [index, id] of SHORTLIST.entries()) {
  const candidate = candidates.find(c => c.id === id);
  if (!candidate) throw Error('missing_captured_idle:' + id);
  const data = { ...candidate, variant: 'M' + (index + 1) }, bytes = JSON.stringify(data) + '\n';
  const file = 'idle_male_m' + (index + 1) + '.json';
  fs.writeFileSync(path.join(output, file), bytes);
  if (process.argv.includes('--ship')) fs.writeFileSync(new URL('../../content/npc4/' + file, import.meta.url), bytes);
  console.log(JSON.stringify({ file, bytes: Buffer.byteLength(bytes), source: data.source.sha256,
    clip: data.source.clip, rotations: data.tracks.filter(t => t.path === 'rotation').length,
    armWorld: data.armWorld.length, legWorld: data.legWorld.length }));
}
