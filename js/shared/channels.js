// js/shared/channels.js — Đợt 2 (DOT2_SPEC §2.4): kênh (sub-worlds) picking + fate and the "Theo bạn" verdict.
// Pure ESM: no imports (the codes below are plain literals so this module stays dependency-free, §2.4). The server is
// the referee — every number here comes from server-side counters + the server clock; the client only displays.
// Fail closed: unknown load counts as infinite, junk rows are ignored, junk input never closes a channel.

export const CHANNEL_DEFAULTS = Object.freeze({ max: 3, softCap: 800, hotCell: 150, closeBelow: 30, closeHoldS: 600 });

// Code values mirror protocol.js (not imported: §2.4 forbids it).
const JOIN = 0;       // CHANNEL_REASON.JOIN
const OVERFLOW = 1;   // CHANNEL_REASON.OVERFLOW
const OK = 0;         // ACTION_RESULT.OK
const DENIED = 4;     // ACTION_RESULT.DENIED
const RATE = 5;       // ACTION_RESULT.RATE
const ALREADY = 7;    // ACTION_RESULT.ALREADY

const num = (v, d) => (Number.isFinite(v) ? v : d);

// Partial cfg → CHANNEL_DEFAULTS for every missing/junk field. A caller may pass just { max: 1 }.
function cfgOf(cfg) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  return {
    max: Number.isFinite(c.max) ? Math.floor(c.max) : CHANNEL_DEFAULTS.max,
    softCap: num(c.softCap, CHANNEL_DEFAULTS.softCap),
    hotCell: num(c.hotCell, CHANNEL_DEFAULTS.hotCell),
    closeBelow: num(c.closeBelow, CHANNEL_DEFAULTS.closeBelow),
    closeHoldS: num(c.closeHoldS, CHANNEL_DEFAULTS.closeHoldS),
  };
}

// stats: [{id, ccu, open, draining, cellCount}] (cellCount = people of THAT channel inside the AOI cell of the spawn).
// → {id, open (true = a NEW channel must be opened with that id), reason: CHANNEL_REASON.JOIN|OVERFLOW}.
export function pickChannel(stats, cfg = CHANNEL_DEFAULTS) {
  const c = cfgOf(cfg);
  const first = { id: 1, open: false, reason: JOIN };
  if (c.max <= 1 || !Array.isArray(stats)) return first;
  const rows = [];
  const seen = new Set();
  for (const r of stats) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const id = r.id;
    if (!Number.isInteger(id) || id < 1 || id > c.max || seen.has(id)) continue;
    seen.add(id);
    // an unknown load is the WORST load: such a row is never chosen while a finite one exists
    rows.push({
      id, open: r.open === true, draining: r.draining === true,
      ccu: Number.isFinite(r.ccu) ? r.ccu : Infinity,
      cell: Number.isFinite(r.cellCount) ? r.cellCount : Infinity,
    });
  }
  const open = rows.filter((r) => r.open).sort((a, b) => a.id - b.id);
  if (open.length === 0) return first;   // caller always keeps channel 1 open; missing data never opens a channel
  // (a) smallest open, NOT draining channel with room by both measures
  for (const r of open) {
    if (!r.draining && r.ccu < c.softCap && r.cell < c.hotCell) {
      return { id: r.id, open: false, reason: r.id === 1 ? JOIN : OVERFLOW };
    }
  }
  // (b) nothing has room and we are below the channel cap → open the smallest free slot (closed slots are reusable)
  if (open.length < c.max) {
    const used = new Set(open.map((r) => r.id));
    for (let id = 2; id <= c.max; id++) if (!used.has(id)) return { id, open: true, reason: OVERFLOW };
  }
  // (c) everything is full or draining → the least crowded open channel (draining included), ties → smallest id
  let best = open[0];
  for (const r of open) if (r.ccu < best.ccu) best = r;
  return { id: best.id, open: false, reason: best.id === 1 ? JOIN : OVERFLOW };
}

// ch: {id, ccu, lowSinceMs|null}; lowerHasRoom: bool → 'close' | 'drain' | 'keep'. Channel 1 never closes.
export function channelFate(ch, nowMs, lowerHasRoom, cfg = CHANNEL_DEFAULTS) {
  const c = cfgOf(cfg);
  if (!ch || typeof ch !== 'object' || !Number.isInteger(ch.id) || ch.id < 1) return 'keep';
  if (ch.id === 1) return 'keep';
  if (ch.ccu === 0) return 'close';
  if (Number.isFinite(ch.ccu) && ch.ccu < c.closeBelow && ch.lowSinceMs != null && Number.isFinite(ch.lowSinceMs)
    && Number.isFinite(nowMs) && nowMs - ch.lowSinceMs >= c.closeHoldS * 1000 && lowerHasRoom === true) return 'drain';
  return 'keep';
}

// follow: {friends, online, showOnline, blocked, sameChannel, sinceLastMs} → ACTION_RESULT code.
// Order DENIED → RATE → ALREADY → OK: a recent request must not reveal "hidden" or "blocked" (both are DENIED).
export function followVerdict(f) {
  if (!f || typeof f !== 'object') return DENIED;
  if (f.friends !== true || f.online !== true || f.showOnline !== true) return DENIED;
  if (f.blocked !== false) return DENIED;             // missing blocked = blocked (fail closed)
  const since = Number.isFinite(f.sinceLastMs) ? f.sinceLastMs : 0;   // unknown gap: rate-limited, never "allowed"
  if (since < 10000) return RATE;
  if (f.sameChannel === true) return ALREADY;
  return OK;
}
