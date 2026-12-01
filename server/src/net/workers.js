// net/workers.js — D2-5: K worker threads own the WebSocket I/O (uWS child Apps fed by the main App through
// addChildAppDescriptor); the main thread keeps the whole simulation, AOI and snapshot encoding and talks to the
// workers through SharedArrayBuffer rings + Atomics. Feature code never sees the difference: it gets the same Conn
// contract as net/transport.js (send/cork/close/terminate/bufferedAmount/closed/ip/origin/data).
//
//   IN  ring (worker → main): OPEN, MESSAGE, TEXT, DRAIN, CLOSE    OUT ring (main → worker): SEND, CLOSE, TERMINATE
//   record = {connId u32, kind u8, len u16, pad u8} + payload padded to 4 B; a record never straddles the end (a SKIP
//   header wraps it), so the reader never needs a second copy. The reader COPIES the payload before advancing the tail:
//   the other thread may overwrite the freed span immediately after the tail moves.
//
// One IN ring per worker (allowed by the spec: a connection lives in exactly one worker, so per-connection C2S order
// stays FIFO; SPSC needs no producer lock). The main thread drains every IN ring in setImmediate slices of ≤ 2 ms.
// Upgrade guards run on the MAIN thread: the worker forwards {path, origin, ip, headers} over postMessage, the main
// thread runs the unchanged b.checkGuards() (Origin, per-IP limits — running copies in K workers would multiply every
// per-IP limit by K, i.e. fail open) and answers allow/deny; the worker then completes the uWS async upgrade. HTTP
// handlers also stay on the main thread; the worker only forwards the request and writes back the answer.
//
// NET_WORKERS=0 (default) never reaches this file: transport.js keeps the single-thread path byte-for-byte.
import { Worker } from 'node:worker_threads';
import { base } from './transport.js';

// ---- ring layout ----------------------------------------------------------------------------------------------------
export const RING = Object.freeze({
  HEADER: 8,                    // connId u32 | kind u8 | len u16 | pad u8
  SKIP: 0xffff,
  MAX_CONNS: 4096,              // slots per worker (power of two); CAPACITY is 1200
  IN_BYTES: 256 * 1024,
  OUT_BYTES: 1024 * 1024,
  CTRL_BYTES: 64,
});
// control words (Int32Array over the first 64 B of the SAB)
export const C = Object.freeze({ IN_HEAD: 0, IN_TAIL: 1, OUT_HEAD: 2, OUT_TAIL: 3, IN_WAKE: 4, OUT_WAKE: 5, IN_FULL: 6, PORT: 7 });
export const IN_KIND = Object.freeze({ OPEN: 1, MESSAGE: 2, TEXT: 3, DRAIN: 4, CLOSE: 5 });
export const OUT_KIND = Object.freeze({ SEND: 1, CLOSE: 2, TERMINATE: 3, FREE: 4 });
export const SAB_PENDING = RING.CTRL_BYTES;
export const SAB_BUFFERED = SAB_PENDING + RING.MAX_CONNS * 4;
export const SAB_IN = SAB_BUFFERED + RING.MAX_CONNS * 4;
export const SAB_OUT = SAB_IN + RING.IN_BYTES;
export const SAB_SIZE = SAB_OUT + RING.OUT_BYTES;
export const SLOT_MASK = RING.MAX_CONNS - 1;
const EMPTY = new Uint8Array(0);

export function ringViews(sab, off, bytes) {
  const u8 = new Uint8Array(sab, off, bytes);
  return { u8, dv: new DataView(sab, off, bytes), cap: bytes };
}

const used = (head, tail, cap) => (head >= tail ? head - tail : cap - tail + head);

