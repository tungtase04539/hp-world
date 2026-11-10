#!/usr/bin/env node
import * as HPW from './env.mjs';
// gpusmoke.mjs — CỔNG KHÓI GPU THẬT (real-GPU smoke gate) cho việc hộp (08/11/2026, TASK A; chủ dự án duyệt 08/11).
// Vì sao: hộp chỉ có Chromium CPU (SwiftShader) ⇒ lỗi chỉ GPU thật mới thấy (D3D11 > 16 attribute "Too many attributes (kitGlow)",
// lỗi this-binding làm chết boot với ?gfx2=1) lọt tới bước soát ⇒ thêm một vòng làm lại (~nửa ngày).
// Làm gì: mỗi dòng "BOXQ_DONE <file> rc=0|1" của final_gate.log mà nhánh box/<tag> đổi tệp game (js/ css/ lib/ content/ index.html,
// shader) so với nền của nó ⇒ xuất cây nhánh (KHÔNG `git worktree`: read-tree vào chỉ mục TẠM + checkout-index — không đụng cấu hình
// / chỉ mục / worktree của kho chung) vào hp-world-work/gpusmoke/<tag>, hard-link asset ghim (ASSETS_SHA trong js/assets.js của nhánh,
// giải một lần từ object git vào gpusmoke/assets/<sha> — như KNOWLEDGE "hard-link GLB assets/ + assets_lite/"), phục vụ bằng máy chủ tĩnh
// QA của repo (`python -I -m http.server <cổng> --bind 127.0.0.1 --directory …`), rồi dưới khoá tools/qa/gpulock.mjs mở MỘT Chrome có
// cửa sổ (GPU thật): boot mặc định + mỗi ?gfx2=… mà đặc tả nhắc (tối đa 4), × qaTier 3 và 1, giờ 10:00 (&timefreeze=1). Thu: pageerror,
// console.error, shader compile/link hỏng và chương trình dùng > 16 vị trí attribute (bọc WebGL bằng init script), "Too many attributes",
// request 4xx/hỏng cùng origin, mất context, có vào game (sự kiện hp3d:world-started) trong 120 s không. Có lỗi ⇒ chạy lại các cấu hình
// hỏng trên BASE của nhánh và trừ lỗi base cũng có (lỗi cũ không phải của việc này; base cũng không vào được game ⇒ "error", không xếp việc).
// Ghi hp-world-work/jobs-out/GPUSMOKE/<tag>.json (+ ảnh <tag>/<cấu hình>.jpg) và log "GPU_SMOKE <tag> pass|fail <n> errors HH:MM"
// (skip|error <lý do> HH:MM khi không chạy được). KHÔNG chặn soát.
// Hỏng ⇒ chuẩn bị việc làm tiếp <tag>c (tag đã có ⇒ <tag>cc): box-attach/<tag>c-in/{<tag>.patch (git diff --binary nền..nhánh, như
// E5bF/XB2cFF), GPUSMOKE_<tag>.json, orig_<tag>.md, SHA256SUMS} + phaseD/jobs/<tag>c.md (nền noibo — box/* cùng --deps bị từ chối).
// Việc chỉ được XẾP TỰ ĐỘNG (phaseD/box/redo.mjs; thiếu thì tự viết .job cùng khuôn) khi bộ soát GỘP nhánh (NOIBO_MERGED <tag>) mà
// không mở vòng sửa <tag>F / việc theo sau <tag>FU (có ⇒ BỎ, log để người điều phối đưa JSON cho vòng đó). Soát xong mà KHÔNG gộp (loại,
// REDO_NEEDED) ⇒ GIỮ, log "GPU_SMOKE_REDO … giữ" một lần — người điều phối tự viết việc làm lại (đính JSON) hoặc --release. ABANDON /
// ADV_SKIP (thay thế, chỉ báo cáo) ⇒ BỎ. Song sinh (advreview/twins.json): bản kia đã gộp ⇒ BỎ; bản kia chưa xong ⇒ CHỜ (STALL không
// khuyên --release). Vì sao chờ: vpssync gửi .job lên VPS ngay (WAIT_LOG xét trên VPS), không rút lại được ⇒ tránh hai việc làm lại trùng.
// GIỚI HẠN SÂU (soát một lần = 1 soát + 1 sửa): KHÔNG chuẩn bị việc làm tiếp cho tag do chính gpusmoke tạo (<tag>c khói lại vẫn hỏng),
// cho vòng sửa / việc theo sau (tag kết thúc F hay FU, kể cả song sinh <…F>B) ⇒ "GPU_SMOKE_ESCALATE <tag> …" cho người điều phối.
// Tag mới không được trùng/đè chuỗi của tag khác trong deps.json (depsd coi NOIBO_MERGED <d>(c|F|B)* là d đã gộp): G12 có G12c độc lập ⇒
// G12cc bị từ chối (sẽ thả nhầm việc chờ G12c) ⇒ log lỗi, không chuẩn bị. Chờ > 6 giờ ⇒ "STALL gpusmoke …".
// AN TOÀN (mã nhánh qua relay KHÔNG tin cậy): chỉ chạy TRONG Chrome có SANDBOX (chromiumSandbox: true — Playwright mặc định thêm
// --no-sandbox) dưới dạng tệp tĩnh; không chạy node/npm của nhánh trên máy; python -I với cwd ngoài cây nhánh (không import nhầm http/
// của nhánh); bỏ symlink/submodule/đường dẫn lạ. Mạng: request http(s)/ws khác origin bị huỷ trong context (ctx.route, ctx.routeWebSocket)
// VÀ ở tầng mạng: proxy chết + --proxy-bypass-list=<-loopback>;127.0.0.1:<cổng> (chỉ đúng cổng máy chủ tĩnh đi thẳng; mọi cổng
// 127.0.0.1/localhost khác — 9Router, proxy, dịch vụ cục bộ — đi qua proxy chết nên hỏng, kể cả từ worker/iframe), host-resolver-rules,
// WebRTC chỉ qua proxy, chặn service worker. MỘT cổng cố định cho cả cây nhánh lẫn cây base (Chrome mở một lần).
// TẮT MẶC ĐỊNH: chỉ chạy khi có phaseD/gpusmoke.enabled chứa "laptop" hoặc "mac" (thêm "dgpu" ⇒ RTX 4060 trên laptop; mặc định igpu).
//
// Dùng:
//   node gpusmoke.mjs                       daemon, vòng 60 s (lúc tắt vẫn đọc log để không dồn việc cũ; vẫn xếp việc làm tiếp đã chuẩn bị)
//   node gpusmoke.mjs --once <tag> [--no-redo] [--no-log] [--force] [--dry] [--no-baseline] [--gpu-wait-sec 120] [--out-dir <dir>]
//                    [--mode laptop|mac] [--gpu igpu|dgpu]      chạy tay một nhánh box/<tag> (không cần tệp .enabled)
//   node gpusmoke.mjs --release <tag>       xếp NGAY việc làm tiếp đã chuẩn bị của <tag> (không chờ soát)
// Env: HPW_WORK (C:/Users/Admin/hp-world-work) · HPW_REPO (C:/Users/Admin/hp-world) · CHROME_PATH · HPW_PYTHON · PW_PATH (playwright-core).
// Cần playwright-core ở <repo>/tools/qa/node_modules (cd tools/qa && npm ci — của checkout chính, KHÔNG phải của nhánh).
// Dùng trong công cụ khác: import { parseSmokeJson } from './gpusmoke.mjs' (đọc kết quả cho bộ soát).
// Thử: node --test gpusmoke.test.mjs   (+ cách ly mạng/sandbox trên Chrome THẬT, giữ gpulock: HPW_GPUSMOKE_CHROME=1 PW_PATH=<…/index.mjs>
//      node --test --test-name-pattern="Chrome thật" gpusmoke.test.mjs)
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ---------------------------------------------------------------- cấu hình
const fwd = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '');
const toUrl = (p) => (/^(file|https?):/.test(p) ? p : pathToFileURL(p).href);
export function config(over = {}) {
  const work = fwd(over.work || process.env.HPW_WORK || `${HPW.HPW_WORK}`);
  const repo = fwd(over.repo || process.env.HPW_REPO || `${HPW.HPW_REPO}`);
  const pd = `${work}/phaseD`, win = process.platform === 'win32';
  return {
    work, repo, pd, log: `${pd}/final_gate.log`, enabled: `${pd}/gpusmoke.enabled`, state: `${pd}/gpusmoke.state.json`,
    pidFile: `${pd}/gpusmoke.pid`, root: `${work}/gpusmoke`, out: `${work}/jobs-out/GPUSMOKE`, jobs: `${pd}/jobs`,
    attachRoot: `${work}/box-attach`, primer: `${work}/box-attach/primer`, redoPath: `${pd}/box/redo.mjs`,
    queues: { laptop: `${pd}/box/queue2`, vps: `${pd}/box/queue-vps`, vps2: `${pd}/box/queue-vps2` },   // thứ tự như advwatch
    twins: `${work}/advreview/twins.json`, deps: `${pd}/deps.json`,
    extraQueues: [`${pd}/box/queue`, `${pd}/jobs/queue`],
    chrome: process.env.CHROME_PATH || (win ? `${HPW.HPW_CHROME}` : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    python: process.env.HPW_PYTHON || (win ? 'python' : 'python3'),
    pwUrl: toUrl(process.env.PW_PATH || `${repo}/tools/qa/node_modules/playwright-core/index.mjs`),
    gpulockUrl: toUrl(`${repo}/tools/qa/gpulock.mjs`),
    tiers: [3, 1], time: '10:00', startTimeoutMs: 120000, settleMs: 8000, maxFlags: 4, attribLimit: 16,
    excludeTree: ['audit/'], minFreeGb: 8, keepAssetShas: 2, pollMs: 60000, branchWaitMs: 3600000, stallMs: 6 * 3600000,
    gpuWaitMs: 45 * 60000, maxPatchMb: 150,
    ...over,
  };
}

// ---------------------------------------------------------------- tiện ích
export const hm = (d = new Date()) => d.toTimeString().slice(0, 5);
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const readSafe = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const rmrf = (p) => { try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }); } catch {} };
const writeAtomic = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = `${f}.${process.pid}.tmp`; fs.writeFileSync(t, s); fs.renameSync(t, f); };
export function appendLog(cfg, line) { fs.appendFileSync(cfg.log, `${line}\n`); }
export function git(cfg, args, { input, env, timeout = 180000, encoding = 'utf8' } = {}) {
  const r = spawnSync('git', ['-C', cfg.repo, ...args], { input, env, encoding, timeout, maxBuffer: 1 << 30, windowsHide: true });
  return { status: r.error ? -1 : r.status, stdout: r.stdout || '', stderr: r.error ? r.error.message : (r.stderr || '') };
}
const revParse = (cfg, ref) => { const r = git(cfg, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]); return r.status === 0 ? r.stdout.trim() : null; };
const isAncestor = (cfg, a, b) => git(cfg, ['merge-base', '--is-ancestor', a, b]).status === 0;

