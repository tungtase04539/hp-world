#!/usr/bin/env node
// SITE1: đọc các góp ý mới nhất trong public.idea_box (CHỈ ĐỌC).
//   node tools/site1/read_ideas.mjs [N=30] [--json]
// Địa chỉ cơ sở dữ liệu đọc từ tệp riêng của chủ dự án bên trong script và KHÔNG bao giờ được in ra.
// Phiên chạy trong giao dịch READ ONLY, hết giờ câu lệnh 15 s; không cột ip_hash nào được in.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const SECRET_DIR = process.env.HPW_SUPABASE_DIR || 'C:/Users/Admin/.supabase';
const URL_FILE = path.join(SECRET_DIR, 'phocang_db_url.txt');
const CA_FILE = path.join(SECRET_DIR, 'prod-ca-2021.crt');
const args = process.argv.slice(2);
const json = args.includes('--json');
const limit = Math.min(500, Math.max(1, Number(args.find(a => /^\d+$/.test(a)) || 30)));

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', '..', 'server', 'package.json'));
let pg;
try { pg = require('pg'); } catch { console.error('Thiếu gói pg (server/node_modules). Chạy: cd server && npm ci'); process.exit(2); }

function connection() {
  let raw;
  try { raw = fs.readFileSync(URL_FILE, 'utf8').trim(); } catch { console.error('Không đọc được tệp địa chỉ cơ sở dữ liệu (đường dẫn trong HPW_SUPABASE_DIR).'); process.exit(2); }
  const url = new URL(raw);
  for (const key of [...url.searchParams.keys()]) if (key !== 'application_name') url.searchParams.delete(key);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  const ssl = local ? false : { rejectUnauthorized: true, ca: fs.readFileSync(CA_FILE, 'utf8') };
  return { connectionString: url.href, ssl, application_name: 'site1_read_ideas', connectionTimeoutMillis: 15000 };
}

const client = new pg.Client(connection());
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
try {
  await client.connect();
  await client.query('begin transaction read only');
  await client.query("set local statement_timeout = '15s'");
  const { rows } = await client.query(
    `select id, created_at, category, nickname, lang, page, ua_class, body
       from public.idea_box order by created_at desc, id desc limit $1`, [limit]);
  const stats = await client.query(
    `select count(*)::int as total, count(*) filter (where created_at > now() - interval '24 hours')::int as day from public.idea_box`);
  await client.query('rollback');
  if (json) { console.log(JSON.stringify({ stats: stats.rows[0], rows }, null, 2)); }
  else {
    console.log(`Góp ý: ${stats.rows[0].total} tất cả · ${stats.rows[0].day} trong 24 giờ · hiện ${rows.length} mới nhất`);
    console.table(rows.map(r => ({
      id: r.id,
      luc: new Date(r.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }),
      loai: r.category, ten: clip(r.nickname, 20), may: r.ua_class || '', ngu: r.lang || '', noi_dung: clip(r.body, 90),
    })));
  }
} catch (e) {
  // Lỗi của pg có thể chứa máy chủ/người dùng: chỉ in mã và thông điệp đã lọc.
  const msg = String(e?.message || e).replace(/postgres(ql)?:\/\/\S+/gi, '<url>');
  console.error('Lỗi đọc góp ý:', e?.code || '', msg);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
