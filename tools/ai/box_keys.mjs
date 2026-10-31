// box_keys.mjs — KHO NHIỀU KHOÁ relay cho làn hộp (box_codex.mjs, KNOWLEDGE §8d "Kho khoá").
// Chủ dự án mua nhiều khoá $100: mỗi khoá MỘT tệp trong C:/Users/Admin/.apinew/keys/ (+ tệp cũ C:/Users/Admin/.apinew/key).
// Khoá chỉ được nhận diện bằng id = 8 hex đầu của sha256(khoá). KHÔNG BAO GIỜ in/ghi nhật ký/đưa lên argv văn bản khoá; khoá chỉ đi
// tới relay (GET /v1/usage, Bearer) và vào hộp (env lúc khởi động, hoặc stdin của `docker exec` khi đổi khoá giữa lượt).
//
// Chọn khoá: khoá sống có (remaining − reserved) lớn nhất; reserved = Σ --est-usd của các hộp ĐANG giữ khoá đó
// (keys-inuse/<id>.<pid>.json, bỏ mục có pid đã chết). Đổi khoá nóng: createKeyWatcher (phía máy chủ, tin cậy) hỏi /usage của khoá
// đang dùng mỗi pollMs và đọc số dòng "api failure class=…" trong /out/box.log của hộp; hết tiền / hộp báo lỗi hạn mức ⇒ chọn khoá
// kế tiếp theo cùng luật (trừ khoá đã cạn), đẩy vào /run/boxkey/key của hộp qua stdin.
import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { spawn } from 'child_process';

export const KEYS_DIR = 'C:/Users/Admin/.apinew/keys';
export const LEGACY_KEY_FILE = 'C:/Users/Admin/.apinew/key';
export const INUSE_DIR = 'C:/Users/Admin/hp-world-work/box/keys-inuse';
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
export async function queryUsage(key, base, { timeoutMs = 10000, now = Date.now() } = {}) {
  try {
    const r = await fetch(`${base}/usage`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(timeoutMs) });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    if (r.status === 401 || r.status === 403) return { status: r.status, dead: true, remaining: 0, code: (j && typeof j.code === 'string' ? j.code : '').slice(0, 40) };
    if (!r.ok || !j || typeof j.remaining !== 'number') return { status: r.status, dead: false, remaining: null };
    const sub = j.subscription && typeof j.subscription === 'object' ? j.subscription : {};
    const expires = typeof sub.expires_at === 'string' ? sub.expires_at : null;
    const expired = !!(expires && Date.parse(expires) < now);
    return { status: r.status, dead: j.isValid === false || expired, expired, remaining: j.remaining,
      monthly: typeof sub.monthly_limit_usd === 'number' ? sub.monthly_limit_usd : null, expires, today: j.usage?.today?.actual_cost ?? null };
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
  const head = ['id', 'state', 'remaining_usd', 'monthly_usd', 'expires_at', 'boxes', 'file'];
  const body = rows.map((r) => [r.id, r.state, fmt(r.remaining), fmt(r.monthly), r.expires_at || '-', r.boxes.length ? `${r.boxes.length} (${r.boxes.join(',')})` : '0', r.src]);
  const w = head.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
  const line = (a) => a.map((c, i) => c.padEnd(w[i])).join('  ').trimEnd();
  return { rows, text: [line(head), ...body.map(line)].join('\n') };
}

// ---------- đổi khoá nóng ----------
// Đẩy khoá vào hộp KHÔNG qua argv/env: stdin của `docker exec -i -u 0`. /run/boxkey là tmpfs nhỏ của root (mode 0755): root trong hộp
// KHÔNG có CAP_CHOWN/CAP_DAC_OVERRIDE (--cap-drop ALL) nên không chown được cho uid tác tử — tệp để 0644 (tác tử đọc được, như env của
// nó, nhưng KHÔNG sửa/thay được tệp hay thư mục). mv trong cùng tmpfs = thay nguyên tử.
export const DELIVER_SH = 'umask 022; cat > /run/boxkey/new && test -s /run/boxkey/new && mv -f /run/boxkey/new /run/boxkey/key';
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
// Số dòng lỗi API hộp đã báo (run.sh ghi "[box hh:mm:ss] api failure class=quota|transient …"). Đọc dưới uid tác tử (chủ của /out);
// dữ liệu KHÔNG tin cậy — chỉ nhận đúng hai số nguyên.
export const FAIL_PROBE_SH = "q=$(grep -c '] api failure class=quota' /out/box.log 2>/dev/null); t=$(grep -c '] api failure class=transient' /out/box.log 2>/dev/null); echo \"${q:-0} ${t:-0}\"";
export async function probeFailures(name, user) {
  const r = await dockerExec(name, ['sh', '-c', FAIL_PROBE_SH], { user, timeoutMs: 20000 });
  const m = r.code === 0 && String(r.out).trim().match(/^(\d{1,6}) (\d{1,6})$/);
  return m ? { quota: +m[1], transient: +m[2] } : null;
}

