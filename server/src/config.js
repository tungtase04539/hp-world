// config.js — environment + defaults + first-run generation of server/.env (random dev secrets, never committed).
// Precedence: explicit overrides > process.env > server/.env > defaults.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { TICK_HZ, SNAP_HZ, DAY_LENGTH, CAPACITY_DEFAULT } from '../../js/shared/constants.js';
import { PROTO_VERSION } from '../../js/shared/protocol.js';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..');
export const DEFAULT_ENV_FILE = path.join(SERVER_ROOT, '.env');
export const DEFAULT_DAY_EPOCH = Date.UTC(2026, 0, 1);   // stable across restarts so the shared day clock never jumps

const PKG = JSON.parse(fs.readFileSync(path.join(SERVER_ROOT, 'package.json'), 'utf8'));
export const VERSION = PKG.version;

// Keys generated on first run (secrets). Optional integrations stay empty until the owner fills them.
export const SECRET_KEYS = ['JWT_PRIVATE_KEY', 'JWT_KID', 'TICKET_HMAC_KEY', 'ADMIN_TOKEN', 'DB_PASSWORD', 'RECOVERY_PEPPER'];
export const OPTIONAL_SECRET_KEYS = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'TURNSTILE_SECRET', 'TUNNEL_TOKEN'];
// Escape hatch: DB_PASSWORD is NOT regenerated automatically (see ensureEnvFile). Setting this to 1 means
// "I really am starting a brand-new database and accept that the old data volume can no longer be opened".
export const ALLOW_DB_PASSWORD_REGEN_ENV = 'HPWORLD_ALLOW_DB_PASSWORD_REGENERATE';

// ---- .env parsing ---------------------------------------------------------------------------------------------------
export function parseEnv(text) {
  const out = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    else v = v.startsWith('#') ? '' : v.replace(/\s+#.*$/, '');   // `KEY=   # comment` = empty
    out[m[1]] = v;
  }
  return out;
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

// Fresh random secrets. JWT key = Ed25519 private key, PKCS#8 DER, base64 (one line).
export function generateSecrets() {
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    JWT_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    JWT_KID: 'k' + crypto.randomBytes(4).toString('hex'),
    TICKET_HMAC_KEY: b64url(crypto.randomBytes(32)),
    ADMIN_TOKEN: b64url(crypto.randomBytes(32)),
    DB_PASSWORD: b64url(crypto.randomBytes(24)),
    RECOVERY_PEPPER: b64url(crypto.randomBytes(32)),
  };
}

