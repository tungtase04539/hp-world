import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);
if (args[0] === '-A') {
  let count = 0;
  try { count = Number(fs.readFileSync(process.env.NX229_PS_COUNT, 'utf8')); } catch {}
  fs.writeFileSync(process.env.NX229_PS_COUNT, String(count + 1));
  if (count >= 8) {
    console.error('nx229 intentional sampling failure');
    process.exit(1);
  }
}
const result = spawnSync(process.env.NX229_REAL_PS, args, {encoding: 'utf8', timeout: 2000});
if (result.error) throw result.error;
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.status;
