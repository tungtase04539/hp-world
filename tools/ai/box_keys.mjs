// box_keys.mjs — KHO NHIỀU KHOÁ relay cho làn hộp (box_codex.mjs, KNOWLEDGE §8d "Kho khoá").
// Chủ dự án mua nhiều khoá $100: mỗi khoá MỘT tệp trong C:/Users/Admin/.apinew/keys/ (+ tệp cũ C:/Users/Admin/.apinew/key).
// Khoá chỉ được nhận diện bằng id = 8 hex đầu của sha256(khoá). KHÔNG BAO GIỜ in/ghi nhật ký/đưa lên argv văn bản khoá; khoá chỉ đi
// tới relay (GET /v1/usage, Bearer) và vào hộp (env lúc khởi động, hoặc stdin của `docker exec` khi đổi khoá giữa lượt).
//
// Chọn khoá: khoá sống có (remaining − reserved) lớn nhất; reserved = Σ --est-usd của các hộp ĐANG giữ khoá đó
// (keys-inuse/<id>.<pid>.json, bỏ mục có pid đã chết; chọn + ghi giữ chỗ trong khoá loại trừ keys-inuse/.lock). Đổi khoá nóng:
// createKeyWatcher (phía máy chủ, tin cậy) hỏi /usage của khoá đang dùng mỗi pollMs và đọc số dòng "api failure class=…" trong
// /out/box.log của hộp (KHÔNG tin cậy — chỉ là lý do để hỏi /usage); /usage xác nhận khoá chết / dưới swapUsd ⇒ chọn khoá kế tiếp theo
// cùng luật (trừ khoá đã cạn), đẩy vào /run/boxkey/key của hộp qua stdin. Không xác nhận được ⇒ tối đa MỘT lần đổi mỗi lượt.
import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { spawn } from 'child_process';

const HP_APINEW = process.env.HP_APINEW || 'C:/Users/Admin/.apinew', HP_WORK = process.env.HP_WORK || 'C:/Users/Admin/hp-world-work'; // 04/11 trại hộp VPS
export const KEYS_DIR = `${HP_APINEW}/keys`;
export const LEGACY_KEY_FILE = `${HP_APINEW}/key`;
export const INUSE_DIR = `${HP_WORK}/box/keys-inuse`;
export const MAX_KEY_FILE = 4096;

export const keyId = (k) => crypto.createHash('sha256').update(String(k)).digest('hex').slice(0, 8);
// Danh sách khoá (chuỗi) để quét rò rỉ: nhận chuỗi, mảng chuỗi, hoặc mảng {key}.
export const keyTexts = (k) => (Array.isArray(k) ? k : [k]).map((x) => (x && typeof x === 'object' ? x.key : x)).filter((x) => typeof x === 'string' && x.length >= 8);
// Che mọi khoá trong một chuỗi (dùng cho thông báo lỗi có thể lẫn khoá).
export const redactKeys = (s, keys) => keyTexts(keys).reduce((t, k) => t.split(k).join(`[KEY ${keyId(k)}]`), String(s));