// ---------------------------------------------------------------- log / tệp việc
export const tagOfFile = (file) => String(file).replace(/^\d[a-z0-9]*-/, '');
// Dòng BOXQ_DONE rc=0|1 trong `text` (chỉ dòng đã đủ "\n"); offset = byte của đầu dòng (cộng `base`).
export function parseDoneEvents(text, base = 0) {
  const out = [], buf = Buffer.isBuffer(text) ? text : Buffer.from(String(text));
  const end = buf.lastIndexOf(0x0a); if (end < 0) return { events: out, consumed: 0 };
  const s = buf.subarray(0, end + 1);
  let pos = 0;
  for (const line of s.toString('utf8').split('\n')) {
    const m = line.match(/^BOXQ_DONE (\S+) rc=(\d+)\b/);
    if (m && (m[2] === '0' || m[2] === '1')) out.push({ file: m[1], rc: +m[2], tag: tagOfFile(m[1]), offset: base + pos });
    pos += Buffer.byteLength(line) + 1;
  }
  return { events: out, consumed: end + 1 };
}
export function parseJobArgs(text) {
  const m = String(text).match(/^ARGS=\((.*)\)\s*(?:#.*)?$/m), toks = m ? m[1].trim().split(/\s+/).filter(Boolean) : [];
  const get = (k) => { const i = toks.indexOf(`--${k}`); return i >= 0 ? toks[i + 1] : undefined; };
  const attach = []; toks.forEach((t, i) => { if (t === '--attach' && toks[i + 1]) attach.push(toks[i + 1]); });
  return { toks, base: get('base'), taskFile: get('task-file'), tag: get('tag'), model: get('model'), attach };
}
export const baseShaFromLog = (log) => (String(log).match(/"base":\s*"([0-9a-f]{40})"/) || [])[1] || null;
// "branch": null ⇒ null (hộp xong mà không có nhánh); không có khoá ⇒ undefined
export function branchFromLog(log) { const m = String(log).match(/"branch":\s*(null|"([^"]*)")/); return !m ? undefined : m[1] === 'null' ? null : m[2]; }
export function findJob(cfg, file) {
  for (const [lane, dir] of Object.entries(cfg.queues)) {
    const text = readSafe(`${dir}/${file}.done`);
    if (text) return { lane, dir, path: `${dir}/${file}.done`, text, log: readSafe(`${dir}/${file}.log`) };
  }
  return null;
}
export function findJobFileByTag(cfg, tag) {
  const re = new RegExp(`^(\\d+[a-z0-9]*-${esc(tag)})\\.done$`); let best = null;
  for (const dir of Object.values(cfg.queues)) for (const f of ls(dir)) {
    const m = f.match(re); if (!m) continue;
    const t = fs.statSync(`${dir}/${f}`).mtimeMs; if (!best || t > best.t) best = { file: m[1], t };
  }
  return best && best.file;
}
export function allQueueNames(cfg) { return [...Object.values(cfg.queues), ...cfg.extraQueues].flatMap((d) => ls(d)); }

// ---------------------------------------------------------------- lọc kích hoạt
const NOT_GAME = /^(docs|tools|tests|audit|jobs-out|phaseD|qa|server|\.github)\//;
const GAME = [/^js\//, /^css\//, /^lib\//, /^content\//, /^index\.html$/, /\.(glsl|vert|frag|vs|fs|wgsl)$/i, /(^|\/)shaders?\//i];
export const isGameVisible = (p) => !NOT_GAME.test(p) && GAME.some((re) => re.test(p));
export const gameFiles = (paths) => paths.filter(isGameVisible);
// ?gfx2=… mà đặc tả nhắc. known = GFX2_NAMES của nhánh (js/gfx/flags.js); null ⇒ chỉ kiểm dạng tên.
export function gfx2Flags(texts, max = 4, known = null) {
  const out = [];
  for (const t of texts) for (const m of String(t).matchAll(/(?:^|[^.\w])gfx2=([A-Za-z0-9_,]+)/g)) {
    const v = m[1].replace(/,+$/, '').toLowerCase();
    if (!v || v === '0' || out.includes(v)) continue;
    if (v !== '1' && !/^[a-z][a-z0-9_]*(,[a-z][a-z0-9_]*)*$/.test(v)) continue;
    if (v !== '1' && known && !v.split(',').every((n) => known.includes(n))) continue;
    out.push(v);
  }
  return out.slice(0, max);
}
export function knownGfx2(src) { const m = String(src).match(/GFX2_NAMES\s*=\s*Object\.freeze\(\[([^\]]*)\]/) || String(src).match(/GFX2_NAMES\s*=\s*\[([^\]]*)\]/); return m ? [...m[1].matchAll(/['"]([a-z0-9_]+)['"]/g)].map((x) => x[1]) : null; }
export function matrix(flags, tiers = [3, 1]) {
  const out = [];
  for (const g of [null, ...flags]) for (const tier of tiers) out.push({ id: `t${tier}-${g ? `gfx2-${g.replace(/,/g, '+')}` : 'default'}`, tier, gfx2: g });
  return out;
}
export const buildUrl = (port, { tier, gfx2 }, time = '10:00') => `http://127.0.0.1:${port}/index.html?qa=1&qaTier=${tier}&time=${time}&timefreeze=1${gfx2 ? `&gfx2=${gfx2}` : ''}`;

// ---------------------------------------------------------------- init script (chạy TRONG trang; phải tự đủ — được tuần tự hoá bằng toString)
export function smokeInit(G, opt) {
  if (G.__gpusmoke) return;
  const S = G.__gpusmoke = { events: [], started: 0, programs: 0, maxLocs: 0, lost: 0 };
  const LIMIT = opt.limit || 16, MAX = 300;
  const push = (kind, msg) => { if (S.events.length < MAX) S.events.push({ kind, msg: String(msg).slice(0, 1500) }); };
  try { if (opt.appearance) G.localStorage.setItem(opt.appearance.key, JSON.stringify(opt.appearance.value)); } catch (e) { /* riêng tư */ }
  try { G.addEventListener('hp3d:world-started', () => { S.started = Date.now(); }); } catch (e) { /* không có */ }
  const LINK = 0x8B82, COMPILE = 0x8B81, ACTIVE = 0x8B89;
  const COLS = { 0x8B5A: 2, 0x8B5B: 3, 0x8B5C: 4, 0x8B65: 2, 0x8B66: 2, 0x8B67: 3, 0x8B68: 3, 0x8B69: 4, 0x8B6A: 4 };   // matCxR = C vị trí
  let seen = new WeakSet(); const live = new Map();
  function check(gl, p, gpp) {
    if (!p || seen.has(p)) return;
    let ok; try { ok = gpp.call(gl, p, LINK); } catch (e) { return; }
    if (ok === null || ok === undefined) return;   // đã xoá / không hợp lệ
    seen.add(p);
    if (!ok) {
      let logs = ''; try { logs = (gl.getAttachedShaders(p) || []).map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n'); } catch (e) { /* */ }
      let info = ''; try { info = gl.getProgramInfoLog(p) || ''; } catch (e) { /* */ }
      push('shader-link', `LINK_STATUS false: ${info}${logs ? `\n${logs}` : ''}`);
      return;
    }
    let locs = 0; const names = [];
    try {
      const n = gpp.call(gl, p, ACTIVE) || 0;
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveAttrib(p, i); if (!a || /^gl_/.test(a.name)) continue;
        const c = (COLS[a.type] || 1) * (a.size || 1); locs += c; names.push(c > 1 ? `${a.name}x${c}` : a.name);
      }
    } catch (e) { return; }
    if (locs > S.maxLocs) S.maxLocs = locs;
    if (locs > LIMIT) push('attrib-budget', `program uses ${locs} vertex attribute locations > ${LIMIT} (ANGLE/D3D11 limit): ${names.join(', ')}`);
  }
  for (const C of [G.WebGLRenderingContext, G.WebGL2RenderingContext]) {
    if (!C || !C.prototype || C.prototype.__gpusmoke) continue;
    const P = C.prototype, gpp = P.getProgramParameter, gsp = P.getShaderParameter, link = P.linkProgram, del = P.deleteProgram;
    P.__gpusmoke = true;
    P.linkProgram = function (p) { const r = link.apply(this, arguments); S.programs++; if (seen.has(p)) seen.delete(p); live.set(p, [this, gpp]); return r; };
    P.getProgramParameter = function (p, pname) { const r = gpp.apply(this, arguments); if (pname === LINK && !seen.has(p) && r !== null) check(this, p, gpp); return r; };
    P.getShaderParameter = function (s, pname) {
      const r = gsp.apply(this, arguments);
      if (pname === COMPILE && r === false) { let l = ''; try { l = this.getShaderInfoLog(s) || ''; } catch (e) { /* */ } push('shader-compile', `COMPILE_STATUS false: ${l}`); }
      return r;
    };
    P.deleteProgram = function (p) { try { if (live.has(p)) { check(this, p, gpp); live.delete(p); } } catch (e) { /* */ } return del.apply(this, arguments); };
    // mất context CỐ Ý (WEBGL_lose_context.loseContext — renderer.forceContextLoss, canvas thăm dò) không phải lỗi GPU: đánh dấu canvas
    const gx = P.getExtension;
    if (gx) P.getExtension = function (name) {
      const ext = gx.apply(this, arguments);
      if (ext && /lose_context/i.test(String(name)) && !ext.__gpusmoke && typeof ext.loseContext === 'function') {
        const lc = ext.loseContext, cv = this.canvas; ext.__gpusmoke = true;
        ext.loseContext = function () { if (cv) cv.__gpusmokeIntended = true; return lc.apply(this, arguments); };
      }
      return ext;
    };
  }
  const H = G.HTMLCanvasElement;
  if (H && H.prototype && !H.prototype.__gpusmoke) {
    const gc = H.prototype.getContext; H.prototype.__gpusmoke = true;
    H.prototype.getContext = function (type) {
      const ctx = gc.apply(this, arguments);
      if (ctx && /webgl/i.test(String(type)) && !this.__gpusmokeLost) {
        this.__gpusmokeLost = true;
        const cv = this;
        try { this.addEventListener('webglcontextlost', () => { if (cv.__gpusmokeIntended) return; S.lost++; push('context-lost', 'WebGL context lost (not requested by the page: GPU reset / driver)'); }); } catch (e) { /* */ }
      }
      return ctx;
    };
  }
  S.sweep = () => { for (const [p, v] of live) check(v[0], p, v[1]); return { events: S.events.slice(), programs: S.programs, maxLocs: S.maxLocs, lost: S.lost, started: S.started }; };
}
export const initScript = (cfg) => `(${smokeInit.toString()})(window, ${JSON.stringify({ limit: cfg.attribLimit, appearance: { key: 'hp3d.appearance.v1', value: { gender: 'male' } } })});`;

// ---------------------------------------------------------------- phân loại lỗi / kết luận
export const IGNORE = [/^Failed to load resource\b/i, /WebSocket connection to .* failed/i, /net::ERR_(NAME_NOT_RESOLVED|PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED|CONNECTION_REFUSED|INTERNET_DISCONNECTED)/];
const SOFT_GPU = /SwiftShader|llvmpipe|softpipe|Software Adapter|Basic Render/i;
export const normalize = (msg) => String(msg).replace(/https?:\/\/(127\.0\.0\.1|localhost):\d+/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
export const sigOf = (kind, msg) => `${kind}|${normalize(msg).replace(/0x[0-9a-f]+/gi, 'N').replace(/\d+/g, 'N').slice(0, 240)}`;
export function classify(kind, msg) {
  if (/Too many attributes/i.test(msg)) return 'attribs';
  if (kind === 'console' && /Shader Error|THREE\.WebGLProgram|VALIDATE_STATUS|could not compile|ERROR: \d+:\d+/i.test(msg)) return 'shader';
  return kind;
}
export function collectErrors(raw) {
  const map = new Map();
  for (const e of raw) {
    const msg = normalize(e.msg);
    if (e.kind === 'console' && IGNORE.some((re) => re.test(msg))) continue;
    const kind = classify(e.kind, msg), sig = sigOf(kind, msg), cur = map.get(sig);
    if (cur) cur.count++; else map.set(sig, { kind, msg, sig, count: 1 });
  }
  return [...map.values()];
}
// Trừ lỗi base cũng có (cùng cấu hình); kết luận pass|fail|error. Sửa runs tại chỗ (errors / preexisting).
export function finalize(runs, baseRuns = null) {
  let reason = null;
  for (const r of runs) {
    r.preexisting = r.preexisting || [];
    const b = baseRuns && baseRuns.find((x) => x.id === r.id);
    if (!b) continue;
    const bs = new Set(b.errors.map((e) => e.sig));
    r.preexisting.push(...r.errors.filter((e) => bs.has(e.sig))); r.errors = r.errors.filter((e) => !bs.has(e.sig)); r.baseStarted = b.startedMs != null;
  }
  const soft = runs.map((r) => r.renderer).find((s) => s && SOFT_GPU.test(s));
  if (soft) reason = `not a real GPU (renderer ${soft})`;
  else if (!runs.length) reason = 'no config ran';
  else if (!runs.some((r) => r.startedMs != null) && baseRuns && baseRuns.length && !baseRuns.some((r) => r.startedMs != null)) reason = 'neither the branch nor its base reached the started state (harness/environment problem)';
  const distinct = new Map();
  for (const r of runs) for (const e of r.errors) { const d = distinct.get(e.sig) || { kind: e.kind, msg: e.msg, sig: e.sig, configs: [] }; d.configs.push(r.id); distinct.set(e.sig, d); }
  const errors = [...distinct.values()];
  // cấu hình hỏng vì khung thử (treo, máy chủ tĩnh rớt kết nối 2 lần): có lỗi thật ở chỗ khác ⇒ fail; không thì KHÔNG được nói pass
  const harness = runs.filter((r) => r.harness);
  if (!reason && !errors.length && harness.length) reason = `harness: ${harness.map((r) => r.harness).join('; ').slice(0, 300)}`;
  return { verdict: reason ? 'error' : errors.length ? 'fail' : 'pass', reason, errorCount: errors.length, errors };
}
// Đọc JSON kết quả (cho bộ soát / việc làm tiếp). Ném lỗi khi sai khuôn.
export function parseSmokeJson(text) {
  const j = typeof text === 'string' ? JSON.parse(text) : text;
  if (!j || typeof j !== 'object' || typeof j.tag !== 'string') throw new Error('gpusmoke json: thiếu tag');
  if (!['pass', 'fail', 'error'].includes(j.verdict)) throw new Error(`gpusmoke json: verdict lạ ${j.verdict}`);
  if (!Array.isArray(j.errors) || !Array.isArray(j.runs) || !Number.isInteger(j.errorCount)) throw new Error('gpusmoke json: thiếu errors/runs/errorCount');
  if (j.verdict === 'fail' && j.errorCount !== j.errors.length) throw new Error('gpusmoke json: errorCount khác số lỗi');
  return { tag: j.tag, sha: j.sha, verdict: j.verdict, reason: j.reason || null, errorCount: j.errorCount,
    errors: j.errors.map((e) => ({ kind: e.kind, msg: e.msg, configs: e.configs || [] })), configs: j.runs.map((r) => r.id), renderer: (j.runs.find((r) => r.renderer) || {}).renderer || null };
}

// ---------------------------------------------------------------- cây nhánh / asset (không chạy mã của nhánh)
export function safePath(p) {
  if (!p || p.length > 400 || /[\\:\0-\x1f]/.test(p) || p.startsWith('/')) return false;
  return p.split('/').every((s) => s && s !== '.' && s !== '..' && s.toLowerCase() !== '.git' && !/[. ]$/.test(s));
}
// Xuất cây `sha` vào `dir` qua chỉ mục tạm (GIT_INDEX_FILE) + checkout-index: không worktree, không hook, không đổi cấu hình kho.
export function exportTree(cfg, { sha, dir, include = null, exclude = [], index }) {
  const env = { ...process.env, GIT_INDEX_FILE: index };
  const C = ['-c', 'core.autocrlf=false', '-c', 'core.symlinks=false', '-c', 'filter.lfs.process=', '-c', 'filter.lfs.smudge=', '-c', 'filter.lfs.clean=', '-c', 'filter.lfs.required=false'];
  fs.mkdirSync(path.dirname(index), { recursive: true }); fs.rmSync(index, { force: true });
  try {
    let r = git(cfg, [...C, 'read-tree', sha], { env });
    if (r.status !== 0) throw new Error(`read-tree ${sha}: ${r.stderr.trim().slice(-300)}`);
    r = git(cfg, [...C, 'ls-files', '-s', '-z'], { env });
    if (r.status !== 0) throw new Error(`ls-files: ${r.stderr.trim().slice(-300)}`);
    const keep = [], skipped = [];
    for (const e of r.stdout.split('\0')) {
      const m = e && e.match(/^(\d{6}) [0-9a-f]+ \d\t(.+)$/s); if (!m) continue;
      const [, mode, p] = m;
      if (include && !include.some((pre) => p.startsWith(pre))) continue;
      if (exclude.some((pre) => p.startsWith(pre))) continue;
      if (!/^100(644|755)$/.test(mode) || !safePath(p)) { skipped.push(`${mode} ${p}`); continue; }
      keep.push(p);
    }
    fs.mkdirSync(dir, { recursive: true });
    if (keep.length) {
      r = git(cfg, [...C, 'checkout-index', '-f', '-z', '--stdin', `--prefix=${fwd(path.resolve(dir))}/`], { env, input: `${keep.join('\0')}\0`, timeout: 900000 });
      if (r.status !== 0) throw new Error(`checkout-index: ${r.stderr.trim().slice(-300)}`);
    }
    return { files: keep.length, skipped };
  } finally { fs.rmSync(index, { force: true }); }
}
export function assetsShaFromSource(src) {
  const ms = [...String(src).matchAll(/^[ \t]*(?:export[ \t]+)?const[ \t]+ASSETS_SHA[ \t]*=[ \t]*['"]([0-9a-f]{7,40})['"]/gm)].map((m) => m[1]);
  return new Set(ms).size === 1 ? ms[0] : null;
}
// ASSETS_SHA của cây `sha`, chỉ nhận commit thuộc nhánh asset (như box_codex assetsShaOf).
export function assetsShaOf(cfg, sha) {
  const src = git(cfg, ['show', `${sha}:js/assets.js`]);
  if (src.status !== 0) return { none: 'no js/assets.js' };
  const pin = assetsShaFromSource(src.stdout); if (!pin) return { none: 'no single ASSETS_SHA in js/assets.js' };
  const full = revParse(cfg, pin); if (!full) return { none: `ASSETS_SHA ${pin} not in the repo` };
  const store = ['refs/heads/assets-storage', 'refs/remotes/origin/assets-storage'].find((ref) => revParse(cfg, ref) && isAncestor(cfg, full, ref));
  return store ? { sha: full } : { none: `ASSETS_SHA ${pin} not in assets-storage history` };
}
export function ensureAssets(cfg, sha) {
  const dir = `${cfg.root}/assets/${sha}`;
  if (!fs.existsSync(`${dir}/.complete`)) {
    rmrf(dir);
    exportTree(cfg, { sha, dir, include: ['assets/', 'assets_lite/'], index: `${cfg.root}/assets-${sha.slice(0, 12)}.index` });
    fs.writeFileSync(`${dir}/.complete`, new Date().toISOString());
  }
  const t = new Date(); try { fs.utimesSync(`${dir}/.complete`, t, t); } catch {}
  const all = ls(`${cfg.root}/assets`).filter((d) => d !== sha && fs.existsSync(`${cfg.root}/assets/${d}/.complete`))
    .map((d) => ({ d, t: fs.statSync(`${cfg.root}/assets/${d}/.complete`).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { d } of all.slice(Math.max(0, cfg.keepAssetShas - 1))) rmrf(`${cfg.root}/assets/${d}`);
  return dir;
}
// hard-link mọi tệp của `src` vào `dst` (tệp nhánh đã có thì giữ); khác ổ ⇒ chép.
export function linkTree(src, dst) {
  let linked = 0, kept = 0, copied = 0;
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(src, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (!rel && e.name === '.complete') continue;
      if (e.isDirectory()) { walk(r); continue; }
      if (!e.isFile()) continue;
      const to = path.join(dst, r);
      if (fs.existsSync(to)) { kept++; continue; }
      fs.mkdirSync(path.dirname(to), { recursive: true });
      try { fs.linkSync(path.join(src, r), to); linked++; } catch { fs.copyFileSync(path.join(src, r), to); copied++; }
    }
  };
  walk('');
  return { linked, kept, copied };
}
export function prepareTree(cfg, sha, dir) {
  rmrf(dir);
  const t = exportTree(cfg, { sha, dir, exclude: cfg.excludeTree, index: `${dir}.index` });
  const a = assetsShaOf(cfg, sha);
  const assets = a.sha ? { sha: a.sha, ...linkTree(ensureAssets(cfg, a.sha), dir) } : { none: a.none };
  return { files: t.files, skipped: t.skipped, assets };
}

// ---------------------------------------------------------------- máy chủ tĩnh + Chrome
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
// Máy chủ tĩnh QA của repo = http.server của python (cùng SimpleHTTPRequestHandler như `python -m http.server`), NHƯNG hàng chờ listen 512
// thay vì 5: đo 08/11 trên laptop, game bắn hàng trăm request song song ⇒ Windows TỪ CHỐI kết nối khi hàng chờ đầy (ERR_CONNECTION_REFUSED
// /js/bootguard.js ⇒ không vào được game ⇒ "lỗi" giả). Kiểu MIME ghim (.js không phụ thuộc registry Windows). -I: không đưa cwd/PYTHON* vào
// sys.path; cwd = gpusmoke/ (ngoài cây nhánh).
export const PY_SERVER = [
  'import sys, functools, http.server',
  'class H(http.server.SimpleHTTPRequestHandler):',
  '    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".glb": "model/gltf-binary", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".webp": "image/webp"}',
  '    def log_message(self, *a): pass',
  'class S(http.server.ThreadingHTTPServer):',
  '    request_queue_size = 512',
  '    daemon_threads = True',
  'S(("127.0.0.1", int(sys.argv[1])), functools.partial(H, directory=sys.argv[2])).serve_forever()',
].join('\n');
export async function serve(cfg, dir, { timeoutMs = 20000, port: fixed = null } = {}) {
  fs.mkdirSync(cfg.root, { recursive: true });
  const port = fixed || await freePort();
  const p = spawn(cfg.python, ['-I', '-c', PY_SERVER, String(port), path.resolve(dir)], { cwd: cfg.root, stdio: 'ignore', windowsHide: true });
  let exited = false; p.on('exit', () => { exited = true; }); p.on('error', () => { exited = true; });
  const t0 = Date.now(); let ok = false;
  while (!ok && !exited && Date.now() - t0 < timeoutMs) {
    try { const r = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(2000) }); ok = r.status < 500; await r.arrayBuffer(); } catch { await sleep(300); }
  }
  const stop = () => new Promise((res) => { if (exited) return res(); p.once('exit', () => res()); try { p.kill(); } catch {} setTimeout(res, 5000); });
  if (!ok) { await stop(); throw new Error(`static server did not start (${cfg.python} ${exited ? 'exited' : 'timeout'})`); }
  return { port, stop };
}
// port = cổng máy chủ tĩnh: chỉ nó đi thẳng; <-loopback> bỏ luật ngầm "loopback không qua proxy" của Chrome ⇒ mọi cổng 127.0.0.1 /
// localhost / [::1] khác đi qua proxy chết (127.0.0.1:9) ⇒ hỏng ở tầng mạng (cả fetch/WebSocket từ worker, iframe).
// THỨ TỰ quan trọng (đo 08/11, Chrome thật): "<-loopback>;127.0.0.1:P" = P đi thẳng, cổng khác hỏng; "127.0.0.1:P;<-loopback>" = cả P cũng qua
// proxy chết (ERR_PROXY_CONNECTION_FAILED); chỉ "127.0.0.1:P" (không <-loopback>) = cổng khác VẪN tới được (lỗ cũ).
export function chromeArgs(slotArgs = [], port = null) {
  if (!(Number.isInteger(port) && port > 0 && port < 65536)) throw new Error('chromeArgs: cần cổng máy chủ tĩnh (port)');
  return [...(process.platform === 'win32' ? ['--use-angle=metal', ...slotArgs] : []), '--enable-gpu', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run',
    '--no-default-browser-check', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--proxy-server=http://127.0.0.1:9',
    `--proxy-bypass-list=<-loopback>;127.0.0.1:${port}`, '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--window-size=1300,820'];
}
// Tuỳ chọn launch của Playwright: chromiumSandbox: true (không có ⇒ Playwright thêm --no-sandbox), Chrome có cửa sổ (GPU thật).
export const launchOptions = (cfg, slotArgs, port) => ({ executablePath: cfg.chrome, headless: false, chromiumSandbox: true, args: chromeArgs(slotArgs, port), timeout: 90000 });
const NETWORK_SCHEME = /^(https?|wss?|ftp):$/;
// Chặn trong context: request http(s) khác origin ⇒ abort (đếm run.blocked); WebSocket khác origin ⇒ đóng trước khi mở (run.wsBlocked).
// data:/blob:/about: không bị đụng. Tầng mạng (proxy) vẫn là chốt chính — đây là lớp thứ hai + để đếm.
export async function guardContext(ctx, origin, run = null) {
  const httpBase = `${origin}/`, wsBase = `${origin.replace(/^http/, 'ws')}/`;
  await ctx.route((u) => NETWORK_SCHEME.test(u.protocol) && !u.href.startsWith(httpBase), (r) => { if (run) run.blocked = (run.blocked || 0) + 1; return r.abort('blockedbyclient'); });
  if (typeof ctx.routeWebSocket === 'function') {
    await ctx.routeWebSocket((u) => !u.href.startsWith(wsBase), (ws) => { if (run) run.wsBlocked = (run.wsBlocked || 0) + 1; return ws.close({ code: 1008, reason: 'gpusmoke: blocked' }); });
  } else if (run) run.wsGuard = 'routeWebSocket unavailable (proxy only)';
}
// hẹn giờ phải được huỷ: bản Promise.race + sleep giữ vòng sự kiện thêm ~3,6 phút sau --once (đo 08/11)
export const withTimeout = (p, ms, val) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(() => r(val), ms); })]).finally(() => clearTimeout(t)); };
const ev = (pg, fn, ms = 10000) => withTimeout(pg.evaluate(fn).catch(() => null), ms, null);
async function runConfig(br, cfg, port, conf, shotDir) {
  const origin = `http://127.0.0.1:${port}`, url = buildUrl(port, conf, cfg.time);
  const run = { id: conf.id, tier: conf.tier, gfx2: conf.gfx2, url: url.replace(origin, ''), startedMs: null, external: 0, externalHosts: [], raw: [] };
  const push = (kind, msg) => { if (run.raw.length < 2000) run.raw.push({ kind, msg: String(msg) }); };
  let ctx;
  try {
    ctx = await br.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    await guardContext(ctx, origin, run);
    await ctx.addInitScript({ content: initScript(cfg) });
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => push('pageerror', `${e && e.name ? `${e.name}: ` : ''}${e && e.message}${e && e.stack ? ` @ ${(String(e.stack).split('\n').find((l) => /^\s+at /.test(l)) || '').trim()}` : ''}`));
    pg.on('console', (m) => { const t = m.type(), s = m.text(); if (t === 'error') push('console', s); else if (/Too many attributes/i.test(s)) push('console', s); });
    pg.on('response', (r) => { const u = r.url(); if (u.startsWith(origin) && r.status() >= 400) push('http', `${r.status()} ${new URL(u).pathname}`); });
    pg.on('requestfailed', (q) => { const u = q.url(); if (!u.startsWith(origin)) return; const f = (q.failure() || {}).errorText || ''; if (!/ERR_ABORTED/.test(f)) push('requestfailed', `${f} ${new URL(u).pathname}`); });
    pg.on('request', (q) => { const u = q.url(); if (/^(data|blob):/.test(u) || u.startsWith(origin)) return; run.external++; try { const h = new URL(u).host; if (run.externalHosts.length < 10 && !run.externalHosts.includes(h)) run.externalHosts.push(h); } catch {} });
    pg.on('crash', () => push('crash', 'renderer process crashed'));
    const t0 = Date.now();
    await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: cfg.startTimeoutMs }).catch((e) => push('nav', String(e.message).split('\n')[0]));
    let last = 0;
    while (Date.now() - t0 < cfg.startTimeoutMs && !pg.isClosed()) {
      const s = await ev(pg, () => {
        const S = window.__gpusmoke, ts = document.getElementById('titleScreen'), b = document.getElementById('startBtn');
        return { started: !!(S && S.started) || !!(ts && ts.classList.contains('hidden')), btn: !!b, loading: !!(b && b.classList.contains('loading')) };
      }, 5000);
      if (s && s.started) { run.startedMs = Date.now() - t0; break; }
      // bấm sớm thì game vào ngay khi dựng xong (boot.armStart); bấm lại mỗi 5 s nếu nút đã sẵn mà chưa vào
      if (s && s.btn && (!last || (!s.loading && Date.now() - last > 5000))) { await ev(pg, () => { const b = document.getElementById('startBtn'); if (b) b.click(); }, 5000); last = Date.now(); }
      await sleep(500);
    }
    if (run.startedMs == null) push('start-timeout', `game did not reach the started state within ${cfg.startTimeoutMs / 1000} s`);
    else await sleep(cfg.settleMs);
    const sw = await ev(pg, () => (window.__gpusmoke && window.__gpusmoke.sweep ? window.__gpusmoke.sweep() : null), 30000);
    if (sw) { for (const e of sw.events) push(e.kind, e.msg); run.programs = sw.programs; run.maxAttribLocs = sw.maxLocs; }
    run.hp = await ev(pg, () => (window.__hp ? { tier: window.__hp.tier, gpu: String(window.__hp.gpu || '') } : null));
    run.renderer = await ev(pg, () => {
      try { const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'); const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { return null; }
    });
    if (shotDir && !pg.isClosed()) { fs.mkdirSync(shotDir, { recursive: true }); const f = `${shotDir}/${conf.id}.jpg`; await withTimeout(pg.screenshot({ path: f, type: 'jpeg', quality: 60, timeout: 15000 }).then(() => { run.screenshot = f; }).catch(() => {}), 20000); }
  } catch (e) {
    run.harness = `config ${conf.id}: ${String(e.message).split('\n')[0]}`;
  } finally { if (ctx) await withTimeout(ctx.close().catch(() => {}), 15000); }
  // máy chủ tĩnh CỦA TA từ chối/cắt kết nối = lỗi khung thử, không phải lỗi nhánh (runTree chạy lại cấu hình một lần)
  const flake = run.raw.find((e) => e.kind === 'requestfailed' && NET_FLAKE.test(e.msg));
  if (flake) run.netFlake = flake.msg.slice(0, 200);
  run.errors = collectErrors(run.raw); delete run.raw;
  return run;
}
export const NET_FLAKE = /ERR_CONNECTION_(REFUSED|RESET|CLOSED)|ERR_EMPTY_RESPONSE/;
async function runTree(br, cfg, dir, configs, shotDir, port) {
  const srv = await serve(cfg, dir, { port }), runs = [];
  try {
    for (const c of configs) {
      const cap = cfg.startTimeoutMs + cfg.settleMs + 90000;
      const once = () => withTimeout(runConfig(br, cfg, srv.port, c, shotDir), cap, { id: c.id, tier: c.tier, gfx2: c.gfx2, startedMs: null, harness: `config ${c.id} hung > ${cap / 1000} s`, errors: [] });
      let r = await once();
      if (r.netFlake) {
        const first = r.netFlake; r = await once(); r.retried = first;
        if (r.netFlake) { r.harness = `static server dropped connections twice (${r.netFlake})`; r.harnessErrors = r.errors; r.errors = []; }
      }
      runs.push(r);
    }
  } finally { await srv.stop(); }
  return runs;
}
export function freeGb(dir) { try { const s = fs.statfsSync(dir); return (s.bavail * s.bsize) / 2 ** 30; } catch { return Infinity; } }

// Một lượt khói đầy đủ cho `plan` (từ planEvent). Trả về đối tượng kết quả (verdict pass|fail|error|busy).
export async function smoke(cfg, plan, en, opts = {}) {
  const t0 = Date.now(), outDir = opts.outDir || cfg.out;
  const result = { tag: plan.tag, branch: plan.branch, sha: plan.sha, base: plan.base, job: plan.job && plan.job.path, mode: en.mode, slot: en.slot,
    flags: plan.flags, tiers: cfg.tiers, time: cfg.time, startTimeoutSec: cfg.startTimeoutMs / 1000, gameFiles: plan.gameCount, at: new Date().toISOString(), runs: [], errors: [], errorCount: 0 };
  const fail = (reason, verdict = 'error') => Object.assign(result, { verdict, reason, durationSec: Math.round((Date.now() - t0) / 1000) });
  fs.mkdirSync(cfg.root, { recursive: true });
  if (freeGb(cfg.root) < cfg.minFreeGb) return fail(`disk: < ${cfg.minFreeGb} GB free`);
  let pw, gl;
  try { pw = await import(cfg.pwUrl); } catch { return fail(`playwright-core not found (${cfg.pwUrl}) — cd ${cfg.repo}/tools/qa && npm ci`); }
  try { gl = await import(cfg.gpulockUrl); } catch (e) { return fail(`gpulock.mjs: ${e.message}`); }
  const dir = `${cfg.root}/${plan.tag}`, baseDir = `${cfg.root}/${plan.tag}.base`, configs = matrix(plan.flags, cfg.tiers);
  try {
    const prep = prepareTree(cfg, plan.sha, dir);
    result.tree = { files: prep.files, skipped: prep.skipped.slice(0, 20) }; result.assets = prep.assets;
    let release;
    try { release = await gl.acquireGpu(`gpusmoke ${plan.tag}`, opts.gpuWaitMs ?? cfg.gpuWaitMs, en.slot); } catch (e) { return fail(`gpulock: ${e.message}`, 'busy'); }
    let br;
    try {
      const port = await freePort();   // MỘT cổng cho cây nhánh + cây base: --proxy-bypass-list của Chrome ghim đúng cổng này
      br = await pw.chromium.launch(launchOptions(cfg, gl.gpuChromeArgs ? gl.gpuChromeArgs(en.slot) : [], port));
      result.chrome = br.version(); result.sandbox = true; result.port = port;
      result.runs = await runTree(br, cfg, dir, configs, `${outDir}/${plan.tag}`, port);
      const failing = configs.filter((c) => (result.runs.find((r) => r.id === c.id) || { errors: [] }).errors.length);
      if (failing.length && opts.baseline !== false && plan.base) {
        try {
          const bp = prepareTree(cfg, plan.base, baseDir);
          result.baseline = { sha: plan.base, assets: bp.assets, runs: await runTree(br, cfg, baseDir, failing, null, port) };
        } catch (e) { result.baseline = { sha: plan.base, error: String(e.message).slice(0, 300) }; }
      }
    } catch (e) {
      return fail(`run: ${String(e.message).split('\n')[0]}`);
    } finally { if (br) await withTimeout(br.close().catch(() => {}), 20000); release(); }
  } catch (e) {
    return fail(`prepare: ${String(e.message).split('\n')[0].slice(0, 300)}`);
  } finally { rmrf(dir); rmrf(baseDir); }
  Object.assign(result, finalize(result.runs, result.baseline && result.baseline.runs ? result.baseline.runs : null));
  result.durationSec = Math.round((Date.now() - t0) / 1000);
  return result;
}

// ---------------------------------------------------------------- kế hoạch cho một dòng BOXQ_DONE
export function planEvent(cfg, evt, { force = false } = {}) {
  const job = findJob(cfg, evt.file);
  if (!job) return { skip: `no job file ${evt.file}.done in queue2/queue-vps/queue-vps2` };
  const a = parseJobArgs(job.text), tag = a.tag || tagOfFile(evt.file), branch = `box/${tag}`;
  if (branchFromLog(job.log) === null) return { tag, skip: 'box run made no branch' };
  const sha = revParse(cfg, `refs/heads/${branch}`);
  if (!sha) return { tag, wait: `no branch ${branch} yet` };
  let base = baseShaFromLog(job.log);
  if (base && !isAncestor(cfg, base, sha)) base = null;
  if (!base && a.base) { const r = git(cfg, ['merge-base', sha, a.base]); base = r.status === 0 ? r.stdout.trim() : null; }
  if (!base) return { tag, skip: `cannot resolve the base of ${branch}` };
  const d = git(cfg, ['diff', '--name-only', '-z', '--no-renames', base, sha]);
  if (d.status !== 0) return { tag, skip: `git diff: ${d.stderr.trim().slice(-200)}` };
  const files = d.stdout.split('\0').filter(Boolean), game = gameFiles(files);
  if (!game.length && !force) return { tag, skip: `no game-visible change (${files.length} files)` };
  const texts = [readSafe(a.taskFile)];
  for (const at of a.attach) {
    if (/[\\/]primer\/?$/.test(at)) continue;
    for (const f of ls(at).filter((n) => /\.md$/i.test(n)).slice(0, 20)) { const s = readSafe(`${at}/${f}`); if (s.length < 2e6) texts.push(s); }
  }
  const fl = git(cfg, ['show', `${sha}:js/gfx/flags.js`]);
  const flags = gfx2Flags(texts, cfg.maxFlags, fl.status === 0 ? knownGfx2(fl.stdout) : null);
  return { tag, file: evt.file, rc: evt.rc, branch, sha, base, files: files.length, gameCount: game.length, game: game.slice(0, 40), flags,
    job: { lane: job.lane, path: job.path, taskFile: a.taskFile, attach: a.attach }, eventOffset: evt.offset ?? 0 };
}

// ---------------------------------------------------------------- việc làm tiếp (redo)
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export function writeSums(dir) {
  const files = ls(dir).filter((f) => f !== 'SHA256SUMS' && fs.statSync(`${dir}/${f}`).isFile()).sort();
  fs.writeFileSync(`${dir}/SHA256SUMS`, files.map((f) => `${sha256(`${dir}/${f}`)} *${f}\n`).join(''));
}
// Mọi tag deps.json biết (khoá + phụ thuộc, kể cả việc chỉ mới lên kế hoạch như việc con NK1c của specq).
export function readDepsTags(cfg) {
  const out = new Set();
  try { for (const [k, v] of Object.entries(JSON.parse(readSafe(cfg.deps)) || {})) { out.add(k); if (Array.isArray(v)) for (const x of v) if (typeof x === 'string') out.add(x); } } catch { /* không có / hỏng */ }
  return out;
}
// depsd coi "NOIBO_MERGED <d>(c|F|B)*" là d đã gộp ⇒ tag mới không được là tag deps.json biết, và không được nối dài chuỗi của một tag d
// KHÁC chuỗi của chính việc gốc (G12 → G12cc khớp G12c+"c" ⇒ thả nhầm việc chờ G12c độc lập). Trả lý do hoặc null.
export function depsClash(cand, origin, depsTags) {
  if (depsTags.has(cand)) return `${cand} có trong deps.json`;
  for (const d of depsTags) {
    if (d === cand || !new RegExp(`^${esc(d)}(?:c|F|B)+$`).test(cand)) continue;
    if (!new RegExp(`^${esc(d)}(?:c|F|B)*$`).test(origin)) return `depsd sẽ coi NOIBO_MERGED ${cand} là ${d} (deps.json) đã gộp`;
  }
  return null;
}
export function pickNewTag(cfg, tag, why = []) {
  const names = allQueueNames(cfg), pend = ls(`${cfg.root}/pending`).map((f) => readSafe(`${cfg.root}/pending/${f}`)), depsTags = readDepsTags(cfg);
  for (const cand of [`${tag}c`, `${tag}cc`]) {
    const re = new RegExp(`^\\d+[a-z0-9]*-${esc(cand)}\\.`);
    if (names.some((n) => re.test(n)) || revParse(cfg, `refs/heads/box/${cand}`) || fs.existsSync(`${cfg.jobs}/${cand}.md`)
      || fs.existsSync(`${cfg.attachRoot}/${cand}-in`) || pend.some((s) => s.includes(`"newTag": "${cand}"`))) { why.push(`${cand} đã dùng`); continue; }
    const clash = depsClash(cand, tag, depsTags); if (clash) { why.push(clash); continue; }
    return cand;
  }
  return null;
}
export function readTwins(cfg) {
  try { const v = JSON.parse(readSafe(cfg.twins)); return Array.isArray(v) ? v.filter((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string')) : []; } catch { return []; }
}
export function twinOf(twins, tag) { for (const [a, b] of twins || []) { if (a === tag) return { self: 'A', other: b }; if (b === tag) return { self: 'B', other: a }; } return null; }
// Soát một lần (1 soát + 1 sửa): KHÔNG chuẩn bị việc làm tiếp thứ hai. → lý do (⇒ GPU_SMOKE_ESCALATE) hoặc null.
export function redoBlocked(cfg, tag, { logText = null, twins = null } = {}) {
  for (const f of ls(`${cfg.root}/pending`)) { let p = null; try { p = JSON.parse(readSafe(`${cfg.root}/pending/${f}`)); } catch { /* */ } if (p && p.newTag === tag) return `${tag} là việc làm tiếp gpusmoke của ${p.tag} (chỉ một tầng)`; }
  if (new RegExp(`^GPU_SMOKE_REDO ${esc(tag)} (chuẩn bị|xếp|giữ)`, 'm').test(logText ?? readSafe(cfg.log))) return `${tag} do gpusmoke tạo (final_gate.log)`;
  if (/written by phaseD\/gpusmoke\.mjs/.test(readSafe(`${cfg.jobs}/${tag}.md`).slice(0, 400))) return `${tag} do gpusmoke tạo (đặc tả jobs/${tag}.md)`;
  const tw = twinOf(twins ?? readTwins(cfg), tag), core = tw && tw.self === 'B' ? tw.other : tag;
  if (/(?:F|FU)$/.test(core)) return `${tag} là vòng sửa / việc theo sau (soát một lần: 1 soát + 1 sửa)`;
  return null;
}
// Bản kết quả gửi vào hộp: bỏ đường dẫn máy chủ.
export const boxView = (r) => JSON.parse(JSON.stringify({ ...r, runs: (r.runs || []).map((x) => ({ ...x, screenshot: x.screenshot ? path.basename(x.screenshot) : undefined })) }));
export function buildSpec({ tag, newTag, sha, summary, merged = false, reject = false, renderer = null, mode = 'laptop' }) {
  const A = `/work/attach/${newTag}-in`;
  const errs = summary.errors.slice(0, 20).map((e, i) => `${i + 1}. [${e.kind}] ${String(e.msg).slice(0, 300)} — configs: ${(e.configs || []).join(', ')}`);
  return `# ${newTag} — real-GPU fix of ${tag} (written by phaseD/gpusmoke.mjs ${new Date().toISOString().slice(0, 16).replace('T', ' ')})

Base: current \`noibo\`. Attach: \`${A}/\`. box/${tag} (${String(sha).slice(0, 8)}) boots with errors on a REAL GPU (headful Chrome, ${mode === 'mac' ? 'ANGLE Metal' : 'ANGLE D3D11'}${renderer ? `, renderer "${renderer}"` : ''}) that the box's CPU Chromium (SwiftShader) does not show. Errors that the base also had were already removed from the list below.

## Step 0 — start from the previous work
${merged
    ? `The review MERGED box/${tag} into noibo: \`git apply --reverse --check ${A}/${tag}.patch\` should succeed — then skip the patch and fix on top of noibo.`
    : `If \`git apply --reverse --check ${A}/${tag}.patch\` succeeds, noibo already has it — skip. Otherwise \`git apply --3way --whitespace=nowarn ${A}/${tag}.patch\` (git diff --binary of box/${tag} against its base); resolve conflicts keeping noibo for files the patch does not own and the patch for its own files; commit "áp ${tag} (gpusmoke)".`}
The original spec \`${A}/orig_${tag}.md\` stays BINDING (REQUIRES, Provides, flag rules, acceptance) unless this file narrows it.${reject ? `\nThe review REJECTED box/${tag}: \`${A}/${tag}-REJECT.md\` is binding — fix every finding in it as well.` : ''}

## Fix these real-GPU failures (full detail: \`${A}/GPUSMOKE_${tag}.json\`; config = qaTier × ?gfx2, time 10:00)
${errs.join('\n')}${summary.errors.length > 20 ? `\n… ${summary.errors.length - 20} more in the JSON.` : ''}

For each failure: find the cause in code, fix it, and add a test that FAILS on the step-0 commit and passes after — a Node test where possible (e.g. count vertex-attribute locations of every program layout incl. three.js built-ins, instanceMatrix = 4, and assert ≤ 16; shader-source checks; the code path that threw), plus the box Chromium run with WebGL wrapped so MAX_VERTEX_ATTRIBS reports 16 and any getProgramParameter(LINK_STATUS) = false, console "Shader Error"/"Too many attributes" or pageerror fails, at qaTier 3 and 1 for the default boot and every ?gfx2 config listed above. A feature that cannot render must fall back to the existing look — never "fix" by switching it off silently or by marking tests todo.
Keep everything else (no new scope, no unrelated refactors). Report \`docs/${newTag}_REPORT.md\`: each failure, cause, fix, test; last line \`STATUS: GO\` or \`STATUS: NO-GO: <lý do>\`. The host re-runs this real-GPU smoke on your branch.
`;
}
export function prepareRedo(cfg, result, plan, { outJson = null } = {}) {
  const why = [], newTag = pickNewTag(cfg, plan.tag, why);
  if (!newTag) return { error: `no free continuation tag: ${why.join('; ')}` };
  const attachDir = `${cfg.attachRoot}/${newTag}-in`; fs.mkdirSync(attachDir, { recursive: true });
  const patch = `${attachDir}/${plan.tag}.patch`;
  const d = git(cfg, ['diff', '--binary', '--no-color', '--no-ext-diff', '--no-textconv', `--output=${patch}`, plan.base, plan.sha, '--', '.', ':(exclude)audit']);
  if (d.status !== 0) { rmrf(attachDir); return { error: `git diff: ${d.stderr.trim().slice(-200)}` }; }
  if (fs.statSync(patch).size > cfg.maxPatchMb * 2 ** 20) { rmrf(attachDir); return { error: `patch > ${cfg.maxPatchMb} MB` }; }
  fs.writeFileSync(`${attachDir}/GPUSMOKE_${plan.tag}.json`, JSON.stringify(boxView(result), null, 1));
  const orig = plan.job && plan.job.taskFile; if (orig && fs.existsSync(orig)) fs.copyFileSync(orig, `${attachDir}/orig_${plan.tag}.md`);
  writeSums(attachDir);
  const summary = parseSmokeJson(result), specPath = `${cfg.jobs}/${newTag}.md`;
  fs.mkdirSync(cfg.jobs, { recursive: true });
  fs.writeFileSync(specPath, buildSpec({ tag: plan.tag, newTag, sha: plan.sha, summary, renderer: summary.renderer, mode: result.mode }));
  const p = { tag: plan.tag, newTag, sha: plan.sha, base: plan.base, mode: result.mode, attachDir, specPath, json: outJson, logOffset: plan.eventOffset || 0,
    preparedAt: Date.now(), state: 'prepared' };
  writeAtomic(`${cfg.root}/pending/${plan.tag}.json`, JSON.stringify(p, null, 1));
  return p;
}
// Quyết định xếp việc làm tiếp: logSlice = đoạn log SAU dòng BOXQ_DONE của việc gốc; fullLog = cả log (song sinh có thể gộp TRƯỚC đó).
// → wait (twin = bản kia nếu đang chờ song sinh) | drop {reason} | hold {reason} (soát xong, không gộp: người điều phối quyết) | release {merged}.
export function releaseDecision({ logSlice, fullLog = null, tag, queueNames = [], twins = [], followup = false }) {
  const t = esc(tag), has = (re, text = logSlice) => new RegExp(re, 'm').test(text), all = fullLog ?? logSlice;
  if (has(`^ABANDON ${t}\\b`)) return { action: 'drop', reason: `ABANDON ${tag}` };
  if (has(`^ADV_SKIP ${t} `)) return { action: 'drop', reason: `ADV_SKIP ${tag} (thay thế / chỉ báo cáo / bỏ soát)` };
  const tw = twinOf(twins, tag), o = tw && esc(tw.other);
  if (tw && has(`^NOIBO_MERGED ${o} `, all)) return { action: 'drop', reason: `song sinh ${tw.other} đã gộp` };
  const merged = has(`^NOIBO_MERGED ${t} `);
  if (!merged && !has(`^ADV_DONE ${t} rc=0\\b`)) return { action: 'wait', twin: tw ? tw.other : null };
  const q = (suf) => queueNames.find((n) => new RegExp(`^\\d+[a-z0-9]*-${t}${suf}\\.(job|job\\.hold|sent|running|done)$`).test(n));
  const fix = q('F'); if (fix) return { action: 'drop', reason: `review opened fix round ${fix}` };
  const fu = q('FU'); if (fu || (merged && followup)) return { action: 'drop', reason: `review queued follow-up ${fu || `${tag}-FOLLOWUP.md`}` };
  if (merged) return { action: 'release', merged: true };
  if (tw && !has(`^(NOIBO_MERGED ${o} |ADV_DONE ${o} rc=0\\b|ADV_SKIP ${o} |ABANDON ${o}\\b)`, all)) return { action: 'wait', twin: tw.other };
  return { action: 'hold', reason: `${tag} soát xong mà không gộp (loại / REDO_NEEDED)` };
}
// Không có redo.mjs: viết .job cùng khuôn (chép NEED_MB/CPUS/ARGS của việc gốc, đổi --tag/--task-file/--base, giữ mọi --attach + thêm).
export function writeJobFallback(cfg, { from, newTag, specPath, attachDir }) {
  const re = new RegExp(`^\\d+[a-z0-9]*-${esc(from)}\\.(done|sent|job)$`); let orig = null;
  for (const [lane, dir] of Object.entries(cfg.queues)) for (const f of ls(dir)) if (re.test(f)) { const t = fs.statSync(`${dir}/${f}`).mtimeMs; if (!orig || t > orig.t) orig = { lane, dir, f, t }; }
  if (!orig) return { ok: false, via: 'fallback', error: `no original job for ${from}` };
  const text = readSafe(`${orig.dir}/${orig.f}`), need = (text.match(/^NEED_MB=(\d+)/m) || [])[1], cpus = (text.match(/^CPUS=(\d+)/m) || [])[1];
  let toks = parseJobArgs(text).toks;
  if (!need || !cpus || !toks.length) return { ok: false, via: 'fallback', error: `original ${orig.f} lacks NEED_MB/CPUS/ARGS` };
  const set = (k, v) => { const i = toks.indexOf(`--${k}`); if (i >= 0) toks[i + 1] = v; else { const a = toks.indexOf('--attach'); toks.splice(a >= 0 ? a : toks.length, 0, `--${k}`, v); } };
  set('tag', newTag); set('task-file', specPath); set('base', 'noibo');
  const att = parseJobArgs(text).attach;
  if (!att.some((x) => fwd(x) === fwd(attachDir))) toks.push('--attach', attachDir);
  if (!att.some((x) => /[\\/]primer\/?$/.test(x))) toks.push('--attach', cfg.primer);
  toks = toks.map(fwd);
  const missing = toks.filter((x, i) => toks[i - 1] === '--attach' && !fs.existsSync(x));
  if (missing.length) return { ok: false, via: 'fallback', error: `attach dir missing: ${missing.join(' ')}` };
  const out = `${orig.dir}/09-${newTag}.job`;
  try { fs.writeFileSync(out, `# REDO ${newTag} from ${from} (${orig.f}) - gpusmoke fallback ${hm()}\nNEED_MB=${need}\nCPUS=${cpus}\nARGS=(${toks.join(' ')})\n`, { flag: 'wx' }); } catch (e) { return { ok: false, via: 'fallback', error: e.message }; }
  appendLog(cfg, `QUEUED ${newTag} from ${from} (gpusmoke) ${hm()}`);
  return { ok: true, via: 'fallback', path: out, lane: orig.lane };
}
async function queueJob(cfg, p) {
  if (fs.existsSync(cfg.redoPath)) {
    let mod = null; try { mod = await import(`${pathToFileURL(cfg.redoPath).href}?m=${fs.statSync(cfg.redoPath).mtimeMs}`); } catch { mod = null; }
    if (mod && typeof mod.redo === 'function' && typeof mod.config === 'function') {
      try {
        const r = mod.redo({ from: p.tag, tag: p.newTag, taskFile: p.specPath, base: 'noibo', addAttach: [p.attachDir], wait: '' }, mod.config({ work: cfg.work, git: cfg.repo }));
        return { ok: true, via: 'redo.mjs', path: r.path, lane: r.lane };
      } catch (e) { return { ok: false, via: 'redo.mjs', error: (e.errors || [e.message]).join(' | ').slice(0, 600) }; }
    }
  }
  return writeJobFallback(cfg, { from: p.tag, newTag: p.newTag, specPath: p.specPath, attachDir: p.attachDir });
}
export async function releasePending(cfg, { force = null } = {}) {
  const dir = `${cfg.root}/pending`, done = [];
  for (const f of ls(dir).filter((n) => n.endsWith('.json'))) {
    let p; try { p = JSON.parse(readSafe(`${dir}/${f}`)); } catch { continue; }
    if (p.state !== 'prepared' || (force && p.tag !== force)) continue;
    let buf = Buffer.alloc(0); try { buf = fs.readFileSync(cfg.log); } catch {}
    const slice = buf.subarray(Math.min(p.logOffset || 0, buf.length)).toString('utf8');
    const dec = force ? { action: 'release', merged: new RegExp(`^NOIBO_MERGED ${esc(p.tag)} `, 'm').test(slice) }
      : releaseDecision({ logSlice: slice, fullLog: buf.toString('utf8'), tag: p.tag, queueNames: allQueueNames(cfg), twins: readTwins(cfg), followup: fs.existsSync(`${cfg.jobs}/${p.tag}-FOLLOWUP.md`) });
    const save = () => writeAtomic(`${dir}/${f}`, JSON.stringify(p, null, 1));
    if (dec.action === 'wait') {
      if (!p.stallLogged && Date.now() - p.preparedAt > cfg.stallMs) {
        const h = Math.round(cfg.stallMs / 3600000);
        appendLog(cfg, dec.twin
          ? `STALL gpusmoke ${p.newTag}: ${p.tag} là song sinh của ${dec.twin} (twinpick có thể đang giữ) — chưa có kết quả soát sau ${h} giờ; KHÔNG --release (${dec.twin} gộp ⇒ việc tự bỏ; cả hai không gộp ⇒ giữ cho người điều phối) ${hm()}`
          : `STALL gpusmoke ${p.newTag}: chưa có ADV_DONE/NOIBO_MERGED ${p.tag} sau ${h} giờ — xếp ngay: node phaseD/gpusmoke.mjs --release ${p.tag} ${hm()}`);
        p.stallLogged = true; save();
      }
      continue;
    }
    if (dec.action === 'hold') {
      if (!p.holdLogged) {
        p.holdLogged = true; p.holdReason = dec.reason; save();
        appendLog(cfg, `GPU_SMOKE_REDO ${p.newTag} giữ: ${dec.reason} — KHÔNG tự xếp (người điều phối viết việc làm lại của mình): đính ${p.json || `jobs-out/GPUSMOKE/${p.tag}.json`} hoặc ${p.attachDir}, hay node phaseD/gpusmoke.mjs --release ${p.tag} ${hm()}`);
      }
      continue;
    }
    if (dec.action === 'drop') {
      p.state = 'dropped'; p.reason = dec.reason; save();
      appendLog(cfg, `GPU_SMOKE_REDO ${p.newTag} bỏ: ${dec.reason} — đưa jobs-out/GPUSMOKE/${p.tag}.json cho vòng sửa đó ${hm()}`);
      done.push(p); continue;
    }
    const rej = `${cfg.jobs}/${p.tag}-REJECT.md`, reject = !dec.merged && fs.existsSync(rej) && fs.statSync(rej).mtimeMs > p.preparedAt - 6 * 3600000;
    if (reject) { fs.copyFileSync(rej, `${p.attachDir}/${p.tag}-REJECT.md`); writeSums(p.attachDir); }
    let summary; try { summary = parseSmokeJson(readSafe(`${p.attachDir}/GPUSMOKE_${p.tag}.json`)); } catch (e) { p.state = 'refused'; p.reason = e.message; save(); appendLog(cfg, `GPU_SMOKE_REDO ${p.newTag} lỗi: ${e.message} ${hm()}`); continue; }
    fs.writeFileSync(p.specPath, buildSpec({ tag: p.tag, newTag: p.newTag, sha: p.sha, summary, merged: dec.merged, reject, renderer: summary.renderer, mode: p.mode }));
    const q = await queueJob(cfg, p);
    if (q.ok) { p.state = 'queued'; p.job = q.path; p.via = q.via; save(); appendLog(cfg, `GPU_SMOKE_REDO ${p.newTag} xếp ${q.via} làn ${q.lane}${dec.merged ? ' (nhánh đã gộp — sửa trên noibo)' : reject ? ' (+REJECT)' : ''} ${hm()}`); }
    else { p.state = 'refused'; p.reason = q.error; save(); appendLog(cfg, `GPU_SMOKE_REDO ${p.newTag} không xếp được (${q.via}): ${q.error} — sửa rồi node phaseD/gpusmoke.mjs --release ${p.tag} sau khi đổi state=prepared trong gpusmoke/pending/${p.tag}.json ${hm()}`); }
    done.push(p);
  }
  return done;
}

// ---------------------------------------------------------------- xử lý một dòng / daemon / CLI
export function parseEnabled(text) {
  const t = String(text).toLowerCase(), mode = /\bmac\b/.test(t) ? 'mac' : /\blaptop\b/.test(t) ? 'laptop' : null;
  return mode ? { mode, slot: /\bdgpu\b/.test(t) ? 'dgpu' : 'igpu' } : null;
}
export const readEnabled = (cfg) => (fs.existsSync(cfg.enabled) ? parseEnabled(readSafe(cfg.enabled)) : null);
function writeResult(cfg, res, outDir) { const f = `${outDir}/${res.tag}.json`; writeAtomic(f, JSON.stringify(res, null, 1)); return f; }
export async function handle(cfg, plan, en, o = {}) {
  const res = await (o.smokeFn || smoke)(cfg, plan, en, o);   // smokeFn: chỉ cho test
  if (res.verdict === 'busy') return res;
  const outDir = o.outDir || cfg.out, json = writeResult(cfg, res, outDir);
  const head = res.verdict === 'error' ? `GPU_SMOKE ${plan.tag} error ${String(res.reason).slice(0, 160)}` : `GPU_SMOKE ${plan.tag} ${res.verdict} ${res.errorCount} errors`;
  if (!o.noLog) appendLog(cfg, `${head} ${hm()}`);
  console.log(`${head} → ${json}`);
  if (res.verdict === 'fail' && !o.noRedo) {
    const blocked = redoBlocked(cfg, plan.tag);
    if (blocked) {
      const line = `GPU_SMOKE_ESCALATE ${plan.tag} ${res.errorCount} lỗi GPU thật, KHÔNG chuẩn bị việc làm tiếp: ${blocked} — người điều phối quyết (${json})`;
      if (!o.noLog) appendLog(cfg, `${line} ${hm()}`);
      console.log(line);
      return res;
    }
    const p = prepareRedo(cfg, res, plan, { outJson: json });
    const line = p.error ? `GPU_SMOKE_REDO ${plan.tag} không chuẩn bị được: ${p.error}` : `GPU_SMOKE_REDO ${p.newTag} chuẩn bị (${p.attachDir}, ${p.specPath}) — xếp sau khi soát ${plan.tag} xong, bỏ nếu có vòng sửa ${plan.tag}F`;
    if (!o.noLog) appendLog(cfg, `${line} ${hm()}`);
    console.log(line);
  }
  return res;
}
function loadState(cfg) { try { return { queue: [], done: {}, ...JSON.parse(readSafe(cfg.state)) }; } catch { return { queue: [], done: {} }; } }
function readNew(cfg, st) {
  let size = 0; try { size = fs.statSync(cfg.log).size; } catch { return []; }
  if (st.offset == null || st.offset > size) { st.offset = size; return []; }   // lần đầu / log bị cắt: chỉ xét từ bây giờ
  if (size === st.offset) return [];
  const fd = fs.openSync(cfg.log, 'r'), buf = Buffer.alloc(size - st.offset);
  try { fs.readSync(fd, buf, 0, buf.length, st.offset); } finally { fs.closeSync(fd); }
  const { events, consumed } = parseDoneEvents(buf, st.offset); st.offset += consumed;
  return events;
}
function cleanupLeftovers(cfg) {
  for (const d of ls(cfg.root)) {
    if (['assets', 'pending'].includes(d)) continue;
    const p = `${cfg.root}/${d}`; try { if (Date.now() - fs.statSync(p).mtimeMs > 4 * 3600000) rmrf(p); } catch {}
  }
}
async function daemon(cfg) {
  const old = +(readSafe(cfg.pidFile).trim() || 0);
  if (old && old !== process.pid && alive(old)) { console.error(`gpusmoke: daemon đã chạy (pid ${old})`); return 3; }
  fs.writeFileSync(cfg.pidFile, String(process.pid)); fs.mkdirSync(cfg.root, { recursive: true }); cleanupLeftovers(cfg);
  const st = loadState(cfg); readNew(cfg, st); writeAtomic(cfg.state, JSON.stringify(st, null, 1));
  console.log(`gpusmoke: daemon pid ${process.pid}, log offset ${st.offset}, ${readEnabled(cfg) ? `BẬT ${JSON.stringify(readEnabled(cfg))}` : 'TẮT (không có phaseD/gpusmoke.enabled laptop|mac)'}`);
  for (;;) {
    const en = readEnabled(cfg), evs = readNew(cfg, st);
    if (!en) st.queue = [];
    else for (const e of evs) if (!st.queue.some((q) => q.file === e.file && q.offset === e.offset)) st.queue.push({ ...e, seenAt: Date.now(), tries: 0 });
    writeAtomic(cfg.state, JSON.stringify(st, null, 1));
    try { await releasePending(cfg); } catch (e) { console.error(`gpusmoke: release: ${e.message}`); }
    const e = en && st.queue.shift();
    if (e) {
      let plan; try { plan = planEvent(cfg, e); } catch (err) { plan = { tag: e.tag, skip: `plan: ${err.message}` }; }
      if (plan.wait) {
        if (Date.now() - e.seenAt < cfg.branchWaitMs) st.queue.push(e); else appendLog(cfg, `GPU_SMOKE ${e.tag} skip ${plan.wait} sau ${Math.round(cfg.branchWaitMs / 60000)} phút ${hm()}`);
      } else if (plan.skip) appendLog(cfg, `GPU_SMOKE ${plan.tag || e.tag} skip ${plan.skip} ${hm()}`);
      else if (st.done[`${plan.tag}@${plan.sha}`]) { /* đã khói đúng commit này */ }
      else {
        const res = await handle(cfg, plan, en).catch((err) => ({ verdict: 'error', reason: err.message }));
        if (res.verdict === 'busy') {
          if (++e.tries < 3) st.queue.push(e); else appendLog(cfg, `GPU_SMOKE ${plan.tag} skip gpulock bận ${e.tries} lần ${hm()}`);
        } else {
          st.done[`${plan.tag}@${plan.sha}`] = res.verdict;
          const ks = Object.keys(st.done); for (const k of ks.slice(0, Math.max(0, ks.length - 500))) delete st.done[k];
        }
      }
      writeAtomic(cfg.state, JSON.stringify(st, null, 1));
      continue;
    }
    await sleep(cfg.pollMs);
  }
}
export function parseCli(argv) {
  const o = {}, val = (i) => argv[i + 1];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--once' || a === '--release' || a === '--out-dir' || a === '--mode' || a === '--gpu' || a === '--gpu-wait-sec') {
      const v = val(i); if (v === undefined || v.startsWith('--')) throw new Error(`${a}: thiếu giá trị`); i++;
      if (a === '--once') o.once = v; else if (a === '--release') o.release = v; else if (a === '--out-dir') o.outDir = fwd(path.resolve(v));
      else if (a === '--mode') { if (!/^(laptop|mac)$/.test(v)) throw new Error('--mode laptop|mac'); o.mode = v; }
      else if (a === '--gpu') { if (!/^(igpu|dgpu)$/.test(v)) throw new Error('--gpu igpu|dgpu'); o.gpu = v; }
      else { if (!(+v > 0)) throw new Error('--gpu-wait-sec > 0'); o.gpuWaitMs = +v * 1000; }
    } else if (['--no-redo', '--no-log', '--force', '--dry', '--no-baseline', '--help'].includes(a)) o[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = true;
    else throw new Error(`tham số lạ: ${a}`);
  }
  if (o.once && !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(o.once)) throw new Error(`--once ${o.once}: tag lạ`);
  return o;
}
async function main() {
  let o; try { o = parseCli(process.argv.slice(2)); } catch (e) { console.error(`gpusmoke: ${e.message}`); return 2; }
  const cfg = config();
  if (o.help) { const L = readSafe(fileURLToPath(import.meta.url)).split('\n'), end = L.findIndex((l, i) => i > 0 && !l.startsWith('//')); console.log(L.slice(1, end).join('\n')); return 0; }
  if (o.release) { const r = await releasePending(cfg, { force: o.release }); console.log(r.length ? r.map((p) => `${p.newTag}: ${p.state}${p.job ? ` ${p.job}` : ''}${p.reason ? ` (${p.reason})` : ''}`).join('\n') : `không có việc chuẩn bị (state=prepared) cho ${o.release}`); return r.some((p) => p.state === 'queued') ? 0 : 1; }
  if (!o.once) return daemon(cfg);
  const file = findJobFileByTag(cfg, o.once);
  if (!file) { console.error(`gpusmoke: không thấy NNN-${o.once}.done trong queue2/queue-vps/queue-vps2`); return 2; }
  let offset = 0; const lg = (() => { try { return fs.readFileSync(cfg.log); } catch { return Buffer.alloc(0); } })();
  const i = lg.lastIndexOf(Buffer.from(`\nBOXQ_DONE ${file} `)); if (i >= 0) offset = i + 1;
  const plan = planEvent(cfg, { file, rc: 0, offset }, { force: o.force });
  if (o.dry || plan.skip || plan.wait) { console.log(JSON.stringify(plan, null, 1)); return plan.skip || plan.wait ? 1 : 0; }
  const en = readEnabled(cfg) || { mode: process.platform === 'darwin' ? 'mac' : 'laptop', slot: process.env.HPW_GPU === 'dgpu' ? 'dgpu' : 'igpu' };
  if (o.mode) en.mode = o.mode; if (o.gpu) en.slot = o.gpu;
  const res = await handle(cfg, plan, en, { noLog: o.noLog, noRedo: o.noRedo, outDir: o.outDir, baseline: !o.noBaseline, gpuWaitMs: o.gpuWaitMs });
  if (res.verdict === 'busy') console.log(`GPU_SMOKE ${plan.tag} busy: ${res.reason}`);
  return res.verdict === 'pass' ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { if (typeof c === 'number') process.exitCode = c; });
