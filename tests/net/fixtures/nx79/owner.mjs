// Parent-side evidence: a worker cannot reliably journal its own signal death.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ChildProcess} from 'node:child_process';

export const readJournal = file => {
  try { return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
};
export const alive = pid => {
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; throw error; }
};
export function roleFor(args) {
  const has = suffix => args.some(arg => String(arg).replaceAll('\\', '/').endsWith(suffix));
  return has('/capture-controller.mjs') ? 'capture-runner' : has('tests/net/nx37_road_scope.test.mjs') ? 'original-worker' :
    has('tests/net/traffic_cd12c_mapdata_scope.test.mjs') ? 'capture-worker' : has('/leak.mjs') ? 'leak-worker' : 'other';
}
const observers = new Set();
const spawn = ChildProcess.prototype.spawn;
ChildProcess.prototype.spawn = function(options) {
  const result = spawn.call(this, options);
  if (this.pid) for (const observe of observers) observe(this, options.args || []);
  return result;
};

export function observeChildren({directory, journal, roles = false}) {
  const file = path.join(directory, journal), children = new Map();
  const append = row => fs.appendFileSync(file, JSON.stringify({at: Date.now(), ...row}) + '\n');
  const observe = (child, args) => {
    const pid = child.pid;
    if (children.has(pid)) return;
    const identity = {pid, ppid: process.pid, ...(roles ? {role: roleFor(args)} : {})};
    if (!readJournal(file).some(row => row.type === 'start' && row.pid === pid)) {
      append({type: 'start', ...identity, source: 'parent', argv: args});
    }
    let resolve;
    const record = {pid, exited: false, exit: new Promise(done => { resolve = done; })};
    children.set(pid, record);
    child.once('exit', (code, signal) => {
      const rows = readJournal(file).filter(row => row.pid === pid);
      // Only scratch created under this invocation can be removed, and only
      // after the OS has delivered this child's exit to its actual parent.
      for (const scratch of new Set(rows.map(row => row.scratch).filter(Boolean))) {
        assert.equal(path.dirname(scratch), directory, 'owned worker scratch stays inside its invocation');
        assert.match(path.basename(scratch), /^(?:input-|worker-|nx37-scratch-)/);
        fs.rmSync(scratch, {recursive: true, force: true});
        append({type: 'scratch-removed', ...identity, scratch, source: 'parent'});
      }
      const peakRSSKiB = Math.max(0, ...rows.map(row => row.peakRSSKiB || 0)) || null;
      append({type: 'exit', ...identity, code, signal, source: 'parent', ownerPid: process.pid, peakRSSKiB});
      record.exited = true;
      resolve();
    });
  };
  observers.add(observe);
  return {
    async settle() {
      let timer;
      try {
        await Promise.race([
          (async () => {
            // A child may spawn another owned child while cancellation drains.
            do { await Promise.all([...children.values()].map(row => row.exit)); }
            while ([...children.values()].some(row => !row.exited));
          })(),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('owned workers still awaiting exit: ' +
            JSON.stringify([...children.values()].filter(row => !row.exited).map(row => ({pid: row.pid, alive: alive(row.pid)}))))), 3000); }),
        ]);
        const rows = readJournal(file);
        for (const start of rows.filter(row => row.type === 'start')) {
          assert.ok(rows.some(row => row.type === 'exit' && row.pid === start.pid && row.source === 'parent'),
            `owned worker ${start.pid} has no parent exit`);
          assert.equal(alive(start.pid), false, `owned worker ${start.pid} is still alive`);
        }
      } finally { clearTimeout(timer); }
    },
    close() { observers.delete(observe); },
  };
}
