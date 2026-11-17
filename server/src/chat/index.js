// chat/index.js — OWNER: S3. "Free chat, strict control" (SPEC §3.3).
//
// Service contract (FINAL — the gateway (S2) calls exactly this; extra fields / methods are additive):
//   createChat({ db, log, alerts, config, metrics, bus, now?, filterDirs? }) → chat
//   chat.handle(session, channel, text) → Promise<{ ok, deliverText, shadow, reason, code, ref, flagged, support, retryAfterMs }>
//       session      { accountId, netId, displayName, playSeconds, x/z (or pos.{x,z}) } — S2's session object
//       ok           deliver to recipients (SAY: within CHAT.RADIUS m, chosen by the gateway from the AOI grid)
//       deliverText  text to send (normalised, flood-collapsed, masked)
//       shadow       true → deliver ONLY back to the sender (shadow-mute)
//       reason       machine reason ('rate', 'slow_mode', 'duplicate', 'blocked', 'muted', 'banned', 'channel', …)
//       code         CHAT_CODE (js/shared/protocol.js) for EVENT CHAT_REJECTED when !ok
//       ref          msgRef (u32) — put it in S2C CHAT.msgRef; REPORT.chatRef points back to it      [additive]
//       flagged      the line went to the owner's queue                                             [additive]
//       support      self-harm words: also send EVENT SUPPORT_LINE to the sender                    [additive]
//       retryAfterMs for RATE / SLOW_MODE / MUTED (EVENT CHAT_REJECTED args[1])                     [additive]
//   Đợt 0 D0-5 — the interim chat gate: when session.chatMode === 'preset' (set by the gateway from the DB row, never
//   by the client) a line that is not exactly one of the 44 quick phrases (js/shared/quickchat.js presetId) is rejected
//   with reason 'preset_only' / CHAT_CODE.PRESET_ONLY (9), before the rate gate; mute still wins. `session.chatMode`
//   absent (bare unit-test objects) keeps the old behaviour. A line blocked only for personal details (address, school,
//   phone, handle, url) is CHAT_CODE.PERSONAL_INFO (10); any coarser category keeps CHAT_CODE.BLOCKED (5).
//   chat.report(reporterSession, targetAccountId, reason, chatRef) → Promise<{ ok, code, reportId? }>   (REPORT_CODE)
//   chat.isMuted(accountId) → boolean (sync, cached)
//   chat.nicknameCheck(name) → { ok, reason }   (textfilter + brands + reserved names)
//   chat.blocks(accountId) → Set<accountId> | null   recipients whose set contains the sender get nothing.
//       FAIL CLOSED while the list is unknown (load pending or failed): a Set-like whose has() is always true, so
//       the gateway's isBlocked() drops every line. null only for non-UUID ids and when there is no DB (no blocks).
//   additive: isBanned, sanctionOf, loadAccount, forget, eraseAccount, setBlock, listBlocks, sanction, revokeSanction,
//             recent, context, systemLine, reloadLists, saveList, purge, flush, stats, POLICY
//
// PARTY: server-checked team phrases; RAM-only audience is the report privacy boundary.
// Bus: listens to 'player:join' (preload blocks) / 'player:leave'; emits 'sanction' {accountId, kind, until, seconds,
// reason, source, id, revoked?} (S2: mute → EVENT SANCTION, kick / ban → close the socket) and 'report:new' {report}.
import { analyzeChat, maySelfHarm, checkNickname, normalize, setLists, getLists, listsVersion, isPhoneDigits } from '../../../js/shared/textfilter.js';
import { presetId } from '../../../js/shared/quickchat.js';
import { CHANNEL, CHAT_CODE, REPORT_CODE, REPORT_REASON, CAPS } from '../../../js/shared/protocol.js';
import { CHAT } from '../../../js/shared/constants.js';
import { Bucket, levenshtein, dupKey, posOf, isUuid, extraEnv } from './util.js';
import { readFilterDir, DEFAULT_FILTER_DIR, LIST_FILES } from './lists.js';
import { ipKey, isExemptIp, TokenBucket } from '../game/ratelimit.js';
import fs from 'node:fs';
import path from 'node:path';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const POLICY = Object.freeze({
  REPORT_WINDOW_MS: 10 * MIN,      // distinct reporters counted in this window
  REPORT_THRESHOLD: 3,             // → auto-mute
  REPORT_DUP_MS: 10 * MIN,         // same reporter → same target
  REPORT_RATE_MS: 10_000,          // one report / 10 s per reporter (RATE.REPORT)
  // escalation ladder for automatic sanctions; step = number of mutes / shadow-mutes in the last 30 days
  LADDER: Object.freeze([
    Object.freeze({ kind: 'mute', ms: 10 * MIN }),
    Object.freeze({ kind: 'mute', ms: HOUR }),
    Object.freeze({ kind: 'mute', ms: DAY }),
    Object.freeze({ kind: 'shadow', ms: 7 * DAY }),   // repeat offender: keeps typing, nobody sees it
  ]),
  LADDER_LOOKBACK_DAYS: 30,
  STRIKE_WINDOW_MS: 10 * MIN,      // blocked lines in this window …
  STRIKE_LIMIT: 5,                 // … weighing ≥ 5 (hate / sexual / scam = 2) → automatic sanction
  RING: 2000,                      // chat lines kept in memory (admin feed, report context)
  CONTEXT_LINES: CHAT.CONTEXT_LINES,
  CONTEXT_RADIUS_M: 60,
  CONTEXT_WINDOW_MS: 15 * MIN,
  FLAG_COOLDOWN_MS: 10 * MIN,      // one filter-flag report per account per 10 min; later hits are APPENDED to it
  SELFHARM_COOLDOWN_MS: 30 * MIN,  // one open self-harm report per account; later self-harm lines are APPENDED to it
  SELFHARM_REALERT_HITS: 10,       // hit count of that report that earns the one further owner alert (max 2 per report)
  REPORT_CONTEXT_MAX: 70,          // context entries kept on one report (CONTEXT_LINES 20 + 50 appended lines)
  SELFHARM_REJECT_EVERY_MS: 5000,  // gate-rejected self-harm lines: at most one recorded/appended per account per 5 s
                                   // (the reply still carries the support line; stops O(n²) JSONB rewrites — SEC chat DoS)
  GROOMING_ALERT_HITS: 2,          // personal-info probing hits by one account in the cooldown window → owner alert
  // a player report counts toward the automatic mute with evidence alone (Đợt 0 D0-6; fixer round 1, SEC-2/SO-5):
  //   evidence  the target said something the reporter could have seen in the last EVIDENCE_MS (the chatRef line, or a
  //             delivered line within EVIDENCE_RADIUS_M of the reporter)
  //   trusted   the reporter's account is ≥ REPORTER_MIN_AGE_MS old with ≥ REPORTER_MIN_PLAY_S of play; with NO trusted
  //             counted reporter the escalation stops at the first rung (10 min) and the reports are flagged for the
  //             owner instead of climbing the ladder
  //   distinct  reporters are counted by account AND by public IP (/64 for IPv6)
  // Every report still reaches the owner's queue. Report-driven sanctions never go beyond a 24 h mute (shadow = owner
  // or filter only).
  EVIDENCE_MS: 10 * MIN,
  EVIDENCE_RADIUS_M: 60,
  REPORTER_MIN_AGE_MS: DAY,
  REPORTER_MIN_PLAY_S: 30 * 60,
  RETENTION_DAYS: 14,              // chat_log rows; reports snapshot their own context so raw lines are short-lived (§0.1)
  RESOLVED_CONTEXT_DAYS: 30,       // a resolved (actioned / dismissed) report loses its chat copy after this …
  CONTEXT_MAX_DAYS: 90,            // … and EVERY report (open ones too) loses it after this
  DISMISSED_KEEP_DAYS: 90,         // dismissed reports are deleted after this
  ACTIONED_KEEP_DAYS: 365,         // actioned reports (only metadata is left by then) are deleted after this
  OPEN_KEEP_DAYS: 365,             // an OPEN report nobody resolved is deleted after this too (metadata only by then)
  FLUSH_MS: 1000,
});

// CHAT_LOG_DAYS is an owner knob, but the published retention is POLICY.RETENTION_DAYS (privacy.html): a larger value
// is clamped, a missing / invalid one falls back to the published 14 days, a smaller positive one is allowed.
export function chatLogDays(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return POLICY.RETENTION_DAYS;
  return Math.min(n, POLICY.RETENTION_DAYS);
}

const REASON_VI = { 1: 'chửi bới', 2: 'quấy rối', 3: 'gian lận', 4: 'spam', 5: 'tên xấu', 6: 'khác' };

// DOT0_SPEC §2.7 / D0-5 — CHAT_REJECTED code for a blocked line. f.reasons mixes category reasons with annotations
// ('flag', 'split', 'evasion', 'mixed_script', 'control', 'caps', 'flood') and non-blocking hits ('personal_info'
// probe and 'self_harm' only flag; 'profanity_mild' masks). Only a line whose blocking reasons are ALL personal
// details gets CHAT_CODE.PERSONAL_INFO; anything coarser (swearing, sexual, hate, scam) stays CHAT_CODE.BLOCKED.
const BLOCKING_REASONS = new Set(['url', 'phone', 'handle', 'address', 'school', 'code', 'profanity', 'sexual', 'hate', 'scam']);
const PERSONAL_REASONS = new Set(['url', 'phone', 'handle', 'address', 'school', 'code']);