// Create server/.env with random secrets if it does not exist; append any missing secret keys if it does.
// Returns { path, created, added: [keys] }. The file is written with mode 0600 (best effort on Windows).
//
// DB_PASSWORD is special: Postgres reads POSTGRES_PASSWORD only when it initialises the pgdata volume, so a fresh
// random password silently breaks the app AND the backup job against the existing volume ("password authentication
// failed"). Therefore: never regenerate it automatically for an existing .env that already holds other secrets.
// A file with none of the secrets (e.g. copied from .env.example) is still treated as a fresh file.
export function ensureEnvFile(file = DEFAULT_ENV_FILE, { env = process.env } = {}) {
  const exists = fs.existsSync(file);
  const cur = exists ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  const present = SECRET_KEYS.filter((k) => cur[k]);
  const fresh = !exists || present.length === 0;   // no secrets at all = first run (or a copied .env.example)
  const allowRegen = /^(1|true|yes|on)$/i.test(String(env[ALLOW_DB_PASSWORD_REGEN_ENV] ?? ''));
  if (!fresh && !cur.DB_PASSWORD && !allowRegen) {
    throw new Error(
      `Không thấy DB_PASSWORD trong ${file} — KHÔNG tự sinh mật khẩu cơ sở dữ liệu mới.\n` +
      'Postgres chỉ nhận mật khẩu này lúc tạo ổ dữ liệu lần đầu; sinh mật khẩu mới sẽ làm máy chủ game và việc sao lưu ' +
      'không đăng nhập được vào dữ liệu cũ ("password authentication failed").\n' +
      'Cách sửa: mở file .env và chép lại đúng dòng DB_PASSWORD=... từ bản sao lưu (USB) hoặc từ file .env cũ, rồi chạy lại.\n' +
      'Nếu đã mất mật khẩu cũ, xoay mật khẩu đúng cách rồi ghi mật khẩu mới vào .env:\n' +
      '  docker compose -p hpworld -f server/docker-compose.yml exec db psql -U hp -d hp -c "ALTER USER hp PASSWORD \'<mật khẩu mới>\'"\n' +
      `Chỉ khi thật sự tạo cơ sở dữ liệu MỚI (đã xoá ổ dữ liệu pgdata cũ = mất toàn bộ dữ liệu; nhờ lập trình viên) mới đặt ` +
      `${ALLOW_DB_PASSWORD_REGEN_ENV}=1 rồi chạy lại — biến này KHÔNG đổi mật khẩu trong ổ dữ liệu cũ.`
    );
  }
  const missing = SECRET_KEYS.filter((k) => !cur[k]);
  if (!fresh && missing.length === 0) return { path: file, created: false, added: [] };
  const gen = generateSecrets();
  let text = '';
  if (exists) {
    text += `\n# Bổ sung tự động ${new Date().toISOString()}\n`;
  } else {
    text += '# server/.env — SINH TỰ ĐỘNG lần chạy đầu (bí mật ngẫu nhiên). KHÔNG commit, KHÔNG gửi cho ai.\n';
    text += '# Xem server/.env.example để biết mọi biến. Xoá một dòng bí mật rồi chạy lại để sinh khoá mới (TRỪ DB_PASSWORD).\n';
    text += '# TRỪ DB_PASSWORD: mật khẩu cơ sở dữ liệu — KHÔNG BAO GIỜ xoá/đổi sau lần chạy đầu,\n';
    text += '#   nếu không Postgres cũ sẽ từ chối đăng nhập (máy chủ game không mở được) và bản sao lưu sẽ lỗi.\n';
    text += `# Tạo lúc ${new Date().toISOString()}\n\n`;
  }
  for (const k of missing) {
    if (k === 'DB_PASSWORD') {
      text += '# DB_PASSWORD: mật khẩu cơ sở dữ liệu — KHÔNG BAO GIỜ xoá/đổi sau lần chạy đầu ' +
        '(Postgres chỉ nhận mật khẩu này khi tạo ổ dữ liệu lần đầu).\n';
    }
    text += `${k}=${gen[k]}\n`;
  }
  if (!exists) {
    text += '\n# Tuỳ chọn (để trống = tắt)\n';
    for (const k of OPTIONAL_SECRET_KEYS) text += `${k}=\n`;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, text, { mode: 0o600 });
  try { fs.chmodSync(file, 0o600); } catch { /* Windows: ACLs, ignore */ }
  return { path: file, created: !exists, added: missing };
}

// ---- typed getters --------------------------------------------------------------------------------------------------
function makeGet(src) {
  const str = (k, d) => (src[k] !== undefined && src[k] !== '' ? String(src[k]) : d);
  const int = (k, d, lo = -Infinity, hi = Infinity) => {
    const v = str(k, undefined);
    if (v === undefined) return d;
    const n = Number(v);
    if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`config: ${k}=${v} must be an integer in [${lo}, ${hi}]`);
    return n;
  };
  const bool = (k, d) => {
    const v = str(k, undefined);
    if (v === undefined) return d;
    if (/^(1|true|yes|on)$/i.test(v)) return true;
    if (/^(0|false|no|off)$/i.test(v)) return false;
    throw new Error(`config: ${k}=${v} must be true/false`);
  };
  const list = (k, d) => {
    const v = str(k, undefined);
    return v === undefined ? d : v.split(',').map((s) => s.trim()).filter(Boolean);
  };
  const oneOf = (k, d, allowed) => {
    const v = str(k, d);
    if (!allowed.includes(v)) throw new Error(`config: ${k}=${v} must be one of ${allowed.join('|')}`);
    return v;
  };
  return { str, int, bool, list, oneOf };
}