// Canh khoá suốt lượt. Mọi I/O được tiêm vào (test chạy không Docker): usage(key) → queryUsage; deliver(key) → {code}; failures() → {quota, transient}|null;
// pool() → danh sách khoá (đọc lại mỗi lần đổi: chủ dự án thêm tệp khoá giữa lượt vẫn dùng được). log(msg) chỉ nhận chuỗi không chứa khoá.
export function createKeyWatcher({ active, startStat, pool, usage, deliver, failures, holdersDir = INUSE_DIR, tag = '', est = 15,
  minUsd = 2, swapUsd = 1.5, pollMs = 180000, failPollMs = 20000, maxSwaps = 20, log = () => {} }) {
  const acct = { [active.id]: { start: startStat?.remaining ?? null, end: null, from: new Date().toISOString(), to: null } };
  const swaps = [], exhausted = new Set();
  let cur = active, stopped = false, busy = false, lastFail = { quota: 0, transient: 0 }, lastPoll = 0, lastRetry = 0, noKeyLogged = false;
  writeHolder(holdersDir, cur.id, { tag, est });
  const trySwap = async (reason, stat) => {
    exhausted.add(cur.id);
    if (stat && typeof stat.remaining === 'number') acct[cur.id].at_swap = stat.remaining;
    if (swaps.length >= maxSwaps) { if (!noKeyLogged) log(`key swap: refused, ${maxSwaps} swaps already (${reason})`); noKeyLogged = true; return false; }
    const p = pool(); const cands = p.filter((k) => !exhausted.has(k.id));
    const stats = new Map(); for (const k of cands) stats.set(k.id, await usage(k.key));
    const pick = chooseKey(cands, stats, readHolders(holdersDir), { minUsd, exclude: exhausted });
    if (pick.reject) { lastRetry = Date.now(); if (!noKeyLogged) log(`key swap: no live key for ${cur.id} (${reason}); ${pick.reject}`); noKeyLogged = true; return false; }
    const r = await deliver(pick.key);
    if (r.code !== 0) { log(`key swap ${cur.id} -> ${pick.id} FAILED to deliver (docker exec ${r.code}); will retry`); noKeyLogged = true; lastRetry = Date.now(); return false; }
    const at = new Date().toISOString();
    acct[cur.id].to = at;
    if (!acct[pick.id]) acct[pick.id] = { start: pick.remaining, end: null, from: at, to: null };
    else acct[pick.id].resumed = at;
    dropHolder(holdersDir, cur.id); writeHolder(holdersDir, pick.id, { tag, est });
    swaps.push({ at, from: cur.id, to: pick.id, reason });
    log(`key swap ${cur.id} -> ${pick.id} (${reason})`);
    cur = { id: pick.id, key: pick.key }; noKeyLogged = false;
    return true;
  };
  const tick = async () => {
    if (stopped || busy) return; busy = true;
    try {
      const f = await failures();
      let reason = null, stat = null;
      if (f) {
        if (f.quota > lastFail.quota) reason = 'box: quota/auth failure';
        else if (f.transient > lastFail.transient) { stat = await usage(cur.key); if (stat.dead) reason = 'box: api failure, key dead'; else if (typeof stat.remaining === 'number' && stat.remaining < swapUsd) reason = `box: api failure, remaining ${stat.remaining.toFixed(2)} < ${swapUsd}`; }
        lastFail = f;
      }
      if (!reason && Date.now() - lastPoll >= pollMs) {
        lastPoll = Date.now(); stat = await usage(cur.key);
        if (stat.dead) reason = 'usage: key dead'; else if (typeof stat.remaining === 'number' && stat.remaining < swapUsd) reason = `usage: remaining ${stat.remaining.toFixed(2)} < ${swapUsd}`;
      }
      if (!reason && noKeyLogged && exhausted.has(cur.id) && Date.now() - lastRetry >= pollMs) reason = 'retry: previous swap found no key';
      if (reason) { if (!stat) stat = await usage(cur.key); await trySwap(reason, stat); }
    } catch (e) { log(`key watcher error: ${String(e && e.message || e).slice(0, 120)}`); }
    finally { busy = false; }
  };
  lastPoll = Date.now();
  const timer = setInterval(tick, Math.max(200, Math.min(pollMs, failPollMs)));
  return {
    get active() { return cur; }, swaps, acct, exhausted, tick,
    stop() { stopped = true; clearInterval(timer); },
    release() { dropHolder(holdersDir, cur.id); },
  };
}

// Kết sổ: remaining cuối của mọi khoá đã dùng trong lượt; usd = Σ(start − end) (chính xác khi không hộp nào khác dùng CHUNG khoá đó trong lượt).
export async function settle(acct, pool, usage) {
  let usd = 0, exact = true;
  for (const [id, a] of Object.entries(acct)) {
    const k = pool.find((x) => x.id === id); const s = k ? await usage(k.key) : null;
    a.end = s && typeof s.remaining === 'number' ? s.remaining : (s && s.dead ? 0 : null);
    if (typeof a.start === 'number' && typeof a.end === 'number') { a.usd = +(a.start - a.end).toFixed(4); usd += a.usd; } else exact = false;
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
