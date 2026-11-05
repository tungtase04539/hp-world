// game/bench.mjs — OWNER: S2. In-process benchmark of the game core WITHOUT sockets: N simulated sessions go through
// the real code path (gateway handlers: HELLO with a real ticket → WELCOME → READY → STATE at 15 Hz / 2 Hz idle →
// validation → AOI → snapshot encoding) with fake connections that only count bytes. The 20 Hz sim loop runs live.
//
//   node src/game/bench.mjs [--n 1000] [--dur 20] [--hotspot 0] [--out file.json]
//     --hotspot K   put K of the N players within 30 m of the Opera square (AOI cap stress)
// Prints tick ms p50/p95/p99/max (hp_sim_tick_ms), snapshot bytes p50/p95/max, bytes/s per client, CORRECTs, RSS, CPU.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { startServer } from '../main.js';
import { loadConfig } from '../config.js';
import { nullLogger } from '../log.js';
import { Writer, encodeHello, encodeReady, encodeState, encodeAction } from '../../../js/shared/codec.js';
import { MODE, SPEED, PLAY_RADIUS } from '../../../js/shared/constants.js';
import { SPAWNS } from '../../../js/shared/spawns.js';
import { landOk } from '../../../js/shared/move.js';
import { packState } from '../../../js/shared/quant.js';
import { S2C, ACTION } from '../../../js/shared/protocol.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const N = Number(args.n || 1000), DUR = Number(args.dur || 20), HOT = Number(args.hotspot || 0);
const OUT = args.out || null;
const ANTICHEAT = ['1', 'true', 'yes'].includes(String(args.anticheat || '').toLowerCase());

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296); }
const r = rng(12345);

const fixture = args['compose-fixture'] === 'true';
const loaded = loadConfig({
  env: fixture ? process.env : {}, envFile: null,
  overrides: { NODE_ENV: fixture ? 'production' : 'test', PGLITE_DIR: 'memory', LOG_LEVEL: 'silent', GAME_HOST: '127.0.0.1', ADMIN_HOST: '127.0.0.1', INVITE_REQUIRED: 'false', CAPACITY: String(N + 100), ANTICHEAT_LOG_ENABLED: ANTICHEAT ? 'true' : 'false' },
});
if (fixture && !['db','127.0.0.1','localhost'].includes(new URL(loaded.db.url).hostname)) throw new Error('Benchmark requires disposable local DB');
const config = fixture ? { ...loaded, db: { ...loaded.db, requireSsl: false } } : loaded;
// Explicit network-free private Storage adapter for the disposable Compose
// measurement. This measures real encoded bytes, never claims a provider upload.
const fixtureStorageHost = fixture ? new URL(JSON.parse(fs.readFileSync(config.storage.configFile, 'utf8')).url).hostname : null;
if (fixture) globalThis.fetch = async (url, options = {}) => {
  const target = new URL(url);
  if (target.hostname !== fixtureStorageHost || !target.pathname.startsWith('/storage/v1/')) throw new Error('Benchmark external network disabled');
  if (target.pathname === '/storage/v1/bucket') return Response.json([{ id: config.anticheat.bucket, public: false }]);
  return Response.json({ ok: true });
};
const app = await startServer({ config, log: nullLogger, ports: { game: 0, admin: 0 } });
const gw = app.get('gateway').handlers;
const tickets = app.get('tickets');
const sessions = app.get('sessions');

// ---- accounts (bulk SQL; the HTTP auth path is covered by the tests) ------------------------------------------------
const t0 = performance.now();
const ids = fixture ? JSON.parse(fs.readFileSync('/fixture/accounts.json', 'utf8')).slice(0, N) : [];
for (let i = 0; !fixture && i < N; i += 200) {
  const n = Math.min(200, N - i);
  const rows = await app.db.query(`INSERT INTO accounts (kind) SELECT 'guest' FROM generate_series(1, ${n}) RETURNING id`);
  const acc = rows.rows.map((x) => x.id);
  await app.db.query(`INSERT INTO characters (account_id, nickname, discriminator, display_name, appearance)
      SELECT a, 'Bot' || (row_number() OVER ())::text || '_${i}', 1, 'Bot' || (row_number() OVER ())::text || '_${i}#0001', $2::bytea
        FROM unnest($1::uuid[]) AS a`, [acc, crypto.randomBytes(8)]);
  ids.push(...acc);
}
const tAccounts = performance.now() - t0;

