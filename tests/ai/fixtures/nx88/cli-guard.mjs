import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sandbox, raw } from './fs-sandbox.mjs';
const root = process.env.NX88_SCRATCH_ROOT;
const file = process.env.NX88_SCRATCH_FILE;
if (!root || !file) throw Error('NX88 CLI guard needs an explicit scratch destination');
const consumer = fileURLToPath(new URL('../../../../tools/ai/logbook.mjs', import.meta.url));
const guard = sandbox({ root, file, redirectLegacy: false, modules: [consumer], inputs: JSON.parse(process.env.NX88_READ_INPUTS || '[]') });
process.on('exit', code => {
  const trace = guard.snapshot();
  guard.restore();
  raw.writeFileSync(path.join(root, 'cli-trace.json'), JSON.stringify({ code, pid: process.pid, node: process.version, trace, resources: process.resourceUsage() }) + '\n');
});
