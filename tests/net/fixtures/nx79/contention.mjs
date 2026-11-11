// One small owned allocation; no release, database, or geometry suite.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const input = JSON.parse(fs.readFileSync(path.join(dir, 'input.json'), 'utf8'));
if (input.owner !== process.ppid) throw Error('NX79 contention fixture owner mismatch');
const allocation = Buffer.alloc(16 * 1024 * 1024, 0x37);
fs.writeFileSync(path.join(dir, 'ready.json'), JSON.stringify({pid: process.pid, owner: process.ppid, bytes: allocation.length}));
const poll = setInterval(() => {
  if (!fs.existsSync(path.join(dir, 'release'))) return;
  if (allocation[allocation.length - 1] !== 0x37) throw Error('NX79 contention allocation corrupted');
  clearInterval(poll);
  fs.rmSync(path.join(dir, 'input.json'));
  fs.rmSync(path.join(dir, 'ready.json'));
}, 10);
