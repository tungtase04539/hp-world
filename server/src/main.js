// main.js — wiring. Loads config, logger, metrics, DB (+ migrations), the two HTTP/WS listeners (game 9100 public,
// admin 9101 localhost-only) and then registers the FIXED list of feature modules below. Each feature module exports
// `register(app)` (may be async). Work packages fill their own module files and never edit this file (the integrator
// may). The `app` object is documented in server/CONTRACT.md.
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, ensureEnvFile, publicConfig } from './config.js';
import { createLogger } from './log.js';
import { createMetrics } from './metrics.js';
import { createTransport } from './net/transport.js';
import { createRouter } from './http/router.js';
import { createDb } from './db/db.js';
import { migrate, verifyMigrations } from './db/migrate.js';
import { createBus, createTimers, createServices } from './app.js';
import { nowMs } from '../../js/shared/clock.js';
import { PROTO_VERSION } from '../../js/shared/protocol.js';
import { NET } from '../../js/shared/constants.js';
import { createFootprints } from '../../js/shared/footprints.js';
import { RB_B64 } from '../../js/buildings_real.js';
import { LM_POLY, LM_PARTS } from '../../js/landmark_polys.js';

import * as alerts from './alerts.js';
import * as chat from './chat/index.js';
import * as worldclock from './game/worldclock.js';
import * as ratelimit from './game/ratelimit.js';
import * as validate from './game/validate.js';
import * as aoi from './game/aoi.js';
import * as encoder from './game/encoder.js';
import * as session from './game/session.js';
import * as anticheat from './game/anticheat.js';
import { setFootprints } from './game/spawn.js';
import * as playtime from './game/playtime.js';
import * as trust from './social/trust.js';
import * as resume from './game/resume.js';
import * as queue from './game/queue.js';
import * as sim from './game/sim.js';
import * as gateway from './game/gateway.js';
import * as social from './social/index.js';
import * as match4v4 from './game/match4v4/index.js';
import * as voice from './game/voice.js';
import * as auth from './api/auth.js';
import * as operations from './api/operations.js';
import * as google from './api/google.js';
import * as badges from './api/badges.js';
import * as join from './api/join.js';
import * as moderation from './api/moderation.js';
import * as netprobe from './api/netprobe.js';
import * as telemetry from './api/telemetry.js';
import * as quest3World from './game/quest3_world.js';
import * as resident from './api/resident.js';
import * as tourStamps from './api/tour_stamps.js';
import * as quest3 from './api/quest3.js';
import * as jobs3 from './api/jobs3.js';
import * as economy from './api/economy.js';
import * as life from './api/life.js';
import * as shuttle from './api/shuttle.js';
import * as homes from './api/homes.js';
import * as interiors from './api/interiors.js';
import * as quest3Metrics from './api/quest3_metrics.js';
import * as demoFeedback from './api/demo_feedback.js';
import * as platform from './api/platform.js';
import * as capacity from './api/capacity.js';
import * as platformPush from './api/platform_push.js';
import * as platformProfile from './api/platform_profile.js';
import * as platformPartyChat from './api/platform_party_chat.js';
import * as clubs from './api/clubs.js';
import * as life2 from './api/life2.js';
import * as quan from './api/quan.js';
import * as talents from './api/talents.js';
import * as nqClassPhoto from './api/nq_classphoto.js';
import * as nqBoard from './api/nq_board.js';
import * as nqLook from './api/nq_look.js';
import * as nqId from './api/nq_id.js';
import * as nqFlowers from './api/nq_flowers.js';
import * as admin from './admin/index.js';
import * as tombstonePurge from './admin/purge.js';
import * as v2registry from './game/v2/registry.js';

