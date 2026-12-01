// Observation only: calls the original filesystem functions with unchanged arguments.
import fs from 'node:fs';
import path from 'node:path';
const output = process.env.NX86_OBSERVATIONS;
if (output) {
  const keys = ['HPW_WORK', 'HPW_REPO', 'HPW_MAC_LOCK_ROOT', 'HPW_MAC_GPU_SLOTS', 'HPW_MAC_GPU_LEASE'];
  const snapshot = () => Object.fromEntries(keys.map(k => [k, Object.hasOwn(process.env, k) ? process.env[k] : null]));
  const initial = snapshot(), roots = [], events = [];
  const write = fs.writeFileSync, temp = fs.mkdtempSync;
  fs.mkdtempSync = function(prefix, ...args) {
    const result = temp.call(this, prefix, ...args);
    if (/^(?:\.test-tmp-|hpw-mackit-test-)/.test(path.basename(String(prefix)))) roots.push(result);
    return result;
  };
  fs.writeFileSync = function(file, bytes, ...args) {
    const result = write.call(this, file, bytes, ...args);
    if (typeof file === 'string' && path.basename(file) === 'owner.json' &&
        (file.startsWith(process.env.NX86_SCRATCH + path.sep) || roots.some(r => file.startsWith(r + path.sep)))) {
      const owner = JSON.parse(String(bytes));
      const pool = path.dirname(path.dirname(file));
      const neighbors = fs.readdirSync(pool).filter(n => /^apple-gpu\.lock(?:-[23])?$/.test(n)).map(n => {
        const dir = path.join(pool, n), ownerFile = path.join(dir, 'owner.json');
        return {slot:n, inode:fs.statSync(dir).ino, mtimeMs:fs.statSync(dir).mtimeMs,
          owner:fs.existsSync(ownerFile) ? JSON.parse(fs.readFileSync(ownerFile, 'utf8')) : null};
      });
      events.push({file, slot:path.basename(path.dirname(file)), owner, neighbors, atMs:performance.now()});
    }
    return result;
  };
  process.once('exit', () => {
    const final = snapshot();
    const record = {pid:process.pid, context:process.env.NODE_TEST_CONTEXT || null, initial, final,
      restored:JSON.stringify(initial) === JSON.stringify(final), roots,
      remainingRoots:roots.filter(r => fs.existsSync(r)), events,
      remainingReleaseHandles:process.listeners('exit').filter(f => f.name === 'release').length};
    write(path.join(output, `${process.pid}.json`), JSON.stringify(record, null, 2) + '\n');
  });
}
