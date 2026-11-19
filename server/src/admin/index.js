// admin/index.js — OWNER: S3. Localhost-only admin HTTP (port 9101) + static Vietnamese page server/admin/ (SPEC §3.3):
// live CCU / tick / bandwidth / degrade, live 2D map (js/mapdata.js ROADS_DT), chat feed with flagged lines, report
// queue with server-side context + one-click sanctions, player search, invite batches, broadcast, restart notice,
// filter lists (view / edit / reload / test), admin_audit log, netprobe results by carrier, alerts.
//
// Every /admin* request goes through admin/security.js (IP allow-list, Host check, same-origin, Bearer token or
// session cookie + CSRF header). API: see the route table below and docs/multiplayer/SERVER.md §3.
// Bus events emitted for S2: 'sanction' (via chat), 'admin:broadcast' {text}, 'admin:restart' {seconds, text}.
import fs from 'node:fs';
import path from 'node:path';
import { createRouter, httpError } from '../http/router.js';
import { publicConfig } from '../config.js';
import { analyzeChat } from '../../../js/shared/textfilter.js';
import { REPORT_REASON, KICK_REASON } from '../../../js/shared/protocol.js';
import { isAgeBand, canPlay } from '../../../js/shared/safety.js';
import { SEC_HEADERS, safeEqual, createIpAllow, createHostAllow, createSessions, cookieValue } from './security.js';
import { createInviteBatch, listInviteBatches, normalizeInviteCode, hashInviteCode, generateInviteCode } from './invites.js';
import { createLive } from './live.js';
import { eraseAccount } from './erase.js';
import { netprobeSummary } from './netprobe.js';
import { BOOT_TELEMETRY } from '../api/telemetry.js';
import { vnDay } from '../game/persist.js';
import { isUuid, extraEnv } from '../chat/util.js';
import { LIST_FILES } from '../chat/lists.js';
import { fmtDur } from '../chat/index.js';
import { trustFor } from '../../../js/shared/trust.js';
import { CHAT_MODE_REASON } from '../../../js/shared/protocol.js';

const STATIC = { 'index.html': 'text/html; charset=utf-8', 'admin.js': 'text/javascript; charset=utf-8', 'admin.css': 'text/css; charset=utf-8', 'uikit.css':'text/css; charset=utf-8', 'uikit-tokens.css':'text/css; charset=utf-8', 'icons.svg':'image/svg+xml' };
const MIN = 60_000;
// one-click actions → sanction
const ACTIONS = {
  warn: { kind: 'warn', ms: null },
  mute10m: { kind: 'mute', ms: 10 * MIN },
  mute1h: { kind: 'mute', ms: 60 * MIN },
  mute24h: { kind: 'mute', ms: 24 * 60 * MIN },
  mute_forever: { kind: 'mute', ms: null },
  shadow: { kind: 'shadow', ms: 'days' },
  kick: { kind: 'kick', ms: null },
  ban: { kind: 'ban', ms: 'days' },
  // ADMIN1 (chủ dự án 19/11): cắt đàm thoại 7 ngày — sanction kind 'voice' (migration 263). Voice only: text chat,
  // the chat-mode clean window and the trust level are untouched; "Gỡ" (sanctions/:id/revoke) re-opens voice at once.
  voice7d: { kind: 'voice', ms: 7 * 24 * 60 * MIN },
};

