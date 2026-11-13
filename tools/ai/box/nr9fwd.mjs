// nr9fwd.mjs — bộ lọc HTTP của làn hộp "9r" (13/11/2026). Chạy trong container hp-box-9r (CHỈ ở mạng hp-box-9r-net --internal,
// uid 0 không capability, rootfs chỉ đọc, ảnh hp-box:proxy1 = node:24 thuần). Hộp gọi http://hp-box-9r:20128/v1 (HTTP thường, mạng nội bộ);
// bộ lọc CHỈ chuyển:
//   POST /v1/responses, POST /v1/responses/compact, GET /v1/models
// tới socket UNIX /run/9r/nr.sock (= /srv/hp/9r/sock/nr.sock trên VPS, do `ssh -R` của laptop nr_mac.mjs mở → laptop 127.0.0.1:20127 →
// 9Router của chủ dự án trên Mac 127.0.0.1:20128). Mọi đường khác ⇒ 403: dashboard/API quản trị 9Router (/api/*, trả lời mọi request
// "cục bộ" — qua đường hầm request luôn là cục bộ), CONNECT, absolute-form, %-mã hoá, //, /./, /../. Authorization luôn đổi thành
// "Bearer local" (9Router không cần khoá thật; không khoá nào đi vào hộp), bỏ X-Forwarded-*/Forwarded/X-Real-IP/Proxy-*.
// Không phụ thuộc gói ngoài. Nhật ký JSON mỗi request ra stdout (docker logs hp-box-9r; không thân request/response).
// Test: node --test C:/Users/Admin/hp-world-work/phaseD/box/9r/box_9r.test.mjs
import http from 'node:http';
import { pathToFileURL } from 'node:url';

export const ROUTES = [['POST', /^\/v1\/responses(?:\/compact)?$/], ['GET', /^\/v1\/models$/]];
export function allowed(method, url) {
  if (typeof url !== 'string' || url.length > 2048 || !url.startsWith('/')) return false;
  const q = url.indexOf('?'), p = q < 0 ? url : url.slice(0, q);
  if (/[%\\]|\/\/|\/\.\.?(?:\/|$)/.test(p)) return false;
  return ROUTES.some(([m, re]) => m === method && re.test(p));
}
const DROP_REQ = new Set(['host', 'authorization', 'connection', 'keep-alive', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'forwarded', 'x-real-ip', 'expect']);
export function upstreamHeaders(h) {
  const o = {};
  for (const [k, v] of Object.entries(h || {})) {
    const lk = k.toLowerCase();
    if (DROP_REQ.has(lk) || lk.startsWith('x-forwarded-') || lk.startsWith('proxy-')) continue;
    o[lk] = v;
  }
  o.host = '127.0.0.1:20128';
  o.authorization = 'Bearer local';
  return o;
}
const DROP_RES = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'trailer', 'proxy-authenticate']);
export const downstreamHeaders = (h) => Object.fromEntries(Object.entries(h || {}).filter(([k]) => !DROP_RES.has(k.toLowerCase())));

const stdoutLog = (o) => process.stdout.write(JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n');
export function createForwarder({ sock = process.env.NR9_SOCK || '/run/9r/nr.sock', maxBody = Number(process.env.NR9_MAX_BODY_MB || 48) * 2 ** 20,
  maxConn = Number(process.env.NR9_MAX_CONN || 64), log = stdoutLog } = {}) {
  const srv = http.createServer((req, res) => {
    const t0 = Date.now(), from = req.socket.remoteAddress, target = `${req.method} ${String(req.url).slice(0, 160)}`;
    if (!allowed(req.method, req.url)) {
      log({ from, target, ok: false, reason: 'denied' });
      res.writeHead(403, { 'content-type': 'text/plain', connection: 'close' }); res.end('denied by hp-box-9r\n'); req.resume(); return;
    }
    let up = 0, down = 0, status = 0, finished = false, closed = false;
    const ureq = http.request({ socketPath: sock, method: req.method, path: req.url, headers: upstreamHeaders(req.headers), agent: false }, (ures) => {
      status = ures.statusCode;
      res.writeHead(ures.statusCode, downstreamHeaders(ures.headers));
      log({ from, target, ok: true, reason: 'open', status });
      ures.on('data', (d) => { down += d.length; });
      ures.on('end', () => { finished = true; });
      ures.on('error', () => res.destroy());
      ures.pipe(res);
    });
    ureq.on('error', (e) => {
      log({ from, target, ok: false, reason: `upstream ${e.code || e.message}` });
      if (!res.headersSent) { res.writeHead(502, { 'content-type': 'text/plain', connection: 'close' }); res.end('9router tunnel unavailable\n'); } else res.destroy();
    });
    req.on('data', (d) => {
      up += d.length;
      if (up > maxBody && !closed) {
        closed = true; log({ from, target, ok: false, reason: 'body-too-big', up }); ureq.destroy();
        if (!res.headersSent) { res.writeHead(413, { connection: 'close' }); res.end(); }
        req.destroy();
      }
    });
    req.pipe(ureq);
    res.on('close', () => { if (!finished) ureq.destroy(); log({ from, target, ok: true, reason: 'close', status, up, down, ms: Date.now() - t0 }); });
  });
  // CONNECT / Upgrade không bao giờ được chuyển (không đường hầm TCP nào ra khỏi mạng hộp)
  const refuse = (kind) => (req, s) => { log({ from: s.remoteAddress, target: `${kind} ${String(req.url).slice(0, 160)}`, ok: false, reason: 'denied' }); s.end('HTTP/1.1 403 Denied\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); };
  srv.on('connect', refuse('CONNECT'));
  srv.on('upgrade', refuse('UPGRADE'));
  srv.on('clientError', (e, s) => { try { s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); } catch {} });
  srv.maxConnections = maxConn;
  srv.headersTimeout = 30000; srv.requestTimeout = 0; srv.timeout = 0; srv.keepAliveTimeout = 65000;
  return srv;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.NR9_PORT || 20128);
  const srv = createForwarder();
  srv.on('error', (e) => { stdoutLog({ fatal: e.message }); process.exit(1); });
  srv.listen(port, '0.0.0.0', () => stdoutLog({ listen: port, sock: process.env.NR9_SOCK || '/run/9r/nr.sock', routes: ROUTES.map(([m, re]) => `${m} ${re.source}`) }));
  process.on('SIGTERM', () => process.exit(0));
}
