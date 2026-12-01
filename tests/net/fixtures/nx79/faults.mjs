// Faults affect worker telemetry/lifetime, never capture geometry or assertions.
import fs from 'node:fs';
import path from 'node:path';
export function injectWorkerFault({session, role}) {
  if (process.env.NX79_SCHEDULE !== 'abort') return;
  const file = path.join(session, 'events.jsonl');
  const append = fs.appendFileSync;
  const event = (type, detail) => append(file, JSON.stringify({type, pid: process.pid, role, at: Date.now(), ...detail}) + '\n');
  if (process.env.NX79_FAULT === 'delay-self-exit' && role === 'capture-worker') {
    fs.appendFileSync = function(target, data, ...options) {
      if (String(target) === file) {
        const row = JSON.parse(String(data));
        if (row.pid === process.pid && ['exit', 'self-exit'].includes(row.type)) {
          event('self-exit-delayed', {delayMs: 200});
          // The worker exits with a pending telemetry write; only its parent
          // can establish the lifetime independently of that deferred write.
          setTimeout(() => append(target, data, ...options), 200);
          return;
        }
      }
      return append.call(this, target, data, ...options);
    };
  }
  if (process.env.NX79_FAULT === 'sigkill' && role === 'original-worker') {
    // Registered before the worker's own exit writer. The nested capture has
    // drained when its owner begins exit during the real cancellation.
    process.once('exit', () => {
      event('kill-injected', {signal: 'SIGKILL'});
      process.kill(process.pid, 'SIGKILL');
    });
  }
}