function readKeyFile(f) {
  let st; try { st = fs.lstatSync(f); } catch { return { skip: 'không có' }; }
  if (st.isSymbolicLink()) return { skip: 'symlink' };
  if (!st.isFile()) return { skip: 'không phải tệp thường' };
  if (st.size > MAX_KEY_FILE) return { skip: `> ${MAX_KEY_FILE} byte` };
  const k = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').trim();
  if (!k) return { skip: 'rỗng' };
  if (/\s/.test(k)) return { skip: 'có khoảng trắng/xuống dòng giữa khoá (mỗi tệp MỘT khoá)' };
  return { key: k };
}
// Kho = mọi tệp thường trong keys/ (bỏ rỗng, > 4 KB, thư mục con, symlink) + tệp cũ; khử trùng theo id (tệp cũ đứng đầu).
export function loadPool({ dir = KEYS_DIR, legacy = LEGACY_KEY_FILE } = {}) {
  const pool = [], skipped = [], seen = new Set();
  const take = (f, label) => {
    const r = readKeyFile(f);
    if (r.skip) { if (r.skip !== 'không có') skipped.push({ file: label, why: r.skip }); return; }
    const id = keyId(r.key);
    if (seen.has(id)) { skipped.push({ file: label, why: `trùng khoá ${id}` }); return; }
    seen.add(id); pool.push({ id, key: r.key, src: label });
  };
  if (legacy) take(legacy, path.basename(legacy));
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch {}
  for (const e of ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (e.isSymbolicLink()) { skipped.push({ file: `keys/${e.name}`, why: 'symlink' }); continue; }
    if (!e.isFile()) { skipped.push({ file: `keys/${e.name}`, why: 'không phải tệp thường' }); continue; }
    take(path.join(dir, e.name), `keys/${e.name}`);
  }
  return { pool, skipped };
}

// GET {base}/usage. dead = khoá bị relay từ chối (401/403, isValid=false, hết hạn). remaining=null khi không đo được (mạng/timeout).
// Relay KHÔNG tin cậy và nhận khoá trong Bearer ⇒ chuỗi nó trả chỉ được nhận khi khớp mẫu hẹp (expires_at ISO-8601, code [A-Z_]),
// không thì null — relay không thể vọng khoá/ký tự điều khiển ra bảng --keys.
export const ISO_RE = /^\d{4}-\d\d-\d\dT[\d:.]{1,18}(Z|[+-]\d\d:\d\d)?$/;
const relayCode = (j) => (j && typeof j.code === 'string' && /^[A-Z_]{1,40}$/.test(j.code) ? j.code : '');
export async function queryUsage(key, base, { timeoutMs = 10000, now = Date.now() } = {}) {
  try {
    const r = await fetch(`${base}/usage`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(timeoutMs) });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    if (r.status === 401 || r.status === 403) return { status: r.status, dead: true, remaining: 0, code: relayCode(j) };
    if (!r.ok || !j || typeof j.remaining !== 'number' || !Number.isFinite(j.remaining)) return { status: r.status, dead: false, remaining: null };
    const sub = j.subscription && typeof j.subscription === 'object' ? j.subscription : {};
    const expires = typeof sub.expires_at === 'string' && ISO_RE.test(sub.expires_at) ? sub.expires_at : null;
    const expired = !!(expires && Date.parse(expires) < now);
    const today = j.usage?.today?.actual_cost;
    return { status: r.status, dead: j.isValid === false || expired, expired, remaining: j.remaining,
      monthly: typeof sub.monthly_limit_usd === 'number' && Number.isFinite(sub.monthly_limit_usd) ? sub.monthly_limit_usd : null, expires,
      today: typeof today === 'number' && Number.isFinite(today) ? today : null };
  } catch (e) { return { status: 0, dead: false, remaining: null, err: e.name === 'TimeoutError' ? 'timeout' : 'network' }; }
}
export async function queryAll(pool, base, opt) {
  const res = await Promise.all(pool.map((k) => queryUsage(k.key, base, opt)));
  return new Map(pool.map((k, i) => [k.id, res[i]]));
}

