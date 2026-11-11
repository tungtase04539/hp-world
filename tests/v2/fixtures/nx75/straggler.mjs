import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
if (process.argv.includes('--descendant')) {
  process.on('SIGTERM', () => {});
  fs.writeFileSync(path.join(os.tmpdir(), 'descendant-owner.json'), JSON.stringify({pid: process.pid, pgid: process.pid}) + '\n'); // Deliberately require the bounded KILL fallback.
  setInterval(() => {}, 1000);
} else {
  const child = spawn(process.execPath, [new URL(import.meta.url).pathname, '--descendant'], {detached: true, stdio: 'ignore', env: process.env});
  child.unref();
  const end = Date.now() + 2000;
  while (!fs.existsSync(path.join(os.tmpdir(), 'descendant-owner.json')) && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 10));
  if (!fs.existsSync(path.join(os.tmpdir(), 'descendant-owner.json'))) throw new Error('descendant startup failed');
  console.log(`owned detached descendant ${child.pid}`);
}
