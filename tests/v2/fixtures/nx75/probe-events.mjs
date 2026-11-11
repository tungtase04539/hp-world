import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
const control = process.env.NX75_CONTROL_DIR;
let serial = 0, interrupted = false;
export function event(kind, extra = {}) {
  if (!control) return;
  const row = JSON.stringify({kind, at: Date.now(), pid: process.pid,
    label: process.env.NX75_LABEL, tmp: os.tmpdir(), ...extra}) + '\n';
  fs.appendFileSync(path.join(control, 'events.ndjson'), row);
  const batchControl = process.env.NX75_BATCH_CONTROL;
  if (batchControl && batchControl !== control) fs.appendFileSync(path.join(batchControl, 'events.ndjson'), row);
}
if (control) process.on('SIGTERM', () => {interrupted = true; event('term');});
export async function observeDb(create) {
  const boot = `${process.pid}-${++serial}`;
  event('db-enter', {boot});
  const db = await create();
  event('db-ready', {boot});
  const close = db.close.bind(db);
  db.close = async () => {
    event('db-close-start', {boot});
    await close();
    event('db-closed', {boot});
  };
  // Only the first boot of the first owned target is held.
  if (process.env.NX75_LABEL === 'first' && serial === 1) {
    event('startup-held', {boot});
    const end = Date.now() + 40000;
    try {
      while (!interrupted && !fs.existsSync(path.join(control, 'release')) && Date.now() < end) await delay(10);
      if (Date.now() >= end) throw new Error('NX75 controller failed to release startup');
      event('startup-released', {boot});
      if (interrupted) throw new DOMException('NX75 controlled startup cancellation', 'AbortError');
    } catch (error) {
      await db.close();
      throw error;
    }
  }
  return db;
}