// ---------- ai đang giữ khoá nào (nhiều tiến trình box_codex song song) ----------
export function pidAlive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
export function readHolders(dir = INUSE_DIR, { alive = pidAlive, prune = true } = {}) {
  const out = []; let names = []; try { names = fs.readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const m = n.match(/^([0-9a-f]{8})\.(\d+)\.json$/); if (!m) continue;
    const f = path.join(dir, n); let j = {}; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    const pid = Number(m[2]);
    if (!alive(pid)) { if (prune) fs.rmSync(f, { force: true }); continue; }
    out.push({ id: m[1], pid, tag: String(j.tag || ''), start: j.start || null, est: Number(j.est) > 0 ? Number(j.est) : 0 });
  }
  return out;
}
export function writeHolder(dir, id, { pid = process.pid, tag, est }) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${id}.${pid}.json`), JSON.stringify({ pid, tag, start: new Date().toISOString(), est }));
}
export function dropHolder(dir, id, pid = process.pid) { if (id) fs.rmSync(path.join(dir, `${id}.${pid}.json`), { force: true }); }

// Khoá loại trừ quanh readHolders → chooseKey → writeHolder (hai box_codex chọn cùng lúc không lấy trùng khoá): keys-inuse/.lock tạo
// bằng 'wx'; khoá cũ (pid chết / quá staleMs) hoặc chờ quá waitMs thì gỡ. fn chạy ĐỒNG BỘ trong lúc giữ khoá.
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export function withInuseLock(dir, fn, { waitMs = 15000, staleMs = 30000 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, '.lock'), t0 = Date.now(); let fd = null;
  while (fd == null) {
    try { fd = fs.openSync(f, 'wx'); } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let stale = false;
      try { const st = fs.statSync(f); const pid = Number(fs.readFileSync(f, 'utf8')); stale = Date.now() - st.mtimeMs > staleMs || (pid > 0 && !pidAlive(pid)); } catch { continue; }
      if (stale || Date.now() - t0 > waitMs) { fs.rmSync(f, { force: true }); continue; }
      sleepSync(50);
    }
  }
  try { fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); return fn(); } finally { fs.rmSync(f, { force: true }); }
}
// Chọn + giữ chỗ NGAY (trong khoá loại trừ): tệp keys-inuse/<id>.<pid>.json được ghi trước mọi bước chậm (archive, asset, egress).
export function reserveKey(dir, pool, stats, { minUsd = 2, exclude = new Set(), tag = '', est = 0 } = {}) {
  return withInuseLock(dir, () => {
    const pick = chooseKey(pool, stats, readHolders(dir), { minUsd, exclude });
    if (!pick.reject) writeHolder(dir, pick.id, { tag, est });
    return pick;
  });
}

// Chọn khoá: sống, không bị loại, remaining ≥ minUsd; xếp theo remaining − reserved (reserved = est của hộp KHÁC đang giữ).
export function chooseKey(pool, stats, holders, { minUsd = 2, exclude = new Set(), selfPid = process.pid } = {}) {
  const cand = [];
  for (const k of pool) {
    const s = stats.get(k.id);
    if (!s || exclude.has(k.id) || s.dead || typeof s.remaining !== 'number') continue;
    const reserved = holders.filter((h) => h.id === k.id && h.pid !== selfPid).reduce((a, h) => a + h.est, 0);
    if (s.remaining < minUsd) continue;
    cand.push({ id: k.id, key: k.key, remaining: s.remaining, reserved, avail: +(s.remaining - reserved).toFixed(4) });
  }
  cand.sort((a, b) => b.avail - a.avail || b.remaining - a.remaining);
  if (!cand.length) {
    const why = pool.map((k) => { const s = stats.get(k.id); return `${k.id}: ${exclude.has(k.id) ? 'đã loại' : !s || s.remaining == null ? 'không đo được' : s.dead ? 'chết' : `còn ${s.remaining.toFixed(2)} USD`}`; });
    return { reject: `không khoá nào còn ≥ ${minUsd} USD (${why.join('; ') || 'kho rỗng'})` };
  }
  return cand[0];
}

export function keysTable(pool, stats, holders) {
  const rows = pool.map((k) => {
    const s = stats.get(k.id) || {}; const hs = holders.filter((h) => h.id === k.id);
    return { id: k.id, src: k.src, state: s.dead ? (s.expired ? 'dead (expired)' : `dead (${s.status}${s.code ? ' ' + s.code : ''})`) : s.remaining == null ? `unknown (${s.err || s.status})` : 'live',
      remaining: s.remaining ?? null, monthly: s.monthly ?? null, expires_at: s.expires ?? null, boxes: hs.map((h) => h.tag || h.pid) };
  });
  const fmt = (v) => (v == null ? '-' : typeof v === 'number' ? v.toFixed(2) : String(v));
  // chốt chặn: mọi ô qua redactKeys(kho) + bỏ ký tự điều khiển (queryUsage đã lọc chuỗi của relay; tên tệp/tag cũng không được mang ESC)
  const cell = (v) => redactKeys(v, pool).replace(/[\x00-\x1f\x7f-\x9f]/g, '?').slice(0, 120);
  const head = ['id', 'state', 'remaining_usd', 'monthly_usd', 'expires_at', 'boxes', 'file'];
  const body = rows.map((r) => [r.id, r.state, fmt(r.remaining), fmt(r.monthly), r.expires_at || '-', r.boxes.length ? `${r.boxes.length} (${r.boxes.join(',')})` : '0', r.src].map(cell));
  const w = head.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
  const line = (a) => a.map((c, i) => c.padEnd(w[i])).join('  ').trimEnd();
  return { rows, text: [line(head), ...body.map(line)].join('\n') };
}

// ---------- đổi khoá nóng ----------
// Đẩy khoá vào hộp KHÔNG qua argv/env: stdin của `docker exec -i -u 0`. /run/boxkey là tmpfs nhỏ của root (mode 0755): root trong hộp
// KHÔNG có CAP_CHOWN/CAP_DAC_OVERRIDE (--cap-drop ALL) nên không chown được cho uid tác tử — tệp để 0644 (tác tử đọc được, như env của
// nó, nhưng KHÔNG sửa/thay được tệp hay thư mục). mv trong cùng tmpfs = thay nguyên tử.
export const DELIVER_SH = 'umask 022; cat > /run/boxkey/new && test -s /run/boxkey/new && mv -f /run/boxkey/new /run/boxkey/key';
// 05/11: đánh thức hộp khi khoá ĐANG DÙNG được nạp lại (id không đổi nên run.sh không thấy qua /run/boxkey/key): số mới (chỉ chữ số) qua
// stdin vào /run/boxkey/wake, thay nguyên tử như khoá. run.sh so với mốc lấy lúc bắt đầu lần chạy Codex hiện tại ⇒ nối lại phiên ngay.
export const WAKE_SH = 'umask 022; cat > /run/boxkey/wake.new && test -s /run/boxkey/wake.new && mv -f /run/boxkey/wake.new /run/boxkey/wake';
export function dockerExec(name, cmdArgs, { input = null, user = null, timeoutMs = 30000 } = {}) {
  return new Promise((resolve) => {
    const a = ['exec', ...(input != null ? ['-i'] : []), ...(user ? ['-u', user] : []), name, ...cmdArgs];
    const c = spawn('docker', a, { windowsHide: true, stdio: [input != null ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
    let out = '', err = ''; const t = setTimeout(() => c.kill(), timeoutMs);
    c.stdout.on('data', (d) => { if (out.length < 4096) out += d; }); c.stderr.on('data', (d) => { if (err.length < 4096) err += d; });
    c.on('error', () => { clearTimeout(t); resolve({ code: -1, out, err: 'spawn' }); });
    c.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
    if (input != null) { c.stdin.on('error', () => {}); c.stdin.end(input); }
  });
}
export const deliverKey = (name, key) => dockerExec(name, ['sh', '-c', DELIVER_SH], { input: key, user: '0' });
export const wakeBox = (name, stamp = String(Date.now())) => dockerExec(name, ['sh', '-c', WAKE_SH], { input: stamp, user: '0' });
// Số dòng lỗi API hộp đã báo (run.sh ghi "[box hh:mm:ss] api failure class=quota|transient key <id> …") + id khoá của dòng quota MỚI
// nhất. Đọc dưới uid tác tử (chủ của /out); dữ liệu KHÔNG tin cậy (tác tử ghi được box.log) — chỉ nhận đúng hai số nguyên + 8 hex, và
// máy chủ chỉ coi đó là LÝ DO ĐỂ HỎI /usage, không bao giờ là lý do đủ để giao khoá mới (xem createKeyWatcher).
export const FAIL_PROBE_SH = "q=$(grep -c '] api failure class=quota' /out/box.log 2>/dev/null); t=$(grep -c '] api failure class=transient' /out/box.log 2>/dev/null); "
  + "k=$(grep -o '] api failure class=quota key [0-9a-f]\\{8\\}' /out/box.log 2>/dev/null | tail -n 1 | grep -o '[0-9a-f]\\{8\\}$'); echo \"${q:-0} ${t:-0} ${k:--}\"";
export const parseProbe = (out) => {
  const m = String(out).trim().match(/^(\d{1,6}) (\d{1,6}) ([0-9a-f]{8}|-)$/);
  return m ? { quota: +m[1], transient: +m[2], qkid: m[3] === '-' ? null : m[3] } : null;
};
export async function probeFailures(name, user) {
  const r = await dockerExec(name, ['sh', '-c', FAIL_PROBE_SH], { user, timeoutMs: 20000 });
  return r.code === 0 ? parseProbe(r.out) : null;
}

// Canh khoá suốt lượt. Mọi I/O được tiêm vào (test chạy không Docker): usage(key) → queryUsage; deliver(key) → {code}; failures() →
// {quota, transient, qkid}|null; pool() → danh sách khoá (đọc lại mỗi lần đổi: chủ dự án thêm tệp khoá giữa lượt vẫn dùng được — mọi
// khoá đã gửi vào hộp nằm trong .delivered để box_codex quét rò rỉ/kết sổ). log(msg) chỉ nhận chuỗi không chứa khoá.
// Luật đổi (vá phản biện 31/10): chỉ /usage (máy chủ tin cậy) XÁC NHẬN được khoá cạn — chết, hoặc remaining < swapUsd. Tín hiệu quota từ
// box.log (hộp ghi được) chỉ là lý do để hỏi: dòng nêu id khác khoá hiện tại ⇒ bỏ (dòng cũ của khoá trước); /usage không xác nhận ⇒ cho
// TỐI ĐA MỘT lần đổi không xác nhận mỗi lượt (vd giới hạn ngày mà remaining vẫn còn), khoá cũ KHÔNG bị loại; mọi tín hiệu bị từ chối ghi
// nhật ký theo id. Lần thử lại (hết khoá/giao lỗi) hỏi /usage lại trước khi đổi. Khoá đang dùng đã XÁC NHẬN cạn rồi khoẻ lại (chủ dự án nạp
// thêm vào đúng khoá đó) ⇒ wake() đánh thức hộp để nối lại trên chính khoá ấy (05/11); đánh thức lỗi ⇒ giữ việc chờ, thử lại theo nhịp.
export function createKeyWatcher({ active, startStat, pool, usage, deliver, wake = async () => ({ code: 0 }), failures, holdersDir = INUSE_DIR, tag = '',
  est = 15, minUsd = 2, swapUsd = 1.5, pollMs = 180000, failPollMs = 20000, maxSwaps = 20, maxUnconfirmed = 1, log = () => {} }) {
  const s0 = typeof startStat?.remaining === 'number' ? startStat.remaining : null;
  const acct = { [active.id]: { start: s0, end: null, last: s0, from: new Date().toISOString(), to: null } };
  const swaps = [], exhausted = new Set(), delivered = [], wakes = [];
  let cur = active, stopped = false, busy = false, lastFail = { quota: 0, transient: 0 }, lastPoll = 0, lastRetry = 0, noKeyLogged = false;
  let pending = null, unconfirmed = 0, failsBefore = 0;   // failsBefore: số lỗi hộp đã báo TRƯỚC nhịp hiện tại
  writeHolder(holdersDir, cur.id, { tag, est }); // box_codex đã giữ chỗ lúc chọn (reserveKey) — ghi lại cùng tệp, vô hại
  const note = (stat) => { if (stat && typeof stat.remaining === 'number') acct[cur.id].last = stat.remaining; };
  const verdict = (stat) => (!stat ? null : stat.dead ? 'key dead' : typeof stat.remaining === 'number' && stat.remaining < swapUsd ? `remaining ${stat.remaining.toFixed(2)} < ${swapUsd}` : null);
  // 05/11: khoá được NẠP LẠI giữa lượt ⇒ khép đoạn đã tiêu trước khi nạp (start − lần đo lúc cạn) rồi mở đoạn mới từ số dư mới, để settle
  // không ghi số âm (start 40, cạn 0,3, nạp lên 1400, cuối 1390 ⇒ 39,7 + 10, không phải −1350). Không có lần đo lúc cạn ⇒ usd không chính xác.
  const topup = (id, now) => {
    const a = acct[id]; if (!a || typeof now !== 'number') return;
    if (typeof a.start === 'number' && typeof a.at_swap === 'number') a.spent_before = +((a.spent_before || 0) + Math.max(0, a.start - a.at_swap)).toFixed(4);
    else a.spent_inexact = true;
    a.start = now; a.last = now; a.topups = (a.topups || 0) + 1; delete a.at_swap;
  };
  // Việc chờ: KHÔNG để tín hiệu chưa xác nhận hạ một lần cạn ĐÃ xác nhận xuống (phản biện 05/11); fails = mốc số lỗi hộp lúc bắt đầu chờ.
  const setPending = (reason, confirmed) => { pending = { reason, confirmed: confirmed || !!pending?.confirmed, fails: pending ? pending.fails : failsBefore }; };
  const trySwap = async (reason, stat, confirmed) => {
    note(stat); if (stat && typeof stat.remaining === 'number') acct[cur.id].at_swap = stat.remaining;
    if (swaps.length >= maxSwaps) { if (!noKeyLogged) log(`key swap: refused, ${maxSwaps} swaps already (${reason})`); noKeyLogged = true; pending = null; return false; }
    if (!confirmed && unconfirmed >= maxUnconfirmed) { log(`key swap refused for ${cur.id}: ${reason}; ${maxUnconfirmed} unconfirmed swap(s) already used this run`); pending = null; return false; }
    if (confirmed) exhausted.add(cur.id);
    for (const id of [...exhausted]) { // khoá đã cạn TRƯỚC đó trong lượt mà chủ dự án nạp thêm ⇒ dùng lại được
      if (id === cur.id) continue; const k = pool().find((x) => x.id === id); if (!k) continue;
      const s = await usage(k.key);
      if (s && !s.dead && typeof s.remaining === 'number' && s.remaining >= minUsd) { exhausted.delete(id); topup(id, s.remaining); log(`key ${id} topped up (remaining ${s.remaining.toFixed(2)}), eligible again`); }
    }
    const excl = new Set([...exhausted, cur.id]);
    const cands = pool().filter((k) => !excl.has(k.id));
    const stats = new Map(); for (const k of cands) stats.set(k.id, await usage(k.key));
    const pick = withInuseLock(holdersDir, () => { // chọn + giữ chỗ khoá mới TRƯỚC khi giao (hai hộp đổi cùng lúc không lấy trùng)
      const p = chooseKey(cands, stats, readHolders(holdersDir), { minUsd, exclude: excl });
      if (!p.reject) writeHolder(holdersDir, p.id, { tag, est });
      return p;
    });
    if (pick.reject) { setPending(reason, confirmed); lastRetry = Date.now(); if (!noKeyLogged) log(`key swap: no live key for ${cur.id} (${reason}); ${pick.reject}`); noKeyLogged = true; return false; }
    if (!delivered.some((k) => k.id === pick.id)) delivered.push({ id: pick.id, key: pick.key }); // kể cả khi giao lỗi: có thể đã tới hộp
    const r = await deliver(pick.key);
    if (r.code !== 0) { dropHolder(holdersDir, pick.id); setPending(reason, confirmed); log(`key swap ${cur.id} -> ${pick.id} FAILED to deliver (docker exec ${r.code}); will retry`); noKeyLogged = true; lastRetry = Date.now(); return false; }
    const at = new Date().toISOString();
    acct[cur.id].to = at;
    if (!acct[pick.id]) acct[pick.id] = { start: pick.remaining, end: null, last: pick.remaining, from: at, to: null };
    else { acct[pick.id].resumed = at; acct[pick.id].last = pick.remaining; }
    dropHolder(holdersDir, cur.id);
    swaps.push({ at, from: cur.id, to: pick.id, reason, confirmed });
    if (!confirmed) unconfirmed++;
    log(`key swap ${cur.id} -> ${pick.id} (${reason})`);
    cur = { id: pick.id, key: pick.key }; noKeyLogged = false; pending = null;
    return true;
  };
  // Khoá hiện tại đã XÁC NHẬN cạn (pending.confirmed) nay /usage báo khoẻ (nạp lại đúng khoá): khép đoạn tiêu một lần, rồi đánh thức hộp
  // CHỈ khi hộp đã báo lỗi kể từ lúc bắt đầu chờ (không thì hộp vẫn đang chạy; đánh thức lúc đó thành tín hiệu cũ, lần lỗi sau bỏ qua chờ).
  const recovered = async (stat) => {
    const rem = stat.remaining.toFixed(2);
    if (!pending.topped) { exhausted.delete(cur.id); topup(cur.id, stat.remaining); pending.topped = true; }
    if (lastFail.quota + lastFail.transient <= pending.fails) {
      log(`key swap retry cancelled: ${cur.id} healthy again (remaining ${rem}); box has not failed since, no wake needed`); pending = null; noKeyLogged = false; return;
    }
    const r = await wake();
    if (r && r.code === 0) {
      wakes.push({ at: new Date().toISOString(), id: cur.id, remaining: stat.remaining });
      log(`key swap retry cancelled: ${cur.id} healthy again (remaining ${rem}), box woken to resume on it`); pending = null; noKeyLogged = false;
    } else { log(`key ${cur.id} healthy again (remaining ${rem}) but box wake FAILED (docker exec ${r ? r.code : '?'}); will retry`); lastRetry = Date.now(); }
  };
  const tick = async () => {
    if (stopped || busy) return; busy = true;
    try {
      failsBefore = lastFail.quota + lastFail.transient;
      const f = await failures();
      let reason = null, stat = null, confirmed = true, recover = null;
      // hộp vừa báo lỗi trên khoá ĐÃ xác nhận cạn mà /usage nay khoẻ ⇒ đã nạp lại: đánh thức, không hạ xuống "chưa xác nhận"
      const healthyAgain = (st) => !!pending?.confirmed && !verdict(st) && typeof st?.remaining === 'number';
      if (f) {
        if (f.quota > lastFail.quota) {
          if (f.qkid && f.qkid !== cur.id) log(`box quota signal names ${f.qkid}, not current key ${cur.id}: ignored (stale line from a previous key)`);
          else {
            stat = await usage(cur.key); note(stat); const v = verdict(stat);
            if (v) reason = `box: quota/auth failure, ${v}`;
            else if (healthyAgain(stat)) recover = stat;
            else { reason = `box: quota/auth failure, unconfirmed (${typeof stat.remaining === 'number' ? `remaining ${stat.remaining.toFixed(2)}` : 'usage unmeasured'})`; confirmed = false; }
          }
        } else if (f.transient > lastFail.transient) {
          stat = await usage(cur.key); note(stat); const v = verdict(stat);
          if (v) reason = `box: api failure, ${v}`; else if (healthyAgain(stat)) recover = stat;
        }
        lastFail = f;
      }
      if (recover) { await recovered(recover); return; }
      if (!reason && Date.now() - lastPoll >= pollMs) {
        lastPoll = Date.now(); stat = await usage(cur.key); note(stat); const v = verdict(stat);
        if (v) { reason = `usage: ${v}`; confirmed = true; }
      }
      if (!reason && pending && Date.now() - lastRetry >= pollMs) {
        if (pending.confirmed) { // khoá còn cạn không? (chủ dự án có thể đã nạp thêm)
          stat = await usage(cur.key); note(stat); const v = verdict(stat);
          if (v || typeof stat.remaining !== 'number') { reason = `retry: ${pending.reason}`; confirmed = true; }
          else await recovered(stat);
        } else { reason = `retry: ${pending.reason}`; confirmed = false; }
      }
      if (reason) await trySwap(reason, stat, confirmed);
    } catch (e) { log(`key watcher error: ${String(e && e.message || e).slice(0, 120)}`); }
    finally { busy = false; }
  };
  lastPoll = Date.now();
  const timer = setInterval(tick, Math.max(200, Math.min(pollMs, failPollMs)));
  return {
    get active() { return cur; }, swaps, wakes, acct, exhausted, delivered, tick,
    stop() { stopped = true; clearInterval(timer); },
    release() { dropHolder(holdersDir, cur.id); },
  };
}

// Kết sổ: remaining cuối của mọi khoá đã dùng trong lượt; usd = Σ(start − end) (chính xác khi không hộp nào khác dùng CHUNG khoá đó trong lượt).
// Khoá bị relay từ chối lúc kết sổ (401/403, hết hạn) KHÔNG coi là tiêu hết: end = lần đo cuối của lượt (a.last / a.at_swap, end_dead),
// không có lần đo nào ⇒ end = null, usd = null.
export async function settle(acct, pool, usage) {
  let usd = 0, exact = true;
  for (const [id, a] of Object.entries(acct)) {
    const k = pool.find((x) => x.id === id); const s = k ? await usage(k.key) : null;
    if (s && typeof s.remaining === 'number' && !(s.dead && (s.status === 401 || s.status === 403))) a.end = s.remaining; // hết hạn theo ngày mà relay vẫn trả số dư: số đo thật
    else if (s && s.dead) { const m = typeof a.last === 'number' ? a.last : typeof a.at_swap === 'number' ? a.at_swap : null; a.end = m; a.end_dead = true; }
    else a.end = null;
    if (typeof a.start === 'number' && typeof a.end === 'number' && !a.spent_inexact) { a.usd = +(a.start - a.end + (a.spent_before || 0)).toFixed(4); usd += a.usd; } else { a.usd = null; exact = false; }
  }
  return { usd: exact ? +usd.toFixed(4) : null };
}

// Máy chủ /usage GIẢ (127.0.0.1, cổng ngẫu nhiên) cho --dry-keyswap và test: balances = Map(key → remaining|'dead').
export function fakeUsageServer(balances) {
  const calls = new Map();
  const srv = http.createServer((req, res) => {
    const k = String(req.headers.authorization || '').replace(/^Bearer /, '');
    if (req.url !== '/v1/usage' || !balances.has(k) || balances.get(k) === 'dead') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"code":"INVALID_API_KEY","message":"Invalid API key"}'); return; }
    calls.set(keyId(k), (calls.get(keyId(k)) || 0) + 1);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ isValid: true, remaining: balances.get(k), unit: 'USD', subscription: { monthly_limit_usd: 100, expires_at: '2099-01-01T00:00:00+07:00' }, usage: { today: { actual_cost: 0 } } }));
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${srv.address().port}/v1`, calls, close: () => new Promise((r) => srv.close(r)) })));
}
