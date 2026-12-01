import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { withN1Gender } from '../../../js/shared/n1.js';
// game/persist.js — OWNER: S2. Character persistence (pos, appearance 8 B, display name) and playtime_daily.
// Dirty characters are flushed every 2 s in ONE statement (jsonb_to_recordset), on disconnect and on shutdown.
// Play time: seconds accumulate per session while it is active; each flush adds them to accounts.play_seconds and
// playtime_daily (day = Vietnam local date, UTC+7).
//
// D1-8 (role play): characters.rp_outfit / rp_prop are read with the row and folded into the appearance bytes the
// gateway copies into the entity BEFORE admit() — b4 = outfit, b7 = prop, so the very first ENTER everybody sees is
// right and an old random byte can never look like a costume. saveRoleplay() is the single write used by the emote
// service (coalesced to ≤ 1 write / 5 s per account, plus one on session end).
import { withRoleplay, outfitById, propById } from '../../../js/shared/roleplay.js';

export const VN_OFFSET_MS = 7 * 3600 * 1000;
export const vnDay = (t = Date.now()) => new Date(t + VN_OFFSET_MS).toISOString().slice(0, 10);

export const PERSIST_SPOOL_FILE = 'persist-rows.jsonl';

export function persistSpoolPath(configOrDir) {
  const dir = typeof configOrDir === 'string' ? configOrDir : configOrDir?.dataDir;
  return path.join(dir || path.resolve(import.meta.dirname, '../../data'), PERSIST_SPOOL_FILE);
}

function fsyncDir(file) {
  try {
    const fd = fs.openSync(path.dirname(file), 'r');
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  } catch (e) {
    // Windows/filesystems without directory fsync still get a synced, atomically renamed file.
    // A real I/O error must not be reported as a durable publication.
    if (['EINVAL', 'ENOTSUP'].includes(e.code)) return;
    if (process.platform === 'win32' && ['EPERM', 'EACCES', 'EISDIR'].includes(e.code)) return;
    throw e;
  }
}

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const counter = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647;

function spoolRow(r) {
  if (!r || !UUID.test(r.accountId) || !counter(r.play) || !counter(r.idle)
      || typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)
      || r.day.startsWith('0000-') // PostgreSQL has no year zero, even though JavaScript accepts it.
      || !Number.isFinite(Date.parse(r.day)) || new Date(r.day).toISOString().slice(0, 10) !== r.day) throw new Error('Invalid persistence row');
  const row = { accountId: r.accountId, day: r.day, play: r.play, idle: r.idle };
  if (r.x !== undefined) {
    if (![r.x, r.z, r.y, r.yaw].every(n => Number.isFinite(n) && Number.isFinite(Math.fround(n)))
        || (r.cell !== null && (!Number.isInteger(r.cell) || r.cell < -32768 || r.cell > 32767))) throw new Error('Invalid persistence pose');
    Object.assign(row, { x: r.x, z: r.z, y: r.y, yaw: r.yaw, cell: r.cell });
  }
  return row;
}

function spoolBatch(b) {
  if (b?.version !== 1 || !UUID.test(b.writerId) || !Number.isSafeInteger(b.sequence) || b.sequence < 1
      || !Array.isArray(b.rows) || !b.rows.length) throw new Error('Invalid persistence batch');
  return { version: 1, writerId: b.writerId, sequence: b.sequence, rows: b.rows.map(spoolRow) };
}

