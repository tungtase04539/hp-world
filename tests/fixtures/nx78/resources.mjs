// A descriptor lease competes in the consumer's actual descriptor table.
// It never changes the repository, its data, or the filesystem API.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';

export const prlimitAvailable = fs.existsSync('/usr/bin/prlimit');
export const seed = 780104;
export const softLimit = 96;
export const schedule = 'warm shipped read -> acquire descriptors -> read -> close all -> validate again';
export const events = [];
let active = 0;

function prlimit(args) {
  return new Promise((resolve, reject) => {
    const child = execFile('/usr/bin/prlimit', args, {encoding:'utf8'}, (error, stdout) => {
      clearTimeout(term); clearTimeout(kill);
      if (error) reject(error); else resolve(stdout);
    });
    const term = setTimeout(() => child.kill('SIGTERM'), 5000);
    const kill = setTimeout(() => child.kill('SIGKILL'), 8000);
  });
}

export async function withDescriptorLimit(fn) {
  const previous = (await prlimit(['--pid',String(process.pid),'--nofile','--noheadings','--raw','--output','SOFT,HARD'])).trim().split(/\s+/);
  await prlimit(['--pid',String(process.pid),`--nofile=${softLimit}:${previous[1]}`]);
  try { return await fn(); }
  finally { await prlimit(['--pid',String(process.pid),`--nofile=${previous[0]}:${previous[1]}`]); }
}

export function descriptorLease({initFaultAfter = null, cleanupFault = false, role = 'regression'} = {}) {
  if (active) throw new Error('NX78 overlapping descriptor owners');
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'nx78-fd-'));
  const file = path.join(root,'lease.txt');
  const state = {root, pid:process.pid, seed, schedule, role, acquired:0, closed:0,
    startedNs:process.hrtime.bigint().toString(),
    ready:false, activeOwners:0, initializationError:null, cleanupErrors:[], removed:false};
  events.push(state);
  const owned = [];
  let ended = false;
  active++; state.activeOwners = active;
  const release = () => {
    if (ended) throw new Error('NX78 descriptor lease closed twice');
    ended = true;
    for (const fd of owned) {
      try {
        fs.closeSync(fd); state.closed++;
        // The fault follows a real close; remaining owners must still close.
        if (cleanupFault && state.closed === 1) throw new Error('NX78 injected cleanup fault');
      } catch (error) { state.cleanupErrors.push(error.message); }
    }
    active--; state.activeOwners = active;
    if (state.closed === state.acquired) {
      fs.rmSync(root,{recursive:true}); state.removed = !fs.existsSync(root);
    }
    state.closedNs = process.hrtime.bigint().toString();
    if (state.cleanupErrors.length) throw new AggregateError(state.cleanupErrors.map(s=>new Error(s)), 'NX78 descriptor cleanup failed');
  };
  try {
    fs.writeFileSync(file,'Self-made NX78 descriptor fixture.\n');
    // The process has a measured soft limit of 96, never a large allocation.
    for (let n=0;n<192;n++) {
      try { owned.push(fs.openSync(file,'r')); state.acquired++; }
      catch (error) {
        if (error.code !== 'EMFILE') throw error;
        state.ready = true; state.boundary = 'kernel EMFILE after bounded descriptor acquisition';
        state.readyNs = process.hrtime.bigint().toString();
        break;
      }
      if (state.acquired === initFaultAfter) throw new Error('NX78 injected initialization fault');
    }
    if (!state.ready) throw new Error('NX78 descriptor limit was not reached');
    return {state, release};
  } catch (error) {
    state.initializationError = error.message;
    try { release(); }
    catch (cleanup) { throw new AggregateError([error,cleanup], 'NX78 initialization and cleanup failed'); }
    throw error;
  }
}

// Used only by repeat's contended preload, once per complete consumer entry.
let contended = false;
export function contendedRead(read) {
  if (contended) return read();
  contended = true;
  read(); // Establish the immutable-production-read readiness boundary.
  const lease = descriptorLease({role:'competitor'});
  try { return read(); }
  finally { lease.release(); }
}

export function saveEvents(file) {
  fs.writeFileSync(file,JSON.stringify({seed,schedule,softLimit,active,events},null,2)+'\n');
}
