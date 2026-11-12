import { EventEmitter } from 'node:events';
import { setImmediate as immediate, setTimeout as timeout, clearTimeout as cancelTimeout } from 'node:timers';

export const turn = () => new Promise(resolve => immediate(resolve));
export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

// The fallback loader substitutes only the Worker import on unchanged production.
let loaderCtor;
export function useLoaderWorker(ctor) { loaderCtor = ctor; }
export class WorkerForLoader {
  constructor(...args) { return new loaderCtor(...args); }
}

export function trackTimers() {
  const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
  const active = new Map();
  globalThis.setTimeout = (fn, ms, ...args) => {
    let timer;
    const fire = () => { active.delete(timer); fn(...args); };
    timer = originalSet(fire, ms);
    active.set(timer, { ms, fire });
    return timer;
  };
  globalThis.clearTimeout = timer => { active.delete(timer); return originalClear(timer); };
  return {
    active,
    fire(ms) {
      const entry = [...active].find(([, value]) => value.ms === ms);
      if (!entry) return false;
      originalClear(entry[0]);
      entry[1].fire();
      return true;
    },
    restore() {
      for (const timer of active.keys()) originalClear(timer);
      active.clear();
      globalThis.setTimeout = originalSet;
      globalThis.clearTimeout = originalClear;
    },
  };
}

export function fakeWorkers(config = {}) {
  const workers = [], descriptors = new Set(), added = [], removed = [], operations = [], errors = [];
  const observedLinks = new Set();
  let disposing = false, closed = 0;
  class FakeWorker extends EventEmitter {
    constructor(url, options) {
      super();
      this.url = url; this.workerData = options.workerData;
      this.plan = { ...(config.plans?.[workers.length] || {}) };
      if (this.plan.constructError) throw this.plan.constructError;
      this.descriptor = { fake: workers.length + 1 };
      this.exit = deferred();
      this.exited = false; this.terminateCalls = 0; this.terminateDone = false; this.posts = [];
      this.threadId = workers.length + 1;
      workers.push(this);
      operations.push(['construct', this.descriptor.fake]);
      queueMicrotask(() => {
        if (disposing) return this.finishExit(0);
        if (this.plan.start === 'manual') return;
        if (this.plan.start === 'exit') return this.finishExit(23);
        if (this.plan.start === 'error') {
          this.emit('error', this.plan.error);
          this.finishExit(24);
          return;
        }
        this.ready();
      });
    }
    ready() { this.emit('message', { t: 'ready', descriptor: this.descriptor }); }
    message(value) { this.emit('message', value); }
    finishExit(code) {
      if (this.exited) return;
      this.exited = true; this.threadId = -1;
      operations.push(['exit', this.descriptor.fake]);
      this.emit('exit', code);
      this.exit.resolve(code);
    }
    postMessage(value) {
      this.posts.push(value);
      if (value.t === 'stop' && (!this.plan.ignoreStop || disposing)) immediate(() => {
        if (this.plan.stopFatal) this.message({ t: 'fatal', msg: this.plan.stopFatal });
        this.finishExit(this.plan.stopFatal ? 1 : 0);
      });
      if (value.t === 'crash') immediate(() => this.finishExit(25));
    }
    terminate() {
      this.terminateCalls++;
      operations.push(['terminate', this.descriptor.fake]);
      if (!this.termination) {
        this.termination = new Promise(resolve => immediate(() => {
          this.finishExit(1);
          immediate(() => { this.terminateDone = true; resolve(1); });
        }));
      }
      return this.termination;
    }
  }
  const acceptor = {
    addChildAppDescriptor(descriptor) {
      operations.push(['add', descriptor.fake]);
      if (config.addErrorAt === descriptor.fake) throw config.addError;
      if (config.duringAdd) config.duringAdd(workers[descriptor.fake - 1]);
      descriptors.add(descriptor); added.push(descriptor.fake);
    },
    removeChildAppDescriptor(descriptor) {
      operations.push(['remove', descriptor.fake]);
      removed.push(descriptor.fake);
      if (!descriptors.delete(descriptor)) throw new Error('descriptor removed twice or never admitted');
      if (config.removeError) throw config.removeError;
    },
    close() { closed++; operations.push(['acceptor.close']); if (config.closeError) throw config.closeError; },
  };
  return {
    WorkerCtor: FakeWorker, uWS: { App: () => acceptor }, workers, descriptors, added, removed, operations, errors, observedLinks,
    log: { error: (message, fields) => errors.push({ message, ...fields }) },
    get closed() { return closed; },
    snapshot(timers) {
      return { workers: workers.length, live: workers.filter(w => !w.exited).length,
        descriptors: descriptors.size, timers: timers.active.size,
        http: [...observedLinks].reduce((sum, link) => sum + link.httpById.size, 0) };
    },
    async dispose(transport) {
      disposing = true;
      for (const worker of workers) worker.plan.ignoreStop = false;
      try { if (transport) await transport.close(); }
      finally {
        // Reap even the original implementation's unowned startup/respawn leaks.
        for (let round = 0; round < 12; round++) {
          for (const worker of workers) if (!worker.exited) worker.finishExit(0);
          await turn();
          if (workers.every(w => w.exited)) break;
        }
        await Promise.all(workers.map(w => w.exit.promise));
        await Promise.all(workers.map(w => w.termination));
      }
    },
  };
}

export async function until(predicate, message) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await new Promise(resolve => timeout(resolve, 2));
  }
  throw new Error(message);
}

export async function ownedChild(spawn, command, args, ms) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '', expired = false;
  child.stdout.on('data', data => { stdout += data; });
  child.stderr.on('data', data => { stderr += data; });
  const done = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  const timer = timeout(() => { expired = true; child.kill('SIGKILL'); }, ms);
  try { return { ...await done, stdout, stderr, expired }; }
  finally {
    cancelTimeout(timer);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await done.catch(() => {});
  }
}