// Write one record. Returns false when it does not fit (caller waits/pauses/terminates). Payload is COPIED now.
// INVARIANT: the write cursor never lands in the last HEADER bytes of the ring (a record that would end there wraps
// first and leaves a full 8-byte SKIP header behind). Without this, a cursor at cap-4 could neither fit a record nor
// the SKIP header and the ring would wedge forever.
export function ringWrite(ring, ctrl, headIdx, tailIdx, connId, kind, payload) {
  const len = payload.length;
  if (len > RING.SKIP - 1) return false;
  const total = RING.HEADER + ((len + 3) & ~3);
  const cap = ring.cap;
  if (total > cap - RING.HEADER) return false;
  let head = Atomics.load(ctrl, headIdx);
  const tail = Atomics.load(ctrl, tailIdx);
  let free = cap - 1 - used(head, tail, cap);
  if (head + total > cap - RING.HEADER) {   // wrap: leave a SKIP header at the end of the ring
    const slack = cap - head;
    if (slack < RING.HEADER || free < slack + total) return false;
    ring.dv.setUint32(head, 0, true);
    ring.dv.setUint8(head + 4, 0);
    ring.dv.setUint16(head + 5, RING.SKIP, true);
    ring.dv.setUint8(head + 7, 0);
    free -= slack;
    head = 0;
  }
  if (total > free) return false;
  ring.dv.setUint32(head, connId >>> 0, true);
  ring.dv.setUint8(head + 4, kind & 0xff);
  ring.dv.setUint16(head + 5, len, true);
  ring.dv.setUint8(head + 7, 0);
  ring.u8.set(payload, head + RING.HEADER);
  Atomics.store(ctrl, headIdx, head + total);
  return true;
}

// Read one record (copying its payload) and advance the tail. null when empty. `head` is re-read on every iteration:
// the producer may wrap to 0 between our look at a SKIP marker and the next header, and a cached head would then read
// stale bytes from the previous lap.
export function ringRead(ring, ctrl, headIdx, tailIdx) {
  const cap = ring.cap;
  for (;;) {
    const head = Atomics.load(ctrl, headIdx);
    let tail = Atomics.load(ctrl, tailIdx);
    if (tail === head) return null;
    if (tail + RING.HEADER > cap) { Atomics.store(ctrl, tailIdx, 0); continue; }   // defensive
    const len = ring.dv.getUint16(tail + 5, true);
    if (len === RING.SKIP) { Atomics.store(ctrl, tailIdx, 0); continue; }
    const total = RING.HEADER + ((len + 3) & ~3);
    const connId = ring.dv.getUint32(tail, true);
    const kind = ring.dv.getUint8(tail + 4);
    const from = tail + RING.HEADER;
    const view = ring.u8.slice(from, from + len);   // copy: the producer may reuse this span once the tail moves
    Atomics.store(ctrl, tailIdx, tail + total >= cap ? 0 : tail + total);
    return { connId, kind, len, view };
  }
}

export const ringEmpty = (ctrl, headIdx, tailIdx) => Atomics.load(ctrl, headIdx) === Atomics.load(ctrl, tailIdx);
export const ringFill = (ctrl, headIdx, tailIdx, cap) => {
  const h = Atomics.load(ctrl, headIdx), t = Atomics.load(ctrl, tailIdx);
  return used(h, t, cap) / cap;
};

const closePayload = (code, reason) => {
  const r = Buffer.from(String(reason || ''), 'utf8');
  const p = new Uint8Array(2 + r.length);
  p[0] = code & 0xff; p[1] = (code >> 8) & 0xff;
  p.set(r, 2);
  return p;
};

// ---- one proxied connection on the main thread -----------------------------------------------------------------------
class WorkerConn {
  constructor(link, wcid, slot, path, ip, origin, b) {
    this.link = link; this.wcid = wcid; this.slot = slot;
    this.id = b.nextId(); this.ip = ip; this.origin = origin; this.path = path;
    this.openedAt = Date.now(); this.data = null; this.closed = false; this.closing = false;
    this.handlers = b.routes.get(path) || {};   // same as the single-thread path: the route that existed at upgrade
  }
  send(bytes) {
    if (this.closed || this.closing) return 2;
    return this.link.send(this, bytes);
  }
  cork(fn) { if (!this.closed && !this.closing) fn(); }   // sends are already batched into one worker wake per turn
  bufferedAmount() {
    if (this.closed) return 0;
    const p = Atomics.load(this.link.slotPending, this.slot);
    const w = Atomics.load(this.link.slotBuffered, this.slot);
    return (p > 0 ? p : 0) + (w > 0 ? w : 0);
  }
  close(code = 1000, reason = '') {
    if (this.closed || this.closing) return;
    this.closing = true;
    this.link.control(this, OUT_KIND.CLOSE, code, reason);
  }
  terminate() {
    if (this.closed || this.closing) return;
    this.closing = true;
    this.link.control(this, OUT_KIND.TERMINATE, 0, '');
  }
}

