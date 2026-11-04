import { withN1Gender } from '../../../js/shared/n1.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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

export function mergePersistRows(rows, now = Date.now()) {
  const merged = new Map();
  const positions = new Map();
  for (const source of rows) {
    const day = source.day || vnDay(now);
    const key = `${source.accountId}\u0000${day}`;
    if (source.x !== undefined) {
      const previous = positions.get(source.accountId);
      if (previous) { delete previous.x; delete previous.z; delete previous.y; delete previous.yaw; delete previous.cell; }
    }
    let row = merged.get(key);
    if (!row) { row = { ...source, day, idle: source.idle || 0 }; merged.set(key, row); }
    else {
      row.play += source.play;
      row.idle += source.idle || 0;
      if (source.x !== undefined) Object.assign(row, { x: source.x, z: source.z, y: source.y, yaw: source.yaw, cell: source.cell });
    }
    if (source.x !== undefined) positions.set(source.accountId, row);
  }
  return [...merged.values()];
}

const SPOOL = 'persist-spool.jsonl';
const QUARANTINE = 'persist-quarantine.jsonl';
const digest = (batch) => crypto.createHash('sha256').update(JSON.stringify(batch)).digest('hex');

function syncDirectory(dir) {
  let fd;
  try {
    fd = fs.openSync(dir, 'r');
    fs.fsyncSync(fd);
  } catch (error) {
    if (process.platform !== 'win32') throw error;
  } finally { if (fd !== undefined) fs.closeSync(fd); }
}

function validBatch(batch) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return batch && uuid.test(batch.writerId) && Number.isSafeInteger(batch.sequence) && batch.sequence > 0
    && Array.isArray(batch.rows) && batch.rows.length > 0 && batch.rows.every((row) => row && uuid.test(row.accountId)
      && /^\d{4}-\d{2}-\d{2}$/.test(row.day) && Number.isSafeInteger(row.play) && row.play >= 0
      && Number.isSafeInteger(row.idle) && row.idle >= 0
      && (row.x === undefined || [row.x, row.z, row.y, row.yaw].every(Number.isFinite))
      && (row.cell === undefined || row.cell === null || Number.isInteger(row.cell)));
}

export function writePersistSpool(dataDir, batches) {
  if (!batches.length) return;
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const target = path.join(dataDir, SPOOL);
  const temporary = path.join(dataDir, `.persist-${crypto.randomUUID()}.tmp`);
  let fd;
  let published = false;
  try {
    fd = fs.openSync(temporary, 'wx', 0o600);
    for (const batch of batches) fs.writeFileSync(fd, JSON.stringify({ batch, checksum: digest(batch) }) + '\n', 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd); fd = undefined;
    published = true;
    fs.linkSync(temporary, target);
    fs.unlinkSync(temporary);
    syncDirectory(dataDir);
  } catch (error) {
    if (fd !== undefined) fs.closeSync(fd);
    if (!published) { try { fs.unlinkSync(temporary); } catch {} }
    throw error;
  }
}

