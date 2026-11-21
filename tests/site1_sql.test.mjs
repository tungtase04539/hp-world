// SITE1: hộp góp ý (tools/site1/idea_box.sql) — kiểm tĩnh + chạy thật trên PGlite (Postgres trong bộ nhớ) nếu có.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const SQL = fs.readFileSync(new URL('../tools/site1/idea_box.sql', import.meta.url), 'utf8');
const code = SQL.replace(/--.*$/gm, '');

test('SITE1 SQL: RLS on, insert-only policy for anon/authenticated, no read/update/delete policy', () => {
  assert.match(code, /alter table public\.idea_box enable row level security/);
  assert.match(code, /create policy idea_box_insert on public\.idea_box\s+for insert to anon, authenticated\s+with check/);
  assert.doesNotMatch(code, /create policy[^;]*for (select|update|delete|all)/i);
  assert.match(code, /revoke select[^;]*from anon, authenticated/);
  assert.doesNotMatch(code, /grant\s+(select|update|delete|all)\b[^;]*to\s+(anon|authenticated)/i);
  assert.match(code, /security definer\s+set search_path = pg_catalog, public/);
  assert.match(code, /cf-connecting-ip/); assert.match(code, /x-forwarded-for/);
  assert.match(code, /errcode = 'PT429'/);
  for (const stmt of ['create table if not exists', 'drop policy if exists', 'create or replace function', 'drop trigger if exists']) assert.ok(code.includes(stmt), stmt);
});

const require = createRequire(new URL('../server/package.json', import.meta.url));
let PGlite = null;
try { ({ PGlite } = await import(pathToFileURL(require.resolve('@electric-sql/pglite')).href)); } catch { /* PGlite not installed here */ }

test('SITE1 SQL runs twice and enforces checks, privileges, hashing and rate limits (PGlite)', { skip: !PGlite && 'PGlite missing', timeout: 180000 }, async () => {
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin;`);
  await db.exec(SQL); await db.exec(SQL); // idempotent
  const asAnon = async (ip, fn) => {
    await db.exec(`set role anon`);
    await db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify(ip ? { 'cf-connecting-ip': ip } : {})]);
    try { return await fn(); } finally { await db.exec(`reset role`); }
  };
  const insert = (body, extra = {}) => db.query(`insert into public.idea_box (category, body, nickname, lang, page, ua_class) values ($1,$2,$3,$4,$5,$6)`,
    [extra.category ?? 'feature', body, extra.nickname ?? null, 'vi', 'gop-y', 'phone']);
  const fails = async (fn, re) => { let err = null; try { await fn(); } catch (e) { err = e; } assert.ok(err, 'expected failure'); if (re) assert.match(String(err.message), re); return err; };

  await asAnon('203.0.113.7', () => insert('Thêm\u0007 xe buýt\r chạy quanh Nhà hát\n lớn nhé', { nickname: ' Ba\u0001n ' }));
  const [row] = (await db.query(`select * from public.idea_box`)).rows;
  assert.equal(row.body, 'Thêm xe buýt chạy quanh Nhà hát\n lớn nhé');
  assert.equal(row.nickname, 'Ban');
  assert.match(row.ip_hash, /^[0-9a-f]{64}$/); assert.ok(!row.ip_hash.includes('203'));

  await asAnon('203.0.113.8', () => fails(() => db.query(`select * from public.idea_box`), /permission denied/));
  await asAnon('203.0.113.8', () => fails(() => db.query(`update public.idea_box set body = 'xxxxxxxxxxxx'`), /permission denied/));
  await asAnon('203.0.113.8', () => fails(() => db.query(`delete from public.idea_box`), /permission denied/));
  await asAnon('203.0.113.8', () => fails(() => db.query(`insert into public.idea_box (category, body, ip_hash) values ('bug','đủ mười ký tự rồi','x')`), /permission denied/));
  await asAnon('203.0.113.8', () => fails(() => insert('ngắn')));
  await asAnon('203.0.113.8', () => fails(() => insert('x'.repeat(2001))));
  await asAnon('203.0.113.8', () => fails(() => insert('loại không hợp lệ nhé', { category: 'spam' })));
  await asAnon('203.0.113.8', () => fails(() => insert('tên quá dài thì sao', { nickname: 'n'.repeat(41) })));
  await asAnon('203.0.113.8', () => fails(() => insert('\u0001\u0002\u0003      \u0004\u0005\u0006')));

  // 5 per IP per hour (x-forwarded-for first hop counts when cf-connecting-ip is absent)
  await db.exec(`set role anon`);
  await db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify({ 'x-forwarded-for': '198.51.100.9, 10.0.0.1' })]);
  for (let i = 0; i < 5; i++) await insert('ý tưởng số ' + i + ' cho phố');
  const limited = await fails(() => insert('ý tưởng thứ sáu cho phố'), /rate_limited/);
  assert.equal(limited.code, 'PT429');
  await db.exec(`reset role`);
  const hashes = (await db.query(`select distinct ip_hash from public.idea_box`)).rows;
  assert.equal(hashes.length, 2);

  // 300 per hour globally
  await db.exec(`alter table public.idea_box disable trigger idea_box_before_insert`);
  const have = Number((await db.query(`select count(*)::int as n from public.idea_box`)).rows[0].n);
  await db.query(`insert into public.idea_box (category, body) select 'other', 'dòng nền số ' || g from generate_series(1, $1::int) g`, [300 - have]);
  await db.exec(`alter table public.idea_box enable trigger idea_box_before_insert`);
  await asAnon('192.0.2.1', () => fails(() => insert('vượt trần toàn cục rồi'), /rate_limited_global/));
  await db.exec(`update public.idea_box set created_at = now() - interval '2 hours'`);
  await asAnon('192.0.2.1', () => insert('một giờ sau lại gửi được'));
  await db.close();
});