// ---- the multi-thread transport --------------------------------------------------------------------------------------
export async function createWorkerTransport(uWS, opts, testing) {
  const WorkerCtor = testing?.WorkerCtor ?? Worker;
  const b = base(opts);
  const { limits } = b;
  const log = opts.log;
  const count = Math.max(1, Math.min(8, opts.workers | 0));
  const acceptor = uWS.App();
  const links = new Array(count).fill(null);
  const owned = new Set();
  const spawning = new Set();
  const crashes = [];
  let stopping = false, listening = false, listenSocket = null, closePromise = null;
  let starting = true, startupError = null, acceptorClosed = false;

  function failStartup(error) {
    if (!startupError) startupError = error;
    stopping = true;
    for (const link of owned) link.rejectReady(startupError);
  }

  function cleanupDiagnostics(error, errors) {
    if (!errors.length) return;
    // Keep the original rejection object, including when a caller froze it.
    try { error.cleanupErrors = [...(error.cleanupErrors || []), ...errors]; } catch { /* log still retains them */ }
    for (const err of errors) {
      try { log?.error('net worker cleanup failed', { err, cause: error }); } catch { /* cleanup must continue */ }
    }
  }

  // per-worker metrics (a gauge `collect` reads the shared rings — no hot-path Map work)
  const mBytesOut = opts.metrics?.counter?.('net_worker_bytes_out_total', 'bytes queued to WebSocket workers');
  opts.metrics?.gauge?.('net_worker_sockets', 'open sockets per worker', (g) => {
    for (const l of links) if (l && !l.dead) g.set(l.conns.size, { w: l.index });
  });
  opts.metrics?.gauge?.('net_worker_out_ring_pct', 'outgoing ring fill per worker (%)', (g) => {
    for (const l of links) if (l && !l.dead) g.set(Math.round(l.outFill() * 1000) / 10, { w: l.index });
  });

  // ---- IN drain: setImmediate slices of ≤ 2 ms ----------------------------------------------------------------------
  let drainQueued = false;
  const scheduleDrain = () => { if (!drainQueued) { drainQueued = true; setImmediate(drainBatch); } };
  function drainBatch() {
    drainQueued = false;
    const t0 = performance.now();
    let more = false;
    for (const link of links) {
      if (!link || link.dead) continue;
      let n = 0;
      for (;;) {
        const rec = ringRead(link.inRing, link.ctrl, C.IN_HEAD, C.IN_TAIL);
        if (!rec) break;
        dispatch(link, rec);
        if ((++n & 31) === 0 && performance.now() - t0 > 2) { more = true; break; }
      }
      if (more) break;
    }
    if (!more) for (const link of links) if (link && !link.dead && !ringEmpty(link.ctrl, C.IN_HEAD, C.IN_TAIL)) { more = true; break; }
    if (more) scheduleDrain();
  }

  function dispatch(link, rec) {
    const conn = link.conns.get(rec.connId);
    switch (rec.kind) {
      case IN_KIND.OPEN: {
        const parts = Buffer.from(rec.view).toString('utf8').split('\u0000');
        const slot = Number(parts[3]);
        const c = new WorkerConn(link, rec.connId,
          Number.isInteger(slot) && slot >= 0 && slot < RING.MAX_CONNS ? slot : (rec.connId & SLOT_MASK),
          parts[0] || '', parts[1] || '', parts[2] || '', b);
        link.conns.set(rec.connId, c);
        b.conns.add(c);
        if (c.handlers.open) b.safe(c.handlers.open, c);
        break;
      }
      case IN_KIND.MESSAGE:
        if (conn && conn.handlers.message) b.safe(conn.handlers.message, conn, rec.view, true);
        break;
      case IN_KIND.TEXT:
        if (conn && conn.handlers.message) b.safe(conn.handlers.message, conn, rec.view, false);
        break;
      case IN_KIND.DRAIN:
        if (conn && conn.handlers.drain) b.safe(conn.handlers.drain, conn);
        break;
      case IN_KIND.CLOSE: {
        if (!conn) break;
        conn.closed = true;
        link.conns.delete(rec.connId);
        b.conns.delete(conn);
        const code = rec.view.length >= 2 ? (rec.view[0] | (rec.view[1] << 8)) : 1005;
        const reason = rec.view.length > 2 ? Buffer.from(rec.view.subarray(2)).toString('utf8') : '';
        if (conn.handlers.close) b.safe(conn.handlers.close, conn, code, reason);
        // FREE goes AFTER every SEND for this connection in the OUT ring (FIFO) — only then may the worker reuse
        // the accounting slot, so queued sends can never leak bytes into a new connection's counter.
        link.free(conn);
        break;
      }
    }
  }

  function abortHttp(link) {
    const pending = [...link.httpById.values()];
    link.httpById.clear();
    // Mark the entire batch before user callbacks can reenter another response.
    for (const state of pending) if (!state.sent) state.aborted = true;
    for (const state of pending) notifyAbort(state);
  }

  function dropConns(link, why) {
    abortHttp(link);
    for (const conn of [...link.conns.values()]) {
      conn.closed = true;
      link.conns.delete(conn.wcid);
      b.conns.delete(conn);
      if (conn.handlers.close) b.safe(conn.handlers.close, conn, 1011, why);
    }
  }

  function notifyAbort(state) {
    for (const fn of state.onAbort.splice(0)) safeAbort(fn);
  }

  function safeAbort(fn) {
    try { fn(); }
    catch (err) { try { log?.error('http abort handler threw', { err }); } catch { /* keep notifying */ } }
  }

  // ---- one worker thread ---------------------------------------------------------------------------------------------
  class Link {
    constructor(index) {
      this.index = index;
      this.dead = false; this.stopping = false; this.added = false; this.exited = false;
      this.descriptor = null; this.fatalMsg = '';
      this.conns = new Map();
      this.wcidSeq = 1;
      this.httpById = new Map();
      this.pendingFree = [];
      this.freeQueued = false;
      this.freeTimer = null;
      this.readyTimer = null;
      this.readyDone = false;
      this.wakeQueued = false;
      this.worker = null;
      this.waitP = Promise.resolve();
      this.failure = null;
      this.cleanupErrors = [];
      this.stopPromise = null;
      owned.add(this);           // includes workers awaiting ready, admission, or constructor failure
      this.sab = new SharedArrayBuffer(SAB_SIZE);
      this.ctrl = new Int32Array(this.sab, 0, 16);
      this.slotPending = new Int32Array(this.sab, SAB_PENDING, RING.MAX_CONNS);
      this.slotBuffered = new Int32Array(this.sab, SAB_BUFFERED, RING.MAX_CONNS);
      this.inRing = ringViews(this.sab, SAB_IN, RING.IN_BYTES);
      this.outRing = ringViews(this.sab, SAB_OUT, RING.OUT_BYTES);
      this.readyP = new Promise((resolve, reject) => {
        this._ready = resolve; this._readyErr = reject;
      });
      this.readyP.catch(() => {});
      this.readyTimer = setTimeout(() => this.rejectReady(new Error(`worker ${index} did not become ready`)), 20000);
      this.readyTimer.unref?.();
      this.exitP = new Promise((resolve) => { this._exit = resolve; });
      try {
        this.worker = new WorkerCtor(new URL('./worker_main.js', import.meta.url), {
          workerData: {
            id: index, sab: this.sab,
            limits: { maxPayload: limits.maxPayload, idleTimeout: limits.idleTimeout, maxBackpressure: limits.maxBackpressure },
            trustProxy: opts.trustProxy || 'none', bodyLimit: limits.bodyLimit,
          },
        });
      } catch (e) {
        this.dead = true; this.exited = true;
        this.rejectReady(e); this._exit();
        throw e;
      }
      this.worker.on('message', (m) => this.onMessage(m));
      this.worker.on('error', (e) => {
        if (this.stopping || stopping) this.cleanupErrors.push(e);
        this.failure ||= e;
        this.rejectReady(e);
        if (starting) failStartup(e);
        try { log?.error('net worker thread error', { w: index, err: e }); } catch (err) { this.cleanupErrors.push(err); }
      });
      this.worker.on('exit', (code) => this.onExit(code));
      this.waitP = this.waitLoop();
    }
    resolveReady() {
      if (this.readyDone) return;
      this.readyDone = true;
      clearTimeout(this.readyTimer); this.readyTimer = null;
      this._ready();
    }
    rejectReady(error) {
      if (this.readyDone) return;
      this.readyDone = true;
      this.failure ||= error;
      clearTimeout(this.readyTimer); this.readyTimer = null;
      this._readyErr(error);
    }
    cancelTimers() {
      clearTimeout(this.readyTimer); this.readyTimer = null;
      clearTimeout(this.freeTimer); this.freeTimer = null;
      this.freeQueued = false;
      this.pendingFree.length = 0;
    }
    wakeIn() {
      Atomics.add(this.ctrl, C.IN_WAKE, 1);
      Atomics.notify(this.ctrl, C.IN_WAKE, 1);
    }
    outFill() { return ringFill(this.ctrl, C.OUT_HEAD, C.OUT_TAIL, this.outRing.cap); }
    post(m) { try { this.worker.postMessage(m); } catch { /* gone */ } }
    notifyOut() {
      if (this.wakeQueued) return;
      this.wakeQueued = true;
      queueMicrotask(() => {
        this.wakeQueued = false;
        Atomics.add(this.ctrl, C.OUT_WAKE, 1);
        Atomics.notify(this.ctrl, C.OUT_WAKE, 1);
      });
    }
    send(conn, bytes) {
      if (this.dead) return 2;
      if (!ringWrite(this.outRing, this.ctrl, C.OUT_HEAD, C.OUT_TAIL, conn.wcid, OUT_KIND.SEND, bytes)) {
        this.hardKill(conn.wcid);   // the ring cannot hold it: same as over maxBackpressure
        return 2;
      }
      Atomics.add(this.slotPending, conn.slot, bytes.length);
      mBytesOut?.inc(bytes.length, { w: this.index });
      this.notifyOut();
      return this.outFill() > 0.75 ? 0 : 1;
    }
    control(conn, kind, code, reason) {
      if (this.dead) return;
      const payload = kind === OUT_KIND.CLOSE ? closePayload(code, reason) : new Uint8Array(0);
      if (!ringWrite(this.outRing, this.ctrl, C.OUT_HEAD, C.OUT_TAIL, conn.wcid, kind, payload)) this.hardKill(conn.wcid);
      this.notifyOut();
    }
    hardKill(wcid) {
      this.post({ t: 'kill', wcid });
      this.notifyOut();
    }
    free(conn) {
      if (this.dead) return;
      if (this.pendingFree.length || !ringWrite(this.outRing, this.ctrl, C.OUT_HEAD, C.OUT_TAIL, conn.wcid, OUT_KIND.FREE, EMPTY)) {
        this.pendingFree.push(conn.wcid);
        this.scheduleFree();
        return;
      }
      this.notifyOut();
    }
    scheduleFree() {
      if (this.dead || this.freeQueued) return;
      this.freeQueued = true;
      this.freeTimer = setTimeout(() => { this.freeTimer = null; this.freeQueued = false; this.flushFree(); }, 5);
    }
    flushFree() {
      if (this.dead) return;
      while (this.pendingFree.length) {
        if (!ringWrite(this.outRing, this.ctrl, C.OUT_HEAD, C.OUT_TAIL, this.pendingFree[0], OUT_KIND.FREE, EMPTY)) {
          this.scheduleFree();
          return;
        }
        this.pendingFree.shift();
      }
      this.notifyOut();
    }
    onMessage(m) {
      if (!m || typeof m !== 'object') return;
      if ((this.dead || this.stopping || stopping) && m.t !== 'habort' && (m.t !== 'fatal' || this.exited)) return;
      switch (m.t) {
        case 'ready':
          if (this.readyDone) break;
          this.descriptor = m.descriptor;
          this.resolveReady();
          break;
        case 'fatal':
          this.fatalMsg = String(m.msg || 'fatal');
          if (this.stopping || stopping) {
            this.cleanupErrors.push(new Error(`worker ${this.index}: ${this.fatalMsg}`));
            break;
          }
          this.failure ||= new Error(`worker ${this.index}: ${this.fatalMsg}`);
          this.rejectReady(this.failure);
          if (starting) failStartup(this.failure);
          break;
        case 'upg': {
          let deny;
          try { deny = b.checkGuards({ path: m.path, origin: m.origin, ip: m.ip, headers: m.headers || {} }); }
          catch (e) { log?.error('upgrade guard threw', { err: e }); deny = { status: 500, reason: 'guard error' }; }
          this.post(deny ? { t: 'upg-deny', id: m.id, status: deny.status, reason: deny.reason || '' } : { t: 'upg-ok', id: m.id });
          break;
        }
        case 'http': this.onHttpProxy(m); break;
        case 'habort': {
          const st = this.httpById.get(m.id);
          if (st && !st.sent && !st.aborted) {
            st.aborted = true;
            this.httpById.delete(m.id);
            notifyAbort(st);
          }
          break;
        }
        default: break;
      }
    }
    onHttpProxy(m) {
      const state = { aborted: false, sent: false, onAbort: [] };
      this.httpById.set(m.id, state);
      const bodyBuf = m.body ? Buffer.from(m.body) : null;
      const hreq = {
        method: m.method, url: m.query ? `${m.path}?${m.query}` : m.path, path: m.path, query: m.query || '',
        headers: m.headers || {}, ip: m.ip,
        body: () => (m.tooLarge ? Promise.reject(Object.assign(new Error('payload too large'), { status: 413 })) : Promise.resolve(bodyBuf || Buffer.alloc(0))),
      };
      const link = this;
      const hres = {
        get aborted() { return state.aborted; },
        get sent() { return state.sent; },
        onAborted(fn) {
          if (state.aborted) safeAbort(fn);
          else if (!state.sent) state.onAbort.push(fn);
        },
        send(status, hdrs, body) {
          if (state.aborted || state.sent) return false;
          state.sent = true;
          state.onAbort.length = 0;
          link.httpById.delete(m.id);
          link.post({ t: 'res', id: m.id, status, headers: hdrs || {}, body: body == null ? '' : body });
          return true;
        },
      };
      Promise.resolve().then(() => b.http(hreq, hres)).catch((e) => {
        log?.error('http handler threw', { err: e });
        hres.send(500, { 'content-type': 'application/json' }, '{"error":"internal"}');
      });
    }
    onExit(code) {
      if (this.exited) return;
      this.exited = true;
      this.dead = true;
      this.failure ||= new Error(`worker ${this.index} exited (${code})`);
      this.rejectReady(this.failure);
      this.cancelTimers();
      this.wakeIn();
      this._exit();
      if (this.stopping || stopping) dropConns(this, 'shutdown');
      if (starting && !this.stopping) failStartup(this.failure);
      else if (!this.stopping && !stopping) workerDown(this, this.fatalMsg || `exit ${code}`);
    }
    async waitLoop() {
      while (!this.dead) {
        if (!ringEmpty(this.ctrl, C.IN_HEAD, C.IN_TAIL)) {
          scheduleDrain();
          await new Promise((r) => setImmediate(r));    // never spin synchronously: the drain runs on this loop
          continue;
        }
        const seq = Atomics.load(this.ctrl, C.IN_WAKE);
        if (!ringEmpty(this.ctrl, C.IN_HEAD, C.IN_TAIL)) continue;
        const r = Atomics.waitAsync(this.ctrl, C.IN_WAKE, seq, 1000);
        if (r.async) await r.value; else if (r.value === 'not-equal') continue;
        if (this.dead) break;
        if (!ringEmpty(this.ctrl, C.IN_HEAD, C.IN_TAIL)) scheduleDrain();
      }
    }
    requestStop(code, reason) {
      this.stopping = true;
      if (this.worker && !this.exited) this.worker.postMessage({ t: 'stop', code, reason });
    }
    async waitExit(ms) {
      if (this.exited) return true;
      let t;
      const done = await Promise.race([
        this.exitP.then(() => true),
        new Promise((r) => { t = setTimeout(() => r(false), ms); }),
      ]);
      clearTimeout(t);
      return done;
    }
  }

  // ---- spawn / respawn ----------------------------------------------------------------------------------------------
  function removeDescriptor(link, errors) {
    if (!link.added) return;
    link.added = false;          // clear before native code or callbacks can reenter
    try { acceptor.removeChildAppDescriptor(link.descriptor); } catch (e) { errors.push(e); }
  }

  function stopLink(link, code, reason) {
    if (link.stopPromise) return link.stopPromise;
    link.stopping = true;
    link.rejectReady(new Error(`worker ${link.index} stopped`));
    link.cancelTimers();
    link.wakeIn();
    // Assign first: an abort/connection callback can call close() again.
    link.stopPromise = Promise.resolve().then(async () => {
      const errors = [];
      removeDescriptor(link, errors);
      try { abortHttp(link); } catch (e) { errors.push(e); }
      try { link.requestStop(code, reason); } catch (e) { errors.push(e); }
      if (!await link.waitExit(2000)) {
        try { await link.worker.terminate(); } catch (e) { errors.push(e); }
      }
      // A failed terminate is diagnostic, never permission to return with a live thread.
      await link.exitP;
      await link.waitP;
      // Keep draining native CLOSE records until exit, as on the ordinary path.
      try { dropConns(link, reason); } catch (e) { errors.push(e); }
      errors.push(...link.cleanupErrors);
      owned.delete(link);
      return errors;
    });
    return link.stopPromise;
  }

  async function shutdown(code, reason, flush) {
    if (flush) {
      for (const link of owned) if (!link.dead) link.notifyOut();
      await new Promise((r) => setTimeout(r, 10));        // let queued sends reach the workers first
    }
    const stops = [...owned].map(link => stopLink(link, code, reason));
    await Promise.resolve();                             // remove descriptors before closing the acceptor
    const errors = [];
    if (listening && listenSocket) {
      const socket = listenSocket;
      listenSocket = null; listening = false;
      try { uWS.us_listen_socket_close(socket); } catch (e) { errors.push(e); }
    }
    if (!acceptorClosed) {
      acceptorClosed = true;
      try { acceptor.close(); } catch (e) { errors.push(e); }
    }
    const results = await Promise.allSettled(stops);
    for (const result of results) {
      if (result.status === 'fulfilled') errors.push(...result.value);
      else errors.push(result.reason);
    }
    await Promise.allSettled([...spawning]);
    return errors;
  }

  function spawn(index) {
    if (stopping) return Promise.resolve(null);
    const promise = spawnLink(index);
    spawning.add(promise);
    promise.then(() => spawning.delete(promise), () => spawning.delete(promise));
    return promise;
  }

  async function spawnLink(index) {
    let link;
    try {
      link = new Link(index);
      await link.readyP;
      if (link.failure) throw link.failure;
      if (stopping) return null;
      acceptor.addChildAppDescriptor(link.descriptor);
      link.added = true;
      if (link.failure) throw link.failure;                // includes exit during descriptor admission
      if (stopping) return null;
      links[index] = link;
      return link;
    } catch (e) {
      if (starting) { failStartup(e); throw startupError; }
      if (stopping) return null;                          // shutdown owns and joins this pending spawn
      if (link) cleanupDiagnostics(e, await stopLink(link, 1001, 'spawn failed'));
      throw e;
    }
  }

  function workerDown(link, why) {
    const errors = [];
    removeDescriptor(link, errors);
    link.dead = true;
    dropConns(link, 'worker down');
    stopLink(link, 1001, 'worker down').then(cleanup => cleanupDiagnostics(link.failure, [...errors, ...cleanup]));
    opts.onAlert?.('worker_down', `Luồng gửi ${link.index + 1} dừng bất thường (${why}); đang dựng lại.`);
    const now = Date.now();
    while (crashes.length && now - crashes[0] > 10 * 60_000) crashes.shift();
    crashes.push(now);
    if (crashes.length > 3) { opts.onFatal?.('worker_down'); return; }
    if (stopping) return;
    spawn(link.index).catch((e) => {
      log?.error('net worker respawn failed', { w: link.index, err: e });
      if (!stopping) opts.onFatal?.('worker_down');
    });
  }

  try {
    for (let i = 0; i < count; i++) await spawn(i);
    if (startupError) throw startupError;
    starting = false;
  } catch (e) {
    failStartup(e);
    cleanupDiagnostics(startupError, await shutdown(1001, 'startup failed', false));
    throw startupError;
  }

  return {
    kind: 'uws',
    get workers() { return links.reduce((n, l) => n + (l && !l.dead ? 1 : 0), 0); },
    onHttp: (fn) => b.setHttp(fn),
    route: (path, handlers) => { b.routes.set(path, handlers); },
    guard: (fn) => { b.guards.push(fn); },
    get connections() { return b.conns.size; },
    listen(host, port) {
      return new Promise((resolve, reject) => {
        acceptor.listen(host, port, (token) => {
          if (!token) return reject(new Error(`transport(workers): cannot listen on ${host}:${port}`));
          listenSocket = token;
          listening = true;
          resolve(uWS.us_socket_local_port(token));
        });
      });
    },
    close(code = 1001, reason = 'shutdown') {
      if (closePromise) return closePromise;
      stopping = true;
      closePromise = Promise.resolve().then(async () => {
        const errors = await shutdown(code, reason, true);
        if (errors.length) throw new AggregateError(errors, 'worker transport cleanup failed');
      });
      return closePromise;
    },
    _crashWorker(index) { const l = links[index]; if (!l || l.dead) return false; l.post({ t: 'crash' }); return true; },
  };
}