// ---- fake connections ---------------------------------------------------------------------------------------------
let connId = 0;
const stats = { bytes: 0, msgs: 0, snaps: 0, corrections: 0, maxSnap: 0 };
function fakeConn() {
  const c = {
    id: ++connId, ip: '127.0.0.1', origin: '', path: '/play', openedAt: Date.now(), data: null, closed: false, bytes: 0,
    welcome: null,
    send(b) {
      stats.bytes += b.length; stats.msgs++; c.bytes += b.length;
      const op = b[0];
      if (op === S2C.SNAPSHOT) { stats.snaps++; if (b.length > stats.maxSnap) stats.maxSnap = b.length; }
      else if (op === S2C.CORRECT) { stats.corrections++; c.corr = (b[7] & 255); c.corrected = true; }
      else if (op === S2C.WELCOME) c.welcome = true;
      return 1;
    },
    cork(fn) { fn(); },
    bufferedAmount() { return 0; },
    close(code) { if (!c.closed) { c.closed = true; gw.close(c, code); } },
    terminate() { c.close(1006); },
  };
  return c;
}

// ---- bots ---------------------------------------------------------------------------------------------------------
const w = new Writer(256);
const bots = [];
for (let i = 0; i < N; i++) {
  const hot = i < HOT;
  const sp = SPAWNS[i % SPAWNS.length];
  let x, z;
  for (let k = 0; k < 50; k++) {
    const a = r() * Math.PI * 2, d = hot ? Math.sqrt(r()) * 30 : Math.sqrt(r()) * 300;
    x = (hot ? SPAWNS[0].x : sp.x) + Math.cos(a) * d; z = (hot ? SPAWNS[0].z : sp.z) + Math.sin(a) * d;
    if (landOk(x, z) && Math.hypot(x, z) < PLAY_RADIUS - 30) break;
    x = sp.x; z = sp.z;
  }
  const roll = r();
  const mode = hot ? (roll < 0.5 ? MODE.WALK : roll < 0.8 ? MODE.RUN : MODE.MOTO) : roll < 0.35 ? MODE.WALK : roll < 0.6 ? MODE.RUN : roll < 0.8 ? MODE.MOTO : -1;
  bots.push({ id: ids[i], x, z, yaw: r() * Math.PI * 2, mode: mode < 0 ? MODE.WALK : mode, idle: mode < 0, conn: fakeConn(), seq: 0, epoch: 0, hot, cx: x, cz: z });
}
await app.db.query(`UPDATE characters c SET pos_x = v.x, pos_z = v.z FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, x real, z real) WHERE c.account_id = v.id`,
  [JSON.stringify(bots.map((b) => ({ id: b.id, x: b.x, z: b.z })))]);

const t1 = performance.now();
for (const b of bots) {
  gw.open(b.conn);
  gw.message(b.conn, encodeHello(w, { ticket: tickets.issue(b.id).ticket, tier: 2 }), true);
}
// wait for every HELLO (async DB load)
for (let k = 0; k < 600 && bots.some((b) => !b.conn.welcome); k++) await new Promise((res) => setTimeout(res, 50));
for (const b of bots) gw.message(b.conn, encodeReady(w), true);
const tJoin = performance.now() - t1;

