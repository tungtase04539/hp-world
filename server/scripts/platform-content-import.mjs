/**
 * Nhập gói nội dung VI/EN vào nền tảng qua putContent thật, không tự chạy migration.
 * Mặc định chỉ đọc và in kế hoạch; chỉ --apply mới ghi. Cấu hình DB lấy từ môi trường.
 * Thông báo luôn để tắt để tránh phát vào chat toàn máy chủ; nếu chủ dự án đã bật
 * một thông báo thì bỏ qua cả hàng đó, giữ nguyên nội dung của chủ dự án.
 * Ghi các hàng insert/update theo thứ tự NGƯỢC gói: content(kind) lấy mới nhất
 * trước, nên lần nhập mới hiển thị từng mục theo đúng thứ tự trong gói.
 * Không bọc cả lô trong một transaction: now() sẽ bằng nhau và làm mất thứ tự.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const KINDS = new Set(['announcement', 'whats_new', 'faq', 'known_issue']);
const ENTRY_KEYS = ['active', 'en', 'id', 'kind', 'vi'];
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keysAre = (value, keys) => object(value) && Object.keys(value).sort().join(',') === keys.join(',');
class PackError extends Error {}
const invalid = message => { throw new PackError(message); };

export function validatePack(pack) {
  if (!keysAre(pack, ['entries', 'version']) || pack.version !== 1 || !Array.isArray(pack.entries) || !pack.entries.length) {
    invalid('Gói cần version 1 và entries là mảng không rỗng, không có trường thừa.');
  }
  const seen = new Set();
  for (const [index, entry] of pack.entries.entries()) {
    const at = `Mục ${index + 1}`;
    if (!keysAre(entry, ENTRY_KEYS)) invalid(`${at}: cần đúng kind, id, vi, en, active.`);
    if (!KINDS.has(entry.kind)) invalid(`${at}: kind không hợp lệ.`);
    if (typeof entry.id !== 'string' || !/^[a-z][a-z0-9_.-]{0,63}$/.test(entry.id)) invalid(`${at}: id không hợp lệ.`);
    const key = `${entry.kind}/${entry.id}`;
    if (seen.has(key)) invalid(`${at}: trùng cặp kind, id.`);
    seen.add(key);
    if (typeof entry.active !== 'boolean') invalid(`${at}: active phải là boolean.`);
    if (entry.kind === 'announcement' && entry.active !== false) invalid(`${at}: announcement phải tắt.`);
    for (const locale of ['vi', 'en']) {
      const text = entry[locale];
      if (typeof text !== 'string' || text !== text.trim() || text.length < 20 || text.length > 4000 || /[\u0000-\u001f\u007f\u2028\u2029]/u.test(text)) {
        invalid(`${at}: ${locale} phải là một đoạn chữ đã cắt khoảng trắng đầu cuối, dài 20–4000 ký tự.`);
      }
    }
  }
}

export async function planImport(db, pack) {
  validatePack(pack);
  // Copy before awaiting DB work so a caller cannot change a validated input in flight.
  const entries = pack.entries.map(entry => ({ ...entry }));
  const { rows } = await db.query('SELECT kind,id,vi,en,active FROM game.platform_content');
  const existing = new Map(rows.map(row => [`${row.kind}/${row.id}`, row]));
  return entries.map(entry => {
    const old = existing.get(`${entry.kind}/${entry.id}`);
    const action = entry.kind === 'announcement' && old?.active === true ? 'skip_owner_active'
      : !old ? 'insert'
        : ['vi', 'en', 'active'].some(key => old[key] !== entry[key]) ? 'update' : 'same';
    return { kind: entry.kind, id: entry.id, action };
  });
}

export async function importPack({ db, putContent, pack, apply = false }) {
  validatePack(pack);
  if (typeof apply !== 'boolean') invalid('apply phải là boolean.');
  const snapshot = { version: 1, entries: pack.entries.map(entry => ({ ...entry })) };
  const planned = await planImport(db, snapshot);
  let written = 0;
  if (!apply) return { planned, written };
  if (typeof putContent !== 'function') throw new TypeError('Cần putContent để ghi.');
  for (let index = planned.length - 1; index >= 0; index--) {
    const item = planned[index], entry = snapshot.entries[index];
    if (!['insert', 'update'].includes(item.action)) continue;
    if (entry.kind === 'announcement') {
      // Recheck an owner activation that happened after the initial plan.
      const current = await db.one('SELECT active FROM game.platform_content WHERE kind=$1 AND id=$2', [entry.kind, entry.id]);
      if (current?.active === true) { item.action = 'skip_owner_active'; continue; }
    }
    // Keep this guard adjacent to EVERY write, even after validation and planning.
    assert.ok(entry.kind !== 'announcement' || entry.active === false, 'announcement phải tắt');
    await putContent(entry.kind, entry.id, { vi: entry.vi, en: entry.en, active: entry.active });
    written++;
    // updated_at xếp thứ tự hiển thị: chờ đồng hồ DB nhích để các dòng không trùng mốc thời gian.
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  return { planned, written };
}

async function main() {
  let pack, apply;
  try {
    const { values } = parseArgs({ options: { file: { type: 'string' }, apply: { type: 'boolean', default: false } }, strict: true, allowPositionals: false });
    const file = values.file ?? fileURLToPath(new URL('../../content/platform/demo_day.json', import.meta.url));
    pack = JSON.parse(await readFile(file, 'utf8'));
    validatePack(pack); // Validate before importing config, opening DB or registering anything.
    apply = values.apply;
  } catch (error) {
    console.error(error instanceof PackError ? error.message : 'Không đọc được gói JSON hoặc tham số không hợp lệ.');
    process.exitCode = 1;
    return;
  }
  let db;
  try {
    if (!process.env.DB_URL && !process.env.DB_URL_FILE && !process.env.PGLITE_DIR) {
      console.error('Cần cấu hình DB_URL, DB_URL_FILE hoặc PGLITE_DIR qua môi trường.');
      process.exitCode = 1;
      return;
    }
    const { loadConfig } = await import('../src/config.js');
    const { createDb } = await import('../src/db/db.js');
    const config = loadConfig({ envFile: null });
    db = await createDb({ ...config.db, backgroundOnly: true });
    let putContent;
    if (apply) {
      const { register } = await import('../src/api/platform.js');
      const services = new Map();
      const app = {
        db, http: { get() {}, post() {} }, has: () => false,
        get: key => services.get(key), provide: (key, value) => services.set(key, value),
      };
      await register(app);
      putContent = app.get('platform').putContent;
    }
    const result = await importPack({ db, putContent, pack, apply });
    const counts = { insert: 0, update: 0, same: 0, skip_owner_active: 0 };
    for (const item of result.planned) counts[item.action]++;
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', ...result, counts }, null, 2));
  } catch {
    // DB/config errors may contain connection strings or credentials. Never print them.
    console.error('Không hoàn tất nhập nội dung. Kiểm tra cấu hình DB và migration; có thể chạy lại để tiếp tục.');
    process.exitCode = 1;
  } finally {
    try { await db?.close(); } catch { console.error('Không đóng được kết nối DB.'); process.exitCode = 1; }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
