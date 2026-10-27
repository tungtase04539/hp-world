// Independent, synchronous append + fsync: usable when the game and DB are down.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ALERT_CATALOG } from './alert-catalog.js';
const MAX_BYTES = 1024 * 1024;
export function opsEvent(kind, { at = Date.now(), from, to, id = crypto.randomUUID() } = {}) {
  if (!Object.hasOwn(ALERT_CATALOG, kind)) kind = 'ops';
  const iso = value => Number.isFinite(new Date(value).getTime()) ? new Date(value).toISOString() : null;
  return { id, kind, at: iso(at), from: from == null ? null : iso(from), to: to == null ? null : iso(to) };
}
export function appendOpsEvent(file, event) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.statSync(file).size >= MAX_BYTES) {
    fs.rmSync(file + '.2', { force: true });
    if (fs.existsSync(file + '.1')) fs.renameSync(file + '.1', file + '.2');
    fs.renameSync(file, file + '.1');
  }
  const fd = fs.openSync(file, 'a', 0o600);
  // Start a fresh line even after power loss left an incomplete trailing record.
  try { fs.writeFileSync(fd, '\n' + JSON.stringify(event) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
export function readOpsEvents(file) {
  const out = [];
  for (const name of [file + '.2', file + '.1', file]) {
    let data;
    try { if (fs.statSync(name).size > MAX_BYTES + 4096) throw new Error('Oversized ops journal'); data = fs.readFileSync(name, 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') continue; throw e; }
    for (const line of data.split(/\r?\n/)) {
      if (!line) continue;
      try {
        const row = JSON.parse(line);
        if (!/^[a-f0-9-]{36}$/i.test(row.id) || !row.at || !Number.isFinite(Date.parse(row.at))) continue;
        out.push(opsEvent(row.kind, row));
      } catch { /* A truncated trailing append cannot hide earlier complete records. */ }
    }
  }
  return out;
}
