// net/worker_main.js — D2-5: the code that runs INSIDE each WebSocket worker thread. It owns a uWS App fed by the
// main App through addChildAppDescriptor and never touches the simulation: every socket event goes into the IN ring
// (SharedArrayBuffer), every byte to send arrives in the OUT ring. Upgrade guards and HTTP handlers live on the main
// thread: this file only forwards them over postMessage (a new socket costs one round trip; HTTP is low volume) and
// completes the uWS async upgrade / HTTP response when the answer arrives.
//
// TRAP: a worker that exits while its uWS App/listen socket is alive ABORTS THE WHOLE PROCESS on Windows (libuv
// "uv_loop_close() while having open handles"), so every fatal path closes the app and the listen socket first and then
// lets the thread end by itself (process.exitCode = 1 — never process.exit()).
import { parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { RING, C, IN_KIND, OUT_KIND, SAB_IN, SAB_OUT, SAB_PENDING, SAB_BUFFERED, ringViews, ringRead, ringWrite, ringEmpty } from './workers.js';

const require = createRequire(import.meta.url);
const STATUS = { 400: 'Bad Request', 403: 'Forbidden', 404: 'Not Found', 408: 'Request Timeout', 413: 'Payload Too Large', 429: 'Too Many Requests', 500: 'Internal Server Error', 503: 'Service Unavailable' };

const { id: workerId, sab, limits, trustProxy, bodyLimit } = workerData;
const ctrl = new Int32Array(sab, 0, 16);
const slotPending = new Int32Array(sab, SAB_PENDING, RING.MAX_CONNS);
const slotBuffered = new Int32Array(sab, SAB_BUFFERED, RING.MAX_CONNS);
const inRing = ringViews(sab, SAB_IN, RING.IN_BYTES);
const outRing = ringViews(sab, SAB_OUT, RING.OUT_BYTES);
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const EMPTY = new Uint8Array(0);

let uWS = null;
try { uWS = require('uWebSockets.js'); } catch { /* fatal below */ }

let app = null, listenTok = null, stopping = false, crashed = false;
const wsByWcid = new Map();
const slotByWcid = new Map();
const freeSlots = [];        // per-connection accounting slots (wcid & mask can collide after 4096 accepts)
for (let i = RING.MAX_CONNS - 1; i >= 0; i--) freeSlots.push(i);
const pendingUpg = new Map();
const pendingHttp = new Map();
const pendingIn = [];        // IN-ring records that did not fit yet (never dropped)
const paused = new Set();    // sockets paused because the IN ring was full
let upgSeq = 0, httpSeq = 0, wcidSeq = 1;
let inWakeQueued = false, flushQueued = false, outDrainQueued = false;

function quit(msg) {
  if (crashed) return;
  crashed = true;
  stopping = true;                       // let outLoop() leave its Atomics.waitAsync — an awaited timer keeps the thread alive
  try { Atomics.add(ctrl, C.OUT_WAKE, 1); Atomics.notify(ctrl, C.OUT_WAKE, 1); } catch { /* gone */ }
  try { parentPort.postMessage({ t: 'fatal', msg: String(msg || 'fatal') }); } catch { /* gone */ }
  try { if (listenTok) uWS?.us_listen_socket_close(listenTok); } catch { /* gone */ }
  try { app?.close(); } catch { /* gone */ }
  listenTok = null; app = null;
  try { parentPort.close(); } catch { /* gone */ }
  process.exitCode = 1;
}

process.on('uncaughtException', (e) => quit(e && e.message ? e.message : e));
process.on('unhandledRejection', (e) => quit(e && e.message ? e.message : e));

if (!uWS || typeof uWS.App !== 'function') {
  quit('uWebSockets.js unavailable in the worker thread');
} else {
  start();
}

// Same semantics as clientIp() in net/transport.js: the Cloudflare header only when TRUST_PROXY=cloudflare; uWS prints
// IPv4-mapped IPv6 in full form.
function clientIp(headers, remote) {
  let s = trustProxy === 'cloudflare' && headers['cf-connecting-ip'] ? String(headers['cf-connecting-ip']).trim() : String(remote || '');
  if (s.startsWith('::ffff:')) s = s.slice(7);
  const m = s.match(/^(?:0{1,4}:){5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (m) {
    const a = parseInt(m[1], 16), b = parseInt(m[2], 16);
    s = `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
  }
  return s;
}

function notifyIn() {
  if (inWakeQueued) return;
  inWakeQueued = true;
  queueMicrotask(() => {
    inWakeQueued = false;
    Atomics.add(ctrl, C.IN_WAKE, 1);
    Atomics.notify(ctrl, C.IN_WAKE, 1);
  });
}

function scheduleFlush() {
  if (flushQueued) return;
  flushQueued = true;
  setTimeout(flushPending, 2);
}

// Write one event into the IN ring, keeping per-connection order. When the ring is full the record is kept in a local
// queue and the socket is paused (NO message may be dropped); the queue is retried until the main thread drains.
function enqueue(wcid, kind, payload, ws) {
  if (crashing()) return;
  if (!pendingIn.length && ringWrite(inRing, ctrl, C.IN_HEAD, C.IN_TAIL, wcid, kind, payload)) { notifyIn(); return; }
  pendingIn.push({ wcid, kind, payload });
  Atomics.store(ctrl, C.IN_FULL, 1);
  if (ws) { try { ws.pause(); paused.add(wcid); } catch { /* closed */ } }
  scheduleFlush();
}

function crashing() { return stopping || crashed; }

function flushPending() {
  flushQueued = false;
  let wrote = false;
  while (pendingIn.length) {
    const p = pendingIn[0];
    if (!ringWrite(inRing, ctrl, C.IN_HEAD, C.IN_TAIL, p.wcid, p.kind, p.payload)) break;
    pendingIn.shift();
    wrote = true;
  }
  if (wrote) notifyIn();
  if (pendingIn.length) { scheduleFlush(); return; }
  Atomics.store(ctrl, C.IN_FULL, 0);
  for (const wcid of paused) {
    const ws = wsByWcid.get(wcid);
    if (ws) { try { ws.resume(); } catch { /* closed */ } }
  }
  paused.clear();
}

function bufferedOf(ws) {
  try { const n = ws.getBufferedAmount(); return n > 0 ? Math.min(n, 0x7fffffff) : 0; } catch { return 0; }
}

function handleOut(rec) {
  const slot = slotByWcid.get(rec.connId);
  const ws = wsByWcid.get(rec.connId);
  if (rec.kind === OUT_KIND.SEND) {
    if (ws) {
      let r;
      try { r = ws.send(rec.view, true, false); } catch { r = 2; }
      if (r === 2) { try { ws.close(); } catch { /* gone */ } }
      if (slot !== undefined) Atomics.store(slotBuffered, slot, bufferedOf(ws));
    }
  } else if (rec.kind === OUT_KIND.CLOSE) {
    if (ws) {
      const code = rec.view.length >= 2 ? (rec.view[0] | (rec.view[1] << 8)) : 1000;
      const reason = rec.view.length > 2 ? decoder.decode(rec.view.subarray(2)) : '';
      try { ws.end(code, reason); } catch { /* gone */ }
    }
    if (slot !== undefined) Atomics.store(slotBuffered, slot, 0);
  } else if (rec.kind === OUT_KIND.TERMINATE) {
    if (ws) { try { ws.close(); } catch { /* gone */ } }
    if (slot !== undefined) Atomics.store(slotBuffered, slot, 0);
  } else if (rec.kind === OUT_KIND.FREE) {
    if (slot !== undefined) {                 // main saw the CLOSE: every queued SEND for this conn is behind us
      Atomics.store(slotPending, slot, 0);
      Atomics.store(slotBuffered, slot, 0);
      slotByWcid.delete(rec.connId);
      freeSlots.push(slot);
    }
  }
  if (rec.kind === OUT_KIND.SEND && slot !== undefined) Atomics.sub(slotPending, slot, rec.len);   // no longer in the ring
}

function drainOut() {
  outDrainQueued = false;
  let n = 0;
  for (;;) {
    if (stopping) return;
    const rec = ringRead(outRing, ctrl, C.OUT_HEAD, C.OUT_TAIL);
    if (!rec) break;
    handleOut(rec);
    if ((++n & 63) === 0) break;          // give the uWS loop a turn under a burst
  }
  flushPending();                          // the main thread may have freed IN-ring space
  if (!ringEmpty(ctrl, C.OUT_HEAD, C.OUT_TAIL) && !outDrainQueued && !stopping) {
    outDrainQueued = true;
    setImmediate(drainOut);
  }
}

async function outLoop() {
  while (!stopping) {
    drainOut();
    if (stopping) return;
    if (!ringEmpty(ctrl, C.OUT_HEAD, C.OUT_TAIL)) {
      await new Promise((r) => setImmediate(r));       // let the uWS loop turn instead of spinning
      continue;
    }
    const seq = Atomics.load(ctrl, C.OUT_WAKE);
    if (!ringEmpty(ctrl, C.OUT_HEAD, C.OUT_TAIL)) continue;
    const r = Atomics.waitAsync(ctrl, C.OUT_WAKE, seq, 1000);
    if (r.async) await r.value;
  }
}

function start() {
  app = uWS.App();
  app.ws('/*', {
    compression: uWS.DISABLED,
    maxPayloadLength: limits.maxPayload,
    idleTimeout: limits.idleTimeout,
    maxBackpressure: limits.maxBackpressure,
    closeOnBackpressureLimit: true,
    sendPingsAutomatically: true,
    upgrade(res, req, context) {
      if (crashing()) { try { res.cork(() => res.writeStatus('503 Service Unavailable').end('shutdown')); } catch { /* gone */ } return; }
      const headers = {};
      req.forEach((k, v) => { headers[k] = v; });
      const path = req.getUrl();
      const ip = clientIp(headers, decoder.decode(res.getRemoteAddressAsText()));
      const origin = headers.origin || '';
      const n = ++upgSeq;
      const p = {
        res, context, aborted: false, path, ip, origin,
        key: headers['sec-websocket-key'], protocol: headers['sec-websocket-protocol'] || '', extensions: headers['sec-websocket-extensions'] || '',
      };
      pendingUpg.set(n, p);
      res.onAborted(() => { p.aborted = true; pendingUpg.delete(n); });
      const t = setTimeout(() => {
        const q = pendingUpg.get(n);
        if (!q || q.aborted) return;
        pendingUpg.delete(n);
        try { q.res.cork(() => q.res.writeStatus('503 Service Unavailable').end('guard timeout')); } catch { /* gone */ }
      }, 10_000);
      t.unref?.();
      parentPort.postMessage({ t: 'upg', id: n, path, origin, ip, headers });
    },
    open(ws) {
      const ud = ws.getUserData();
      wsByWcid.set(ud.wcid, ws);
      slotByWcid.set(ud.wcid, ud.slot);
      enqueue(ud.wcid, IN_KIND.OPEN, encoder.encode(`${ud.path}\u0000${ud.ip}\u0000${ud.origin}\u0000${ud.slot}`), ws);
    },
    message(ws, ab, isBinary) {
      const ud = ws.getUserData();
      const bytes = new Uint8Array(ab.slice(0));      // uWS frees `ab` after this callback
      enqueue(ud.wcid, isBinary ? IN_KIND.MESSAGE : IN_KIND.TEXT, bytes, ws);
    },
    drain(ws) {
      const ud = ws.getUserData();
      Atomics.store(slotBuffered, ud.slot, bufferedOf(ws));
      enqueue(ud.wcid, IN_KIND.DRAIN, EMPTY, ws);
    },
    close(ws, code, msg) {
      const ud = ws.getUserData();
      wsByWcid.delete(ud.wcid);
      Atomics.store(slotBuffered, ud.slot, 0);
      paused.delete(ud.wcid);
      // the slot (and slotByWcid) is freed by OUT_KIND.FREE, which the main sends AFTER this CLOSE event — never
      // before every queued SEND record for this connection has been consumed
      const reason = msg ? Buffer.from(msg).toString('utf8') : '';
      const p = new Uint8Array(2 + Buffer.byteLength(reason));
      p[0] = code & 0xff; p[1] = (code >> 8) & 0xff;
      p.set(Buffer.from(reason, 'utf8'), 2);
      enqueue(ud.wcid, IN_KIND.CLOSE, p, null);
    },
  });

  app.any('/*', (res, req) => {
    const state = { aborted: false, id: 0 };
    res.onAborted(() => {
      state.aborted = true;
      if (state.id) { pendingHttp.delete(state.id); parentPort.postMessage({ t: 'habort', id: state.id }); }
    });
    if (crashing()) { try { res.cork(() => res.writeStatus('503 Service Unavailable').end('shutdown')); } catch { /* gone */ } return; }
    const headers = {};
    req.forEach((k, v) => { headers[k] = v; });
    const method = req.getCaseSensitiveMethod().toUpperCase();
    const path = req.getUrl();
    const query = req.getQuery() || '';
    const ip = clientIp(headers, decoder.decode(res.getRemoteAddressAsText()));
    const n = ++httpSeq;
    state.id = n;
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      pendingHttp.set(n, { res, state });
      parentPort.postMessage({ t: 'http', id: n, method, path, query, headers, ip, body: null });
      return;
    }
    let over = false, size = 0;
    const chunks = [];
    pendingHttp.set(n, { res, state });
    res.onData((chunk, isLast) => {
      if (!over) {
        size += chunk.byteLength;
        // over the limit: the main-thread router answers 413 exactly like the single-thread path (JSON + CORS headers)
        if (size > bodyLimit) { over = true; chunks.length = 0; parentPort.postMessage({ t: 'http', id: n, method, path, query, headers, ip, body: null, tooLarge: true }); }
        else chunks.push(Buffer.from(chunk.slice(0)));      // uWS reuses the chunk memory
      }
      if (isLast && !over) {
        parentPort.postMessage({ t: 'http', id: n, method, path, query, headers, ip, body: Buffer.concat(chunks) });
      }
    });
  });

  app.listen('127.0.0.1', 0, (tok) => {
    listenTok = tok;
    Atomics.store(ctrl, C.PORT, uWS.us_socket_local_port(tok) | 0);
    parentPort.postMessage({ t: 'ready', id: workerId, descriptor: app.getDescriptor() });
  });
  outLoop().catch((e) => quit(e && e.message ? e.message : e));
}

// ---- messages from the main thread -----------------------------------------------------------------------------------
parentPort.on('message', (m) => {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'upg-ok': {
      const p = pendingUpg.get(m.id);
      if (!p) return;
      pendingUpg.delete(m.id);
      if (p.aborted) return;
      const slot = freeSlots.pop();
      if (slot === undefined) {   // > 4096 live sockets in one worker — CAPACITY is 1200, so this is abuse/leak
        try { p.res.cork(() => p.res.writeStatus('503 Service Unavailable').end('worker full')); } catch { /* gone */ }
        return;
      }
      const wcid = wcidSeq++;
      try {
        p.res.cork(() => p.res.upgrade({ wcid, slot, path: p.path, ip: p.ip, origin: p.origin }, p.key, p.protocol, p.extensions, p.context));
      } catch (e) { freeSlots.push(slot); quit(e && e.message ? e.message : e); }
      break;
    }
    case 'upg-deny': {
      const p = pendingUpg.get(m.id);
      if (!p) return;
      pendingUpg.delete(m.id);
      if (p.aborted) return;
      try { p.res.cork(() => p.res.writeStatus(`${m.status} ${STATUS[m.status] || 'Error'}`).end(m.reason || '')); } catch { /* gone */ }
      break;
    }
    case 'res': {
      const e = pendingHttp.get(m.id);
      if (!e) return;
      pendingHttp.delete(m.id);
      if (e.state.aborted) return;
      try {
        e.res.cork(() => {
          e.res.writeStatus(`${m.status} ${STATUS[m.status] || ''}`);
          for (const [k, v] of Object.entries(m.headers || {})) e.res.writeHeader(k, String(v));
          e.res.end(m.body == null ? '' : m.body);
        });
      } catch { /* gone */ }
      break;
    }
    case 'kill': {
      const ws = wsByWcid.get(m.wcid);
      if (ws) { try { ws.close(); } catch { /* gone */ } }
      break;
    }
    case 'crash':
      setTimeout(() => { throw new Error('worker crash (test hook)'); }, 0);
      break;
    case 'stop': stopWorker(m.code, m.reason); break;
    default: break;
  }
});

function stopWorker(code, reason) {
  if (stopping) return;
  stopping = true;
  for (const ws of [...wsByWcid.values()]) { try { ws.end(code || 1001, reason || 'shutdown'); } catch { /* gone */ } }
  wsByWcid.clear();
  pendingUpg.clear();
  pendingHttp.clear();
  try { Atomics.add(ctrl, C.OUT_WAKE, 1); Atomics.notify(ctrl, C.OUT_WAKE, 1); } catch { /* gone */ }
  try { if (listenTok) uWS.us_listen_socket_close(listenTok); } catch { /* gone */ }
  listenTok = null;
  try { app?.close(); } catch { /* gone */ }
  app = null;
  try { parentPort.close(); } catch { /* gone */ }
}