// Registration order matters only for services used AT REGISTER TIME; prefer app.get(name) inside handlers/'start'.
export const FEATURES = Object.freeze([
  ['alerts', alerts],
  ['chat', chat],
  ['game/worldclock', worldclock],
  ['game/ratelimit', ratelimit],
  ['game/validate', validate],
  ['game/aoi', aoi],
  ['game/encoder', encoder],
  ['game/session', session],
  ['game/anticheat', anticheat],
  ['game/playtime', playtime],
  ['social/trust', trust],
  ['game/resume', resume],
  ['game/queue', queue],
  ['game/sim', sim],
  ['game/quest3_world', quest3World],
  ['game/gateway', gateway],
  ['social', social],
  ['game/match4v4', match4v4],
  ['api/operations', operations],
  ['game/voice', voice],
  ['api/auth', auth],
  ['api/google', google],
  ['api/badges', badges],
  ['api/join', join],
  ['api/moderation', moderation],
  ['api/netprobe', netprobe],
  ['api/telemetry', telemetry],
  ['api/quest3', quest3],
  ['api/resident', resident],
  ['api/tour-stamps', tourStamps],
  ['api/jobs3', jobs3],
  ['api/economy', economy],
  ['api/life', life],
  ['api/shuttle', shuttle],
  ['api/homes', homes],
  ['api/interiors', interiors],
  ['api/quest3_metrics', quest3Metrics],
  ['api/demo_feedback', demoFeedback],
  ['api/platform', platform],
  ['api/capacity', capacity],
  ['api/platform_push', platformPush],
  ['api/platform_profile', platformProfile],
  ['api/platform_party_chat', platformPartyChat],
  ['api/clubs', clubs],
  ['api/life2', life2],
  ['api/quan', quan],
  ['api/talents', talents],
  ['api/nq-classphoto', nqClassPhoto],
  ['api/nq-board', nqBoard],
  ['api/nq-look', nqLook],
  ['api/nq-id', nqId],
  ['api/nq-flowers', nqFlowers],
  ['admin', admin],
  ['admin/tombstone-purge', tombstonePurge],
  ['game/v2', v2registry],
]);

