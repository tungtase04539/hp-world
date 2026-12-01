import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {streamingEvidence} from '../../tests/helpers/cityx_streaming.mjs';
export {manifest, simulation, simulateStreaming, streamingEvidence} from '../../tests/helpers/cityx_streaming.mjs';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--out'), out = index >= 0 ? process.argv[index + 1] : null;
  if (!out || out.startsWith('--')) throw Error('Required argument: --out');
  const evidence = await streamingEvidence(); fs.writeFileSync(out, JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence.rows.map(r => ({tier: r.tier, route: r.route,
    maxLoads: [r.before.maxLoads, r.after.maxLoads], missing: [r.before.ownMissingFrames, r.after.ownMissingFrames]}))));
}
