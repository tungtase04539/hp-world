// Demo feedback: authenticated writes, opt-in event replay, bounded evidence.
import crypto from 'node:crypto';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { isUuid } from '../chat/util.js';

export const RETENTION_DAYS = 30;
const bad = () => { throw httpError(400, 'bad_request'); };
export function cleanText(v, max = 2000) {
  return String(v ?? '').slice(0, max).replace(/Bearer\s+\S+|(?:accessToken|refreshToken|password|secret)\s*[:=]\s*\S+/gi, '[redacted]')
    .replace(/https?:\/\/[^\s)]+/gi, s => s.split(/[?#]/)[0])
    .replace(/\b(?:\+?84|0)[\d .-]{8,14}\b/g,'[phone]');
}
export function cleanEvent(e) {
  if (!e || !['position', 'job', 'quest', 'trade', 'stuck', 'mount'].includes(e.type)) return bad();
  const out = { type: e.type };
  if(e.t !== undefined) {if(!Number.isFinite(e.t) || e.t<0 || e.t>604800) return bad();out.t=Math.round(e.t*10)/10;}
  if (e.type === 'position') {
    for (const k of ['x', 'y', 'z', 'yaw']) {
      if (!Number.isFinite(e[k]) || Math.abs(e[k]) > 100000) return bad();
      out[k] = Math.round(e[k] * 10) / 10;
    }
  } else {
    for (const k of ['id', 'action']) {
      if (e[k] !== undefined && !/^[a-zA-Z0-9_.:-]{1,64}$/.test(e[k])) return bad();
      if (e[k] !== undefined) out[k] = e[k];
    }
  }
  return out;
}
export function cleanFeedback(b) {
  if (!b || !['bug', 'idea', 'other'].includes(b.kind) || typeof b.description !== 'string' || !b.description.trim() || b.description.length > 2000) return bad();
  const d = b.diagnostics || {};
  const diagnostics = { version: cleanText(d.version, 80), tier: cleanText(d.tier, 20), gpu: cleanText(d.gpu, 160),
    logs: Array.isArray(d.logs) ? d.logs.slice(-50).map(v => cleanText(v, 300)) : [], lastError: cleanText(d.lastError) };
  if (d.position) diagnostics.position = cleanEvent({ ...d.position, type: 'position' });
  let screenshot = null;
  if (b.screenshot != null) {
    if (typeof b.screenshot !== 'string' || b.screenshot.length > 140000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(b.screenshot)) return bad();
    const bytes = Buffer.from(b.screenshot.split(',')[1], 'base64');
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) return bad();
    screenshot = b.screenshot;
  }
  return { kind: b.kind, description: cleanText(b.description), diagnostics, screenshot };
}

export function register(app) {
  const db = app.db;
  const limiter = createKeyedLimiter({ rate: 2, burst: 60, max: 20000 });
  const accountLimiter = createKeyedLimiter({ rate: 1 / 5, burst: 12, max: 20000 });
  async function account(req, { playtime = false } = {}) {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && await app.get('auth').verifyAccess(token);
    const id = claims?.accountId || claims?.sub;
    if (!isUuid(id)) throw httpError(401, 'unauthorized');
    // Privacy, reporting and diagnostics stay available after the daily play budget.
    await gateActor(app, id, { playtime });
    if(!accountLimiter.take(id)) throw httpError(429,'rate_limited');
    return id;
  }
  const rl = req => limiter.take(req.ip || '?') ? null : { retryAfterS: 1 };
  const opts = { rateLimit: rl, bodyLimit: 180000 };
  const activeTx = (id,fn) => db.tx(async q => {
    const a=await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]);
    if(!a)throw httpError(403,'account_inactive');
    return fn(q);
  });
  const links = () => {
    const safe = v => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
    return { zalo: safe(app.config.demoZaloUrl), discord: safe(app.config.demoDiscordUrl), retentionDays: RETENTION_DAYS };
  };
  app.http.get('/v1/demo/config', links, { rateLimit: rl });
  app.http.get('/v1/demo/consent', async req => {
    const id = await account(req);
    return { enabled: (await db.one('SELECT enabled FROM demo_consent WHERE account_id=$1', [id]))?.enabled === true };
  }, opts);
  app.http.post('/v1/demo/consent', async req => {
    const id = await account(req);
    if (typeof req.json?.enabled !== 'boolean') return bad();
    await activeTx(id,async q => {
      await q.query(`INSERT INTO demo_consent(account_id,enabled) VALUES($1,$2)
        ON CONFLICT(account_id) DO UPDATE SET enabled=$2,changed_at=now()`, [id, req.json.enabled]);
      if (!req.json.enabled) await q.query('DELETE FROM demo_sessions WHERE account_id=$1', [id]);
    });
    return { enabled: req.json.enabled };
  }, opts);
  app.http.post('/v1/demo/feedback', async req => {
    const id = await account(req), b = cleanFeedback(req.json);
    const row = await activeTx(id,q => q.one(`INSERT INTO demo_feedback(account_id,kind,description,diagnostics,screenshot)
      VALUES($1,$2,$3,$4::jsonb,$5) RETURNING id`, [id,b.kind,b.description,JSON.stringify(b.diagnostics),b.screenshot]));
    return { id: row.id };
  }, opts);
  app.http.post('/v1/demo/errors', async req => {
    await account(req);
    const message = cleanText(req.json?.message, 1000), version = cleanText(req.json?.version, 80);
    const occurrences=req.json?.occurrences ?? 1;
    if (!message || !Number.isInteger(occurrences) || occurrences<1 || occurrences>1000) return bad();
    const fp = crypto.createHash('sha256').update(version + '\n' + message).digest('hex');
    await db.query(`INSERT INTO demo_errors(fingerprint,message,version,hits) VALUES($1,$2,$3,$4)
      ON CONFLICT(fingerprint) DO UPDATE SET hits=demo_errors.hits+$4,last_at=now()`, [fp,message,version,occurrences]);
    return { ok: true };
  }, opts);
  app.http.post('/v1/demo/survey', async req => {
    const id = await account(req, { playtime: true }), b = req.json;
    if (!Number.isInteger(b?.score) || b.score < 1 || b.score > 5 || typeof b.returning !== 'boolean') return bad();
    const row = await activeTx(id,q => q.one(`INSERT INTO demo_survey(account_id,score,favorite,annoyance,will_return)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING day`, [id,b.score,cleanText(b.favorite,500),cleanText(b.annoyance,500),b.returning]));
    return { saved: !!row };
  }, opts);
  app.http.post('/v1/demo/events', async req => {
    const id = await account(req, { playtime: true }), b = req.json;
    if (!isUuid(b?.sessionId) || !Array.isArray(b.events) || b.events.length < 1 || b.events.length > 30) return bad();
    const events = b.events.map(cleanEvent);
    await activeTx(id,async q => {
      // Lock also serializes revocation against in-flight batches.
      const c = await q.one('SELECT enabled FROM demo_consent WHERE account_id=$1 FOR UPDATE', [id]);
      if (!c?.enabled) throw httpError(403, 'consent_required');
      await q.query('INSERT INTO demo_sessions(id,account_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [b.sessionId,id]);
      const s = await q.one('SELECT account_id FROM demo_sessions WHERE id=$1', [b.sessionId]);
      if (s.account_id !== id) throw httpError(403, 'forbidden');
      const count = await q.one('SELECT count(*)::int AS n FROM demo_events WHERE session_id=$1', [b.sessionId]);
      if (count.n + events.length > 5000) throw httpError(413, 'session_full');
      for (const e of events) await q.query('INSERT INTO demo_events(session_id,event) VALUES($1,$2::jsonb)', [b.sessionId,JSON.stringify(e)]);
    });
    return { ok: true };
  }, opts);
  app.http.post('/v1/demo/voice-report', async req => {
    const id=await account(req), b=req.json;
    if(b?.noticeAccepted !== true || !Number.isInteger(b.targetNetId) || !['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].includes(b.mime)
      || !Array.isArray(b.audio) || !b.audio.length || b.audio.length>6 || b.audio.reduce((n,s)=>n+(typeof s==='string'?s.length:180001),0)>120000) return bad();
    for(const s of b.audio) {
      if(typeof s!=='string' || !/^[A-Za-z0-9+/]+=*$/.test(s)) return bad();
      const bytes=Buffer.from(s,'base64');
      if(bytes.length<8 || !(bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) || bytes.subarray(0,4).toString()==='OggS')) return bad();
    }
    const sessions=app.get('sessions'), reporter=sessions.get(id), target=sessions.byNetId(b.targetNetId);
    if(!reporter || !target || reporter.channel!==target.channel || Math.hypot(reporter.entity.x-target.entity.x,reporter.entity.z-target.entity.z)>40) throw httpError(403,'not_nearby');
    const r=await app.get('chat').report(reporter,target.accountId,2,0,{voice:true});
    if(!r.ok) throw httpError(429,'report_rejected');
    await db.query('INSERT INTO demo_voice_evidence(report_id,mime,audio) VALUES($1,$2,$3::jsonb)',[r.reportId,b.mime,JSON.stringify(b.audio)]);
    await app.get('chat').countVoiceReport(r.reportId);
    return { ok:true, reportId:r.reportId };
  }, opts);
  async function erase(id) {
    await db.tx(async q => {
      // Auth cascade may have removed the parent already (including an erase retry).
      // KEY SHARE also serializes this insert with a concurrent parent deletion.
      await q.query(`WITH owner AS MATERIALIZED (SELECT id FROM accounts WHERE id=$1 FOR KEY SHARE)
        INSERT INTO demo_consent(account_id,enabled) SELECT id,false FROM owner
        ON CONFLICT(account_id) DO UPDATE SET enabled=false,changed_at=now()`,[id]);
      for (const table of ['demo_sessions','demo_feedback','demo_survey']) await q.query(`DELETE FROM ${table} WHERE account_id=$1`, [id]);
      await q.query(`DELETE FROM demo_voice_evidence WHERE report_id IN (SELECT id FROM reports WHERE status<>'open' AND (reporter_id=$1 OR target_id=$1))`,[id]);
    });
  }
  app.http.delete('/v1/demo/data', async req => { await erase(await account(req)); return { ok: true }; }, opts);
  async function purge() {
    for (const table of ['demo_sessions','demo_feedback']) await db.query(`DELETE FROM ${table} WHERE at < now()-interval '30 days'`);
    await db.query("DELETE FROM demo_errors WHERE first_at < now()-interval '30 days'");
    await db.query("DELETE FROM demo_survey WHERE day < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-30");
    await db.query("DELETE FROM demo_voice_evidence WHERE at < now()-interval '30 days'");
  }
  async function summary() {
    const [feedback, errors, survey, retention, sessions, surveyAnswers] = await Promise.all([
      db.query('SELECT id,at,kind,description,status FROM demo_feedback ORDER BY id DESC LIMIT 100'),
      db.query('SELECT * FROM demo_errors ORDER BY hits DESC LIMIT 30'),
      db.query('SELECT day,count(*)::int AS n,avg(score)::float AS score,count(*) FILTER(WHERE will_return)::int AS will_return FROM demo_survey GROUP BY day ORDER BY day DESC LIMIT 30'),
      db.query(`WITH visits AS (SELECT p.account_id,p.day FROM playtime_daily p JOIN accounts a ON a.id=p.account_id WHERE p.seconds>0 AND a.status<>'deleted'), cohorts AS (
        SELECT account_id AS id,min(day) AS day FROM visits GROUP BY account_id), days AS (SELECT DISTINCT day FROM visits)
        SELECT d.day,count(c.id)::int AS new_players,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM visits v WHERE v.account_id=c.id AND v.day=c.day+1))::int AS d1,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM visits v WHERE v.account_id=c.id AND v.day=c.day+3))::int AS d3,
        count(*) FILTER(WHERE EXISTS(SELECT 1 FROM visits v WHERE v.account_id=c.id AND v.day=c.day+7))::int AS d7,
        d.day+1 <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d1_mature,
        d.day+3 <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d3_mature,
        d.day+7 <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS d7_mature,
        (SELECT count(*)::int FROM visits v JOIN cohorts first ON first.id=v.account_id WHERE v.day=d.day AND first.day<d.day) AS returning_players
        FROM days d LEFT JOIN cohorts c ON c.day=d.day GROUP BY d.day ORDER BY d.day DESC LIMIT 30`),
      db.query('SELECT id,at FROM demo_sessions ORDER BY at DESC LIMIT 50'),
      db.query('SELECT day,score,favorite,annoyance,will_return FROM demo_survey ORDER BY day DESC LIMIT 100'),
    ]);
    return { feedback: feedback.rows, errors: errors.rows, survey: survey.rows, retention: retention.rows, sessions: sessions.rows, surveyAnswers:surveyAnswers.rows };
  }
  app.provide('demoFeedback', { summary, erase, purge, links,
    async triage(id,status) {if(!/^\d{1,18}$/.test(id) || !['new','reviewed','resolved'].includes(status))return bad();return db.one('UPDATE demo_feedback SET status=$2 WHERE id=$1 RETURNING id,status',[id,status]);},
    voice: async id => { if(!/^\d{1,18}$/.test(id)) return bad(); return db.one('SELECT mime,audio FROM demo_voice_evidence WHERE report_id=$1',[id]); },
    detail: async id => { if (!/^\d{1,18}$/.test(id)) return bad(); return db.one('SELECT * FROM demo_feedback WHERE id=$1',[id]); },
    replay: async id => { if (!isUuid(id)) return bad(); return (await db.query('SELECT id,at,event FROM demo_events WHERE session_id=$1 ORDER BY id LIMIT 5000',[id])).rows; },
  });
  app.bus.on('start', () => { app.timers.every(3600000,'demo_purge',purge); app.timers.every(60000,'demo_rl',() => {limiter.sweep();accountLimiter.sweep();}); });
}
