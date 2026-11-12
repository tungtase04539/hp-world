import {spawn} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {randomFillSync} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [mode, dir, amount = '0'] = process.argv.slice(2);
const self = new URL(import.meta.url);
if (mode === 'allocate') {
  writeFileSync(path.join(dir, 'allocation.pid'), String(process.pid));
  const buffer = Buffer.allocUnsafe(Number(amount) * 1024 * 1024);
  for (let offset = 0; offset < buffer.length; offset += 16 * 1024 * 1024) {
    randomFillSync(buffer.subarray(offset, Math.min(offset + 16 * 1024 * 1024, buffer.length)));
  }
  setTimeout(() => { console.log(buffer[0]); }, 800);
} else if (mode === 'memory') {
  const child = spawn(process.execPath, [fileURLToPath(self), 'allocate', dir, amount], {stdio: 'inherit'});
  child.on('exit', code => { process.exitCode = code ?? 1; });
} else if (mode === 'hold') {
  // Keep both parents alive long enough to observe ancestry before reparenting.
  // An orphan reparented before the first sample is inherently unobservable.
  if (amount === 'ignore') process.on('SIGTERM', () => {});
  setInterval(() => {}, 1000);
} else if (mode === 'leak' || mode === 'normal-leak') {
  const children = [false, true].map(detached => spawn(process.execPath,
    [fileURLToPath(self), 'hold', dir, 'ignore'], {detached, stdio: 'ignore'}));
  writeFileSync(path.join(dir, 'children.json'), JSON.stringify(children.map(child => child.pid)));
  // Leave ancestry observable through the bounded census and command query.
  // This case must not create the explicitly excluded, unobserved orphan race.
  if (mode === 'normal-leak') setTimeout(() => process.exit(0), 12000);
  else setInterval(() => {}, 1000);
} else {
  throw new Error('unknown fixture mode');
}
