// Per-invocation observation for NX37's owned nested test worker.
import fs from 'node:fs';
import path from 'node:path';
import {observeChildren, readJournal} from './owner.mjs';
const dir = process.env.NX37_CHILD_DIR;
const controller = (process.argv[1] || '').replaceAll('\\', '/').endsWith('/capture-controller.mjs');
export const childOwner = dir && controller ? observeChildren({directory: dir, journal: 'workers.jsonl'}) : null;
if (dir && !controller) {
  const input = JSON.parse(fs.readFileSync(path.join(dir, 'input.json'), 'utf8'));
  if (input.directory !== dir) throw Error('NX37 child fixture ownership mismatch');
  const scratch = fs.mkdtempSync(path.join(dir, 'worker-'));
  const file = path.join(dir, 'workers.jsonl');
  const event = (type, detail = {}) => fs.appendFileSync(file,
    JSON.stringify({type, pid: process.pid, ppid: process.ppid, at: Date.now(), scratch, ...detail}) + '\n');
  fs.writeFileSync(path.join(scratch, 'input.json'), JSON.stringify(input));
  const parentOwns = process.env.NX37_PARENT_OWNER === '1';
  if (parentOwns && !readJournal(file).some(row => row.type === 'start' && row.pid === process.pid)) {
    throw Error('NX37 worker requires its parent start record');
  }
  event(parentOwns ? 'worker-ready' : 'start', {peakRSSKiB: process.resourceUsage().maxRSS});
  const sample = setInterval(() => event('rss', {peakRSSKiB: process.resourceUsage().maxRSS}), 100);
  sample.unref();
  process.once('exit', code => {
    clearInterval(sample);
    fs.rmSync(scratch, {recursive: true, force: true});
    event(parentOwns ? 'self-exit' : 'exit', {code, peakRSSKiB: process.resourceUsage().maxRSS});
  });
  // The parent owns the authoritative exit row, including death by signal.
  if (process.env.NODE_TEST_CONTEXT) process.once('SIGTERM', () => process.exit(143));
}
