// Per-invocation observation for NX37's owned nested test worker.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.env.NX37_CHILD_DIR;
if (dir) {
  const input = JSON.parse(fs.readFileSync(path.join(dir, 'input.json'), 'utf8'));
  if (input.directory !== dir) throw Error('NX37 child fixture ownership mismatch');
  const scratch = fs.mkdtempSync(path.join(dir, 'worker-'));
  const event = (type, detail = {}) => fs.appendFileSync(path.join(dir, 'workers.jsonl'),
    JSON.stringify({type, pid: process.pid, ppid: process.ppid, at: Date.now(), scratch, ...detail}) + '\n');
  fs.writeFileSync(path.join(scratch, 'input.json'), JSON.stringify(input));
  event('start');
  process.once('exit', code => {
    fs.rmSync(scratch, {recursive: true, force: true});
    event('exit', {code});
  });
  // A plain test worker has no controller's signal handler. Let its owner
  // finish the journal and remove the scratch before the runner reaps it.
  if (process.env.NODE_TEST_CONTEXT) process.once('SIGTERM', () => process.exit(143));
}
