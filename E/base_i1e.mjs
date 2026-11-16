import fs from 'node:fs';
import { spawn } from 'node:child_process';
const out = '/Users/macstudio/hp-world-work/jobs-out/ENTRY1OR';
const fd = fs.openSync(out + '/base-i1e.log', 'w');
const child = spawn(process.execPath, ['--test', '--test-name-pattern', 'I1e smoke timeout', 'tests/v2/i1e_activation.test.mjs'], {
  cwd: out + '/base', stdio: ['ignore', fd, fd],
});
fs.writeFileSync(out + '/base-i1e-process.json', JSON.stringify({ launcher: process.pid, child: child.pid, cwd: out + '/base' }) + '\n');
child.once('close', code => { fs.closeSync(fd); process.exitCode = code; });