// movement driver: 15 Hz while moving, 2 Hz idle; honest speeds (90 % of the mode's max), turn back at water / disc edge
function stepBot(b, dtS, nowMs) {
  if (b.conn.corrected) {   // apply a CORRECT like a real client: snap to the server position, new epoch
    const s = sessions.get(b.id);
    b.x = s.entity.x; b.z = s.entity.z; b.epoch = b.conn.corr; b.conn.corrected = false;
  }
  if (!b.idle) {
    const v = (b.mode === MODE.MOTO ? SPEED.moto : b.mode === MODE.RUN ? SPEED.run : SPEED.walk) * 0.9;
    b.yaw += (r() - 0.5) * 0.3;
    let nx = b.x + Math.sin(b.yaw) * v * dtS, nz = b.z + Math.cos(b.yaw) * v * dtS;
    const far = b.hot ? Math.hypot(nx - SPAWNS[0].x, nz - SPAWNS[0].z) > 30 : Math.hypot(nx - b.cx, nz - b.cz) > 350;
    if (!landOk(nx, nz) || far || Math.hypot(nx, nz) > PLAY_RADIUS - 10) { b.yaw += Math.PI; nx = b.x; nz = b.z; }
    b.x = nx; b.z = nz;
  }
  gw.message(b.conn, encodeState(w, {
    seq: b.seq++ & 0xffff, clientMs: Math.floor(nowMs) & 0xffff, x: b.x, z: b.z, y: 2, yaw: b.yaw,
    vx: b.idle ? 0 : Math.sin(b.yaw) * 3, vz: b.idle ? 0 : Math.cos(b.yaw) * 3, state: packState(b.mode, 0), corrEpoch: b.epoch, vehicleRef: 0,
  }), true);
}
const startBytes = stats.bytes;
const tickH = app.metrics.get('sim_tick_ms');
const snapH = app.metrics.get('snapshot_bytes');
tickH.resetWindow(); snapH.resetWindow();
const cpu0 = process.cpuUsage();
const tRun = performance.now();
let lastMove = performance.now(), frames = 0;
const driver = setInterval(() => {
  const now = performance.now();
  const dt = (now - lastMove) / 1000;
  lastMove = now;
  frames++;
  for (const b of bots) if (!b.idle || frames % 8 === 0) stepBot(b, b.idle ? dt * 8 : dt, now);
  if (Number(args['action-ms']) > 0) for (const b of bots) {
    if (!b.nextAction) b.nextAction = now + r() * Number(args['action-ms']);
    if (now >= b.nextAction) {
      gw.message(b.conn, encodeAction(w, b.seq++ & 0xffff, ACTION.CALL_MOTO, 0, 0), true);
      b.nextAction = now + Number(args['action-ms']) * (.8 + r() * .4);
    }
  }
}, 1000 / 15);
await new Promise((res) => setTimeout(res, DUR * 1000));
clearInterval(driver);
const runS = (performance.now() - tRun) / 1000;
const cpu = process.cpuUsage(cpu0);
const measuredCcu = sessions.count();
const simLevel = app.get('sim').level;
const measuredRssMB = Math.round(process.memoryUsage.rss() / 1048576);
const measuredTick = { p50: tickH.quantile(.5), p95: tickH.quantile(.95), p99: tickH.quantile(.99), max: tickH.max, samples: tickH.rn };
const measuredSnaps = { p50: snapH.quantile(.5), p95: snapH.quantile(.95), max: stats.maxSnap };
let antiDbBytes = 0;
if (ANTICHEAT) {
  await app.get('anticheat').flush({ traces: true, scores: true });
  // Drain bounded batches for all N accounts before measuring DB/Storage.
  for (let i=0; i<Math.ceil(N / 4) + 1; i++) await app.get('anticheat').flush();
  const row = await app.db.one(`SELECT COALESCE((SELECT sum(pg_column_size(e)) FROM anticheat_events e),0)
    + COALESCE((SELECT sum(pg_column_size(f)) FROM anticheat_features f),0) AS bytes`);
  antiDbBytes = Number(row?.bytes || 0);
}
const tableFootprint = ANTICHEAT ? await app.db.one(`SELECT sum(pg_total_relation_size(oid)) AS bytes FROM pg_class WHERE relnamespace=current_schema()::regnamespace AND relname IN ('anticheat_events','anticheat_features','anticheat_traces','anticheat_trace_queue','anticheat_storage_deletions')`) : null;
const storedBytes = ANTICHEAT ? Number((await app.db.one('SELECT COALESCE(sum(bytes),0) AS bytes FROM anticheat_traces')).bytes) : 0;
// Stop first so the anti-cheat service rotates the current hour and drains its
// asynchronous event/trace queues. Metrics remain readable after app.stop().
await app.stop('bench');
const antiSamples = app.metrics.get('anticheat_position_samples_total')?.get() || 0;
const antiEvents = app.metrics.get('anticheat_events_queued_total')?.get() || 0;
const antiTraceBytes = app.metrics.get('anticheat_trace_bytes_total')?.get() || 0;

const q = (h, p) => Math.round(h.quantile(p) * 1000) / 1000;
const ccu = measuredCcu;
const report = {
  n: N, hotspot: HOT, durS: Math.round(runS * 10) / 10, ccu, transport: 'none (in-process fake connections)',
  actionIntervalMs: Number(args['action-ms']) || 0,
  setup: { accountsMs: Math.round(tAccounts), joinMs: Math.round(tJoin) },
  tickMs: Object.fromEntries(Object.entries(measuredTick).map(([key,value])=>[key,Math.round(value*1000)/1000])),
  snapshotBytes: measuredSnaps,
  bytesPerClientPerS: Math.round((stats.bytes - startBytes) / ccu / runS),
  corrections: stats.corrections,
  degradeLevel: simLevel,
  anticheat: { enabled: ANTICHEAT, samples: antiSamples, events: antiEvents, dbEvidenceBytes: antiDbBytes, dbRelationBytes: Number(tableFootprint?.bytes || 0), compressedTraceBytes: storedBytes, encodedBytesIncludingCheckpoints: antiTraceBytes, estimatedDbMBPerDay: Math.round(antiDbBytes / Math.max(runS, 1) * 86400 / 1048576 * 100) / 100, estimatedTraceMBPerDay: Math.round(storedBytes / Math.max(runS, 1) * 86400 / 1048576 * 100) / 100 },
  rssMB: measuredRssMB,
  cpuPercentOneCore: Math.round(((cpu.user + cpu.system) / 1000 / (runS * 1000)) * 1000) / 10,
  note: 'CPU includes the bot driver (encoding 15 Hz STATE for every bot) in the same thread',
  node: process.version, platform: process.platform,
};
console.log(JSON.stringify(report, null, 2));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
process.exit(0);