export function createChat({ db, log, alerts, metrics, bus, now = () => Date.now(), filterDirs, retentionDays = POLICY.RETENTION_DAYS,
  trust = null, benches = null, emote = null, match4v4 = null, config = null } = {}) {
  const dirs = filterDirs || [DEFAULT_FILTER_DIR];
  const ring = [];
  const byRef = new Map();
  let seq = 0;
  let nextRef = 1;
  const pending = [];
  const buckets = new Map();      // accountId → Bucket
  const recentKeys = new Map();   // accountId → [{key, at}]
  const strikes = new Map();      // accountId → [{at, w}]
  const sanc = new Map();         // accountId → {mute, shadow, ban} untilMs (Infinity = permanent)
  const blockCache = new Map();   // accountId → Set
  const lastReport = new Map();   // reporter → at
  const digitBuf = new Map();     // accountId → [{d, at}] digits of recent digit-heavy lines (split phone numbers)
  const lastFlag = new Map();     // accountId → {at, id (open filter report), probe (personal-info hits), cats}
  const flagWrites = new Map();   // accountId → in-flight filter evidence tail
  const shFlag = new Map();       // accountId → {at, id, hits, alerts, cats, idPromise (open self-harm report)}
  const lastSupportReject = new Map(); // accountId → at of the last gate-rejected self-harm line that was recorded/appended
  const escalating = new Map();   // targetId → tail of its serialized threshold checks (concurrent reports must not sanction twice)
  const gone = new Set();         // accounts erased by the owner (Đợt 0 D0-15): a line still being handled is never recorded
  let flushing = null;

  // Đợt 2: the game channel a line was spoken in (sessions without one — bare unit-test objects — are channel 1).
  const chanOf = (session) => { const k = Number(session && session.channel); return Number.isInteger(k) && k >= 1 ? k : 1; };

  const m = metrics ? {
    msgs: metrics.counter('chat_messages_total', 'chat lines handled, by filter action'),
    rej: metrics.counter('chat_rejected_total', 'chat lines rejected, by reason'),
    filterMs: metrics.histogram('chat_filter_ms', 'textfilter time per message (ms)', [0.05, 0.1, 0.25, 0.5, 1, 2, 5]),
    reports: metrics.counter('chat_reports_total', 'reports, by source'),
    sanctions: metrics.counter('chat_sanctions_total', 'sanctions, by kind and source'),
    ring: metrics.gauge('chat_ring_lines', 'chat lines kept in memory', () => ring.length),
  } : null;

  // ---- sanctions cache --------------------------------------------------------------------------------------------
  function remaining(acc, kind, t = now()) {
    const s = sanc.get(acc);
    if (!s || !s[kind]) return 0;
    const left = s[kind] - t;
    return left > 0 ? left : 0;
  }
  async function loadSanctions(acc) {
    if (!db) return;
    const rows = (await db.query(
      `SELECT account_id, kind, until FROM sanctions WHERE revoked_at IS NULL AND kind IN ('mute','shadow','ban')
       AND (until IS NULL OR until > now())${acc ? ' AND account_id = $1' : ''}`, acc ? [acc] : [])).rows;
    if (acc) sanc.delete(acc); else sanc.clear();
    for (const r of rows) {
      const e = sanc.get(r.account_id) || { mute: 0, shadow: 0, ban: 0 };
      const u = r.until ? new Date(r.until).getTime() : Infinity;
      if (u > e[r.kind]) e[r.kind] = u;
      sanc.set(r.account_id, e);
    }
  }

  // ---- chat log (ring + batched DB insert) -------------------------------------------------------------------------
  function record(line) {
    if (line.accountId && gone.has(line.accountId)) return line;   // D0-15: erased while this line was in flight
    line.seq = ++seq;
    ring.push(line);
    if (line.ref != null) byRef.set(line.ref, line);
    while (ring.length > POLICY.RING) { const old = ring.shift(); if (byRef.get(old.ref) === old) byRef.delete(old.ref); }
    // D2: only report snapshots persist player words. Ordinary chat stays in RAM.
    if (!config?.demoReportOnly && !line.home && !line.party && line.channel !== CHANNEL.PARTY) pending.push(line); // Private home audience stays in bounded RAM; reports persist snapshots.
    return line;
  }
  function newRef() { const r = nextRef >>> 0 || 1; nextRef = (r + 1) >>> 0 || 1; return r; }
  const COLS = ['ref', 'at', 'account_id', 'net_id', 'name', 'channel', 'text', 'raw', 'action', 'reasons', 'flagged', 'shadow', 'x', 'z', 'to_account', 'bench', 'chan'];
  const rowOf = (l) => [l.ref, new Date(l.at), l.accountId || null, l.netId ?? null, l.name || null, l.channel, l.text, l.raw || null, l.action, l.reasons || [], !!l.flagged, !!l.shadow, l.x ?? null, l.z ?? null, l.toAccount || null, l.bench ?? null, Number.isInteger(l.chan) ? l.chan : null];
  async function insertRows(rows) {
    const params = [];
    const tuples = rows.map((l) => {
      const r = rowOf(l);
      const base = params.length;
      params.push(...r);
      return '(' + r.map((_, i) => `$${base + i + 1}`).join(',') + ')';
    });
    await db.query(`INSERT INTO chat_log (${COLS.join(',')}) VALUES ${tuples.join(',')}`, params);
  }
  async function flush() {
    if (!db) { pending.length = 0; return; }
    if (flushing) return flushing;
    flushing = (async () => {
      while (pending.length) {
        const rows = pending.splice(0, 400);
        try { await insertRows(rows); } catch (e) {
          // one bad row (e.g. an account deleted meanwhile) must not lose the batch
          let lost = 0;
          for (const r of rows) { try { await insertRows([r]); } catch { lost++; } }
          if (lost) log?.warn('chat_log rows dropped', { lost, err: e.message });
        }
      }
    })().finally(() => { flushing = null; });
    return flushing;
  }

  // ---- context for reports (server-side, never client-supplied) ---------------------------------------------------
  async function lineByRef(ref) {
    if (!ref) return null;
    const l = byRef.get(ref >>> 0);
    if (l) return l;
    if (!db) return null;
    const r = await db.one(`SELECT ref, at, account_id, net_id, name, channel, text, raw, action, reasons, flagged, x, z, to_account, bench, chan
      FROM chat_log WHERE ref = $1 AND at > now() - interval '1 day' ORDER BY at DESC LIMIT 1`, [ref >>> 0]);
    return r ? fromRow(r) : null;
  }
  const fromRow = (r) => ({ ref: Number(r.ref), at: new Date(r.at).getTime(), accountId: r.account_id, netId: r.net_id, name: r.name, channel: r.channel,
    text: r.text, raw: r.raw, action: r.action, reasons: r.reasons || [], flagged: r.flagged, x: r.x, z: r.z,
    toAccount: r.to_account ?? null, bench: r.bench ?? null, chan: r.chan ?? null });

  // §2.8 / D1-7: a channel-3/4/5 line is evidence or an anchor ONLY for somebody who took part in it. SAY/SYSTEM
  // lines were public within their radius. A missing benches service means "not seated" (fail closed).
  // Đợt 2: a bench seat belongs to a channel, so the seat-log check names the line's channel (ring or chat_log.chan,
  // migration 063; a row written before 063 has none → the old, channel-agnostic answer).
  function insider(line, reporterId) {
    if (!line) return false;
    if (line.home) return reporterId != null && line.home.recipients.includes(reporterId);
    if (line.party) return reporterId != null && line.party.audience.includes(reporterId);
    if (line.channel === CHANNEL.SAY || line.channel === CHANNEL.SYSTEM) return true;
    if (line.channel === CHANNEL.DM) return reporterId != null && line.toAccount != null && String(line.toAccount) === String(reporterId);
    if (line.channel === CHANNEL.BENCH) {
      if (reporterId == null || line.bench == null) return false;
      try {
        const b = typeof benches === 'function' ? benches() : benches;
        return !!(b && typeof b.seatedAt === 'function' && b.seatedAt(reporterId, Number(line.bench) - 1, line.at, line.chan ?? null));
      } catch (e) { log?.warn('bench insider check failed — treating as not seated', { err: e.message }); return false; }
    }
    return false;   // DM_SELF is never logged
  }

  // Context for a report, taken server-side. D1-7 privacy rules (§2.8):
  //   SAY anchor / no anchor → SAY/SYSTEM lines by the old radius rule + DM lines BETWEEN reporter and target only.
  //   DM anchor             → the last CONTEXT_LINES DM lines between the two accounts (either direction).
  //   BENCH anchor          → lines of that bench in the window.
  // Another person's DM/BENCH lines never reach the snapshot, whether they live in the ring or in chat_log.
  async function context(targetId, chatRef, reporterId, reporterChan = null) {
    const raw = chatRef ? await lineByRef(chatRef) : ring.findLast(l => l.home && l.accountId === targetId && insider(l, reporterId));
    // reporterId null = the filter / self-harm report on the target's OWN line: the system saw it, so it anchors even on
    // DM/BENCH and a DM anchor shows the pair with its recipient (Opus sửa: thiếu thì báo cáo tự động về một tin riêng
    // bị lọc không chứa chính dòng đó — chủ dự án không đọc được)
    const sys = reporterId == null;
    const anchor = raw && raw.accountId === targetId && (sys || insider(raw, reporterId)) && Math.abs(now() - raw.at) <= POLICY.EVIDENCE_MS ? raw : null;
    const other = sys && anchor && anchor.channel === CHANNEL.DM ? anchor.toAccount : reporterId;
    const T = anchor ? anchor.at : now();
    const W = config?.demoReportOnly ? 30000 : POLICY.CONTEXT_WINDOW_MS;
    const isHome = !!anchor?.home;
    const isParty = !!anchor?.party;
    const isDm = !!anchor && anchor.channel === CHANNEL.DM;
    const isBench = !!anchor && anchor.channel === CHANNEL.BENCH;
    // Đợt 2 (§0.1 "Kênh"): the game channel a report context belongs to — the anchor's line when it is known, else the
    // reporter's current channel. SAY lines from another channel are never shown to the owner as context.
    const repChan = Number.isInteger(reporterChan) && reporterChan >= 1 ? reporterChan : null;
    const centerChan = anchor && Number.isInteger(anchor.chan) ? anchor.chan : repChan;
    const sameSayChan = (l) => l.channel !== CHANNEL.SAY || l.chan == null || centerChan == null || l.chan === centerChan;
    const pairDm = (l) => !!other && l.channel === CHANNEL.DM && l.toAccount != null
      && ((String(l.accountId) === String(other) && String(l.toAccount) === String(targetId))
        || (String(l.accountId) === String(targetId) && String(l.toAccount) === String(other)));
    const saySys = (l) => !l.home && (l.channel === CHANNEL.SAY || l.channel === CHANNEL.SYSTEM);
    let lines = [];
    let center = null;
    if (isHome) {
      lines = ring.filter(l => l.home?.owner === anchor.home.owner && Math.abs(l.at - T) <= W
        && (sys || insider(l, reporterId)));
    } else if (isParty) {
      lines = ring.filter(l => l.party?.key === anchor.party.key && Math.abs(l.at - T) <= W
        && (sys || insider(l, reporterId)));
    } else if (isDm) {
      // the last N DMs between the two — no time window: a private conversation is judged as a whole
      lines = ring.filter(pairDm);
      if (db) {
        try {
          const rows = (await db.query(`SELECT ref, at, account_id, net_id, name, channel, text, raw, action, reasons, flagged, x, z, to_account, bench, chan
            FROM chat_log WHERE channel = 3 AND ((account_id = $1 AND to_account = $2) OR (account_id = $2 AND to_account = $1))
            ORDER BY at DESC LIMIT ${POLICY.CONTEXT_LINES}`, [other, targetId])).rows.map(fromRow);
          const seen = new Set(lines.map((l) => l.ref + ':' + l.at));
          for (const r of rows) if (!seen.has(r.ref + ':' + r.at)) lines.push(r);
        } catch (e) { log?.warn('context DM query failed', { err: e.message }); }
      }
      lines.sort((a, b) => a.at - b.at);
      lines = lines.slice(-POLICY.CONTEXT_LINES);
    } else if (isBench) {
      const bench = Number(anchor.bench);
      lines = ring.filter((l) => l.channel === CHANNEL.BENCH && l.bench != null && Number(l.bench) === bench
        && (centerChan == null || l.chan == null || l.chan === centerChan)     // a bench is per channel in Đợt 2
        && Math.abs(l.at - T) <= W);
      if (db) {
        try {
          const rows = (await db.query(`SELECT ref, at, account_id, net_id, name, channel, text, raw, action, reasons, flagged, x, z, to_account, bench, chan
            FROM chat_log WHERE channel = 4 AND bench = $3 AND at BETWEEN $1 AND $2 ORDER BY at DESC LIMIT 400`,
          [new Date(T - W), new Date(T + W), bench])).rows.map(fromRow);
          const seen = new Set(lines.map((l) => l.ref + ':' + l.at));
          for (const r of rows) if (!seen.has(r.ref + ':' + r.at) && (centerChan == null || r.chan == null || r.chan === centerChan)) lines.push(r);
        } catch (e) { log?.warn('context bench query failed', { err: e.message }); }
      }
    } else {
      lines = ring.filter((l) => Math.abs(l.at - T) <= W && (saySys(l) || pairDm(l)));
      if (db && (lines.length < POLICY.CONTEXT_LINES || !ring.length || ring[0].at > T - W)) {
        try {
          const params = [new Date(T - W), new Date(T + W)];
          let sql = `SELECT ref, at, account_id, net_id, name, channel, text, raw, action, reasons, flagged, x, z, to_account, bench, chan
            FROM chat_log WHERE at BETWEEN $1 AND $2 AND `;
          if (reporterId) {
            params.push(reporterId, targetId);
            sql += `(channel IN (0,1) OR (channel = 3 AND ((account_id = $3 AND to_account = $4) OR (account_id = $4 AND to_account = $3))))`;
          } else sql += 'channel IN (0,1)';
          sql += ' ORDER BY at DESC LIMIT 400';
          const rows = (await db.query(sql, params)).rows.map(fromRow);
          const seen = new Set(lines.map((l) => l.ref + ':' + l.at));
          for (const r of rows) if (!seen.has(r.ref + ':' + r.at)) lines.push(r);
        } catch (e) { log?.warn('context query failed', { err: e.message }); }
      }
      // With no PARTY chatRef, retain SAY/home evidence and add only PARTY lines
      // this reporter actually received. A later positive tap cannot hide SAY abuse.
      const seen = new Set(lines.map(l => l.ref + ':' + l.at));
      for (const l of ring.filter(l => l.party && l.accountId === targetId && Math.abs(l.at - T) <= W
        && (sys || insider(l, reporterId)))) {
        const key = l.ref + ':' + l.at;
        if (!seen.has(key)) { lines.push(l); seen.add(key); }
      }
      center = anchor && Number.isFinite(anchor.x) ? anchor : null;
      if (!center) {
        for (let i = ring.length - 1; i >= 0; i--) {
          const l = ring[i];
          if (l.accountId === targetId && saySys(l) && sameSayChan(l) && Number.isFinite(l.x)) { center = l; break; }
        }
      }
    }
    let rel;
    if (isHome || isParty || isDm || isBench) rel = lines;
    else {
      const R2 = POLICY.CONTEXT_RADIUS_M ** 2;
      rel = lines.filter((l) => sameSayChan(l)
        && (l.party || l.accountId === targetId || (reporterId && l.accountId === reporterId) || l.channel === CHANNEL.SYSTEM
          || (center && Number.isFinite(l.x) && (l.x - center.x) ** 2 + (l.z - center.z) ** 2 <= R2)));
    }
    if(config?.demoReportOnly)rel=rel.filter(l=>Math.abs(l.at-T)<=W);
    const score = (l) => (l.at <= T ? T - l.at : (l.at - T) * 2);
    rel.sort((a, b) => score(a) - score(b));
    return rel.slice(0, POLICY.CONTEXT_LINES).sort((a, b) => a.at - b.at).map((l) => ({
      ref: l.ref, at: new Date(l.at).toISOString(), name: l.name, accountId: l.accountId, text: l.text,
      raw: l.raw || undefined, action: l.action, reasons: l.reasons?.length ? l.reasons : undefined,
      who: l.accountId === targetId ? 'target' : l.accountId && l.accountId === reporterId ? 'reporter' : undefined,
      mark: anchor && l.ref === anchor.ref && l.at === anchor.at ? true : undefined,
      // vòng sửa 1: the snapshot outlives chat_log (14 days) — keep WHICH channel a line was on, the bench of a bench
      // line, and for a 1:1 DM which side received it (never a third party's account id)
      channel: Number.isInteger(l.channel) ? l.channel : undefined,
      chan: Number.isInteger(l.chan) ? l.chan : undefined,     // Đợt 2: game channel (Kênh N) the line was said in
      bench: l.channel === CHANNEL.BENCH && l.bench != null ? Number(l.bench) : undefined,
      toWho: l.channel === CHANNEL.DM && l.toAccount
        ? (String(l.toAccount) === String(targetId) ? 'target' : reporterId && String(l.toAccount) === String(reporterId) ? 'reporter' : undefined)
        : undefined,
    }));
  }

  // ---- sanctions ----------------------------------------------------------------------------------------------------
  async function sanction({ accountId, kind, ms = null, reason = null, source = 'admin', reportId = null, actor = 'system' }) {
    if (!isUuid(accountId)) throw new Error('bad account id');
    if (!['mute', 'shadow', 'ban', 'kick', 'warn'].includes(kind)) throw new Error('bad kind');
    const timed = kind === 'mute' || kind === 'shadow' || kind === 'ban';
    const until = timed && ms != null ? new Date(now() + ms) : null;
    let id = null;
    if (db) {
      const row = await db.one(`INSERT INTO sanctions (account_id, kind, until, reason, source, report_id, created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [accountId, kind, until, reason, source, reportId, actor]);
      id = row.id;
      if (kind === 'ban' && ms == null) await db.query(`UPDATE accounts SET status = 'banned' WHERE id = $1 AND status = 'active'`, [accountId]);
    }
    if (timed) {
      const e = sanc.get(accountId) || { mute: 0, shadow: 0, ban: 0 };
      const u = until ? until.getTime() : Infinity;
      if (u > e[kind]) e[kind] = u;
      sanc.set(accountId, e);
    }
    const untilMs = until ? until.getTime() : timed ? null : 0;
    const seconds = until ? Math.round(ms / 1000) : timed ? 0xffffffff : 0;
    m?.sanctions.inc(1, { kind, source });
    bus?.emit('sanction', { accountId, kind, until: untilMs, seconds, reason, source, id });
    log?.info('sanction', { accountId, kind, seconds, source, id });
    return { id, accountId, kind, until: until ? until.toISOString() : null, seconds };
  }

  async function revokeSanction(id, actor = 'owner') {
    if (!db) return null;
    const row = await db.one(`UPDATE sanctions SET revoked_at = now(), revoked_by = $2 WHERE id = $1 AND revoked_at IS NULL
      RETURNING account_id, kind, until`, [id, actor]);
    if (!row) return null;
    if (row.kind === 'ban' && !row.until) await db.query(`UPDATE accounts SET status = 'active' WHERE id = $1 AND status = 'banned'`, [row.account_id]);
    await loadSanctions(row.account_id);
    bus?.emit('sanction', { accountId: row.account_id, kind: row.kind, until: 0, seconds: 0, revoked: true, id });
    return { id, accountId: row.account_id, kind: row.kind };
  }

  // automatic sanction on the escalation ladder
  async function autoSanction(accountId, source, reason, reportId = null) {
    let n = 0;
    if (db) {
      n = (await db.one(`SELECT count(*)::int AS n FROM sanctions WHERE account_id = $1 AND kind IN ('mute','shadow')
        AND revoked_at IS NULL AND starts_at > now() - make_interval(days => $2)`, [accountId, POLICY.LADDER_LOOKBACK_DAYS])).n;
    }
    let idx = Math.min(n, POLICY.LADDER.length - 1);
    // reports alone (which a few colluding accounts can file) never escalate to the shadow mute: that step stays with
    // the owner and the filter (SEC-2 / SO-5)
    if (source === 'auto_report') while (idx > 0 && POLICY.LADDER[idx].kind === 'shadow') idx--;
    const step = POLICY.LADDER[idx];
    const s = await sanction({ accountId, kind: step.kind, ms: step.ms, reason, source, reportId, actor: 'system' });
    const label = step.kind === 'shadow' ? 'khoá chat ẩn' : 'khoá chat';
    alerts?.send('automute', `Tự động ${label} ${fmtDur(step.ms)} một người chơi (${reason}). Xem trang quản trị.`).catch(() => {});
    return s;
  }

  function addStrike(acc, w, t) {
    const arr = (strikes.get(acc) || []).filter((s) => t - s.at < POLICY.STRIKE_WINDOW_MS);
    arr.push({ at: t, w });
    strikes.set(acc, arr);
    return arr.reduce((a, s) => a + s.w, 0);
  }

  // filter flag → owner queue (report with source 'filter')
  // Within FLAG_COOLDOWN_MS one account gets ONE open filter report; every later flagged line is appended to it (hit
  // count, reasons, the line itself) instead of being dropped — a grooming escalation (age → address → photo → home
  // alone) shows up in full in the owner's queue (fixer round 1, SO-1).
  // Self-harm is folded the same way but over its own longer window: ONE open report per account per
  // SELFHARM_COOLDOWN_MS, later lines appended, and at most two owner alerts (the first, then one when the report
  // reaches SELFHARM_REALERT_HITS). Without this every self-harm line would page the owner at chat rate.
  const lineJson = (l, who) => ({ ref: l.ref, at: new Date(l.at).toISOString(), name: l.name, accountId: l.accountId, text: l.text,
    raw: l.raw || undefined, action: l.action, reasons: l.reasons?.length ? l.reasons : undefined, who, mark: true });
  // Appends to a report ONLY while it is still open, and only while its context is below REPORT_CONTEXT_MAX; hits and
  // detail always move. Returns the UPDATE rowCount: 0 means the owner (or anything else) closed the report, so the
  // in-memory fold state is stale. The context cap keeps one report at O(REPORT_CONTEXT_MAX) instead of letting every
  // rejected line rewrite an ever-growing JSONB value.
  const appendFlag = async (id, cats, line) => (await db.query(
    `UPDATE reports SET hits = hits + 1, detail = $2,
       context = CASE WHEN jsonb_array_length(context) < $4 THEN context || $3::jsonb ELSE context END
     WHERE id = $1 AND status = 'open'`,
    [id, [...cats].join(','), JSON.stringify([lineJson(line, 'target')]), POLICY.REPORT_CONTEXT_MAX])).rowCount || 0;
  const selfHarmAlert = (id, hits) => alerts?.send('selfharm', hits > 1
    ? `Một người chơi vẫn tiếp tục nhắc tới chuyện tự hại trong chat (báo cáo #${id}, ${hits} lần). Hãy xem ngay trang quản trị.`
    : `Một người chơi vừa nhắc tới chuyện tự hại trong chat (báo cáo #${id}). Hãy xem trang quản trị.`).catch(() => {});

  async function selfHarmReport(session, line, f, t, retried = false) {
    const acc = session.accountId;
    if (gone.has(acc)) return null;   // erased (D0-15): a line still in flight must not open a report afterwards
    const open = shFlag.get(acc);
    const st = open && t - open.at < POLICY.SELFHARM_COOLDOWN_MS ? open : null;
    if (st) {
      // a concurrent line of this account may still be waiting for the INSERT to hand back the report id
      let id = st.id;
      if (id == null) { try { id = await st.idPromise; } catch { id = null; } }
      if (!id) return null;   // the INSERT failed and dropped the state; the next line opens a fresh report
      st.hits += 1;
      for (const r of f.reasons) st.cats.add(r);
      let n = -1;             // -1 = DB error (keep today's behaviour: log + keep the state)
      try { n = await appendFlag(id, st.cats, line); } catch (e) { log?.warn('selfharm append failed', { err: e.message }); }
      if (n !== 0) {
        if (st.hits >= POLICY.SELFHARM_REALERT_HITS && st.alerts < 2) { st.alerts = 2; selfHarmAlert(id, st.hits); }
        return id;
      }
      // rowCount 0: the report was dismissed / actioned / deleted — the in-memory state is stale. Drop it and open a
      // fresh report for THIS line (below), so it reaches the owner's open queue with a 'report:new' and an alert.
      if (shFlag.get(acc) === st) shFlag.delete(acc);
      // race: another concurrent line may already have published a fresh state while this append was in flight — fold
      // into that one instead of inserting a second report.
      const cur = shFlag.get(acc);
      if (!retried && cur && cur !== st) return selfHarmReport(session, line, f, t, true);
    }
    // open one report for this cooldown window. Publish the state (with the id promise) BEFORE awaiting the INSERT so
    // another self-harm line of the same account appends to this report instead of inserting a second one.
    const state = { at: t, id: null, hits: 1, alerts: 0, cats: new Set(f.reasons), idPromise: null };
    shFlag.set(acc, state);
    state.idPromise = (async () => {
      try {
        const ctx = await context(acc, line.ref, null, Number.isInteger(line.chan) ? line.chan : null);
        if (gone.has(acc)) return null;   // erased while this report was being built (D0-15, in-flight INSERT)
        // the INSERT itself refuses a tombstoned target: the account is the target of its own filter report, so a row
        // committing after the erase must not resurrect the child's nickname + line (S-3)
        const r = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, chat_ref, context, at)
          SELECT 'filter', $1::uuid, $2::text, 0, $3::text, $4::bigint, $5::jsonb, $6::timestamptz
          WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = $1::uuid AND status = 'deleted')
          RETURNING id, at`, [acc, session.displayName || null, f.reasons.join(','), line.ref, JSON.stringify(ctx), new Date(t)]);
        if (!r) { if (shFlag.get(acc) === state) shFlag.delete(acc); return null; }
        state.id = r.id;
        m?.reports.inc(1, { source: 'filter' });
        bus?.emit('report:new', { report: { id: r.id, source: 'filter', targetId: acc, targetName: session.displayName, detail: f.reasons.join(',') } });
        state.alerts = 1;
        selfHarmAlert(r.id, 1);
        return r.id;
      } catch (e) {
        log?.warn('flag report failed', { err: e.message });
        if (shFlag.get(acc) === state) shFlag.delete(acc);
        return null;
      }
    })();
    return state.idPromise;
  }

  function flagReport(session, line, f) {
    const acc = session.accountId, t = now();
    // handle() deliberately does not await moderation I/O. Serialize each
    // account's evidence before the first context read/INSERT can yield, or a
    // slow PostgreSQL insert lets the next line open another report.
    const run = (flagWrites.get(acc) || Promise.resolve()).catch(() => {}).then(() => writeFlagReport(session, line, f, t));
    flagWrites.set(acc, run);
    run.finally(() => { if (flagWrites.get(acc) === run) flagWrites.delete(acc); }).catch(() => {});
    return run;
  }

  async function writeFlagReport(session, line, f, t) {
    const acc = session.accountId;
    if (gone.has(acc)) return null;   // erased (D0-15): never open a filter report for a tombstoned account
    if (!db) return null;
    if (f.support) return selfHarmReport(session, line, f, t);
    const probe = f.reasons.includes('personal_info');
    let st = lastFlag.get(acc);
    if (st && t - st.at >= POLICY.FLAG_COOLDOWN_MS) st = null;
    if (st && st.id) {
      st.probe += probe ? 1 : 0;
      for (const r of f.reasons) st.cats.add(r);
      let n = -1;             // -1 = DB error (keep today's behaviour: log + keep the state)
      try { n = await appendFlag(st.id, st.cats, line); } catch (e) { log?.warn('flag append failed', { err: e.message }); }
      if (n !== 0) {
        if (probe && st.probe >= POLICY.GROOMING_ALERT_HITS && !st.alerted) {
          st.alerted = true;
          alerts?.send('grooming', `Một người chơi hỏi thông tin cá nhân nhiều lần liên tiếp (tuổi / nhà / ảnh…) — báo cáo #${st.id}. Hãy xem ngay trang quản trị.`).catch(() => {});
        }
        return st.id;
      }
      // rowCount 0: that report is no longer open — the fold state is stale; open a fresh report for this line below
      if (lastFlag.get(acc) === st) lastFlag.delete(acc);
    }
    const ctx = await context(acc, line.ref, null, Number.isInteger(line.chan) ? line.chan : null);
    if (gone.has(acc)) return null;   // erased while this report was being built (D0-15, in-flight INSERT)
    try {
      // atomic tombstone check too: a row committing after the erase must not keep the child's nickname + line (S-3)
      const r = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, chat_ref, context, at)
        SELECT 'filter', $1::uuid, $2::text, 0, $3::text, $4::bigint, $5::jsonb, $6::timestamptz
        WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = $1::uuid AND status = 'deleted')
        RETURNING id, at`, [acc, session.displayName || null, f.reasons.join(','), line.ref, JSON.stringify(ctx), new Date(t)]);
      if (!r) return null;
      m?.reports.inc(1, { source: 'filter' });
      bus?.emit('report:new', { report: { id: r.id, source: 'filter', targetId: acc, targetName: session.displayName, detail: f.reasons.join(',') } });
      lastFlag.set(acc, { at: t, id: r.id, probe: probe ? 1 : 0, cats: new Set(f.reasons), alerted: false });
      if (f.reasons.includes('hate')) alerts?.send('flag', `Chat có lời miệt thị / đe doạ bị chặn (báo cáo #${r.id}).`).catch(() => {});
      return r.id;
    } catch (e) { log?.warn('flag report failed', { err: e.message }); return null; }
  }

  // Did the target say something (delivered, not shadow) that this reporter could have seen? (SEC-2 / SO-5)
  // D1-7: yields the evidence LINE (callers need its text to spot a preset phrase) or null. A chatRef line must be
  // one the reporter took part in; the radius fallback only considers SAY lines — seat coordinates on a BENCH line
  // must never turn a bystander's report into evidence.
  async function evidenceLine(targetId, chatRef, reporterSession, t) {
    // Đợt 2: SAY evidence must come from the reporter's own channel — a guessed chatRef from another channel proves
    // nothing (§0.1 "Kênh": a line is public only within its channel's radius).
    const repChan = Number.isInteger(reporterSession?.channel) && reporterSession.channel >= 1 ? reporterSession.channel : null;
    const sameSayChan = (l) => l.channel !== CHANNEL.SAY || l.chan == null || repChan == null || l.chan === repChan;
    const fresh = (l) => l && l.accountId === targetId && t - l.at <= POLICY.EVIDENCE_MS && l.action !== 'block' && !l.shadow
      && sameSayChan(l) && insider(l, reporterSession?.accountId);
    if (chatRef) { const l = await lineByRef(chatRef); if (fresh(l)) return l; }
    const p = posOf(reporterSession);
    if (!p) return null;
    const R2 = POLICY.EVIDENCE_RADIUS_M ** 2;
    let partyFallback = null;
    for (let i = ring.length - 1; i >= 0; i--) {
      const l = ring[i];
      if (t - l.at > POLICY.EVIDENCE_MS) break;
      if (l.party) { if (!partyFallback && fresh(l)) partyFallback = l; continue; }
      if (l.home) { if (fresh(l)) return l; continue; }
      if (l.channel !== CHANNEL.SAY) continue;
      if (fresh(l) && Number.isFinite(l.x) && (l.x - p.x) ** 2 + (l.z - p.z) ** 2 <= R2) return l;
    }
    return partyFallback;
  }

  // ---- blocks -------------------------------------------------------------------------------------------------------
  // CHAT-BLOCK-FAIL-OPEN: an account whose block list is not in the cache yet (join preload still running, or the DB
  // query failed) used to answer null → the gateway treats that as "not blocked" → the blocked person's chat was
  // delivered, possibly for the whole session (player:join has no retry). Fail closed instead: while unknown, has()
  // answers true for everyone, so isBlocked() drops the line. The preload is kicked off (or retried) lazily.
  const UNKNOWN_BLOCKS = Object.freeze({
    size: 0,
    has: () => true,                       // every sender is treated as blocked until social_blocks has been read
    [Symbol.iterator]: function* () {},
  });
  const BLOCK_RETRY_MS = [1000, 2000, 5000];   // then every BLOCK_RETRY_MAX_MS, for as long as the account is cached
  const BLOCK_RETRY_MAX_MS = 30_000;
  const blockLoads = new Map();          // acc → { attempts, failed, nextAt, timer, inflight } — deleted once loaded

  function blockRetryDelay(attempts) {
    return attempts <= BLOCK_RETRY_MS.length ? BLOCK_RETRY_MS[attempts - 1] : BLOCK_RETRY_MAX_MS;
  }

  function scheduleBlockRetry(acc, st, delay) {
    if (st.timer || blockLoads.get(acc) !== st) return;
    st.timer = setTimeout(() => { st.timer = null; loadBlocks(acc); }, delay);
    st.timer.unref?.();                  // a pending retry must not keep the process alive
  }

  // Never rejects: a failed load leaves the account fail-closed, logs ONE warn for that failure and schedules the next
  // attempt (1 s → 2 s → 5 s → every 30 s), coalescing concurrent calls. blocks() also retries on demand.
  function loadBlocks(acc) {
    if (!db || !isUuid(acc)) return Promise.resolve(null);
    const st = blockLoads.get(acc) || { attempts: 0, failed: false, nextAt: 0, timer: null, inflight: null };
    blockLoads.set(acc, st);
    if (st.inflight) return st.inflight;
    st.attempts += 1;
    st.inflight = (async () => {
      try {
        const rows = (await db.query(`SELECT target_id AS id FROM social_blocks WHERE account_id = $1
          UNION SELECT account_id AS id FROM social_blocks WHERE target_id = $1 AND kind = 'block'`, [acc])).rows;
        if (blockLoads.get(acc) !== st) return null;      // forget() ran while the query was in flight
        const set = new Set(rows.map((r) => r.id));
        blockCache.set(acc, set);
        blockLoads.delete(acc);
        if (st.timer) { clearTimeout(st.timer); st.timer = null; }
        return set;
      } catch (e) {
        // a failed RE-load (setBlock) must not keep serving the stale list: closed until the retry succeeds
        if (blockLoads.get(acc) === st) blockCache.delete(acc);
        st.failed = true;
        const delay = blockRetryDelay(st.attempts);
        st.nextAt = now() + delay;
        log?.warn('loadBlocks failed — chat fails closed until the block list loads', { accountId: acc, attempt: st.attempts, err: e.message });
        scheduleBlockRetry(acc, st, delay);
        return null;
      } finally {
        st.inflight = null;
      }
    })();
    return st.inflight;
  }

  // ---- the service --------------------------------------------------------------------------------------------------
  const reject = (reason, code, retryAfterMs = 0, extra = {}) => {
    m?.rej.inc(1, { reason });
    return { ok: false, deliverText: '', shadow: false, reason, code, ref: 0, flagged: false, support: false, retryAfterMs, ...extra };
  };

  // A line that is rejected by a gate (muted / too long / rate / slow mode / duplicate) but carries self-harm words
  // still needs the support line and the owner's report — a distressed player must not be dropped just because they
  // are muted, typing fast or repeating themselves. Record it like the blocked path (action 'block', never delivered)
  // and fold it into the account's open self-harm report. An ordinary rejected line is unchanged: nothing is recorded
  // and the plain reject() is returned. No strike, no digit buffer, no duplicate-history push and no extra rate token
  // is spent here (CHAT-SELFHARM-REJECT-LOST).
  function rejectSupport(session, channel, analysis, gateReason, reason, code, retryAfterMs, t, ctx = null) {
    if (!analysis?.support) return reject(reason, code, retryAfterMs);
    const acc = session.accountId;
    // SELFHARM-REJECT-APPEND-DOS: a muted / rate-limited player can send self-harm lines faster than the chat rate and no
    // chat token is spent on a rejected line, so every line must NOT rewrite the report JSONB. Record/append at most one
    // such line per account per SELFHARM_REJECT_EVERY_MS; the reply still carries the support line on every line.
    const last = lastSupportReject.get(acc);
    if (last != null && t - last < POLICY.SELFHARM_REJECT_EVERY_MS) {
      return reject(reason, code, retryAfterMs, { ref: 0, flagged: true, support: true });
    }
    lastSupportReject.set(acc, t);
    const pos = ctx ? null : posOf(session);
    const reasons = analysis.reasons.filter((r) => r !== 'control');
    if (!reasons.includes(gateReason)) reasons.push(gateReason);
    const line = {
      ref: newRef(), at: t, accountId: session.accountId, netId: session.netId ?? null, name: session.displayName || null,
      channel, chan: chanOf(session), text: analysis.text, raw: null, action: 'block', reasons, flagged: true, shadow: false,
      x: channel === CHANNEL.PARTY ? null : ctx ? (ctx.x ?? null) : pos?.x, z: channel === CHANNEL.PARTY ? null : ctx ? (ctx.z ?? null) : pos?.z,
      toAccount: channel === CHANNEL.DM ? (ctx?.toAccount ?? null) : null,
      bench: channel === CHANNEL.BENCH ? (ctx?.bench ?? null) : null,
      home: ctx?.home ? {owner:ctx.home.owner,recipients:[session.accountId]} : null,
      party: channel === CHANNEL.PARTY ? {key:ctx?.teamKey,audience:[session.accountId]} : null,
    };
    record(line);
    flagReport(session, line, analysis).catch(() => {});
    return reject(reason, code, retryAfterMs, { ref: line.ref, flagged: true, support: true });
  }

  async function recheckReports(target, reportId, t = now()) {
    const check = async () => {
      // ≥ 3 distinct reporters with evidence (distinct accounts AND distinct public IPs) in 10 min → automatic mute
      const c = await db.one(`SELECT count(DISTINCT reporter_id)::int AS n,
          count(DISTINCT COALESCE(reporter_ip, reporter_id::text))::int AS nip,
          COALESCE(bool_or(reporter_trusted), false) AS trusted
        FROM reports WHERE target_id = $1 AND source = 'player' AND counts AND status <> 'dismissed' AND at > $2`,
      [target, new Date(t - POLICY.REPORT_WINDOW_MS)]);
      const n = Math.min(c.n, c.nip);
      if (n >= POLICY.REPORT_THRESHOLD && remaining(target, 'mute') === 0 && remaining(target, 'shadow') === 0) {
        // mark BEFORE the sanction: its bus event reaches the player synchronously and the owner queue must already
        // show these reports at the top by then
        await db.query(`UPDATE reports SET escalated = true WHERE target_id = $1 AND source = 'player' AND counts
          AND status <> 'dismissed' AND at > $2`, [target, new Date(t - POLICY.REPORT_WINDOW_MS)]);
        const why = `${n} người báo cáo trong 10 phút`;
        if (c.trusted) {
          await autoSanction(target, 'auto_report', why, reportId);
        } else {
          // no trusted reporter among them (the first-night case): temporary 10-minute lock only, never the ladder
          await sanction({ accountId: target, kind: 'mute', ms: POLICY.LADDER[0].ms, reason: why, source: 'auto_report', reportId: reportId, actor: 'system' });
          alerts?.send('automute', `Tự động khoá chat tạm thời 10 phút một người chơi (${why}) do báo cáo từ người báo cáo mới. Các báo cáo đã được đưa lên đầu hàng chờ quản trị — hãy xem ngay.`).catch(() => {});
        }
      }
    };
    const run = (escalating.get(target) || Promise.resolve()).then(check).catch((e) => {
      log?.warn('report escalation failed', { targetId: target, reportId: reportId, err: e.message });
    });
    escalating.set(target, run);
    await run;
    if (escalating.get(target) === run) escalating.delete(target);
  }

  const chat = {
    POLICY,

    // No moderation/report side effects; ordinary drops must not spend the gateway's support budget.
    maySelfHarm,

    // Rejection-only safety net for match gates which run before handle().
    // Recheck membership here; caller context can never authorize PARTY delivery.
    handleRejected(session, channel, text, code, retryAfterMs = 0) {
      const closed = () => reject('channel', code, retryAfterMs);
      if (!session?.accountId || gone.has(session.accountId) || session.state !== 'active' || !session.conn) return closed();
      if ((session.caps & (CAPS.SOCIAL1 | CAPS.M4)) !== (CAPS.SOCIAL1 | CAPS.M4)) return closed();
      let ctx = {};
      if (channel === CHANNEL.PARTY) {
        try {
          const svc = typeof match4v4 === 'function' ? match4v4() : match4v4;
          const pc = svc?.partyCheck?.(session, text);
          if (!pc) return closed();
          ctx = { teamKey: pc.teamKey };
        } catch { return closed(); }
      } else if (!session.inMatch4v4 || ![CHANNEL.SAY, CHANNEL.DM, CHANNEL.BENCH].includes(channel)) return closed();
      if (!maySelfHarm(text)) return closed();
      const safety = session.bChatSupport ||= new TokenBucket(1 / 5, 2);
      if (!safety.take(performance.now())) return closed();
      const t0 = performance.now();
      const f = analyzeChat([...normalize(text)].slice(0, CHAT.MAX_CHARS).join(''));
      m?.filterMs.observe(performance.now() - t0);
      return rejectSupport(session, channel, f, 'channel', 'channel', code, retryAfterMs, now(), ctx);
    },

    // Gateway calls this only after taking its separate safety-screening token. It can never deliver a line.
    handleRateLimited(session, channel, text, retryAfterMs = 0) {
      if (!session?.accountId || gone.has(session.accountId)) return reject('no_account', CHAT_CODE.BLOCKED);
      if (![CHANNEL.SAY, CHANNEL.BENCH, CHANNEL.DM].includes(channel)) return reject('channel', CHAT_CODE.CHANNEL);
      const t0 = performance.now();
      const f = analyzeChat([...normalize(text)].slice(0, CHAT.MAX_CHARS).join(''));
      m?.filterMs.observe(performance.now() - t0);
      // No social route has run: never invent a DM recipient, bench, or private position.
      return rejectSupport(session, channel, f, 'rate', 'rate', CHAT_CODE.RATE, retryAfterMs, now(),
        channel === CHANNEL.SAY ? null : {});
    },

    // ctx = { home: { owner, recipients }, toAccount, bench, x, z } for the Đợt 1 channels (DM: x/z null; BENCH: seat coordinates). Absent = SAY.
    async handle(session, channel, text, ctx = null) {
      const acc = session?.accountId;
      if (!acc) return reject('no_account', CHAT_CODE.BLOCKED);
      if (gone.has(acc)) return reject('no_account', CHAT_CODE.BLOCKED);   // erased (D0-15): nothing may be recorded
      // §2.8 / D1-6b: re-evaluate the ladder on EVERY line from the cached inputs + live play seconds (never a DB
      // query here). The gateway already does this before calling handle; this keeps the same contract for callers
      // that reach chat.handle directly. Sessions with no trust inputs (bare unit-test objects) keep their own state.
      try {
        const svc = typeof trust === 'function' ? trust() : trust;
        if (svc && session.trustInputs) svc.evaluate(session);
      } catch (e) { log?.warn('trust evaluate in chat.handle failed — keeping the previous mode', { err: e.message }); }
      // D1-7: SAY is the Đợt 0 channel; BENCH/DM exist only on a connection that completed the CAPS handshake
      // (§0.5). Every other number is rejected exactly like before (CHAT_CODE.CHANNEL, no rate token, no log row).
      if (channel !== CHANNEL.SAY && channel !== CHANNEL.BENCH && channel !== CHANNEL.DM && channel !== CHANNEL.PARTY) return reject('channel', CHAT_CODE.CHANNEL);
      if (channel !== CHANNEL.SAY && ((Number(session.caps) || 0) & CAPS.SOCIAL1) === 0) return reject('channel', CHAT_CODE.CHANNEL);
      let pc = null;
      if (channel === CHANNEL.PARTY) {
        if (ctx?.matchPhrase !== true || ((Number(session.caps) || 0) & CAPS.M4) === 0) return reject('channel', CHAT_CODE.CHANNEL);
        try {
          const svc = typeof match4v4 === 'function' ? match4v4() : match4v4;
          if (typeof svc?.partyCheck !== 'function') return reject('channel', CHAT_CODE.CHANNEL);
          pc = svc.partyCheck(session, text);
        } catch (e) {
          log?.warn('PARTY membership check failed — staying closed', { err: e.message });
          return reject('channel', CHAT_CODE.CHANNEL);
        }
        if (!pc || pc.teamKey !== ctx.teamKey) return reject('channel', CHAT_CODE.CHANNEL);
      }
      const t = now();
      // A stale street UI/WS packet from an interior cannot create undelivered street evidence.
      if (channel === CHANNEL.SAY && !ctx?.home && (session.entity?.homeUntil || 0) > t) return reject('channel', CHAT_CODE.CHANNEL);
      const banLeft = remaining(acc, 'ban', t);
      if (banLeft > 0) return reject('banned', CHAT_CODE.MUTED, Math.min(banLeft, 0x7fffffff));
      // analyse BEFORE the mute gate: a self-harm line from a muted player still gets the support line and the report
      const t0 = performance.now();
      const f = analyzeChat(text);
      m?.filterMs.observe(performance.now() - t0);
      // analyzeChat exits early for too_long, so the self-harm check runs on the first MAX_CHARS code points. The
      // result is used by the gate that rejects the line (mute can come first) and by the too_long return itself.
      const cut = f.reasons[0] === 'too_long'
        ? analyzeChat([...normalize(text)].slice(0, CHAT.MAX_CHARS).join(''))
        : null;
      if (session.inMatch4v4 && channel !== CHANNEL.PARTY) return rejectSupport(session, channel, cut?.support ? cut : f, 'channel', 'channel', CHAT_CODE.CHANNEL, 0, t, ctx);
      const muteLeft = remaining(acc, 'mute', t);
      if (muteLeft > 0) return rejectSupport(session, channel, cut?.support ? cut : f, 'muted', 'muted', CHAT_CODE.MUTED, Math.min(muteLeft, 0x7fffffff), t, ctx);
      if (f.reasons[0] === 'empty') return reject('empty', CHAT_CODE.EMPTY);
      if (cut) return rejectSupport(session, channel, cut, 'too_long', 'too_long', CHAT_CODE.TOO_LONG, 0, t, ctx);
      // Đợt 0 D0-5 → Đợt 1 D1-6b — the free-text gate (§0.1, §2.2): a session whose trust object is present may send
      // free text ONLY when trustFor() granted caps.freeSay (level 2 + the owner's switch + age 16+). The gateway
      // re-evaluates the ladder on every line, so a mute or a lowered band applies here at once. A bare session object
      // WITHOUT `trust` (old unit tests) keeps the Đợt 0 `chatMode === 'preset'` behaviour. A refused line still gets
      // the support line + the self-harm report through rejectSupport, and a valid phrase then passes every old gate.
      // D1-7: the free-text grant is per channel — SAY freeSay, BENCH freeBench, DM freeDm (§0.1 "Mỗi mức mở gì").
      // The DM pair matrix (canFreeDm) is decided by the route before this point.
      let presetOnly;
      if (session.trust) {
        const c = session.trust.caps || {};
        const free = channel === CHANNEL.BENCH ? c.freeBench === true : channel === CHANNEL.DM ? c.freeDm === true : c.freeSay === true;
        presetOnly = !free;
      } else presetOnly = session.chatMode === 'preset';
      if (channel === CHANNEL.PARTY ? !pc.phrase : presetOnly && presetId(text) === 0) {
        return rejectSupport(session, channel, f, 'preset_only', 'preset_only', CHAT_CODE.PRESET_ONLY, 0, t, ctx);
      }
      // rate: 1 / 2 s burst 3; slow mode 1 / 5 s for accounts with < 10 min of play
      const slow = (Number(session.playSeconds) || 0) < CHAT.SLOW_MODE_PLAY_S;
      const bk = acc + (slow ? '|s' : '');
      let b = buckets.get(bk);
      if (!b) buckets.set(bk, (b = slow ? new Bucket(CHAT.SLOW_RATE_PER_S, 1, t) : new Bucket(CHAT.RATE_PER_S, CHAT.BURST, t)));
      const wait = b.take(t);
      if (wait) return rejectSupport(session, channel, f, slow ? 'slow_mode' : 'rate', slow ? 'slow_mode' : 'rate', slow ? CHAT_CODE.SLOW_MODE : CHAT_CODE.RATE, wait, t, ctx);
      // duplicate / near-duplicate within 30 s (Levenshtein ≤ 2 on the normalised text; short lines: exact)
      const key = dupKey(f.text);
      const hist = (recentKeys.get(acc) || []).filter((h) => t - h.at < CHAT.DUP_WINDOW_S * 1000);
      for (const h of hist) {
        const short = Math.max(h.key.length, key.length) < 6;
        if (h.key === key || (!short && levenshtein(h.key, key, CHAT.DUP_LEVENSHTEIN) <= CHAT.DUP_LEVENSHTEIN)) {
          recentKeys.set(acc, hist);
          return rejectSupport(session, channel, f, 'duplicate', 'duplicate', CHAT_CODE.DUPLICATE, 0, t, ctx);
        }
      }
      hist.push({ key, at: t });
      if (hist.length > 6) hist.shift();
      recentKeys.set(acc, hist);

      // a phone number split over several lines ("09123" … "45678"): digits of the last ≤ 4 digit-heavy lines within
      // 60 s are checked together (fixer round 1, SO-2)
      if (f.digits && f.action !== 'block') {
        const arr = (digitBuf.get(acc) || []).filter((x) => t - x.at < 60_000).slice(-3);
        arr.push({ d: f.digits, at: t });
        if (arr.length >= 2 && isPhoneDigits(arr.map((x) => x.d).join(''))) {
          digitBuf.delete(acc);
          f.action = 'block'; f.flag = true;
          for (const r of ['phone', 'split', 'flag']) if (!f.reasons.includes(r)) f.reasons.push(r);
        } else digitBuf.set(acc, arr);
      }
      // D1-7 storage (§0.1 rule 11): a DM row records to_account and x = z = NULL; a BENCH row records the SEAT
      // coordinates, never the speaker's; SAY keeps the speaker's position.
      const pos = ctx ? null : posOf(session);
      const shadow = remaining(acc, 'shadow', t) > 0;
      const line = {
        ref: newRef(), at: t, accountId: acc, netId: session.netId ?? null, name: session.displayName || null, channel, chan: chanOf(session),
        text: f.text, raw: f.action === 'mask' ? normalize(text) : null, action: f.action, reasons: f.reasons.filter((r) => r !== 'control'),
        flagged: f.flag, shadow, x: channel === CHANNEL.PARTY ? null : ctx ? (ctx.x ?? null) : pos?.x, z: channel === CHANNEL.PARTY ? null : ctx ? (ctx.z ?? null) : pos?.z,
        toAccount: channel === CHANNEL.DM ? (ctx?.toAccount ?? null) : null,
        bench: channel === CHANNEL.BENCH ? (ctx?.bench ?? null) : null,
        home: ctx?.home ? {owner:ctx.home.owner,recipients:shadow ? [acc] : [...ctx.home.recipients]} : null,
        party: channel === CHANNEL.PARTY ? {key:pc.teamKey,audience:shadow ? [acc]
          : [...new Set([acc, ...(ctx.audience || []).filter(id => pc.teamIds.includes(id))])].slice(0, 4)} : null,
      };
      record(line);
      m?.msgs.inc(1, { action: f.action });
      if (f.action === 'block') {
        // a distressed player who swears ('đm tao muốn chết') still gets the support line and no strike (SO-3)
        const heavy = f.reasons.some((r) => r === 'hate' || r === 'sexual' || r === 'scam');
        const total = f.support ? 0 : addStrike(acc, heavy ? 2 : 1, t);
        if (f.flag) flagReport(session, line, f).catch(() => {});
        if (total >= POLICY.STRIKE_LIMIT && remaining(acc, 'mute', t) === 0) {
          strikes.delete(acc);
          autoSanction(acc, 'auto_filter', 'nhiều tin nhắn bị chặn liên tiếp').catch((e) => log?.warn('auto sanction failed', { err: e.message }));
        }
        // personal details only → CHAT_CODE.PERSONAL_INFO (10); any coarser category → CHAT_CODE.BLOCKED (5)
        const br = f.reasons.filter((r) => BLOCKING_REASONS.has(r));
        const code = br.length && br.every((r) => PERSONAL_REASONS.has(r)) ? CHAT_CODE.PERSONAL_INFO : CHAT_CODE.BLOCKED;
        return reject('blocked', code, 0, { ref: line.ref, flagged: f.flag, support: !!f.support, reasons: f.reasons });
      }
      if (f.flag) flagReport(session, line, f).catch(() => {});
      return { ok: true, deliverText: f.text, shadow, reason: null, code: CHAT_CODE.OK, ref: line.ref, flagged: f.flag, support: f.support, retryAfterMs: 0 };
    },

    async countVoiceReport(reportId) {
      const row = await db.one(`UPDATE reports r SET evidence=true,counts=true WHERE id=$1 AND source='player'
        AND EXISTS (SELECT 1 FROM demo_voice_evidence e WHERE e.report_id=r.id) RETURNING target_id`,[reportId]);
      if(row) await recheckReports(row.target_id,reportId);
    },

    async report(reporterSession, targetAccountId, reason, chatRef = 0) {
      const rep = reporterSession?.accountId;
      if (!rep) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
      if (gone.has(rep)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };   // erased account (D0-15)
      // A known target is validated BEFORE the rate token (Đợt 0 behaviour: a junk id or a self-report costs nothing).
      let target = targetAccountId;
      if (target != null) {
        if (!isUuid(target)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
        if (target === rep) return { ok: false, code: REPORT_CODE.SELF };
      }
      const t = now();
      const last = lastReport.get(rep);
      if (last && t - last < POLICY.REPORT_RATE_MS) return { ok: false, code: REPORT_CODE.RATE };
      lastReport.set(rep, t);
      // §2.8 / D1-7: a DM/bench report arrives with targetNetId 0 — resolve the target from the reported line, and
      // ONLY when the reporter took part in it. A bystander learns nothing about somebody else's private line.
      if (target == null) {
        const line = chatRef ? await lineByRef(chatRef >>> 0) : null;
        if (!line || line.accountId == null || !insider(line, rep)
          || (!line.home && !line.party && line.channel !== CHANNEL.DM && line.channel !== CHANNEL.BENCH)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
        target = line.accountId;
        if (target === rep) return { ok: false, code: REPORT_CODE.SELF };
        if (!isUuid(target)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
      }
      const rsn = Object.values(REPORT_REASON).includes(reason) ? reason : REPORT_REASON.OTHER;
      if (!db) return { ok: true, code: REPORT_CODE.OK };
      const dup = await db.one(`SELECT id FROM reports WHERE reporter_id = $1 AND target_id = $2 AND at > $3 LIMIT 1`,
        [rep, target, new Date(t - POLICY.REPORT_DUP_MS)]);
      if (dup) return { ok: false, code: REPORT_CODE.DUPLICATE };
      // §0.1 / §2.8: REPORT_PLAYER_PER_H reports per reporter per hour — one account cannot flood the moderation
      // queue (nothing is stored when the cap is hit).
      const cap = Number(config?.social?.reportPlayerPerH) > 0 ? Number(config.social.reportPlayerPerH) : 10;
      const hourly = await db.one(`SELECT count(*)::int AS n FROM reports
        WHERE reporter_id = $1 AND source = 'player' AND at > $2`, [rep, new Date(t - HOUR)]);
      if ((Number(hourly?.n) || 0) >= cap) return { ok: false, code: REPORT_CODE.RATE };
      const ctx = await context(target, chatRef >>> 0, rep, Number.isInteger(reporterSession.channel) ? reporterSession.channel : null);
      // Emote trail (D1-8, only when the trail service exists): context material for the owner, NEVER evidence.
      if (!(chatRef >>> 0)) {
        try {
          const em = typeof emote === 'function' ? emote() : emote;
          if (em && typeof em.recentFor === 'function') {
            const trail = em.recentFor(target, rep, t - 10 * MIN);
            if (Array.isArray(trail)) ctx.push({ who: 'emotes', emotes: trail.slice(0, 40) });
          }
        } catch (e) { log?.warn('emote trail failed', { err: e.message }); }
      }
      let targetName = ctx.find((l) => l.who === 'target')?.name || null;
      if (!targetName) targetName = (await db.one('SELECT display_name FROM characters WHERE account_id = $1', [target]))?.display_name || null;
      // D1-7: the evidence check yields the LINE: a preset phrase can be evidence but never counts toward the
      // automatic ladder (§2.8 "Câu soạn sẵn không khoá được ai").
      const evidenceOf = await evidenceLine(target, chatRef >>> 0, reporterSession, t);
      const evidence = !!evidenceOf;
      const counts = evidence && presetId(evidenceOf.text) === 0 && evidenceOf.channel !== CHANNEL.PARTY;
      const ra = await db.one('SELECT created_at, play_seconds, trust_l1_at FROM accounts WHERE id = $1', [rep]);
      let trusted;
      if (reporterSession.trust) {
        // §2.8 (Đợt 1): a trusted reporter is level ≥ 1 AND has HELD level 1 for a week (trust_l1_at ≤ now − 7 days).
        // Level ≥ 1 already implies 24 h of account age and 60 min of real play, and it applies to children too.
        const l1At = ra?.trust_l1_at ? new Date(ra.trust_l1_at).getTime() : NaN;
        trusted = !!ra && Number(reporterSession.trust.level) >= 1 && Number.isFinite(l1At) && t - l1At >= 7 * DAY;
      } else {
        const play = Math.max(Number(ra?.play_seconds) || 0, Number(reporterSession.playSeconds) || 0);
        trusted = !!ra && t - new Date(ra.created_at).getTime() >= POLICY.REPORTER_MIN_AGE_MS && play >= POLICY.REPORTER_MIN_PLAY_S;
      }
      const ip = reporterSession.ip && !isExemptIp(reporterSession.ip) ? ipKey(reporterSession.ip) : null;
      // D0-15 (in-flight report): the INSERT itself refuses a reporter whose account was tombstoned while this report
      // was being built — checking `gone` alone races with an erase that commits between the check and the INSERT.
      if (gone.has(rep)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
      let row;
      try {
        row = await db.one(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, target_name, reason, chat_ref, context, at, evidence, counts, reporter_ip, reporter_trusted)
          SELECT 'player', $1::uuid, $2::text, $3::uuid, $4::text, $5::smallint, $6::bigint, $7::jsonb, $8::timestamptz,
                 $9::boolean, $10::boolean, $11::text, $12::boolean
          WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = $1::uuid AND status = 'deleted')
          RETURNING id, at`,
        [rep, reporterSession.displayName || null, target, targetName, rsn, chatRef ? chatRef >>> 0 : null, JSON.stringify(ctx), new Date(t),
          evidence, counts, ip, trusted]);
      } catch (e) {
        if (/foreign key|violates/i.test(e.message)) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };
        throw e;
      }
      if (!row) return { ok: false, code: REPORT_CODE.UNKNOWN_TARGET };   // reporter erased meanwhile → no row

      m?.reports.inc(1, { source: 'player' });
      bus?.emit('report:new', { report: { id: row.id, source: 'player', reporterId: rep, targetId: target, targetName, reason: rsn } });
      alerts?.send('report', `Báo cáo mới #${row.id}: ${reporterSession.displayName || 'người chơi'} báo cáo ${targetName || 'một người chơi'} (${REASON_VI[rsn]}).`).catch(() => {});
      // Đợt 0 D0-6 (§0.1) — escalation. Evidence alone counts now (reporter_trusted records who was trusted); trust
      // decides HOW FAR we go: ≥ 1 trusted counted reporter → the old ladder (never shadow); none trusted → ALWAYS the
      // first rung (10 min) and every counted report of this target is marked `escalated` so it sorts to the top of the
      // owner's queue. The threshold checks of one target are SERIALIZED (a per-target promise chain): remaining() only
      // changes once sanction() has inserted its row, so two concurrent checks could both sanction (and push the target up
      // the ladder later); simply SKIPPING a check while another is in flight would instead lose the deciding report when
      // the in-flight check counted before that report's row existed. The report row is already queued: an escalation
      // failure must not turn the player's report into an error.
      await recheckReports(target, row.id, t);
      return { ok: true, code: REPORT_CODE.OK, reportId: row.id };
    },

    isMuted: (accountId) => remaining(accountId, 'mute') > 0,
    isBanned: (accountId) => remaining(accountId, 'ban') > 0,
    sanctionOf(accountId) {
      const t = now();
      const out = {};
      for (const k of ['mute', 'shadow', 'ban']) { const left = remaining(accountId, k, t); out[k] = left > 0 ? (Number.isFinite(left) ? t + left : null) : 0; }
      return out;
    },
    nicknameCheck: (name) => checkNickname(name),
    blocks(accountId) {
      // no persistent blocks at all (no DB) or not an account id → nothing to enforce
      if (!db || !isUuid(accountId)) return null;
      const set = blockCache.get(accountId);
      if (set) return set;
      const st = blockLoads.get(accountId);
      // first ask (preload not started yet) or retry after a failure once the backoff has elapsed
      if (!st) loadBlocks(accountId);
      else if (st.failed && !st.inflight && now() >= st.nextAt) loadBlocks(accountId);
      return UNKNOWN_BLOCKS;
    },
    async loadAccount(accountId) {
      if (!db || !isUuid(accountId)) return null;
      await loadBlocks(accountId);
      return chat.blocks(accountId);
    },
    forget(accountId) {
      blockCache.delete(accountId);
      const st = blockLoads.get(accountId);
      if (st?.timer) clearTimeout(st.timer);
      blockLoads.delete(accountId);
    },
    // Đợt 0 D0-15S — the owner erases an account: drop every RAM trace of it. Its lines leave `ring` IN PLACE (admin
    // feed, report context), `byRef` and the not-yet-written `pending` queue, so a line said just before the erase can
    // never land in chat_log afterwards; the per-account state (rate bucket, duplicate history, strikes, cached
    // sanctions, block list, digit buffer, filter/self-harm fold state) goes with it. Other accounts' lines and
    // `escalating` (keyed by the TARGET of a report, not the reporter) are untouched. Returns the ring lines removed.
    eraseAccount(accountId) {
      if (!accountId) return 0;
      gone.add(accountId);
      let removed = 0;
      for (let i = ring.length - 1; i >= 0; i--) {
        const l = ring[i];
        if (l.party) l.party.audience = l.party.audience.filter(id => id !== accountId);
        if (l.accountId !== accountId) continue;
        if (l.ref != null && byRef.get(l.ref) === l) byRef.delete(l.ref);
        ring.splice(i, 1);
        removed++;
      }
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].accountId === accountId) pending.splice(i, 1);
      for (const map of [buckets, recentKeys, strikes, sanc, blockCache, digitBuf, lastFlag, shFlag, lastSupportReject]) map.delete(accountId);
      chat.forget(accountId);
      return removed;
    },
    async setBlock(accountId, targetId, on = true, kind = 'block') {
      if (!isUuid(accountId) || !isUuid(targetId) || accountId === targetId || !['mute', 'block'].includes(kind)) return { ok: false };
      if (!db) return { ok: false };
      try {
        if (on) await db.query(`INSERT INTO social_blocks (account_id, target_id, kind) VALUES ($1,$2,$3)
          ON CONFLICT (account_id, target_id) DO UPDATE SET kind = EXCLUDED.kind, created_at = now()`, [accountId, targetId, kind]);
        else await db.query('DELETE FROM social_blocks WHERE account_id = $1 AND target_id = $2', [accountId, targetId]);
      } catch (e) { log?.warn('setBlock failed', { err: e.message }); return { ok: false }; }
      for (const a of [accountId, targetId]) {
        // a read still in flight may predate this write: drop it (its result is discarded) and read again
        const st = blockLoads.get(a);
        if (st) { if (st.timer) clearTimeout(st.timer); blockLoads.delete(a); }
        if (st || blockCache.has(a)) await loadBlocks(a);
      }
      // D1-7: one bus event covers both the gateway BLOCK_PLAYER path and the moderation API path (D1-9 drops the
      // friendship when it lands).
      bus?.emit('block:set', { accountId, targetId, kind, on: on === true });
      return { ok: true };
    },
    async listBlocks(accountId) {
      if (!db || !isUuid(accountId)) return [];
      return (await db.query(`SELECT b.target_id AS "accountId", b.kind, b.created_at AS "at", c.display_name AS name FROM social_blocks b
        LEFT JOIN characters c ON c.account_id = b.target_id WHERE b.account_id = $1 ORDER BY b.created_at DESC LIMIT 500`, [accountId])).rows;
    },
    sanction,
    revokeSanction,
    autoSanction,
    context,
    // live feed: lines after `since` (seq), newest last. §2.8: private (3), bench (4) and DM self-copy (5) lines never
    // appear in the admin feed — only their reports/context carry them.
    recent({ since = 0, limit = 200 } = {}) {
      const out = [];
      for (let i = ring.length - 1; i >= 0 && out.length < limit; i--) {
        const l = ring[i];
        if (l.seq <= since) break;
        if (l.home || l.party || l.channel === CHANNEL.PARTY || l.channel === CHANNEL.DM || l.channel === CHANNEL.BENCH || l.channel === CHANNEL.DM_SELF) continue;
        out.push(l);
      }
      return out.reverse();
    },
    get seq() { return seq; },
    systemLine(text, actor = 'owner') {
      return record({ ref: newRef(), at: now(), accountId: null, netId: null, name: actor === 'owner' ? 'Quản trị' : 'Hệ thống', channel: CHANNEL.SYSTEM,
        text: normalize(text).slice(0, 280), raw: null, action: 'system', reasons: [], flagged: false, shadow: false });
    },
    async reloadLists(actor = 'owner', action = 'reload') {
      const prev = getLists();
      const merged = {}, files = {}, missing = [];
      // later dirs are fallbacks: the first dir that has a list wins (data dir override → built-in lists)
      for (const k of LIST_FILES) {
        for (const d of dirs) {
          const r = readFilterDir(d);
          if (r.lists[k] !== undefined) { merged[k] = r.lists[k]; files[k] = { ...r.files[k], dir: path.basename(path.dirname(d)) + '/' + path.basename(d) }; break; }
        }
        if (merged[k] === undefined) missing.push(k);
      }
      if (config?.db?.schema === 'game') {
        const persisted = await db.query("SELECT key,body FROM server_documents WHERE key LIKE 'filter:%'");
        for (const row of persisted.rows) {
          const name = row.key.slice(7);
          if (LIST_FILES.includes(name)) { merged[name] = row.body; files[name] = { source: 'database', bytes: Buffer.byteLength(row.body) }; }
        }
      }
      const changes = {};
      for (const k of Object.keys(merged)) {
        const a = new Set(String(prev[k] ?? '').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')));
        const b = new Set(merged[k].split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')));
        const added = [...b].filter((x) => !a.has(x)), removed = [...a].filter((x) => !b.has(x));
        if (added.length || removed.length) changes[k] = { added: added.slice(0, 50), removed: removed.slice(0, 50), nAdded: added.length, nRemoved: removed.length };
      }
      let version, ok = true, error = null;
      try { version = setLists(merged); } catch (e) { ok = false; error = e.message; setLists(prev); version = listsVersion(); }
      if (db) {
        try {
          await db.query(`INSERT INTO filter_audit (actor, action, version, files, changes, ok, error) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [actor, action, version, JSON.stringify(files), JSON.stringify(changes), ok, error]);
        } catch (e) { log?.warn('filter_audit insert failed', { err: e.message }); }
      }
      log?.info('filter lists loaded', { version, missing, changed: Object.keys(changes) });
      return { ok, version, files, changes, missing, error };
    },
    // owner edits one list from the admin page: validated, written to the FIRST filter dir (data dir), then reloaded
    async saveList(name, text, actor = 'owner') {
      if (!LIST_FILES.includes(name)) throw new Error('unknown list');
      const body = String(text ?? '').replace(/\r\n/g, '\n');
      if (Buffer.byteLength(body) > 256 * 1024) throw new Error('list too big');
      const prev = getLists();
      try { setLists({ [name]: body }); } finally { setLists(prev); }   // compiles? (throws on a broken list)
      if (config?.db?.schema === 'game') {
        await db.query(`INSERT INTO server_documents(key,body) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET body=EXCLUDED.body, updated_at=now()`, ['filter:'+name,body]);
        return chat.reloadLists(actor, 'reload');
      }
      const dir = dirs[0];
      fs.mkdirSync(dir, { recursive: true });
      const tmp = path.join(dir, `.${name}.txt.tmp`);
      fs.writeFileSync(tmp, body.endsWith('\n') ? body : body + '\n');
      fs.renameSync(tmp, path.join(dir, name + '.txt'));
      return chat.reloadLists(actor, 'reload');
    },
    listsVersion,
    getLists,
    // retention (Đợt 0 D0-6 / §0.1, SEC-6): chat_log keeps `days` (default 14); the chat copy inside a report follows
    // its own clock — a resolved report loses it after max(days, RESOLVED_CONTEXT_DAYS), EVERY report (open ones too)
    // after CONTEXT_MAX_DAYS; dismissed reports are deleted after DISMISSED_KEEP_DAYS and actioned ones (only metadata
    // is left by then) after ACTIONED_KEEP_DAYS; an open report nobody resolved goes after OPEN_KEEP_DAYS and every
    // reporter_ip is cleared after RESOLVED_CONTEXT_DAYS (it is only used in the 10-minute escalation window).
    // Sanctions are kept: they carry no chat text and the ladder needs them.
    async purge(days = retentionDays) {
      if (!db) return 0;
      // 1) raw chat lines older than `days` (reports that arrive later use their own snapshot)
      const r = await db.query('DELETE FROM chat_log WHERE at < now() - make_interval(days => $1)', [days]);
      if (r.rowCount) log?.info('chat_log purged', { rows: r.rowCount, days });
      // 2) resolved reports: the chat copy is cleared after max(days, RESOLVED_CONTEXT_DAYS)
      const c = await db.query(`UPDATE reports SET context = '[]'::jsonb, purged_at = now() WHERE status <> 'open' AND purged_at IS NULL
        AND at < now() - make_interval(days => $1)`, [Math.max(days, POLICY.RESOLVED_CONTEXT_DAYS)]);
      // 3) EVERY report — still open ones included — loses its chat copy after CONTEXT_MAX_DAYS
      const o = await db.query(`UPDATE reports SET context = '[]'::jsonb, purged_at = now() WHERE purged_at IS NULL
        AND at < now() - make_interval(days => $1)`, [POLICY.CONTEXT_MAX_DAYS]);
      // 4) dismissed reports
      const d = await db.query(`DELETE FROM reports WHERE status = 'dismissed' AND at < now() - make_interval(days => $1)`, [Math.max(days, POLICY.DISMISSED_KEEP_DAYS)]);
      // 5) actioned reports (sanctions.report_id is ON DELETE SET NULL, so the sanction history survives)
      const a = await db.query(`DELETE FROM reports WHERE status = 'actioned' AND at < now() - make_interval(days => $1)`, [Math.max(days, POLICY.ACTIONED_KEEP_DAYS)]);
      // 6) reporter_ip is only needed inside the 10-minute distinct-reporter window: clear it after 30 days, open too
      //    (fixed constant, never the caller's `days`)
      const i = await db.query(`UPDATE reports SET reporter_ip = NULL WHERE reporter_ip IS NOT NULL
        AND at < now() - make_interval(days => $1)`, [POLICY.RESOLVED_CONTEXT_DAYS]);
      // 7) an OPEN report nobody resolved in a year is deleted like an actioned one (only metadata is left by then)
      const k = await db.query(`DELETE FROM reports WHERE status = 'open' AND at < now() - make_interval(days => $1)`, [POLICY.OPEN_KEEP_DAYS]);
      if (c.rowCount || o.rowCount || d.rowCount || a.rowCount || i.rowCount || k.rowCount) {
        log?.info('reports purged', { contextCleared: (c.rowCount || 0) + (o.rowCount || 0), deleted: (d.rowCount || 0) + (a.rowCount || 0) + (k.rowCount || 0),
          openDeleted: k.rowCount || 0, reporterIpsCleared: i.rowCount || 0, days });
      }
      return r.rowCount || 0;
    },
    flush,
    async init() {
      if (db) {
        const r = config?.demoReportOnly
          ? await db.one(`SELECT max(ref) AS ref FROM (
              SELECT ref FROM chat_log UNION ALL SELECT chat_ref AS ref FROM reports WHERE chat_ref IS NOT NULL
              UNION ALL SELECT (e->>'ref')::bigint AS ref FROM reports CROSS JOIN jsonb_array_elements(context) e
              WHERE e->>'ref' ~ '^[0-9]{1,10}$') refs`)
          : await db.one('SELECT ref FROM chat_log ORDER BY id DESC LIMIT 1');
        nextRef = r ? ((Number(r.ref) + 1) >>> 0) || 1 : 1;
        if(config?.demoReportOnly) await db.query(`DELETE FROM chat_log c WHERE NOT EXISTS (
          SELECT 1 FROM reports r WHERE r.chat_ref=c.ref OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(r.context) e WHERE e->>'ref'=c.ref::text))`);
        await loadSanctions();
      }
      return chat.reloadLists('system', 'load');
    },
    loadSanctions,
    sweep() {
      const t = now();
      for (const [k, b] of buckets) if (t - b.seen > 10 * MIN) buckets.delete(k);
      for (const [k, h] of recentKeys) if (!h.length || t - h[h.length - 1].at > CHAT.DUP_WINDOW_S * 1000) recentKeys.delete(k);
      for (const [k, s] of strikes) if (!s.length || t - s[s.length - 1].at > POLICY.STRIKE_WINDOW_MS) strikes.delete(k);
      for (const [k, d] of digitBuf) if (!d.length || t - d[d.length - 1].at > 60_000) digitBuf.delete(k);
      for (const [k, v] of lastReport) if (t - v > POLICY.REPORT_DUP_MS) lastReport.delete(k);
      for (const [k, v] of lastFlag) if (t - v.at > POLICY.FLAG_COOLDOWN_MS) lastFlag.delete(k);
      for (const [k, v] of shFlag) if (t - v.at > POLICY.SELFHARM_COOLDOWN_MS) shFlag.delete(k);
      for (const [k, v] of lastSupportReject) if (t - v >= POLICY.SELFHARM_REJECT_EVERY_MS) lastSupportReject.delete(k);
      for (const [k, e] of sanc) if (e.mute <= t && e.shadow <= t && e.ban <= t) sanc.delete(k);
    },
    stats() {
      let active = 0;
      const t = now();
      for (const e of sanc.values()) if (e.mute > t || e.shadow > t || e.ban > t) active++;
      return { ring: ring.length, pending: pending.length, buckets: buckets.size, activeSanctions: active, blocksCached: blockCache.size, listsVersion: listsVersion(), seq };
    },
  };
  return chat;
}

export function fmtDur(ms) {
  if (ms == null || !Number.isFinite(ms)) return 'vĩnh viễn';
  if (ms >= DAY) return `${Math.round(ms / DAY)} ngày`;
  if (ms >= HOUR) return `${Math.round(ms / HOUR)} giờ`;
  return `${Math.max(1, Math.round(ms / MIN))} phút`;
}

export async function register(app) {
  const log = app.log.child({ mod: 'chat' });
  // the published retention is 14 days (privacy.html): a larger CHAT_LOG_DAYS is clamped, never honoured
  const asked = Number(extraEnv(app, 'CHAT_LOG_DAYS'));
  const days = chatLogDays(asked);
  if (Number.isFinite(asked) && asked > POLICY.RETENTION_DAYS) {
    log.warn('CHAT_LOG_DAYS above the published 14 days — clamped', { asked, days });
  }
  log.info('chat retention', { days });
  // owner overrides (written by the admin page) live in <dataDir>/filter; the committed lists are the fallback
  const dataFilter = path.join(app.config.dataDir, 'filter');
  const dirs = app.config.db.schema === 'game' ? [DEFAULT_FILTER_DIR] : path.resolve(dataFilter) === path.resolve(DEFAULT_FILTER_DIR) ? [DEFAULT_FILTER_DIR] : [dataFilter, DEFAULT_FILTER_DIR];
  const chat = createChat({
    db: app.db, log, alerts: app.has('alerts') ? app.get('alerts') : null,
    config: app.config, metrics: app.metrics, bus: app.bus, filterDirs: dirs, retentionDays: days,
    // resolved lazily: the chat module registers before social/trust in main.js FEATURES
    trust: () => (app.has('trust') ? app.get('trust') : null),
    benches: () => (app.has('benches') ? app.get('benches') : null),   // D1-10; absent → nobody is a bench insider
    emote: () => (app.has('emote') ? app.get('emote') : null),         // D1-8; absent → no emote trail
    match4v4: () => (app.has('match4v4') ? app.get('match4v4') : null),
  });
  await chat.init();
  app.provide('chat', chat);
  app.bus.on('player:join', ({ session } = {}) => { if (session?.accountId) chat.loadAccount(session.accountId).catch((e) => log.warn('loadAccount failed', { err: e.message })); });
  app.bus.on('player:leave', ({ session } = {}) => { if (session?.accountId) chat.forget(session.accountId); });
  app.timers.every(POLICY.FLUSH_MS, 'chat_flush', () => chat.flush());
  app.timers.every(60_000, 'chat_sweep', () => chat.sweep());
  app.timers.every(6 * HOUR, 'chat_purge', () => chat.purge());
  app.timers.after(10_000, () => { chat.purge().catch((e) => log.warn('purge failed', { err: e.message })); });
  app.onStop(() => chat.flush());
}