export function register(app) {
  const log = app.log.child({ mod: 'admin' });
  const ipOk = createIpAllow(extraEnv(app, 'ADMIN_ALLOW_IPS'));
  const hostOk = createHostAllow(extraEnv(app, 'ADMIN_ALLOW_HOSTS'));
  const sessions = createSessions();
  const live = createLive(app);
  const staticDir = path.join(app.config.serverRoot, 'admin');
  const mapdataPath = path.join(app.config.repoRoot, 'js', 'mapdata.js');
  const cache = new Map();
  const readStatic = (p) => {
    if (!cache.has(p)) cache.set(p, fs.readFileSync(p));
    return cache.get(p);
  };
  const chat = () => app.get('chat');

  // Đợt 0 D0-13 — the runtime "Gõ chữ tự do" switch. app.config is deep-frozen, so the override lives HERE instead of
  // in the config object; the gateway reads it through this service (a missing service / a throw = closed, see
  // gateway.js). The override is deliberately NOT persisted: it is lost when the server restarts (the page says so).
  let chatFreeOverride = null;
  const chatFreeText = () => (chatFreeOverride ?? app.config.safety.chatFreeText);
  // Đợt 2 D2-9 — the runtime "Nhập huy hiệu" switch (BADGES_IMPORT), same pattern: the override lives here because
  // app.config is deep-frozen, is not persisted (a restart returns to the config value), and api/badges.js reads it
  // through this service (missing service → config; a throwing switch → import CLOSED, fail closed).
  let badgesImportOverride = null;
  const badgesImport = () => (badgesImportOverride ?? app.config.badgesImport);
  app.provide('safetySwitch', { chatFreeText, badgesImport });

  app.provide('invites', { normalize: normalizeInviteCode, hash: hashInviteCode, generate: generateInviteCode,
    createBatch: (o) => createInviteBatch(app.db, o), listBatches: () => listInviteBatches(app.db) });

  // ---- auth for the inner router -----------------------------------------------------------------------------------
  const authFn = (req) => {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) {
      if (safeEqual(h.slice(7).trim(), app.config.secrets.adminToken)) { req.admin = { actor: 'token', via: 'bearer' }; return true; }
      return false;
    }
    const s = sessions.get(cookieValue(req.headers.cookie, 'hp_admin'));
    if (!s) return false;
    if (req.method !== 'GET' && req.method !== 'HEAD' && !safeEqual(req.headers['x-csrf-token'] || '', s.csrf)) return false;
    req.admin = { actor: 'owner', via: 'session', sid: s.sid };
    return true;
  };
  // ADMIN1: api/nq_id.js owns its /admin/api/nq/id/* routes (its middleware runs before the catch-all below). It
  // borrows THIS auth (Bearer, or session cookie + CSRF on writes) and THIS audit writer, so the "Tên Ngô Quyền" tab
  // uses the page's login like every other tab. Resolved lazily there (this module registers after api/nq-id).
  app.provide('adminGate', { auth: authFn, audit: (req, action, target, detail) => audit(req, action, target, detail) });
  const r = createRouter({ log, metrics: app.metrics, name: 'admin_ui', allowedOrigins: [], allowNoOrigin: true, bodyLimit: 64 * 1024, auth: { admin: authFn } });
  const A = { auth: 'admin' };
  r.get('/admin/api/demo', () => app.get('demoFeedback').summary(), A);
  r.get('/admin/api/demo/voice/:id', req => app.get('demoFeedback').voice(req.params.id), A);
  r.get('/admin/api/demo/feedback/:id', req => app.get('demoFeedback').detail(req.params.id), A);
  r.post('/admin/api/demo/feedback/:id',async req => {
    const r=await app.get('demoFeedback').triage(req.params.id,req.json.status);
    await audit(req,'demo_feedback_triage',req.params.id,{status:req.json.status});return r;
  },A);
  r.get('/admin/api/demo/replay/:id', req => app.get('demoFeedback').replay(req.params.id), A);
  r.get('/admin/api/operations', () => app.get('operations').settings(), A);
  r.post('/admin/api/operations', async req => {
    const result = await app.get('operations').update(req.json || {});
    await audit(req, 'operations', null, app.get('operations').settings());
    return result;
  }, A);
  r.get('/admin/api/platform/config', () => app.get('platform').configHistory(), A);
  r.post('/admin/api/platform/config', async req => {
    const result = await app.get('platform').setConfig(req.json, req.admin.actor);
    await audit(req, 'platform_config', String(result.revision), req.json); return result;
  }, A);
  r.post('/admin/api/platform/config/rollback', async req => {
    const result = await app.get('platform').rollback(req.json?.revision, req.admin.actor);
    await audit(req, 'platform_rollback', String(result.revision), {from:req.json?.revision}); return result;
  }, A);
  r.post('/admin/api/platform/content/:kind/:id', async req => {
    const result = await app.get('platform').putContent(req.params.kind, req.params.id, req.json);
    await audit(req, 'platform_content', req.params.kind + ':' + req.params.id, {revision:result.revision}); return result;
  }, A);
  r.post('/admin/api/platform/mail/draft', async req => {
    const result = await app.get('platform').draftMail(req.json, req.admin.actor);
    await audit(req, 'mail_draft', result.id, {audience:req.json?.audience,attachments:req.json?.attachments}); return result;
  }, A);
  r.get('/admin/api/platform/mail/drafts',()=>app.get('platform').mailDrafts(),A);
  r.post('/admin/api/platform/mail/:id/cancel',async req=>{
    const result=await app.get('platform').cancelMail(req.params.id);
    await audit(req,'mail_cancel',req.params.id);return result;
  },A);
  r.post('/admin/api/platform/mail/:id/approve', async req => {
    const result = await app.get('platform').approveMail(req.params.id,req.admin.actor);
    await audit(req, 'mail_approve', result.id, {recipients:result.recipients}); return result;
  }, A);
  r.get('/admin/api/platform/race-flags', async () => (await app.db.query('SELECT * FROM game.race_flag WHERE reviewed_at IS NULL ORDER BY created_at DESC LIMIT 100')).rows, A);
  r.post('/admin/api/platform/race-flags/:id/review',async req=>{
    if(!/^\d{1,18}$/.test(req.params.id))throw httpError(400,'bad_request');
    const row=await app.db.one('UPDATE game.race_flag SET reviewed_at=now() WHERE id=$1 AND reviewed_at IS NULL RETURNING id',[req.params.id]);
    if(!row)throw httpError(404,'not_found');
    await audit(req,'race_flag_review',req.params.id);return {reviewed:true};
  },A);
  r.post('/admin/api/platform/push', async req => {
    const b=req.json||{};
    const result=await app.get('platformPush').send(b.kind,b.title,b.body,b.accountIds||null);
    await audit(req,'platform_push',b.kind,{sent:result.sent}); return result;
  }, A);
  // /admin* is dispatched through this authenticated inner router, so routes
  // registered only on app.admin would otherwise be hidden by its middleware.
  r.get('/admin/api/quest3/metrics', req => {
    if (!app.has('quest3Metrics')) throw httpError(404, 'not_found');
    return app.get('quest3Metrics').read(req.queryObj);
  }, A);

  // every /admin* request: IP → Host → same-origin → JSON-only writes → inner router (with security headers)
  // (IP + Host apply to the WHOLE admin port, /metrics and /healthz included: inside Docker it listens on the container
  // network, so a neighbour container must not reach it either)
  app.admin.use(async (req, res) => {
    const deny = (status, code) => { res.send(status, { ...SEC_HEADERS, 'content-type': 'application/json; charset=utf-8' }, JSON.stringify({ error: code })); return true; };
    if (!ipOk(req.ip)) { log.warn('admin port request from a non-allowed address', { ip: req.ip, path: req.path }); return deny(403, 'forbidden_ip'); }
    if (!hostOk(req.headers.host)) return deny(403, 'forbidden_host');
    if (req.path !== '/admin' && !req.path.startsWith('/admin/')) return false;
    const origin = req.headers.origin;
    if (origin && origin !== 'null') {
      if (origin.toLowerCase() !== `http://${String(req.headers.host).toLowerCase()}`) return deny(403, 'origin_not_allowed');
      delete req.headers.origin;   // same-origin: the inner router treats it like a no-Origin request
    } else if (origin === 'null') return deny(403, 'origin_not_allowed');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const ct = String(req.headers['content-type'] || '');
      if (!ct.startsWith('application/json')) return deny(415, 'json_required');
    }
    const wrapped = {
      get sent() { return res.sent; },
      get aborted() { return res.aborted; },
      send: (status, headers, body) => res.send(status, { ...SEC_HEADERS, ...(headers || {}) }, body),
    };
    await r.handle(req, wrapped);
    return true;
  });

  async function audit(req, action, target = null, detail = null) {
    try {
      await app.db.query('INSERT INTO admin_audit (actor, action, target, detail, ip) VALUES ($1,$2,$3,$4,$5)',
        [req.admin?.actor || 'anonymous', action, target == null ? null : String(target).slice(0, 200), detail == null ? null : JSON.stringify(detail), req.ip || null]);
    } catch (e) { log.warn('admin_audit insert failed', { err: e.message }); }
  }
  const body = (req) => (req.json && typeof req.json === 'object' ? req.json : {});
  const str = (v, max = 200) => (v == null ? null : String(v).slice(0, max));
  const intParam = (v, d, lo, hi) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

  // ---- static ------------------------------------------------------------------------------------------------------
  const sendStatic = (res, file) => res.send(200, { 'content-type': STATIC[file] }, readStatic(path.join(staticDir, file)));
  r.get('/admin', (req, res) => sendStatic(res, 'index.html'));
  r.get('/admin/static/:file', (req, res) => {
    const f = req.params.file;
    if (!Object.hasOwn(STATIC, f) || f === 'index.html') throw httpError(404, 'not_found');
    const source = f === 'uikit.css' || f === 'uikit-tokens.css' ? path.join(app.config.repoRoot,'css',f) : f === 'icons.svg' ? path.join(app.config.repoRoot,'assets','uikit','icons.svg') : path.join(staticDir,f);
    res.send(200, { 'content-type': STATIC[f] }, readStatic(source));
  });
  // the city map, read-only: the page imports ROADS_DT from it (S5 copies js/mapdata.js into the image)
  r.get('/admin/mapdata.js', (req, res) => {
    if (!fs.existsSync(mapdataPath)) throw httpError(404, 'not_found');
    res.send(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'private, max-age=3600' }, readStatic(mapdataPath));
  });

  // ---- session -----------------------------------------------------------------------------------------------------
  r.post('/admin/api/login', async (req, res) => {
    const allowed = sessions.loginAllowed(req.ip);
    if (!allowed.ok) return res.json({ error: 'locked', retryAfterS: allowed.retryAfterS }, 429, { 'retry-after': String(allowed.retryAfterS) });
    const token = str(body(req).token, 512) || '';
    if (!safeEqual(token.trim(), app.config.secrets.adminToken)) {
      sessions.loginFailed(req.ip);
      await audit({ ip: req.ip, admin: { actor: 'anonymous' } }, 'login_failed');
      return res.error(401, 'bad_token');
    }
    const s = sessions.create(req.ip);
    await audit({ ip: req.ip, admin: { actor: 'owner' } }, 'login');
    res.json({ ok: true, csrf: s.csrf, ttlS: sessions.ttlMs / 1000 }, 200,
      { 'set-cookie': `hp_admin=${s.sid}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=${sessions.ttlMs / 1000}` });
  });
  r.post('/admin/api/logout', async (req, res) => {
    if (req.admin?.sid) sessions.destroy(req.admin.sid);
    await audit(req, 'logout');
    res.json({ ok: true }, 200, { 'set-cookie': 'hp_admin=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0' });
  }, A);
  r.get('/admin/api/session', (req) => {
    const s = sessions.get(cookieValue(req.headers.cookie, 'hp_admin'));
    return s ? { ok: true, csrf: s.csrf } : { ok: false };
  });

  // ---- live --------------------------------------------------------------------------------------------------------
  r.get('/admin/api/status', async () => ({
    health: await app.health(), sim: app.has('sim') ? app.get('sim').stats() : null, metrics: app.metrics.snapshot(),
    capacity: app.has('capacity') ? app.get('capacity').snapshot() : null,
    config: publicConfig(app.config), services: app.services(), chat: chat().stats(),
  }), A);

  let openCounts = { at: 0, v: null };
  r.get('/admin/api/live', async (req) => {
    const since = intParam(req.queryObj.since, 0, 0, Number.MAX_SAFE_INTEGER);
    if (Date.now() - openCounts.at > 3000) {
      const c = await app.db.one(`SELECT count(*) FILTER (WHERE source = 'player')::int AS reports, count(*) FILTER (WHERE source <> 'player')::int AS flags
        FROM reports WHERE status = 'open'`);
      openCounts = { at: Date.now(), v: c };
    }
    const lines = chat().recent({ since, limit: since ? 200 : 100 }).map(publicLine);
    return { stats: live.stats(), players: live.players(), chat: lines, seq: chat().seq, open: openCounts.v, alerts: app.has('alerts') ? app.get('alerts').enabled : false };
  }, A);
  const publicLine = (l) => ({ seq: l.seq, ref: l.ref, at: new Date(l.at).toISOString(), accountId: l.accountId, netId: l.netId, name: l.name,
    channel: l.channel, text: l.text, raw: l.raw || undefined, action: l.action, reasons: l.reasons, flagged: l.flagged, shadow: l.shadow, x: l.x, z: l.z });

  r.get('/admin/api/chat', async (req) => {
    const q = req.queryObj;
    // Vòng sửa 1 (§0 luật 11, VAN_HANH §19, SERVER §11.7): tin riêng (3), ghế đá (4) và bản sao cho người gửi (5)
    // KHÔNG bao giờ hiện ở tìm kiếm chat — chỉ qua ngữ cảnh của một báo cáo.
    const where = ['channel NOT IN (3, 4, 5)'], params = [];
    if (q.account) { if (!isUuid(q.account)) throw httpError(400, 'bad_request'); params.push(q.account); where.push(`account_id = $${params.length}`); }
    if (q.q) { params.push('%' + String(q.q).slice(0, 100).replace(/[%_\\]/g, '\\$&') + '%'); where.push(`(text ILIKE $${params.length} OR raw ILIKE $${params.length} OR name ILIKE $${params.length})`); }
    if (q.flagged === '1') where.push(`(flagged OR action = 'block')`);
    if (q.before) { params.push(intParam(q.before, 0, 0, Number.MAX_SAFE_INTEGER)); where.push(`id < $${params.length}`); }
    params.push(intParam(q.limit, 100, 1, 500));
    const rows = (await app.db.query(`SELECT id, ref, at, account_id, net_id, name, channel, text, raw, action, reasons, flagged, shadow, x, z FROM chat_log
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT $${params.length}`, params)).rows;
    return { lines: rows };
  }, A);

  // ---- reports -----------------------------------------------------------------------------------------------------
  r.get('/admin/api/club-reports', async () => ({ reports:(await app.db.query("SELECT r.*,c.name FROM game.club_reports r JOIN game.clubs c ON c.id=r.club_id WHERE r.status='open' ORDER BY r.created_at LIMIT 100")).rows }), A);
  r.post('/admin/api/club-reports/:id/action', async req => {
    if(!isUuid(req.params.id))throw httpError(400,'bad_request');
    const b=body(req);if(!['actioned','dismissed'].includes(b.status))throw httpError(400,'bad_request');
    await app.db.query('UPDATE game.club_reports SET status=$2 WHERE id=$1',[req.params.id,b.status]);
    await audit(req,'club_report',req.params.id,{status:b.status});return {ok:true};
  }, A);
  r.get('/admin/api/reports', async (req) => {
    const st = req.queryObj.status || 'open';
    const params = [intParam(req.queryObj.limit, 50, 1, 200)];
    let where = '';
    if (st !== 'all') { if (!['open', 'actioned', 'dismissed'].includes(st)) throw httpError(400, 'bad_request'); params.push(st); where = 'WHERE r.status = $2'; }
    // an auto-escalated open report (D0-6) sorts first, then child-safety flags (self-harm, personal-info probing, SO-4)
    // ADMIN1: a voice report = sent from the voice panel (detail 'voice', chat.report) or carrying a reporter's clip.
    // voice_reporters_24h = distinct accounts that sent a voice report about the same player in the last 24 hours.
    const rows = (await app.db.query(`SELECT r.*, (SELECT count(*)::int FROM reports x WHERE x.target_id = r.target_id AND x.status = 'open') AS open_on_target,
        (r.source = 'filter' AND (r.detail LIKE '%self_harm%' OR r.detail LIKE '%personal_info%')) AS safety,
        (r.source = 'player' AND (r.detail = 'voice' OR EXISTS (SELECT 1 FROM demo_voice_evidence e WHERE e.report_id = r.id))) AS voice,
        (SELECT count(DISTINCT x.reporter_id)::int FROM reports x WHERE x.target_id = r.target_id AND x.source = 'player'
           AND x.at > now() - interval '24 hours'
           AND (x.detail = 'voice' OR EXISTS (SELECT 1 FROM demo_voice_evidence e WHERE e.report_id = x.id))) AS voice_reporters_24h
      FROM reports r ${where} ORDER BY (r.status = 'open' AND r.escalated) DESC,
        (r.status = 'open' AND r.source = 'filter' AND (r.detail LIKE '%self_harm%' OR r.detail LIKE '%personal_info%')) DESC, r.at DESC LIMIT $1`, params)).rows;
    return { reports: rows.map((x) => ({ ...x, sanction: chat().sanctionOf(x.target_id) })) };
  }, A);

  async function applyAction(req, accountId, action, { days, note, reportId } = {}) {
    const a = ACTIONS[action];
    if (!a) throw httpError(400, 'bad_action');
    if (!isUuid(accountId)) throw httpError(400, 'bad_request');
    let ms = a.ms;
    // an explicit number of days is required: 0 = permanent; an emptied field used to silently mean a PERMANENT ban
    // (Number('') = 0) — fixer round 1
    if (ms === 'days') {
      if (days === '' || days == null || !Number.isFinite(Number(days)) || Number(days) < 0) throw httpError(400, 'days_required');
      const d = Number(days);
      ms = d > 0 ? Math.min(d, 3650) * 86400_000 : null;
    }
    const s = await chat().sanction({ accountId, kind: a.kind, ms, reason: str(note) || `quản trị: ${action}`, source: 'admin', reportId: reportId || null, actor: req.admin?.actor || 'owner' });
    await audit(req, 'sanction', accountId, { action, kind: a.kind, duration: fmtDur(ms), reportId: reportId || null, note: str(note) });
    return s;
  }

  r.post('/admin/api/reports/:id/action', async (req) => {
    const id = intParam(req.params.id, 0, 1, Number.MAX_SAFE_INTEGER);
    const b = body(req);
    const rep = await app.db.one('SELECT id, target_id, status FROM reports WHERE id = $1', [id]);
    if (!rep) throw httpError(404, 'not_found');
    if (b.action === 'dismiss') {
      await app.db.query(`UPDATE reports SET status = 'dismissed', resolved_at = now(), resolved_by = $2, resolution = $3 WHERE id = $1`, [id, req.admin.actor, str(b.note) || 'bỏ qua']);
      // dismissing a report also lifts the automatic mute it triggered (a brigade must not outlive the owner's "no")
      const auto = (await app.db.query(`SELECT id FROM sanctions WHERE report_id = $1 AND source = 'auto_report' AND revoked_at IS NULL`, [id])).rows;
      for (const x of auto) await chat().revokeSanction(x.id, req.admin.actor || 'owner');
      await audit(req, 'report_dismiss', id, { note: str(b.note), revokedAuto: auto.map((x) => x.id) });
      return { ok: true, revoked: auto.length };
    }
    const s = await applyAction(req, rep.target_id, b.action, { days: b.days, note: b.note, reportId: id });
    // the same decision closes the other open PLAYER reports on that player; filter flags (self-harm, personal-info
    // probing, …) stay open — muting a child for swearing must not bury the child's self-harm flag (SO-4)
    const upd = await app.db.query(`UPDATE reports SET status = 'actioned', resolved_at = now(), resolved_by = $2, resolution = $3
      WHERE (id = $1 OR (target_id = $4 AND status = 'open' AND source = 'player'))`, [id, req.admin.actor, b.action, rep.target_id]);
    return { ok: true, sanction: s, closed: upd.rowCount };
  }, A);

  // ---- players -----------------------------------------------------------------------------------------------------
  // Đợt 0 D0-13: "Hôm nay" comes from the playtime service (server clock, Vietnam day). A missing service or a DB
  // error makes that one player's number null — the list must still load.
  // resolved per call (not at register time): the module order in main.js FEATURES must not decide whether it works
  const todayMin = async (accountId) => {
    const playtime = app.has('playtime') ? app.get('playtime') : null;
    if (!playtime) return null;
    try { return Math.floor((await playtime.usedTodayS(accountId)) / 60); } catch (e) {
      log.warn('playtime read failed for the player list', { err: e.message, account: accountId });
      return null;
    }
  };

  // ---- Đợt 1 D1-25 — trust + social reads ---------------------------------------------------------------------------
  // The trust/friends services are registered AFTER this module in FEATURES, so every use is resolved per call.
  const trustSvc = () => (app.has('trust') ? app.get('trust') : null);
  const friendsSvc = () => (app.has('friends') ? app.get('friends') : null);
  // The owner's kill switch (Đợt 0 D0-13) is read through its service; a throw keeps free text CLOSED, like trust.js.
  const freeTextNow = () => {
    try {
      const sw = app.has('safetySwitch') ? app.get('safetySwitch') : null;
      if (sw && typeof sw.chatFreeText === 'function') return sw.chatFreeText() === true;
    } catch (e) { log.warn('safety switch threw — showing the trust reason as free-text closed', { err: e.message }); return false; }
    return app.config.safety?.chatFreeText === true;
  };
  // {level, reason} for one account. A live session already holds the level the gateway trusts → use it as-is;
  // offline (or not evaluated yet) we run the SAME pure policy (js/shared/trust.js) on fresh DB inputs. Nothing the
  // client ever sent is involved. A DB failure returns null (the page shows "—") instead of inventing a level.
  async function trustOf(accountId) {
    const trust = trustSvc();
    if (!trust || !isUuid(accountId)) return null;
    const sessions = app.has('sessions') ? app.get('sessions') : null;
    const liveSession = sessions ? sessions.get(accountId) : null;
    const t = liveSession && liveSession.trust;
    if (t && Number.isFinite(Number(t.level)) && t.say) return { level: Number(t.level), reason: Number(t.say.reason) || 0 };
    try {
      const inp = await trust.inputs(accountId);
      if (!inp) return null;
      const r = trustFor({
        band: inp.band,
        accountCreatedMs: inp.accountCreatedMs,
        trustSinceMs: inp.trustSinceMs,
        playSeconds: inp.playSeconds,
        lastSanctionMs: inp.lastSanctionMs,
        actionedReports: inp.actionedReports,
        trustCap: inp.trustCap,
        l2ReachedMs: inp.l2ReachedMs,
        freeReachedMs: inp.freeReachedMs,
        freeTextEnabled: freeTextNow(),
        backlog: trust.backlog().over === true,
      }, typeof app.nowMs === 'function' ? app.nowMs() : Date.now(), app.config.trust);
      return { level: r.level, reason: r.say.reason };
    } catch (e) {
      log.warn('trust read failed for one player', { err: e.message, account: accountId });
      return null;
    }
  }
  // D1-25 — the player page's social block: friend COUNTS only (never the list), the minor-adult flag (same rule as
  // friends.minorFriendFlags), today's age-matrix blocked count, and OPEN meet links WITHOUT x/z (§0.1, privacy).
  async function socialOf(id, acc) {
    const friends = friendsSvc();
    const [counts, links, t] = await Promise.all([
      app.db.one(`SELECT
          (SELECT count(*)::int FROM friends f WHERE f.account_id = $1) AS friends,
          (SELECT count(*)::int FROM friends f JOIN accounts a ON a.id = f.friend_id
            WHERE f.account_id = $1 AND a.status <> 'deleted' AND a.age_band IN ('u12', '12-13', '14-15')) AS friends_u16`, [id]),
      app.db.query(`SELECT substring(encode(code_hash, 'hex'), 1, 12) AS id, kind, place, expires_at
          FROM meet_links WHERE account_id = $1 AND revoked_at IS NULL AND expires_at > now()
          ORDER BY created_at DESC LIMIT 50`, [id]),
      trustOf(id),
    ]);
    const nFriends = Number(counts?.friends) || 0;
    const nU16 = Number(counts?.friends_u16) || 0;
    const blocked = friends && typeof friends.matrixBlocked === 'function'
      ? friends.matrixBlocked().find((x) => x.accountId === id) : null;
    return {
      trust: {
        level: t ? t.level : 0,
        reason: t ? t.reason : CHAT_MODE_REASON.UNKNOWN_AGE,
        cap: acc.trust_cap == null ? null : Number(acc.trust_cap),
      },
      friends: nFriends,
      friendsU16: nU16,
      minorFlag: acc.age_band === '18+' && nU16 >= 3,
      teaMatrixBlockedToday: blocked ? Number(blocked.count) || 0 : 0,
      meetLinks: links.rows.map((x) => ({ id: String(x.id), kind: x.kind, place: x.place,
        expiresAt: new Date(x.expires_at).toISOString() })),
    };
  }

  r.get('/admin/api/players', async (req) => {
    const q = String(req.queryObj.q || '').trim().slice(0, 64);
    const online = new Map(live.players().map((p) => [p.accountId, p]));
    let rows;
    if (!q) {
      const ids = [...online.keys()].filter(isUuid).slice(0, 200);
      rows = (await app.db.query(`SELECT a.id, a.kind, a.status, a.created_at, a.last_seen, a.play_seconds, a.age_band, c.display_name, c.nickname
        FROM accounts a LEFT JOIN characters c ON c.account_id = a.id
        WHERE a.id = ANY($1::uuid[]) OR a.last_seen > now() - interval '1 day' ORDER BY a.last_seen DESC NULLS LAST LIMIT 100`, [ids])).rows;
    } else {
      const like = '%' + q.replace(/[%_\\]/g, '\\$&') + '%';
      rows = (await app.db.query(`SELECT a.id, a.kind, a.status, a.created_at, a.last_seen, a.play_seconds, a.age_band, c.display_name, c.nickname
        FROM accounts a LEFT JOIN characters c ON c.account_id = a.id
        WHERE c.display_name ILIKE $1 OR c.nickname ILIKE $1 OR a.id::text = $2 ORDER BY a.last_seen DESC NULLS LAST LIMIT 50`, [like, q.toLowerCase()])).rows;
    }
    const players = await Promise.all(rows.map(async (p) => ({
      ...p, ageBand: p.age_band, online: online.has(p.id), netId: online.get(p.id)?.netId ?? null,
      sanction: chat().sanctionOf(p.id), todayMin: await todayMin(p.id), trust: await trustOf(p.id),
    })));
    return { players };
  }, A);

  r.get('/admin/api/players/:id', async (req) => {
    const id = req.params.id;
    if (!isUuid(id)) throw httpError(400, 'bad_request');
    const acc = await app.db.one(`SELECT a.*, c.display_name, c.nickname, c.pos_x, c.pos_z FROM accounts a LEFT JOIN characters c ON c.account_id = a.id WHERE a.id = $1`, [id]);
    if (!acc) throw httpError(404, 'not_found');
    delete acc.recovery_hash;
    const [sanctions, reports, lines, blocks, today, google] = await Promise.all([
      app.db.query('SELECT * FROM sanctions WHERE account_id = $1 ORDER BY starts_at DESC LIMIT 50', [id]),
      // ADMIN1: the ~20-line context the server stored with each report (already shown on the Báo cáo tab) comes along
      app.db.query(`SELECT id, at, source, reporter_name, reason, detail, status, resolution, context FROM reports WHERE target_id = $1 ORDER BY at DESC LIMIT 30`, [id]),
      // tin riêng/ghế đá không hiện ở trang người chơi (chỉ qua ngữ cảnh báo cáo) — vòng sửa 1
      app.db.query('SELECT id, ref, at, channel, text, raw, action, reasons, flagged, shadow FROM chat_log WHERE account_id = $1 AND channel NOT IN (3, 4, 5) ORDER BY id DESC LIMIT 50', [id]),
      app.db.query(`SELECT (SELECT count(*)::int FROM social_blocks WHERE account_id = $1) AS blocking, (SELECT count(*)::int FROM social_blocks WHERE target_id = $1) AS blocked_by`, [id]),
      todayMin(id),
      // Đợt 2 D2-14: CHỈ cờ có/không — mã băm chủ thể Google không bao giờ rời máy chủ (§0 luật 4).
      app.db.one(`SELECT EXISTS (SELECT 1 FROM identities WHERE account_id = $1 AND provider = 'google') AS g`, [id]),
    ]);
    const on = live.players().find((p) => p.accountId === id) || null;
    // ADMIN1 (chat phá rối): this player's newest lines still in the RAM ring. Ordinary chat is NOT persisted, so this
    // is all there is and it is lost on restart. recent() already leaves out private / bench / party / home lines.
    const liveChat = chat().recent({ since: 0, limit: chat().POLICY.RING }).filter((l) => l.accountId === id).slice(-50).map(publicLine);
    return { account: acc, google: google?.g === true, online: on, sanction: chat().sanctionOf(id), sanctions: sanctions.rows, reports: reports.rows, chat: lines.rows, liveChat, blocks: blocks.rows[0], todayMin: today, social: await socialOf(id, acc) };
  }, A);

  // D1-25 — the owner's trust CAP (0/1/2, null = no cap). ONE statement keeps `prev` locked, so the audit row names
  // the value that was really replaced even under a race. The bus event makes trust.js reload the live session at once
  // (EVENT TRUST follows); offline accounts are recomputed from the row on their next read. Bad value → 400; unknown
  // account → 404. The cap never GRANTS anything: trustFor() applies Math.min(computed, cap).
  r.post('/admin/api/players/:id/trust-cap', async (req) => {
    const id = req.params.id;
    if (!isUuid(id)) throw httpError(400, 'bad_request');
    const cap = body(req).cap;
    if (!(cap === null || (typeof cap === 'number' && Number.isInteger(cap) && cap >= 0 && cap <= 2))) {
      throw httpError(400, 'bad_request');
    }
    const row = await app.db.one(`UPDATE accounts a SET trust_cap = $2::smallint
        FROM (SELECT id, trust_cap FROM accounts WHERE id = $1) prev
       WHERE a.id = prev.id
      RETURNING a.id, prev.trust_cap AS old_cap`, [id, cap]);
    if (!row) throw httpError(404, 'not_found');
    const from = row.old_cap == null ? null : Number(row.old_cap);
    await audit(req, 'trust_cap', id, { from, to: cap });
    app.bus.emit('trust:cap', { accountId: id });
    log.info('trust cap set by the owner', { account: id, from, to: cap });
    return { ok: true, trustCap: cap };
  }, A);

  // D1-25 — revoke one open meet link. `linkId` is EXACTLY the 12 lowercase hex chars /v1/meet/mine hands out; a
  // shorter prefix must never revoke anything (a 1-char prefix once matched every own link). Only the owner account's
  // links are touched, and the coordinates are never part of the answer.
  r.post('/admin/api/players/:id/meet/:linkId/revoke', async (req) => {
    const id = req.params.id;
    if (!isUuid(id)) throw httpError(400, 'bad_request');
    const linkId = req.params.linkId;
    if (!/^[0-9a-f]{12}$/.test(String(linkId))) throw httpError(404, 'not_found');
    const row = await app.db.one(`UPDATE meet_links SET revoked_at = now()
        WHERE account_id = $1 AND revoked_at IS NULL
          AND substring(encode(code_hash, 'hex'), 1, 12) = $2
        RETURNING substring(encode(code_hash, 'hex'), 1, 12) AS id`, [id, linkId]);
    if (!row) throw httpError(404, 'not_found');
    await audit(req, 'meet_revoke', id, { link: linkId });
    log.info('meet link revoked by the owner', { account: id, link: linkId });
    return { ok: true };
  }, A);

  // Đợt 0 D0-13 — the owner sets ANY age band, raising included (the player route /v1/account/age only lets a player
  // lower one). ONE statement: `prev` is the row version the UPDATE locks, so the audit row names the band that was
  // really replaced even under a race. A running session applies the change at once — raising OR lowering — because
  // the owner's decision is final; 'u12' may not play, so a live session is kicked (§2.7 codes, KICK_REASON.ADMIN).
  r.post('/admin/api/players/:id/age', async (req) => {
    const id = req.params.id;
    if (!isUuid(id)) throw httpError(400, 'bad_request');
    const ageBand = body(req).ageBand;
    if (typeof ageBand !== 'string' || !isAgeBand(ageBand)) throw httpError(400, 'bad_age_band');
    const row = await app.db.one(`UPDATE accounts a SET age_band = $2, age_set_at = now()
        FROM (SELECT id, age_band FROM accounts WHERE id = $1) prev
       WHERE a.id = prev.id AND a.status <> 'deleted'
      RETURNING a.id, a.age_band, prev.age_band AS old_band`, [id, ageBand]);
    if (!row) {
      // a tombstoned account keeps no age band (D0-15): the player page stays reachable through a kept report, but
      // the owner must not write personal data back onto the tombstone. No audit row in either failure case.
      const cur = await app.db.one('SELECT status FROM accounts WHERE id = $1', [id]);
      if (!cur) throw httpError(404, 'not_found');
      if (cur.status === 'deleted') throw httpError(409, 'account_deleted');
      throw httpError(404, 'not_found');
    }
    await audit(req, 'age_set', id, { from: row.old_band, to: ageBand });
    const sessions = app.has('sessions') ? app.get('sessions') : null;
    const liveSession = sessions ? sessions.get(id) : null;
    if (liveSession) liveSession.ageBand = ageBand;       // read by the chat gate and by game/playtime.js
    // D1-9 (Opus): emitted for offline accounts too (friends.js re-checks tea friendships against the new band).
    if (row.old_band !== ageBand) app.bus.emit('account:age_band', { accountId: id, band: ageBand });
    if (liveSession && !canPlay(ageBand)) sessions.kick(id, KICK_REASON.ADMIN);
    log.info('age band set by the owner', { account: id, from: row.old_band, to: ageBand });
    return { ok: true, ageBand: row.age_band, previous: row.old_band };
  }, A);

  r.post('/admin/api/players/:id/sanction', async (req) => {
    const b = body(req);
    const s = await applyAction(req, req.params.id, b.action, { days: b.days, note: b.note });
    return { ok: true, sanction: s };
  }, A);

  // Anti-cheat is advisory evidence. It never bans automatically; the existing sanction path is reused
  // so a human decision has the same kick/ban semantics and admin_audit record as every other case.
  r.get('/admin/api/anticheat/suspects', async (req) => {
    const svc = app.has('anticheat') ? app.get('anticheat') : null;
    if (!svc) throw httpError(404, 'not_found');
    return { enabled: svc.enabled, rows: await svc.suspects(intParam(req.queryObj.limit, 100, 1, 500)) };
  }, A);
  r.get('/admin/api/anticheat/accounts/:id', async (req) => {
    const svc = app.has('anticheat') ? app.get('anticheat') : null;
    if (!svc) throw httpError(404, 'not_found');
    if (!isUuid(req.params.id)) throw httpError(400, 'bad_request');
    const from = req.queryObj.from, to = req.queryObj.to;
    for (const value of [from, to]) if (value && !Number.isFinite(Date.parse(value))) throw httpError(400, 'bad_date');
    await audit(req, 'anticheat_view', req.params.id, { from: from || null, to: to || null });
    return svc.account(req.params.id, { from, to, limit: intParam(req.queryObj.limit, 200, 1, 500) });
  }, A);
  r.get('/admin/api/anticheat/accounts/:id/trail', async req => {
    if (!isUuid(req.params.id)) throw httpError(400, 'bad_request');
    try {
      const data = await app.get('anticheat').trail(req.params.id, req.queryObj.from, req.queryObj.to);
      await audit(req, 'anticheat_trail', req.params.id, {});
      return data;
    } catch (e) { if (['invalid_range','range_too_large'].includes(e.message)) throw httpError(400, e.message); throw e; }
  }, A);
  r.post('/admin/api/anticheat/accounts/:id/sanction', async (req) => {
    if (!isUuid(req.params.id)) throw httpError(400, 'bad_request');
    const s = await applyAction(req, req.params.id, body(req).action, { days: body(req).days, note: body(req).note });
    await audit(req, 'anticheat_sanction', req.params.id, { action: body(req).action });
    return { ok: true, sanction: s };
  }, A);

  r.post('/admin/api/sanctions/:id/revoke', async (req) => {
    const id = intParam(req.params.id, 0, 1, Number.MAX_SAFE_INTEGER);
    const out = await chat().revokeSanction(id, req.admin.actor);
    if (!out) throw httpError(404, 'not_found');
    await audit(req, 'sanction_revoke', out.accountId, { id, kind: out.kind });
    return { ok: true, ...out };
  }, A);

  // ---- safety switch (Đợt 0 D0-13) ---------------------------------------------------------------------------------
  // Runtime override of the CHAT_FREE_TEXT config knob (see chatFreeText above). Setting the value that the config
  // already has clears the override (back to "not overridden"). Every change is audited and broadcast on the bus so
  // the gateway re-evaluates every live session at once.
  r.get('/admin/api/safety', () => ({
    chatFreeText: chatFreeText(), configChatFreeText: app.config.safety.chatFreeText, overridden: chatFreeOverride !== null,
  }), A);
  r.post('/admin/api/safety', async (req) => {
    const b = body(req);
    if (typeof b.chatFreeText !== 'boolean') throw httpError(400, 'bad_request');
    const from = chatFreeText();
    chatFreeOverride = b.chatFreeText === app.config.safety.chatFreeText ? null : b.chatFreeText;
    const to = chatFreeText();
    await audit(req, 'chat_free_text', null, { from, to });
    app.bus.emit('safety:switch', {});
    return { ok: true, chatFreeText: to, configChatFreeText: app.config.safety.chatFreeText, overridden: chatFreeOverride !== null };
  }, A);

  // Đợt 2 D2-9 — the BADGES_IMPORT runtime switch (import of old progress badges). A separate route keeps the
  // CHAT_FREE_TEXT answer shape untouched. Setting the value the config already has clears the override; every change
  // is audited. Turning it off never hides badges already imported (GET stays open) — only new imports get 403.
  const badgesState = () => ({
    badgesImport: badgesImport(), configBadgesImport: app.config.badgesImport, overridden: badgesImportOverride !== null,
  });
  r.get('/admin/api/badges', () => badgesState(), A);
  r.post('/admin/api/badges', async (req) => {
    const b = body(req);
    if (typeof b.badgesImport !== 'boolean') throw httpError(400, 'bad_request');
    const from = badgesImport();
    badgesImportOverride = b.badgesImport === app.config.badgesImport ? null : b.badgesImport;
    const to = badgesImport();
    await audit(req, 'badges_import', null, { from, to });
    return { ok: true, ...badgesState() };
  }, A);

  // ---- Đợt 2 D2-14 — kênh + thời gian vào game ---------------------------------------------------------------------
  // Channels come from the 'channels' service (game/channels.js, D2-7): the server decides who is in which channel, the
  // page only reads stats() and asks force(id, 'open'|'drain'). A missing/broken service answers 503 and never crashes.
  const channelsSvc = () => {
    const svc = app.has('channels') ? app.get('channels') : null;
    if (!svc || typeof svc.stats !== 'function' || typeof svc.force !== 'function') throw httpError(503, 'unavailable');
    return svc;
  };
  r.get('/admin/api/channels', () => ({ channels: channelsSvc().stats() }), A);
  r.post('/admin/api/channels/:id', async (req) => {
    const svc = channelsSvc();
    const raw = String(req.params.id ?? '');
    const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(id) || id < 1) throw httpError(400, 'bad_request');
    const op = body(req).op;
    if (op !== 'open' && op !== 'drain') throw httpError(400, 'bad_request');
    // force() says no for channel 1 drain and for ids above CHANNELS_MAX — the SAME single rejection, nothing changes.
    if (!svc.force(id, op)) throw httpError(400, 'bad_request');
    await audit(req, 'channel_force', String(id), { op });
    log.info('channel forced by the owner', { channel: id, op });
    return { ok: true };
  }, A);

  // p50/p95 are estimated from the log2 buckets: bucket b covers [250·2^b, 250·2^(b+1)) ms, so its geometric midpoint
  // is used. The answer is an ARRAY, one row per (tier, gpuClass, firstVisit) over the days window (§D2-14).
  const BOOT_MID = Object.freeze(Array.from({ length: BOOT_TELEMETRY.MAX_BUCKET + 1 }, (_, b) => Math.round(250 * 2 ** b * Math.SQRT2)));
  r.get('/admin/api/boot', async (req) => {
    const days = intParam(req.queryObj.days, 14, 1, 180);
    const now = typeof app.nowMs === 'function' ? app.nowMs() : Date.now();
    const cutoff = vnDay(now - (days - 1) * 86_400_000);
    const rows = (await app.db.query(`SELECT tier, gpu_class AS "gpuClass", first_visit AS "firstVisit", bucket, sum(n)::int AS n
        FROM boot_stats WHERE day >= $1::date GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3, 4`, [cutoff])).rows;
    const groups = new Map();
    for (const row of rows) {
      const b = Math.max(0, Math.min(BOOT_TELEMETRY.MAX_BUCKET, Math.floor(Number(row.bucket)) || 0));
      const key = `${row.tier}|${row.gpuClass}|${row.firstVisit}`;
      let g = groups.get(key);
      if (!g) { g = { tier: Number(row.tier), gpuClass: row.gpuClass, firstVisit: row.firstVisit === true, total: 0, buckets: [] }; groups.set(key, g); }
      const n = Number(row.n) || 0;
      g.total += n;
      g.buckets.push([b, n]);
    }
    const pct = (g, p) => {
      const want = g.total * p;
      let cum = 0;
      for (const [b, n] of g.buckets) { cum += n; if (cum >= want) return BOOT_MID[b]; }
      return BOOT_MID[g.buckets.length ? g.buckets[g.buckets.length - 1][0] : 0];
    };
    return [...groups.values()].map((g) => {
      g.buckets.sort((a, b) => a[0] - b[0]);
      return { tier: g.tier, gpuClass: g.gpuClass, firstVisit: g.firstVisit, n: g.total, p50Ms: pct(g, 0.5), p95Ms: pct(g, 0.95) };
    });
  }, A);

  // ---- Đợt 1 D1-25 — social overview: moderation backlog valve + per-feature switches -------------------------------
  // The backlog figure is the SAME distinct (reporter, target) pair count trust.js uses (§0.1 "Van tải kiểm duyệt"),
  // read fresh so the page does not show a count up to TRUST_REFRESH_S old; a failed read shows the valve as ON (fail
  // closed). `max` comes from the boot-time config; `over` decides the permanent "van tải đang bật" label.
  const SWITCH_KEYS = Object.freeze(['tea', 'codes', 'dm', 'benchChat', 'meetLinks']);
  function switchMap() {
    const trust = trustSvc();
    const out = {};
    const names = trust && typeof trust.names === 'function' ? trust.names() : SWITCH_KEYS;
    for (const n of names) out[n] = trust && typeof trust.switch === 'function' ? trust.switch(n) === true : false;
    return out;
  }
  async function backlogNow() {
    const max = Number(app.config.trust && app.config.trust.backlogOpenMax) || 150;
    try {
      const row = await app.db.one(`SELECT count(*)::int AS n FROM (
        SELECT DISTINCT reporter_id, target_id FROM reports
         WHERE status = 'open' AND source = 'player' AND evidence) x`);
      const open = Number(row?.n) || 0;
      return { open, over: open > max, max };
    } catch (e) {
      log.warn('social overview: the backlog count failed — showing the valve as ON', { err: e.message });
      const trust = trustSvc();
      const cached = trust && typeof trust.backlog === 'function' ? trust.backlog() : null;
      return { open: Number(cached?.open) || 0, over: true, max };
    }
  }

  r.get('/admin/api/social', async () => {
    const friends = friendsSvc();
    const [backlog, minorFlags] = await Promise.all([
      backlogNow(),
      (async () => {
        if (!friends || typeof friends.minorFriendFlags !== 'function') return [];
        try { return await friends.minorFriendFlags(); } catch (e) {
          log.warn('social overview: reading the minor-friend flags failed', { err: e.message });
          return [];
        }
      })(),
    ]);
    const blocked = friends && typeof friends.matrixBlocked === 'function' ? friends.matrixBlocked() : [];
    const teaMatrix = blocked.map((x) => ({ accountId: x.accountId, displayName: null, count: Number(x.count) || 0 }));
    const ids = teaMatrix.map((x) => x.accountId).filter(isUuid);
    if (ids.length) {
      try {
        const rows = (await app.db.query('SELECT account_id, display_name FROM characters WHERE account_id = ANY($1::uuid[])', [ids])).rows;
        const names = new Map(rows.map((x) => [x.account_id, x.display_name]));
        for (const x of teaMatrix) x.displayName = names.get(x.accountId) ?? null;
      } catch (e) { log.warn('social overview: reading the display names failed', { err: e.message }); }
    }
    return { backlog, switches: switchMap(), minorFlags, teaMatrix };
  }, A);

  // Runtime per-feature switches (§0.1). trust.setSwitch() writes the admin_audit 'trust_switch' row and emits the bus
  // event itself; the gateway/friends/bench/dm/meet modules read trust.switch() on every decision. Unknown name,
  // non-boolean value or a missing trust service → 400 and NOTHING changes.
  r.post('/admin/api/social/switch', async (req) => {
    const trust = trustSvc();
    const b = body(req);
    const name = typeof b.name === 'string' ? b.name : '';
    if (!trust || typeof trust.names !== 'function' || !trust.names().includes(name) || typeof b.on !== 'boolean') {
      throw httpError(400, 'bad_request');
    }
    if (!(await trust.setSwitch(name, b.on, req.admin?.actor || 'owner'))) throw httpError(400, 'bad_request');
    return { ok: true, switches: switchMap() };
  }, A);

  // ---- account deletion requests (Đợt 0 D0-15S) ---------------------------------------------------------------------
  // The queue behind the in-game "Yêu cầu xoá tài khoản" button. The table has NO free-text column (no e-mail, phone,
  // reason or IP): the only personal field the page shows is the CURRENT display name from characters, which is NULL
  // once the account has been erased. pending → oldest first; done/all → newest first; at most 200 rows per answer.
  r.get('/admin/api/deletions', async (req) => {
    const st = req.queryObj.status || 'pending';
    if (!['pending', 'done', 'all'].includes(st)) throw httpError(400, 'bad_request');
    const params = [];
    let where = '';
    if (st !== 'all') { params.push(st); where = 'WHERE d.status = $1'; }
    const rows = (await app.db.query(`SELECT d.id, d.account_id, d.status, d.requested_at, d.done_at, d.done_by, c.display_name
        FROM deletion_requests d LEFT JOIN characters c ON c.account_id = d.account_id
        ${where} ORDER BY d.requested_at ${st === 'pending' ? 'ASC' : 'DESC'} LIMIT 200`, params)).rows;
    const pend = await app.db.one(`SELECT count(*)::int AS n FROM deletion_requests WHERE status = 'pending'`);
    const onlineIds = new Set(live.players().map((p) => p.accountId));
    const now = typeof app.nowMs === 'function' ? app.nowMs() : Date.now();
    return {
      requests: rows.map((x) => {
        const t0 = new Date(x.requested_at).getTime();
        const end = x.done_at ? new Date(x.done_at).getTime() : now;
        return {
          id: Number(x.id), accountId: x.account_id, status: x.status,
          requestedAt: new Date(x.requested_at).toISOString(),
          doneAt: x.done_at ? new Date(x.done_at).toISOString() : null,
          doneBy: x.done_by ?? null,
          displayName: x.display_name ?? null,
          waitH: Math.max(0, Math.floor((end - t0) / 3_600_000)),
          online: onlineIds.has(x.account_id),
        };
      }),
      pending: Number(pend && pend.n) || 0,
    };
  }, A);

  // Erase one account (D0-15S, admin/erase.js). A done request can be run again: every step is then a no-op and the
  // answer says already: true. The audit row names the request and the account, never the nickname.
  r.post('/admin/api/deletions/:id/erase', async (req) => {
    const raw = String(req.params.id ?? '');
    if (!/^\d+$/.test(raw)) throw httpError(400, 'bad_request');
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id <= 0) throw httpError(400, 'bad_request');
    const row = await app.db.one('SELECT id, account_id, status FROM deletion_requests WHERE id = $1', [id]);
    if (!row) throw httpError(404, 'not_found');
    const already = row.status === 'done';
    const erased = await eraseAccount(app, row.account_id, { actor: req.admin?.actor || 'owner' });
    await audit(req, 'account_erase', row.account_id, { requestId: Number(row.id), already });
    log.info('account erased on request', { account: row.account_id, requestId: Number(row.id), already });
    return { ok: true, already, accountId: row.account_id, erased };
  }, A);

  // ---- invites -----------------------------------------------------------------------------------------------------
  r.get('/admin/api/invites', async () => ({ batches: await listInviteBatches(app.db), inviteRequired: app.config.inviteRequired }), A);
  r.post('/admin/api/invites', async (req) => {
    const b = body(req);
    const out = await createInviteBatch(app.db, { count: b.count, uses: b.uses, days: b.days, note: b.note, batch: b.batch, actor: req.admin.actor });
    await audit(req, 'invites_create', out.batch, { count: out.codes.length, uses: out.uses, expiresAt: out.expiresAt, note: str(b.note) });
    return out;
  }, A);

  // ---- broadcast / restart -----------------------------------------------------------------------------------------
  r.post('/admin/api/broadcast', async (req) => {
    const text = String(body(req).text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text) throw httpError(400, 'empty');
    const line = chat().systemLine(text, 'owner');
    const n = app.bus.emit('admin:broadcast', { text, ref: line.ref });
    await audit(req, 'broadcast', null, { text });
    return { ok: true, listeners: n, ref: line.ref };
  }, A);
  r.post('/admin/api/restart', async (req) => {
    const b = body(req);
    const seconds = intParam(b.seconds, 300, 10, 24 * 3600);
    const text = str(b.text) || `Máy chủ sẽ khởi động lại sau ${fmtDur(seconds * 1000)}. Tiến trình của bạn được lưu tự động.`;
    chat().systemLine(text, 'owner');
    const n = app.bus.emit('admin:restart', { seconds, text });
    if (app.has('alerts')) app.get('alerts').send('restart', `Đã báo người chơi: khởi động lại sau ${fmtDur(seconds * 1000)}.`).catch(() => {});
    await audit(req, 'restart_notice', null, { seconds, text });
    return { ok: true, seconds, listeners: n };
  }, A);

  // ---- filter ------------------------------------------------------------------------------------------------------
  r.get('/admin/api/filter', async () => {
    const auditRows = (await app.db.query('SELECT id, at, actor, action, version, files, changes, ok, error FROM filter_audit ORDER BY id DESC LIMIT 20')).rows;
    return { version: chat().listsVersion(), lists: chat().getLists(), names: LIST_FILES, audit: auditRows };
  }, A);
  r.post('/admin/api/filter/reload', async (req) => {
    const out = await chat().reloadLists(req.admin.actor, 'reload');
    await audit(req, 'filter_reload', out.version, { changed: Object.keys(out.changes), missing: out.missing });
    return out;
  }, A);
  r.put('/admin/api/filter/:list', async (req) => {
    const name = req.params.list;
    if (!LIST_FILES.includes(name)) throw httpError(404, 'not_found');
    const text = body(req).text;
    if (typeof text !== 'string') throw httpError(400, 'bad_request');
    let out;
    try { out = await chat().saveList(name, text, req.admin.actor); } catch (e) { throw httpError(400, 'invalid_list', { detail: e.message }); }
    await audit(req, 'filter_save', name, { version: out.version, changes: out.changes[name] ? { nAdded: out.changes[name].nAdded, nRemoved: out.changes[name].nRemoved } : null });
    return out;
  }, A);
  r.post('/admin/api/filter/test', async (req) => {
    const text = String(body(req).text ?? '').slice(0, 500);
    const a = analyzeChat(text);
    return { action: a.action, ok: a.ok, text: a.text, reasons: a.reasons, flag: a.flag, support: a.support, hits: a.hits };
  }, A);

  // ---- audit / netprobe / alerts -----------------------------------------------------------------------------------
  // ?account=<uuid> narrows the log to ONE player (D2-14): admin_audit.target carries the account id for every
  // player-scoped action (sanction, trust cap, age change, meet revoke, erase…). An invalid uuid is a 400, never a
  // silent full list. The account is never matched against `detail` free text.
  r.get('/admin/api/audit', async (req) => {
    const limit = intParam(req.queryObj.limit, 100, 1, 500);
    if (req.queryObj.account !== undefined) {
      if (!isUuid(req.queryObj.account)) throw httpError(400, 'bad_request');
      return { rows: (await app.db.query('SELECT id, at, actor, action, target, detail, ip FROM admin_audit WHERE target = $1 ORDER BY id DESC LIMIT $2', [req.queryObj.account, limit])).rows };
    }
    return { rows: (await app.db.query('SELECT id, at, actor, action, target, detail, ip FROM admin_audit ORDER BY id DESC LIMIT $1', [limit])).rows };
  }, A);
  // one route for both shapes: the page's {available, rows} (generic table reader) + S5's service {days, summary, recent}
  r.get('/admin/api/netprobe', async (req) => {
    // S5's service knows the real table (loss = lost / samples); the generic reader is the fallback without it
    const days = intParam(req.queryObj.days, 14, 1, 365);
    if (app.has('netprobe')) {
      const np = app.get('netprobe');
      try {
        const summary = await np.summary({ days });
        const recent = await np.recent(intParam(req.queryObj.limit, 50, 1, 500));
        const rows = summary.map((x) => ({ carrier: x.carrier, net: x.netType, n: x.n, medianMs: x.medianMs, p95Ms: x.p95Ms, jitterMs: x.jitterMs, lossPct: x.lossPct, lastAt: x.lastAt }));
        return { available: true, table: 'netprobe_results', days, rows, summary, recent };
      } catch (e) { app.log.warn('netprobe summary failed', { err: e.message }); }
    }
    return netprobeSummary(app.db, { days });
  }, A);
  r.get('/admin/api/alerts', async (req) => {
    const q = req.queryObj;
    if (q.severity && !['info', 'warning', 'critical'].includes(q.severity)) throw httpError(400, 'bad_severity');
    if (q.status && !['open', 'acknowledged', 'resolved'].includes(q.status)) throw httpError(400, 'bad_status');
    for (const key of ['from', 'to']) if (q[key]) {
      const value = q[key];
      if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value) || !Number.isFinite(Date.parse(value))) throw httpError(400, 'bad_date');
      if (new Date(value.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) !== value.slice(0, 10)) throw httpError(400, 'bad_date');
    }
    if (q.from && q.to && Date.parse(q.from) >= Date.parse(q.to)) throw httpError(400, 'bad_date');
    if (q.before && !/^[1-9]\d{0,14}$/.test(q.before)) throw httpError(400, 'bad_cursor');
    const al = app.has('alerts') ? app.get('alerts') : null;
    if (!al) return { enabled: false, recent: [], rows: [], counts: {} };
    const out = al.list ? await al.list({ severity: req.queryObj.severity, status: req.queryObj.status,
      from: q.from, to: q.to, before: q.before, limit: intParam(q.limit, 100, 1, 500) }) : { rows: al.recent(), counts: {} };
    return { enabled: !!al.enabled, channel: 'admin_journal', recent: out.rows || [], rows: out.rows || [], counts: out.counts || {}, nextBefore: out.nextBefore };
  }, A);
  r.post('/admin/api/alerts/:id', async (req) => {
    const al = app.has('alerts') ? app.get('alerts') : null;
    if (!al?.update) throw httpError(404, 'not_found');
    const b = body(req), status = String(b.status || '');
    if (!['open', 'acknowledged', 'resolved'].includes(status)) throw httpError(400, 'bad_status');
    if (b.note != null && (typeof b.note !== 'string' || b.note.length > 500)) throw httpError(400, 'bad_note');
    const out = await al.update(req.params.id, status, b.note, req.admin?.actor || 'owner');
    if (!out) throw httpError(404, 'not_found');
    return out;
  }, A);
  // ops scripts (backup failure, …) raise an owner alert through the admin API
  r.post('/admin/api/alert', async (req) => {
    const b = body(req);
    const kind = String(b.kind || 'ops').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'ops';
    const text = str(b.text, 500);
    if (!text) throw httpError(400, 'empty');
    const sent = app.has('alerts') ? await app.get('alerts').send(kind, text) : false;
    await audit(req, 'alert', kind, { sent });
    return { ok: true, sent };
  }, A);

  // reason labels for the page
  r.get('/admin/api/meta', () => ({ reportReasons: REPORT_REASON, actions: Object.keys(ACTIONS), version: app.config.version }), A);
}
