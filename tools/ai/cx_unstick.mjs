#!/usr/bin/env node
// cx_unstick.mjs — gỡ nhãn "unavailable" KẸT của tài khoản Codex trong 9Router cục bộ (04/11/2026).
// Bối cảnh: chạm trần 5h (429 "The usage limit has been reached") ⇒ 9Router đặt testStatus 'unavailable' + modelLock_<model>; khoá hết hạn
// nhưng testStatus KHÔNG tự xoá, và bộ chọn phiên sticky (src/sse/handlers/chat.js) bỏ qua tài khoản 'unavailable' ⇒ tài khoản đã reset vẫn ngồi không
// (04/11: 4 tài khoản mới, 400 % hạn mức 5h bỏ phí cả buổi sáng). Việc này làm đúng điều nút "clear cooldown" của dashboard làm
// (POST /api/models/availability), nhưng chỉ cho tài khoản ĐÃ hết khoá và còn hạn mức, ghi thẳng vào DB của 9Router (WAL, busy_timeout).
// KHÔNG đụng tài khoản lỗi khác 429 (vd 401 token bị thu hồi), KHÔNG đọc/in token/email.
//   node tools/ai/cx_unstick.mjs [--dry-run] [--loop <phút>]
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const DIR = 'C:/Users/Admin/AppData/Roaming/9router/db';
const DRY = process.argv.includes('--dry-run');
const li = process.argv.indexOf('--loop'), LOOP = li > 0 ? Number(process.argv[li + 1]) : 0;
const hm = () => new Date().toTimeString().slice(0, 5);

async function quota() {
  const r = await fetch('http://localhost:20127/api/hp/quota?force=1', { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('quota HTTP ' + r.status);
  return new Map(((await r.json()).accounts || []).map((a) => [a.id, a]));
}

let backedUp = false;
async function once() {
  const q = await quota(), now = Date.now();
  const db = new DatabaseSync(`${DIR}/data.sqlite`);
  db.exec('PRAGMA busy_timeout = 5000');
  const freed = [];
  try {
    for (const row of db.prepare("SELECT id, data FROM providerConnections WHERE provider = 'codex'").all()) {
      let d; try { d = JSON.parse(row.data || '{}'); } catch { continue; }
      if (d.testStatus !== 'unavailable') continue;
      if (!(Number(d.errorCode) === 429 || /usage limit/i.test(String(d.lastError || '')))) continue;
      const locks = Object.keys(d).filter((k) => k.startsWith('modelLock_') && d[k]);
      if (locks.some((k) => Date.parse(d[k]) > now)) continue;
      const a = q.get(row.id);
      if (!a || !a.session || a.limitReached || Number(a.session.used) >= 95 || (a.weekly && Number(a.weekly.used) >= 98)) continue;
      freed.push(`${String(row.id).slice(0, 8)} (5h ${a.session.used}%)`);
      if (DRY) continue;
      if (!backedUp) { fs.mkdirSync(`${DIR}/backups`, { recursive: true }); db.exec(`VACUUM INTO '${DIR}/backups/pre-unstick-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite'`); backedUp = true; }
      for (const k of locks) d[k] = null;
      Object.assign(d, { testStatus: 'active', lastError: null, lastErrorAt: null, errorCode: null, rateLimitedUntil: null, backoffLevel: 0 });
      db.prepare("UPDATE providerConnections SET data = ?, updatedAt = ? WHERE id = ? AND provider = 'codex'").run(JSON.stringify(d), new Date().toISOString(), row.id);
    }
  } finally { db.close(); }
  if (freed.length) console.log(`${hm()} ${DRY ? 'sẽ gỡ' : 'đã gỡ'} nhãn kẹt: ${freed.join(', ')}`);
  return freed.length;
}

if (LOOP > 0) for (;;) { try { await once(); } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); } await new Promise((r) => setTimeout(r, LOOP * 60e3)); }
else { const n = await once(); if (!n) console.log('không có tài khoản kẹt cần gỡ'); }