export const DEFAULT_ORIGINS = ['https://tungtase04539.github.io', 'http://localhost:*', 'http://127.0.0.1:*'];

// Build the frozen config object.
//   env:      variables (default process.env)
//   envFile:  path of the .env to read (default server/.env); null = do not read a file
//   overrides: plain KEY → value map applied last (tests)
export function loadConfig({ env = process.env, envFile = DEFAULT_ENV_FILE, overrides = {} } = {}) {
  let fileVars = {};
  if (envFile && fs.existsSync(envFile)) fileVars = parseEnv(fs.readFileSync(envFile, 'utf8'));
  const src = { ...fileVars, ...env, ...overrides };
  const g = makeGet(src);
  const nodeEnv = g.oneOf('NODE_ENV', 'development', ['development', 'production', 'test']);
  const inDocker = g.bool('IN_DOCKER', false);
  const anyHost = inDocker ? '0.0.0.0' : '127.0.0.1';
  const gamePort = g.int('GAME_PORT', 9100, 0, 65535);
  const adminPort = g.int('ADMIN_PORT', 9101, 0, 65535);

  // secrets: production must have them; dev/test without a file get ephemeral ones (process lifetime only)
  let secrets = {};
  const missing = SECRET_KEYS.filter((k) => !g.str(k));
  if (missing.length) {
    if (nodeEnv === 'production') throw new Error(`config: missing secrets ${missing.join(', ')} (run once in dev to generate server/.env)`);
    const gen = generateSecrets();
    for (const k of missing) src[k] = gen[k];
  }
  secrets = {
    jwtPrivateKey: g.str('JWT_PRIVATE_KEY'),
    jwtKid: g.str('JWT_KID'),
    ticketHmacKey: g.str('TICKET_HMAC_KEY'),
    adminToken: g.str('ADMIN_TOKEN'),
    dbPassword: g.str('DB_PASSWORD'),
    recoveryPepper: g.str('RECOVERY_PEPPER'),
    telegramBotToken: g.str('TELEGRAM_BOT_TOKEN', ''),
    telegramChatId: g.str('TELEGRAM_CHAT_ID', ''),
    turnstileSecret: g.str('TURNSTILE_SECRET', ''),
  };
  if (secrets.adminToken.length < 24) throw new Error('config: ADMIN_TOKEN must be ≥ 24 characters');

  const dbUrlFile = g.str('DB_URL_FILE', '');
  const dbUrl = dbUrlFile ? fs.readFileSync(dbUrlFile, 'utf8').trim() : g.str('DB_URL', '');
  const dbDriver = g.oneOf('DB_DRIVER', dbUrl ? 'pg' : 'pglite', ['pg', 'pglite']);
  if (dbDriver === 'pg' && !dbUrl) throw new Error('config: DB_DRIVER=pg needs DB_URL');

  // ---- Đợt 1 trust ladder + social (§2.6) -------------------------------------------------------------------------
  // Đợt 0 aliases: CHAT_FREE_* were the interim chat gate's keys. When an old .env sets one and the matching
  // TRUST_L1_* is absent, the alias feeds LEVEL 1. Level 2 takes the alias in development/test (so bootCore()'s
  // CHAT_FREE_* = 0 still grants full rights to the older chat tests) but max(alias, default) in production — an
  // alias may only TIGHTEN level 2, never loosen it. An explicit TRUST_L2_* always wins.
  const prod = nodeEnv === 'production';
  const set = (k) => src[k] !== undefined && String(src[k]) !== '';
  const aliasAgeH = g.int('CHAT_FREE_MIN_ACCOUNT_AGE_H', 24, 0, 720);
  const aliasPlayS = g.int('CHAT_FREE_MIN_PLAY_S', 3600, 0, 864000);
  const aliasCleanDays = g.int('CHAT_FREE_CLEAN_DAYS', 7, 0, 90);
  let usedAlias = false;
  const l1AgeH = set('TRUST_L1_MIN_ACCOUNT_AGE_H') ? g.int('TRUST_L1_MIN_ACCOUNT_AGE_H', 24, 0, 720)
    : set('CHAT_FREE_MIN_ACCOUNT_AGE_H') ? (usedAlias = true, aliasAgeH) : 24;
  const l1PlayS = set('TRUST_L1_MIN_PLAY_S') ? g.int('TRUST_L1_MIN_PLAY_S', 3600, 0, 864000)
    : set('CHAT_FREE_MIN_PLAY_S') ? (usedAlias = true, aliasPlayS) : 3600;
  const l1CleanDays = set('TRUST_L1_CLEAN_DAYS') ? g.int('TRUST_L1_CLEAN_DAYS', 7, 0, 90)
    : set('CHAT_FREE_CLEAN_DAYS') ? (usedAlias = true, aliasCleanDays) : 7;
  // level 2: an alias present without TRUST_L2_* tightens (production) or is taken as-is (dev/test)
  const l2 = (key, aliasKey, aliasVal, def, lo, hi) => {
    if (set(key)) return g.int(key, def, lo, hi);
    if (set(aliasKey)) { usedAlias = true; return prod ? Math.max(aliasVal, def) : aliasVal; }
    return def;
  };
  const l2AgeH = l2('TRUST_L2_MIN_ACCOUNT_AGE_H', 'CHAT_FREE_MIN_ACCOUNT_AGE_H', aliasAgeH, 72, 0, 2160);
  const l2PlayS = l2('TRUST_L2_MIN_PLAY_S', 'CHAT_FREE_MIN_PLAY_S', aliasPlayS, 7200, 0, 864000);
  const l2CleanDays = l2('TRUST_L2_CLEAN_DAYS', 'CHAT_FREE_CLEAN_DAYS', aliasCleanDays, 14, 0, 180);
  if (usedAlias) {
    console.warn('config: CHAT_FREE_* là bí danh Đợt 0 của TRUST_L1_* — đang dùng cho ngưỡng mức 1/2; '
      + 'hãy chuyển sang TRUST_L1_* / TRUST_L2_* (mức 2 ở production không bao giờ thấp hơn mặc định).');
  }

  // Đợt 2 (DOT2_SPEC §2.7): the Google JWKS fetch is the only outbound URL; it must never fall back to http.
  // GOOGLE_CLIENT_ID is PUBLIC (read from config, not a secret) and empty = Google switched off.
  const googleJwksUrl = g.str('GOOGLE_JWKS_URL', 'https://www.googleapis.com/oauth2/v3/certs');
  if (!googleJwksUrl.startsWith('https://')) throw new Error('config: GOOGLE_JWKS_URL must be https');

  const cfg = {
    version: VERSION,
    build: g.str('HPMP_BUILD', 'dev').slice(0, 48),   // git HEAD the image was built from (Dockerfile ARG; /healthz)
    proto: PROTO_VERSION,
    env: nodeEnv,
    inDocker,
    serverRoot: SERVER_ROOT,
    repoRoot: REPO_ROOT,
    game: { host: g.str('GAME_HOST', anyHost), port: gamePort },
    // admin is localhost-only. Inside Docker it must listen on 0.0.0.0 of the container network; the compose file
    // publishes it on 127.0.0.1 of the host only (S5). The admin token is required on every admin API call anyway.
    admin: { host: g.str('ADMIN_HOST', anyHost), port: adminPort },
    publicWsUrl: g.str('PUBLIC_WS_URL', `ws://127.0.0.1:${gamePort}/play`),
    publicHttpUrl: g.str('PUBLIC_HTTP_URL', `http://127.0.0.1:${gamePort}`),
    allowedOrigins: g.list('ALLOWED_ORIGINS', DEFAULT_ORIGINS),
    allowNoOrigin: g.bool('ALLOW_NO_ORIGIN', true),    // bots / curl / native clients send no Origin header
    trustProxy: g.oneOf('TRUST_PROXY', 'none', ['none', 'cloudflare']),
    transport: g.oneOf('TRANSPORT', 'auto', ['auto', 'uws', 'ws']),
    db: {
      driver: dbDriver,
      url: dbUrl,
      urlFile: dbUrlFile,
      schema: g.oneOf('DB_SCHEMA', 'public', ['public', 'game']),
      requireSsl: g.str('DB_SCHEMA', 'public') === 'game',
      caFile: g.str('DB_CA_FILE', ''),
      migrate: g.bool('DB_MIGRATE', g.str('DB_SCHEMA', 'public') !== 'game'),
      pgliteDir: g.str('PGLITE_DIR', path.join(SERVER_ROOT, 'data', 'pglite')),   // 'memory' = in-process, volatile
      poolMax: g.int('DB_POOL_MAX', g.str('DB_SCHEMA','public') === 'game' ? 12 : 10, 1, g.str('DB_SCHEMA','public') === 'game' ? 24 : 200),
    },
    storage: { driver: g.str('STORAGE_DRIVER', ''), s3File: g.str('SUPABASE_STORAGE_S3_FILE', ''), configFile: g.str('SUPABASE_CONFIG_FILE', ''), keyFile: g.str('SUPABASE_SERVICE_ROLE_FILE', ''), bucket: g.str('SUPABASE_PRIVATE_BUCKET', 'game-private') },
    anticheat: {
      enabled: g.bool('ANTICHEAT_LOG_ENABLED', false),
      sampleMs: g.int('ANTICHEAT_SAMPLE_MS', 2000, 1000, 10000),
      rawDays: g.int('ANTICHEAT_RAW_DAYS', 30, 1, 365),
      scoreDays: g.int('ANTICHEAT_SCORE_DAYS', 180, 30, 730),
      dbWarnBytes: g.int('ANTICHEAT_DB_WARN_BYTES', 6 * 1024 ** 3, 1, Number.MAX_SAFE_INTEGER),
      storageWarnBytes: g.int('ANTICHEAT_STORAGE_WARN_BYTES', 80 * 1024 ** 3, 1, Number.MAX_SAFE_INTEGER),
      bucket: g.str('ANTICHEAT_STORAGE_BUCKET', 'game-anticheat-private'),
      incomeBaselinePerHour: g.int('ANTICHEAT_INCOME_BASELINE', 250000, 1, Number.MAX_SAFE_INTEGER),
      queueMaxBytes: g.int('ANTICHEAT_QUEUE_MAX_BYTES', 256 * 1024 ** 2, 1024, 1024 ** 3),
    },
    secrets,
    demo: { public: g.bool('DEMO_PUBLIC', false), perIpDay: g.int('REGISTER_PER_IP_DAY', 10, 1, 1000), wsPerIp: g.int('WS_PER_IP', 64, 1, 1000), siteKey: g.str('TURNSTILE_SITE_KEY', ''), hostname: g.str('TURNSTILE_HOSTNAME', ''), via: g.str('TURNSTILE_VIA', '') },
    capacity: g.int('CAPACITY', g.bool('DEMO_PUBLIC', false) ? 500 : CAPACITY_DEFAULT, 1, 100000),
    nqClassPhoto: {enabled:g.bool('NQ_CLASSPHOTO_ENABLED', false)},
    inviteRequired: g.bool('INVITE_REQUIRED', true),
    nqBoard: {enabled:g.bool('NQ_BOARD_ENABLED', false)},
    nqLook: {enabled:g.bool('NQ_LOOK_ENABLED', false)},
    // ADMIN1 (chủ dự án 19/11): tên hiện ngay, không chờ duyệt. NQ_ID_REVIEW_HOLD=true giữ lại cách cũ (tên bị
    // chính sách đánh dấu chỉ hiện sau khi quản trị cho phép); mặc định false = hiện ngay, chỉ gắn cờ cho trang quản trị.
    nqId: {enabled:g.bool('NQ_ID_ENABLED', false), reportN:g.int('NQ_ID_REPORT_N', 3, 2), reviewHold:g.bool('NQ_ID_REVIEW_HOLD', false)},
    nqFlowers: {enabled:g.bool('NQ_FLOWERS_ENABLED', false)},
    dayEpoch: g.int('DAY_EPOCH', DEFAULT_DAY_EPOCH, 0, Number.MAX_SAFE_INTEGER),
    dayLength: g.int('DAY_LENGTH', DAY_LENGTH, 60, 86400),
    tickHz: g.int('TICK_HZ', TICK_HZ, 1, 120),
    snapHz: g.int('SNAP_HZ', SNAP_HZ, 1, 60),
    // max ms of snapshot work per event-loop turn (the tick yields with setImmediate between slices so inbound STATE /
    // PING / HTTP never wait behind a whole tick; fixer round 2). 0 = one synchronous pass per tick.
    tickSliceMs: g.int('TICK_SLICE_MS', 4, 0, 50),
    httpBodyLimit: g.int('HTTP_BODY_LIMIT', 16 * 1024, 256, 1024 * 1024),
    logLevel: g.oneOf('LOG_LEVEL', nodeEnv === 'test' ? 'warn' : 'info', ['debug', 'info', 'warn', 'error', 'silent']),
    logFormat: g.oneOf('LOG_FORMAT', 'json', ['json', 'pretty']),
    dataDir: g.str('DATA_DIR', path.join(SERVER_ROOT, 'data')),
    // 30 ngày, chủ dự án duyệt 31/10/2026. Explicit 0 disables the purge.
    retention: { tombstoneDays: g.int('TOMBSTONE_PURGE_DAYS', 30, 0, 36500) },
    alertJournal: {
      opsLog: g.str('OPS_ALERT_LOG', ''),
      durableSpool: g.bool('ALERT_DURABLE_SPOOL', nodeEnv !== 'test'),
      storageMaxBytes: g.int('ALERT_STORAGE_MAX_BYTES', 10 * 1024 ** 3, 1, Number.MAX_SAFE_INTEGER),
      dbMaxBytes: g.int('ALERT_DB_MAX_BYTES', 10 * 1024 ** 3, 1, Number.MAX_SAFE_INTEGER),
    },
    voice: { enabled: g.bool('HP_VOICE_ENABLED', true), localTest: g.bool('HP_VOICE_LOCAL_TEST', false), credentialsFile: g.str('HP_VOICE_CREDENTIALS', '/run/secrets/hp_voice_realtime.json') },
    // Đợt 0 child-safety knobs (DOT0_SPEC §2.4). Later WPs add their keys to this same object.
    // Dev/test accept a 1-second limit so a test can cross it quickly; production's stricter minimums are the real
    // floor the owner must never go under by accident.
    safety: {
      playtimeEnforce: g.bool('PLAYTIME_ENFORCE', true),
      minorDailyS: g.int('PLAYTIME_MINOR_DAILY_S', 3600, nodeEnv === 'production' ? 600 : 1, 86400),
      reminderS: g.int('PLAYTIME_REMINDER_S', 1800, nodeEnv === 'production' ? 300 : 1, 86400),
      warnBeforeS: g.int('PLAYTIME_WARN_BEFORE_S', 300, 0, 3600),
      kickGraceMs: g.int('PLAYTIME_KICK_GRACE_MS', 3000, 0, 30000),
      // D0-5 — the interim chat gate (§0.1, §2.2): who may type free text until the trust ladder of Đợt 1. The
      // account-age key is read in HOURS (as named) and stored in SECONDS (what chatModeFor() expects).
      chatFreeText: g.bool('CHAT_FREE_TEXT', true),                       // owner's emergency switch: off = preset only
      chatFreeMinPlayS: g.int('CHAT_FREE_MIN_PLAY_S', 3600, 0, 864000),
      chatFreeMinAccountAgeS: g.int('CHAT_FREE_MIN_ACCOUNT_AGE_H', 24, 0, 720) * 3600,
      chatFreeCleanDays: g.int('CHAT_FREE_CLEAN_DAYS', 7, 0, 90),
      // D0-7 — Điều 57 Nghị định 147 cấm mua bán vật phẩm giữa người chơi; chỉ bật lại khi luật sư cho phép.
      tradeP2P: g.bool('TRADE_P2P', false), // Legacy switch still parses; no trade implementation exists.
    },
    // Đợt 1 D1-6a — thang tin cậy (§0.1, §2.2, §2.6). Shape = TRUST_DEFAULTS + the server-only keys.
    trust: {
      l1: { ageS: l1AgeH * 3600, playS: l1PlayS, cleanDays: l1CleanDays },
      l2: { ageS: l2AgeH * 3600, playS: l2PlayS, cleanDays: l2CleanDays, reportDays: g.int('TRUST_L2_REPORT_DAYS', 30, 0, 365) },
      inactiveDays: g.int('TRUST_INACTIVE_DAYS', 60, 7, 3650),
      backlogOpenMax: g.int('TRUST_BACKLOG_OPEN_MAX', 150, 1, 100000),
      backlogFactor: g.int('TRUST_BACKLOG_FACTOR', 2, 1, 10),
      refreshS: g.int('TRUST_REFRESH_S', 60, prod ? 10 : 1, 600),
      idleS: g.int('TRUST_IDLE_S', 120, 30, 900),
    },
    // Bạn bè / trà đá / mã trao tay / ghế đá / link hẹn (§2.6). Values are boot-time; the admin page overrides the
    // FEATURE SWITCHES at runtime through app.get('trust').switch(name) (D1-6b).
    social: {
      teaRadiusM: g.int('SOCIAL_TEA_RADIUS_M', 6, 2, 20),
      teaGapS: g.int('SOCIAL_TEA_GAP_S', 20, prod ? 5 : 0, 600),
      teaPerDay: g.int('SOCIAL_TEA_PER_DAY', 20, 1, 200),
      teaTtlS: g.int('SOCIAL_TEA_TTL_S', 60, 10, 600),
      teaDeclineCooldownH: g.int('SOCIAL_TEA_DECLINE_COOLDOWN_H', 24, 0, 720),
      friendsMax: g.int('SOCIAL_FRIENDS_MAX', 200, 1, 1000),
      codeTtlS: g.int('SOCIAL_CODE_TTL_S', 600, 60, 3600),
      codePerDay: g.int('SOCIAL_CODE_PER_DAY', 5, 1, 50),
      codeFailsPerH: g.int('SOCIAL_CODE_FAILS_PER_H', 5, 1, 50),
      codeMinorFriendsMax: g.int('SOCIAL_CODE_MINOR_FRIENDS_MAX', 5, 0, 50),
      benchRadiusM: g.int('SOCIAL_BENCH_RADIUS_M', 3, 1, 10),
      meetExactTtlS: g.int('MEET_EXACT_TTL_S', 7200, 600, 86400),
      meetAreaTtlS: g.int('MEET_AREA_TTL_S', 604800, 3600, 2592000),
      meetPerDay: g.int('MEET_CREATE_PER_DAY', 10, 1, 100),
      reportPlayerPerH: g.int('REPORT_PLAYER_PER_H', 10, 1, 100),
    },
    // Công tắc từng tính năng (§0.1) — startup values; read the live value via app.get('trust').switch(name).
    socialSwitches: {
      tea: g.bool('SOCIAL_TEA', true),
      codes: g.bool('SOCIAL_CODES', true),
      dm: g.bool('SOCIAL_DM', true),
      benchChat: g.bool('SOCIAL_BENCH_CHAT', true),
      meetLinks: g.bool('MEET_LINKS', true),
    },
    // Đợt 2 (DOT2_SPEC §2.7). Behaviour lives in the later WPs; this WP only reads the keys.
    google: { clientId: g.str('GOOGLE_CLIENT_ID', ''), jwksUrl: googleJwksUrl },
    net: { workers: g.int('NET_WORKERS', 0, 0, 8), snapDelta: g.bool('SNAP_DELTA', true) },
    channels: {
      max: g.int('CHANNELS_MAX', 3, 1, 8),
      softCap: g.int('CHANNEL_SOFT_CAP', 800, 2, 100000),
      hotCell: g.int('CHANNEL_HOT_CELL', 150, 2, 100000),
      closeBelow: g.int('CHANNEL_CLOSE_BELOW', 30, 0, 100000),
      closeHoldS: g.int('CHANNEL_CLOSE_HOLD_S', 600, 1, 86400),
    },
    relocateRadiusM: g.int('RELOCATE_RADIUS_M', 60, 0, 200),
    badgesImport: g.bool('BADGES_IMPORT', true),
    demoZaloUrl: g.str('DEMO_ZALO_URL', ''),
    demoReportOnly: true,
    demoDiscordUrl: g.str('DEMO_DISCORD_URL', ''),
    telemetryBoot: g.bool('TELEMETRY_BOOT', true),
    economy: {
      demoStart: g.str('DEMO_START', ''),
      demoEnd: g.str('DEMO_END', ''),
    },
    quest3: {
      enabled: g.bool('QUEST3_ENABLED', false),
      tradeP2P: false, // Đợt 3 jobs never use the legacy GIVE switch, including quán cóc.
      dailyCount: g.int('QUEST3_DAILY_COUNT', 3, 1, 3),
      weeklyCount: g.int('QUEST3_WEEKLY_COUNT', 2, 1, 2),
      intentRate: g.int('QUEST3_INTENT_RATE', 10, 1, 10),
      stampCount: g.int('QUEST3_STAMP_COUNT', 14, 14, 14),
      startMoney: g.int('QUEST3_START_MONEY', 150000, 150000, 150000),
      starterWage: g.int('QUEST3_STARTER_WAGE', 30000, 30000, 1500000),
      jobDailyCap: g.int('QUEST3_JOB_DAILY_CAP', 1500000, 1, 3500000),
      econRetentionDays: g.int('QUEST3_ECON_RETENTION_DAYS', 180, 1, 3650),
      ticketEnabled: g.bool('QUEST3_TICKET_ENABLED', true),
      xe2BikeSeatReady: g.bool('QUEST3_XE2_BIKE_SEAT_READY', false),
      xe2CarSeatReady: g.bool('QUEST3_XE2_CAR_SEAT_READY', false),
      dosonReady: g.bool('QUEST3_DOSON_READY', false),
    },
  };
  return deepFreeze(cfg);
}

function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
  return Object.freeze(o);
}

// Redacted view for logs / the admin page.
export function publicConfig(cfg) {
  const { secrets, ...rest } = cfg;
  const red = {};
  for (const [k, v] of Object.entries(secrets)) red[k] = v ? '[set]' : '';
  return { ...rest, secrets: red, db: { ...cfg.db, url: cfg.db.url ? '[set]' : '' } };
}