function safeEqual(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Start everything. Options (all optional; tests use them):
//   config      a ready config object (else loadConfig({env, envFile, overrides}))
//   log         logger (else from config)
//   features    feature list (default FEATURES)
//   ports       {game, admin} override listen ports (0 = ephemeral)
//   googleVerify async (idToken) => payload|null   replaces ONLY the Google signature step (tests); aud/iss/exp/sub
//               are always checked on the returned payload (DOT2_SPEC §2.8)
// Returns the app (with app.ports and app.stop()).
export async function startServer({ config, env, envFile, overrides, log, features = FEATURES, ports, googleVerify, supabaseConfig, supabaseVerify } = {}) {
  config = config || loadConfig({ env, envFile, overrides });
  log = log || createLogger({ level: config.logLevel, format: config.logFormat, bindings: { svc: 'hp-server' } });
  const metrics = createMetrics();
  const bus = createBus(log);
  const timers = createTimers(log, metrics);
  const services = createServices();
  const stopHooks = [];
  const startedAt = Date.now();

  const db = await createDb(config.db, { log: log.child({ mod: 'db' }), metrics });
  // on a startup failure, release what was opened so far (tests / supervisors must not hang on open handles)
  const undo = [() => db.close(), () => metrics.stop(), () => timers.clearAll()];
  try {
    return await startRest();
  } catch (e) {
    for (const f of undo.reverse()) { try { await f(); } catch { /* ignore */ } }
    throw e;
  }

  async function startRest() {
    if (config.db.schema === 'game') {
      if (config.db.migrate !== false) throw new Error('Run Supabase migrations separately before starting game runtime');
      const role = await db.one('SELECT current_user AS name, rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname=current_user');
      const inherited = await db.one("SELECT count(*) AS n FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user)");
      if (Number(inherited.n) || role.name !== 'hp_game' || role.rolsuper || role.rolcreatedb || role.rolcreaterole || role.rolbypassrls) throw new Error('Game runtime requires unprivileged hp_game role');
    }
    const mig = config.db.migrate === false
      ? await verifyMigrations(db)
      : await migrate(db, { log: log.child({ mod: 'migrate' }) });

    // D2-10: one 2D footprint index (real buildings RB + landmark footprints) for the whole process, and the id
    // /healthz reports (= sha of the same footprint data, 12 hex). RELOCATE_RADIUS_M lands with D2-1 (Sóng A).
    const footprints = createFootprints();
    setFootprints(footprints, config.relocateRadiusM ?? 60);
    const worldId = crypto.createHash('sha256')
      .update(RB_B64).update(JSON.stringify(LM_POLY)).update(JSON.stringify(LM_PARTS))
      .digest('hex').slice(0, 12);

    const limits = { maxPayload: config.voice.enabled ? voice.VOICE_MAX_BYTES : NET.MAX_C2S_BYTES, idleTimeout: NET.IDLE_TIMEOUT_S, maxBackpressure: NET.MAX_BACKPRESSURE, bodyLimit: Math.max(config.httpBodyLimit,180000) };
    // D2-5: NET_WORKERS > 0 moves the WebSocket I/O into K worker threads (TRANSPORT=ws → stays single-thread with a
    // warning). A dead worker raises one Telegram alert through the bus; too many respawns stop the server cleanly so
    // the supervisor restarts it.
    let appRef = null;
    const gameT = await createTransport({
      kind: config.transport, log: log.child({ mod: 'transport' }), limits, trustProxy: config.trustProxy,
      workers: config.net.workers,
      onAlert: (kind, text) => { try { bus.emit('alert', { kind, text }); } catch (e) { log.error('alert emit failed', { err: e }); } },
      onFatal: (reason) => {
        log.error('transport fatal — stopping the server', { reason });
        if (isMain) process.exitCode = 1;   // CLI/supervisor sees a failure; a test process keeps its own exit code
        Promise.resolve().then(() => appRef?.stop(reason)).catch(() => {});
      },
    });
    undo.push(() => gameT.close());
    const adminT = await createTransport({ kind: gameT.kind, log: log.child({ mod: 'transport-admin' }), limits, trustProxy: 'none' });
    undo.push(() => adminT.close());

    const adminAuth = (req) => {
      const h = req.headers.authorization || '';
      const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
      return safeEqual(tok, config.secrets.adminToken);
    };
    const http = createRouter({ log: log.child({ mod: 'http' }), metrics, name: 'game', allowedOrigins: config.allowedOrigins, allowNoOrigin: config.allowNoOrigin, bodyLimit: config.httpBodyLimit });
    // the admin page is same-origin; cross-origin requests to the admin port are refused
    const adminHttp = createRouter({ log: log.child({ mod: 'admin-http' }), metrics, name: 'admin', allowedOrigins: [], allowNoOrigin: true, bodyLimit: 256 * 1024, auth: { admin: adminAuth } });
    gameT.onHttp(http.handle);
    adminT.onHttp(adminHttp.handle);

    // WebSocket Origin allow-list (browsers always send Origin; bots/native clients send none)
    gameT.guard((info) => {
      if (info.origin) return http.isAllowedOrigin(info.origin) ? null : { status: 403, reason: 'origin not allowed' };
      return config.allowNoOrigin ? null : { status: 403, reason: 'origin required' };
    });

    const wsConn = metrics.gauge('ws_connections', 'open WebSocket connections (game port)', () => gameT.connections);
    void wsConn;

    const health = async () => ({ ok: true, version: config.version, build: config.build, proto: PROTO_VERSION, transport: gameT.kind, workers: gameT.workers ?? 0, world: worldId, uptimeS: Math.round((Date.now() - startedAt) / 1000), db: 'not-probed', ccu: gameT.connections, serverTime: nowMs() });
    const healthRoute = async (req, res) => { const h = await health(); res.json(h, h.ok ? 200 : 503); };
    http.get('/healthz', healthRoute);
    adminHttp.get('/healthz', healthRoute);
    adminHttp.get('/metrics', (req, res) => res.text(metrics.render(), 200, 'text/plain; version=0.0.4; charset=utf-8'));

    const app = {
      config, log, metrics, db, bus, timers,
      http,                 // public router (game port)
      admin: adminHttp,     // admin router (admin port, localhost-only); opts {auth: 'admin'} = Bearer ADMIN_TOKEN
      ws: {
        route: (p, handlers) => gameT.route(p, handlers),
        guard: (fn) => gameT.guard(fn),
        get connections() { return gameT.connections; },
        get kind() { return gameT.kind; },
        get workers() { return gameT.workers ?? 0; },
        // TEST-ONLY (D2-5): kill worker i for real (uncaught exception in that thread) — exercises the respawn path.
        _crashWorker: (i) => gameT._crashWorker?.(i),
      },
      provide: services.provide, replace: services.replace, get: services.get, has: services.has, services: services.names,
      onStop: (fn) => { stopHooks.push(fn); },
      nowMs,
      startedAt,
      paths: { serverRoot: config.serverRoot, repoRoot: config.repoRoot, dataDir: config.dataDir },
      migrations: mig,
      health,
      ports: { game: 0, admin: 0 },
      stop: null,
    };
    appRef = app;
    app.provide('footprints', footprints);   // D2-10: đọc ở api/join.js (game/spawn.js giữ bản mặc định cho gateway)
    if (typeof googleVerify === 'function') app.provide('googleVerify', googleVerify);   // D2-3: chỉ thay phần chữ ký
    if (supabaseConfig) app.provide('supabaseConfig', supabaseConfig);
    if (supabaseVerify) app.provide('supabaseVerify', supabaseVerify);

    for (const [name, mod] of features) {
      if (typeof mod.register !== 'function') throw new Error(`feature ${name} has no register(app)`);
      await mod.register(app);
    }

    app.ports.game = await gameT.listen(config.game.host, ports?.game ?? config.game.port);
    app.ports.admin = await adminT.listen(config.admin.host, ports?.admin ?? config.admin.port);

    let stopping = null;
    app.stop = (reason = 'stop') => {
      if (stopping) return stopping;
      stopping = (async () => {
        log.info('server stopping', { reason });
        bus.emit('stop', { reason });
        for (const fn of stopHooks.slice().reverse()) {
          try { await fn(); } catch (e) { log.error('stop hook failed', { err: e }); }
        }
        timers.clearAll();
        await gameT.close(1001, 'shutdown');
        await adminT.close(1001, 'shutdown');
        metrics.stop();
        await db.close();
        log.info('server stopped');
      })();
      return stopping;
    };

    bus.emit('start', { ports: app.ports });
    log.info('server started', {
      transport: gameT.kind, game: `${config.game.host}:${app.ports.game}`, admin: `${config.admin.host}:${app.ports.admin}`,
      db: config.db.driver, migrations: mig.current, applied: mig.applied, features: features.length, proto: PROTO_VERSION,
    });
    return app;
  }
}

// ---- CLI ------------------------------------------------------------------------------------------------------------
const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
const isMain = !!process.argv[1] && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url));
if (isMain) {
  const created = ensureEnvFile();
  const config = loadConfig();
  const log = createLogger({ level: config.logLevel, format: config.logFormat, bindings: { svc: 'hp-server' } });
  if (created.created) log.warn('created server/.env with fresh random secrets (keep it private, never commit it)', { path: created.path });
  else if (created.added.length) log.warn('added missing secrets to server/.env', { keys: created.added });
  log.info('config', publicConfig(config));
  let app;
  const shutdown = async (sig) => {
    try { if (app) await app.stop(sig); } finally { process.exit(0); }
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (e) => log.error('unhandled rejection', { err: e }));
  // D2-16 killrestart: FAKE Google verifier for the test server only (HPMP_TEST=1 AND HPMP_TEST_GOOGLE=1, never
  // production). It replaces only the signature step; aud/iss/exp/sub are still checked by api/google.js.
  let googleVerify;
  if (process.env.HPMP_TEST === '1' && process.env.HPMP_TEST_GOOGLE === '1' && process.env.NODE_ENV !== 'production') {
    googleVerify = async (tok) => (/^fake:[A-Za-z0-9_-]{1,64}$/.test(String(tok))
      ? { sub: String(tok).slice(5), aud: config.google.clientId, iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 600 }
      : null);
    log.warn('HPMP_TEST_GOOGLE=1 — ĐANG DÙNG bộ xác minh Google GIẢ (chỉ máy chủ thử, KHÔNG bao giờ bật ở production)');
  }
  try {
    app = await startServer({ config, log, googleVerify });
  } catch (e) {
    log.error('startup failed', { err: e });
    process.exit(1);
  }
}