export function removePersistSpool(dataDir) {
  try { fs.unlinkSync(path.join(dataDir, SPOOL)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  syncDirectory(dataDir);
}

export async function replayPersistSpool(db, dataDir, log) {
  let names;
  try { names = fs.readdirSync(dataDir).filter((name) => name === SPOOL || /^\.persist-[0-9a-f-]{36}\.tmp$/i.test(name)).sort(); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  if (!names.length) return;
  const batches = [], corrupt = [];
  for (const name of names) {
    const contents = fs.readFileSync(path.join(dataDir, name), 'utf8');
    for (const line of contents.split('\n')) {
      if (!line) continue;
      try {
        const record = JSON.parse(line);
        if (!validBatch(record.batch) || record.checksum !== digest(record.batch)) throw new Error('invalid spool record');
        batches.push(record.batch);
      } catch { corrupt.push(line); }
    }
  }
  if (corrupt.length) {
    const fd = fs.openSync(path.join(dataDir, QUARANTINE), 'a', 0o600);
    try { fs.writeFileSync(fd, corrupt.join('\n') + '\n', 'utf8'); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    syncDirectory(dataDir);
    log?.warn('persist spool quarantined', { lines: corrupt.length });
  }
  batches.sort((left, right) => left.writerId.localeCompare(right.writerId) || left.sequence - right.sequence);
  for (const batch of batches) await flushRows(db, batch.rows, Date.now(), [batch]);
  for (const name of names) {
    try { fs.unlinkSync(path.join(dataDir, name)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  syncDirectory(dataDir);
  log?.info('persist spool replayed', { batches: batches.length, quarantined: corrupt.length });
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
export async function flushRows(db, rows, now = Date.now(), batches = null) {
  if (!rows.length) return 0;
  return db.tx(async (q) => {
    if (batches && (db.driver === 'pg' || db.driver === 'pglite')) {
      const writers = new Map();
      for (const batch of batches) {
        if (!writers.has(batch.writerId)) writers.set(batch.writerId, []);
        writers.get(batch.writerId).push(batch);
      }
      const fresh = new Set();
      for (const [writerId, group] of [...writers].sort(([left], [right]) => left.localeCompare(right))) {
        await q.query(`INSERT INTO persist_flush_watermarks (writer_id, sequence) VALUES ($1, 0)
          ON CONFLICT (writer_id) DO NOTHING`, [writerId]);
        const state = await q.one('SELECT sequence, missing FROM persist_flush_watermarks WHERE writer_id = $1 FOR UPDATE', [writerId]);
        let newest = Number(state.sequence);
        const missing = new Set(state.missing.map(Number));
        let changed = false;
        for (const batch of group.sort((left, right) => left.sequence - right.sequence)) {
          if (batch.sequence <= newest) {
            if (missing.delete(batch.sequence)) { fresh.add(batch); changed = true; }
            continue;
          }
          if (batch.sequence - newest > 100000) throw new Error('persist sequence gap too large');
          for (let sequence = newest + 1; sequence < batch.sequence; sequence++) missing.add(sequence);
          newest = batch.sequence;
          fresh.add(batch);
          changed = true;
        }
        if (changed) await q.query('UPDATE persist_flush_watermarks SET sequence = $2, missing = $3::jsonb WHERE writer_id = $1',
          [writerId, newest, JSON.stringify([...missing].sort((left, right) => left - right))]);
      }
      const positions = new Map();
      for (const batch of batches) {
        if (!fresh.has(batch)) continue;
        for (const row of batch.rows) {
          if (row.x === undefined) continue;
          const key = `${batch.writerId}/${row.accountId}`;
          const previous = positions.get(key);
          if (!previous || previous.sequence < batch.sequence) {
            positions.set(key, { writer: batch.writerId, account: row.accountId, sequence: batch.sequence });
          }
        }
      }
      const acceptedPositions = new Set();
      if (positions.size) {
        const accepted = await q.query(`INSERT INTO persist_position_watermarks AS existing (writer_id, account_id, sequence)
          SELECT v.writer, v.account, v.sequence FROM jsonb_to_recordset($1::jsonb)
            AS v(writer uuid, account uuid, sequence bigint)
            JOIN accounts a ON a.id = v.account AND a.status <> 'deleted'
          ON CONFLICT (writer_id, account_id) DO UPDATE SET sequence = EXCLUDED.sequence
            WHERE existing.sequence < EXCLUDED.sequence
          RETURNING writer_id, account_id`, [JSON.stringify([...positions.values()])]);
        for (const item of accepted.rows) acceptedPositions.add(`${item.writer_id}/${item.account_id}`);
      }
      rows = mergePersistRows(batches.filter((batch) => fresh.has(batch)).flatMap((batch) => batch.rows.map((row) => {
        if (row.x === undefined) return row;
        const key = `${batch.writerId}/${row.accountId}`;
        if (acceptedPositions.has(key) && positions.get(key).sequence === batch.sequence) return row;
        const { x, z, y, yaw, cell, ...rest } = row;
        return rest;
      })), now);
    }
    const pos = rows.filter((r) => r.x !== undefined);
    const play = rows.filter((r) => r.play >= 1 || (Number(r.idle ?? r.idle_seconds) || 0) >= 1);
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
    return rows.length;
  });
}