function writeLines(file, lines) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.tmp-${crypto.randomUUID()}`;
  let fd;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600);
    fs.writeFileSync(fd, lines.map(line => `${line}\n`).join(''), 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmp, file);
    fsyncDir(file);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    // Failure before rename leaves the previous spool intact. Never leave an untracked copy of game rows.
    try { fs.rmSync(tmp, { force: true }); } catch { /* original filesystem error is reported by the caller */ }
  }
}

// Atomic publication: a failed disk write leaves the previous spool and the RAM queue intact.
export function writePersistSpool(file, batches) {
  writeLines(file, batches.map(b => JSON.stringify(spoolBatch(b))));
}

export async function replayPersistSpool(db, file, options = {}) {
  const { log } = options;
  if (!fs.existsSync(file)) return { batches: 0, rows: 0, corrupt: 0 };
  const text = fs.readFileSync(file, 'utf8');
  const batches = [];
  const validLines = [];
  const badLines = [];
  for (const raw0 of text.split(/\r?\n/)) {
    const raw = raw0.trim();
    if (!raw) continue;
    try {
      batches.push(spoolBatch(JSON.parse(raw)));
      validLines.push(raw);
    } catch {
      badLines.push(raw);
    }
  }
  if (badLines.length) {
    const quarantine = `${file}.quarantine`;
    const old = fs.existsSync(quarantine) ? fs.readFileSync(quarantine, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    writeLines(quarantine, [...old, ...badLines]);
    writeLines(file, validLines);
    log?.warn?.('persist spool quarantined', { lines: badLines.length });
  }
  let rows = 0;
  // A writer's watermark must advance in sequence order, including when a spool was copied/reordered.
  batches.sort((a, b) => a.writerId.localeCompare(b.writerId) || a.sequence - b.sequence);
  for (const batch of batches) {
    await flushRows(db, batch.rows, Date.now(), { batches: [batch] });
    rows += batch.rows.length;
  }
  try { fs.rmSync(file, { force: true }); fsyncDir(file); } catch (e) {
    log?.warn?.('persist spool cleanup deferred', { err: e });
  }
  log?.info?.('persist spool replayed', { batches: batches.length, rows, corrupt: badLines.length });
  return { batches: batches.length, rows, corrupt: badLines.length };
}

// → {account: {id, kind, status, play_seconds, idle_seconds, age_band, created_at, last_seen,
//              trust_since, trust_cap, trust_l1_at, trust_l2_at, trust_free_at, last_play_at}, character: {...} | null} | null
// age_band (string | null) and created_at (Date for timestamptz, as returned by the driver) let later WPs apply the
// age/play-time/chat-gate rules from the DB clock — never from the token or the client. The Đợt 1 trust columns are
// read here too so the gateway (D1-6b) computes the level from the SAME row it admits the player with.
// D1-8: character.appearance is already the FINAL 8 bytes (b4 = rp_outfit, b7 = rp_prop) and the raw ids are returned
// beside it; the gateway copies those bytes into the entity before attach(), so admit never has to await the DB again.
export async function loadPlayer(db, accountId) {
  const r = await db.one(
    `SELECT a.id, a.kind, a.status, a.play_seconds, a.idle_seconds, a.age_band, a.created_at, a.last_seen,
            a.trust_since, a.trust_cap, a.trust_l1_at, a.trust_l2_at, a.trust_free_at, a.last_play_at,
            c.id AS char_id, c.nickname, c.discriminator, c.display_name,
            c.appearance, c.pos_x, c.pos_z, c.pos_y, c.yaw, c.rp_outfit, c.rp_prop, c.n1_gender, c.rp_revision
       FROM accounts a LEFT JOIN characters c ON c.account_id = a.id WHERE a.id = $1`, [accountId]);
  if (!r) return null;
  const rpOutfit = outfitById(Number(r.rp_outfit)) ? Number(r.rp_outfit) : 0;
  const rpProp = propById(Number(r.rp_prop)) ? Number(r.rp_prop) : 0;
  return {
    account: {
      id: r.id, kind: r.kind, status: r.status, play_seconds: Number(r.play_seconds) || 0,
      idle_seconds: Number(r.idle_seconds) || 0, age_band: r.age_band, created_at: r.created_at, last_seen: r.last_seen,
      trust_since: r.trust_since, trust_cap: r.trust_cap == null ? null : Number(r.trust_cap),
      trust_l1_at: r.trust_l1_at, trust_l2_at: r.trust_l2_at, trust_free_at: r.trust_free_at,
      last_play_at: r.last_play_at,
    },
    character: r.char_id ? {
      id: r.char_id, nickname: r.nickname, discriminator: r.discriminator, displayName: r.display_name,
      appearance: withN1Gender(withRoleplay(r.appearance ? new Uint8Array(r.appearance) : null, rpOutfit, rpProp), r.n1_gender === 1 ? 'female' : 'male'),
      rpOutfit, rpProp, rpRevision: Number(r.rp_revision),
      x: r.pos_x, z: r.pos_z, y: r.pos_y, yaw: r.yaw,
    } : null,
  };
}

// D1-8 — persist the role-play wardrobe (characters.rp_outfit / rp_prop). One statement; an id that is not a known
// outfit/prop (or a missing account) writes 0. The caller (social/emote.js) coalesces writes: at most one per 5 s per
// account plus one on session end, so a click storm never costs a write per click.
export async function saveRoleplay(db, accountId, outfit, prop, expectedRevision = null) {
  const o = outfitById(outfit) ? outfit : 0;
  const p = propById(prop) ? prop : 0;
  // A delayed legacy wardrobe flush must never overwrite a committed paid outfit.
  await db.query(`UPDATE characters SET rp_outfit = CASE WHEN rp_outfit>=32 OR $2>=32 THEN rp_outfit ELSE $2 END,
    rp_prop = $3 WHERE account_id = $1 AND ($4::bigint IS NULL OR rp_revision=$4)`, [accountId, o, p, expectedRevision]);
}

// rows: [{accountId, day?, x?, z?, y?, yaw?, cell?, play, idle?}]  (rows without x only add play/idle time)
// `idle` = seconds of the same play window the player stood still (§0.1 anti-farming) → accounts.idle_seconds.
//
// R-2: every row carries the Vietnam day its seconds were EARNED in (`day`, from session.js). The row is written to
// that day's playtime_daily row whatever the wall clock says at write time — a flush queued just before 00:00 VN and
// landing just after can no longer bill yesterday's seconds to today. A row without `day` (older callers/tests)
// falls back to the write-time Vietnam day.
export async function flushRows(db, rows, now = Date.now(), options = {}) {
  if (!rows.length && !options.prepare && !options.batches?.length) return 0;
  await db.tx(async (q) => {
    // Resolve an uncertain COMMIT on this connection before assigning fresh sequence numbers to its rows.
    if (options.prepare) options.batches = await options.prepare(q);
    if (options.batches) {
      rows = [];
      for (const b of options.batches) {
        // One watermark per server lifetime, not one receipt every 2 seconds. The queue is ordered and immutable.
        const receipt = await q.query(`INSERT INTO persist_writers (writer_id, sequence) VALUES ($1, $2)
          ON CONFLICT (writer_id) DO UPDATE SET sequence = EXCLUDED.sequence
          WHERE persist_writers.sequence < EXCLUDED.sequence RETURNING writer_id`, [b.writerId, b.sequence]);
        if (receipt.rowCount) rows.push(...b.rows);
      }
    }
    const pos = [...new Map(rows.filter(r => r.x !== undefined).map(r => [r.accountId, r])).values()];
    const play = rows.filter(r => r.play >= 1 || (Number(r.idle ?? r.idle_seconds) || 0) >= 1);
    if (pos.length) {
      await q.query(
        `UPDATE characters c SET pos_x = v.x, pos_z = v.z, pos_y = v.y, yaw = v.yaw, cell = v.cell,
                version = c.version + 1, updated_at = now()
           FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, x real, z real, y real, yaw real, cell smallint)
          WHERE c.account_id = v.id`,
        [JSON.stringify(pos.map((r) => ({ id: r.accountId, x: r.x, z: r.z, y: r.y, yaw: r.yaw, cell: r.cell })))]);
    }
    if (play.length) {
      // One playtime_daily row per (account, day): two days of one account are never summed. The day comes from the
      // row (jsonb "d"); a row without one falls back to the write-time Vietnam day. Rows of the same (account, day)
      // are summed HERE as well, so a caller mixing a dated row with an undated one can never make PostgreSQL update
      // the same target row twice in one statement ("ON CONFLICT DO UPDATE command cannot affect row a second time").
      const dailyMap = new Map();
      const lifetime = new Map();
      for (const r of play) {
        const s = Math.floor(r.play) || 0;
        // accept either the session row name (`idle`) or the column name (`idle_seconds`) from other callers
        const i = Math.max(0, Math.floor(Number(r.idle ?? r.idle_seconds) || 0));
        const d = r.day || vnDay(now);
        const key = `${r.accountId}\u0000${d}`;
        const row = dailyMap.get(key);
        if (row) row.s += s; else dailyMap.set(key, { id: r.accountId, s, d });
        // accounts.play_seconds / idle_seconds are lifetime counters: the same account may have a row per day in one
        // batch, so this JSON is aggregated per account (two source rows for one id would make PostgreSQL pick one
        // arbitrarily). playtime_daily stores play seconds only; idle is a lifetime anti-farming figure.
        const cur = lifetime.get(r.accountId);
        if (cur) { cur.s += s; cur.i += i; } else lifetime.set(r.accountId, { id: r.accountId, s, i });
      }
      const daily = JSON.stringify([...dailyMap.values()]);
      const acc = JSON.stringify([...lifetime.values()]);
      // Đợt 0 D0-15S: a row restored from `retry` after the owner erased the account must NOT bring play time back.
      // The filter lives in the statement itself (JOIN accounts … status <> 'deleted'), so a write that was already in
      // flight when the erase transaction ran is still a no-op afterwards.
      await q.query(
        `INSERT INTO playtime_daily (account_id, day, seconds)
           SELECT v.id, COALESCE(v.d::date, $2::date), v.s FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, s integer, d text)
           JOIN accounts a ON a.id = v.id AND a.status <> 'deleted'
          WHERE v.s > 0
         ON CONFLICT (account_id, day) DO UPDATE SET seconds = playtime_daily.seconds + EXCLUDED.seconds`, [daily, vnDay(now)]);
      // last_play_at marks a REAL play session (the trust ladder resets after ≥ 60 days away). It is written here and
      // ONLY here: /v1/auth/refresh and /recover touch last_seen, never last_play_at.
      await q.query(
        `UPDATE accounts a SET play_seconds = a.play_seconds + v.s, idle_seconds = a.idle_seconds + v.i,
                last_seen = now(), last_play_at = now()
           FROM jsonb_to_recordset($1::jsonb) AS v(id uuid, s integer, i integer) WHERE a.id = v.id AND a.status <> 'deleted'`, [acc]);
    }
  }, options.outcome);
  return rows.length;
}
