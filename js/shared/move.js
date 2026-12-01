// js/shared/move.js — movement rules shared by the game server (validation), the headless bots and, later, the client.
// Pure ESM: no three, no DOM. Imports the pure terrain module read-only (js/terrain.js → js/mapdata.js).
//
// What lives here (ARCH §8.1 / §12, SPEC §3.2):
//   surface tests   landOk(x, z)  — may a land mode (walk/run/air/sit/moto/cyclo/pillion) stand here?
//                                    land, OR a bridge deck (terrain deck, BRIDGE_WAYS corridor, ELEVATED_RI road),
//                                    OR the Bến Bính pier, OR within EDGE_TOL_M of land (bank / quay edge).
//                   waterOk(x, z) — may a boat be here? water, or within BOAT_SHORE_M of water (docking).
//                   onBridge(x, z), onPier(x, z), inPlayDisc(x, z, tol)
//   allowance       stepAllowance(modeA, modeB, dtS) — metres a player may cover in dtS between two samples.
//   MoveCheck       per-player plausibility checker ("client moves first, server verifies"):
//                   time budget, per-mode 1 s sliding window, teleport, play disc, surface, vehicle rules.
//                   It only CLASSIFIES samples; the server (server/src/game/validate.js) turns violations into
//                   points / CORRECT / kick. Bots can run the same checker on themselves.
//
// Time budget model (client clock vs real time, ARCH §12.2): each STATE carries clientMs (u16, wraps). The checker
// unwraps it to a monotonic client time C and computes the one-way offset o = serverRecvMs − C. For an honest client
// o = trueOffset + networkDelay ≥ trueOffset + minDelay, so o never falls (much) below its running minimum `base`.
// A client whose clock runs fast (time-dilation speed hack) makes o fall continuously.
//   * The first sample after a reset (fresh join / ticket takeover — a new page has a new clock origin) sets base.
//     There is NO free learning window any more (fixer round 1, NET-1: during the old 5 s learning window base followed
//     o without limit, so a 30× clock was never flagged after a join / resume).
//   * base may sink at the tolerated quartz drift (DRIFT_MS_PER_S). A deeper drop of o below base is charged to a
//     per-session FORGIVENESS bucket (FORGIVE_BURST_MS, refilled at FORGIVE_PER_S): honest one-off drops — the first
//     packets of a connection were slow (TCP / 4G RRC warm-up), a route change — are absorbed silently. The bucket
//     survives resets (takeover) and RESUME, so repeated reconnects cannot refill it.
//   * Beyond the bucket, base does NOT follow the lead (NET-4: base used to re-anchor 100 ms below every violating
//     sample, which forgave any clock up to ~1.19× and let it add to the distance slack). Distances are judged in
//     EFFECTIVE client time E = min(C, serverMs − base + TIME_AHEAD_MS): a fast clock earns no distance allowance beyond
//     the forgiven amount, so a dilated client simply out-runs its allowance and is caught by the SPEED window.
//   * A lead beyond the bucket + TIME_AHEAD_MS is also scored as a TIME violation, once per 200 ms of NEW lead (a
//     separate scoring floor re-anchors 100 ms below the violating sample) — detection only; an honest client whose
//     very first packet was stalled for > 2 s gets a few points and at most one CORRECT, never a stream of them.
//   * Lag (o above base) is not penalised — bursts after a network stall bring o back to base, never below — but lag
//     credit ("banking" time with a slow clock to cash it in later) is capped: when EVERY sample of the last
//     LAG_WINDOW_MS was more than LAG_BANK_MS above base, base is raised to (that window's minimum − LAG_BANK_MS).
//     LAG_BANK_MS is 2.5 s, not the SPEC's +200 ms (NET-3: with 200 ms an honest phone recovering from a sustained
//     1–3 s bufferbloat was scored as a fast clock and rubber-banded). A banked burst is bounded by 2.5 s × vmax and
//     cannot raise the average speed.
//   * RESUME keeps the whole checker (time base, window, bucket): the client keeps its clock across a reconnect.
//
// Distance window: positions are judged in CLIENT time (validated by the time budget above), so jitter and bursts of
// delayed packets never look like speed. Over the samples of the last WINDOW_S (1 s) of client time:
//   straight-line distance ≤ SLACK_MUL · Σ segAllow + SLACK_ADD_M (the window starts after the last mount/dismount;
//   the mount step itself gets + MOUNT_SLACK_M)
//   segAllow = max(vmax(mode before), vmax(mode after)) · Δt        (vmax = constants.js MODE_VMAX)
// The same rule is applied over BURST_MS (300 ms) and LONG_MS (4 s) windows, so the additive slack cannot be re-spent
// every second (sustained ceiling vmax·1.2 + SLACK_ADD_M / 4 s per second). The 4 s window alone reaches back across
// mounts / dismounts, with MOUNT_SLACK_M per mount change counted at most MOUNT_SLACK_MAX times (WALK↔MOTO toggling).
// Teleport (hard flag): one step longer than max(TELEPORT_MIN_M, TELEPORT_MUL × that step's own limit).
import { isWater, groundHeight, groundHeightNoDeck, BRIDGE_WAYS, ROADS_DT, ELEVATED_RI, nearestRiverPoint } from '../terrain.js';
import { roadHW, sidewalkW } from '../xsection.js';
import { MODE, VMODE, MODE_VMAX, MODE_MOUNTED, PLAY_RADIUS, VALIDATE, LAND_H, JUMP_APEX } from './constants.js';
import { STAND_ZONES } from './stand_zones.js';

export const MOVE = Object.freeze({
  TIME_AHEAD_MS: -VALIDATE.TIME_BUDGET_MIN_MS,   // 100: client clock may lead real time by this much
  TIME_LAG_MS: VALIDATE.TIME_BUDGET_MAX_MS,      // 200: the SPEC's lag budget (superseded by LAG_BANK_MS, NET-3)
  LAG_BANK_MS: 2500,                             // lag credit kept after a sustained lag
  LAG_WINDOW_MS: 10000,                          // a lag must be sustained this long before credit is capped
  DRIFT_MS_PER_S: 2,                             // tolerated clock drift (0.2 %)
  FORGIVE_BURST_MS: 2000,                        // offset drops absorbed without a violation (per session) …
  FORGIVE_PER_S: 10,                             // … refilled at this rate (1 % of real time)
  WINDOW_MS: VALIDATE.WINDOW_S * 1000,
  BURST_MS: 300,             // second, short window (same slack): an idle player cannot "bank" 1 s of allowance and
                             // dash at 3× for half a second before the 1 s window overflows (integration 15/10/2026)
  LONG_MS: 4000,             // third, long window (same slack; fixer round 2, NET-4 residual): SLACK_ADD_M is granted
                             // once per window, so with only the 1 s window ANY client (true clock or a 1.1× clock)
                             // could sustain vmax·1.2 + 1 m/s forever (run: 9.4 m/s = 1.34 × vmax). Over 4 s the
                             // sustained ceiling is vmax·1.2 + 0.25 m/s (run 8.65). Client time, so network jitter never
                             // counts. Unlike the 1 s / 300 ms windows it DOES reach back across mounts / dismounts
                             // (MOUNT_SLACK_MAX, fixer round 1 MP-2b).
  SLACK_MUL: VALIDATE.SLACK_MUL,
  SLACK_ADD_M: VALIDATE.SLACK_ADD_M,
  TELEPORT_MUL: VALIDATE.TELEPORT_MUL,
  TELEPORT_MIN_M: 12,        // dismount searches a free spot up to 8 m away (main.js dismount), mount snaps to the seat
  MOUNT_SLACK_M: 9,          // extra metres in a window that mounts / dismounts
  MOUNT_SLACK_MAX: 2,        // the 4 s window counts at most this many mount changes (EXPLOIT-MOUNT-TOGGLE)
  // XE V2: the motorbike top speed dropped 16 → 11.11 m/s, which also shrank the 4 s window of an honest E-spammer
  // (mount snaps 2.4 m ahead, dismount spots ≤ 5.7 m). A long window that CONTAINS a mount change keeps the old 16 m/s
  // reference for its MOTORBIKE segments only (ring `tog`): exactly the old allowance there. Plain riding (no change in
  // the window) is judged at the vehicle's own speed; on-foot samples get nothing extra (BUSY-slack farmer still caught).
  TOGGLE_VREF: 16,
  FIRST_RADIUS_M: 15,        // first STATE after a (re)start may be this far from the anchor (spawn jitter, dismount)
  FIRST_RTT_S: 1,            // extra seconds of allowance for the first STATE (RTT / loading)
  MAX_GAP_S: 30,             // allowance for a single gap is capped at this many seconds
  PLAY_TOL_M: 2,             // play disc tolerance (quantisation, clampToPlayArea slide)
  PLAY_HARD_M: 50,           // beyond PLAY_RADIUS + this = hard flag
  EDGE_TOL_M: 1.5,           // land modes: water within this distance of land is tolerated (bank edges)
  BOAT_SHORE_M: 8,           // boats: land within this distance of water is tolerated (docking at a pier)
  BRIDGE_MARGIN_M: 3,        // bridge corridor = half deck width + this
  RING: 128,                 // samples kept (≥ LONG_MS at 30 Hz; at a higher STATE rate the long window starts at the
                             // oldest kept sample — still a valid, shorter window)
});

// violation codes (match js/shared/protocol.js CORRECT_REASON values)
export const MV = Object.freeze({ OK: 0, SPEED: 1, TIME: 2, WATER: 3, OUT_OF_BOUNDS: 4, TELEPORT: 5, MODE: 6 });

// XE V2: every table takes a "vmode" (0..15, constants.js vmodeOf: car = 12, bicycle = 13); a plain mode reads the same.
const LAND_MODES = Object.freeze([true, true, true, true, true, true, false, true,
  true, true, true, true, true, true, false, true]);   // BOAT is the only water mode
export const isLandMode = (mode) => LAND_MODES[mode & 15];
export const vmaxOf = (mode) => MODE_VMAX[mode & 15];
export const isMountedMode = (mode) => MODE_MOUNTED[mode & 15];

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - (ax + dx * t), ez = pz - (az + dz * t);
  return Math.sqrt(ex * ex + ez * ez);
}

export function inPlayDisc(x, z, tol = 0) {
  const r = PLAY_RADIUS + tol;
  return x * x + z * z <= r * r;
}

// ---- bridge corridor index (BRIDGE_WAYS decks + ELEVATED_RI road ways), 64 m buckets ---------------------------------
const BK = 64, BK_N = 64, BK_O = -2048;   // covers [-2048, 2048) — the play disc is inside ±1588
const bucketOf = (x, z) => {
  const cx = Math.floor((x - BK_O) / BK), cz = Math.floor((z - BK_O) / BK);
  return cx < 0 || cz < 0 || cx >= BK_N || cz >= BK_N ? -1 : cz * BK_N + cx;
};
let bridgeIdx = null;   // Map bucket → Float64Array-like list of segments [ax, az, bx, bz, halfW]
function buildBridgeIndex() {
  const tmp = new Map();
  const addSeg = (ax, az, bx, bz, hw) => {
    const x0 = Math.min(ax, bx) - hw, x1 = Math.max(ax, bx) + hw, z0 = Math.min(az, bz) - hw, z1 = Math.max(az, bz) + hw;
    for (let z = Math.floor((z0 - BK_O) / BK); z <= Math.floor((z1 - BK_O) / BK); z++) {
      for (let x = Math.floor((x0 - BK_O) / BK); x <= Math.floor((x1 - BK_O) / BK); x++) {
        if (x < 0 || z < 0 || x >= BK_N || z >= BK_N) continue;
        const k = z * BK_N + x;
        let a = tmp.get(k);
        if (!a) { a = []; tmp.set(k, a); }
        a.push(ax, az, bx, bz, hw);
      }
    }
  };
  for (const b of BRIDGE_WAYS || []) {
    const P = b.pts, hw = (b.w || 10) / 2 + MOVE.BRIDGE_MARGIN_M;
    for (let i = 0; i + 1 < P.length; i++) addSeg(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], hw);
  }
  for (const ri of ELEVATED_RI) {
    const w = ROADS_DT[ri];
    if (!w) continue;
    const hw = roadHW(w) + sidewalkW(w) + MOVE.BRIDGE_MARGIN_M, P = w.pts;
    for (let i = 0; i + 1 < P.length; i++) addSeg(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], hw);
  }
  const out = new Map();
  for (const [k, a] of tmp) out.set(k, Float64Array.from(a));
  return out;
}
// true when (x, z) is inside the deck corridor of a bridge way (any level — the server does not know the deck height
// the player is on; y is not validated in v1)
export function onBridge(x, z) {
  if (!bridgeIdx) bridgeIdx = buildBridgeIndex();
  const a = bridgeIdx.get(bucketOf(x, z));
  if (!a) return false;
  for (let i = 0; i < a.length; i += 5) if (segDist(x, z, a[i], a[i + 1], a[i + 2], a[i + 3]) <= a[i + 4]) return true;
  return false;
}

// ---- piers inside the play disc (mirrors world.js buildPier for Bến Bính; deterministic from terrain) ---------------
let piers = null;
function buildPiers() {
  const out = [];
  try {
    const bank = nearestRiverPoint(-30) || [-12, -166, 62];
    let shoreZ = bank[1] + bank[2] / 2 + 6;
    for (let tz = shoreZ; tz > shoreZ - 400; tz -= 4) {
      if (groundHeightNoDeck(-24, tz) < 0.25) { shoreZ = tz + 8; break; }
    }
    const x0 = -24, z0 = shoreZ, dx = 0, dz = -1;
    let endT = 34;
    for (let t = 8; t <= 70; t += 4) {
      if (groundHeightNoDeck(x0 + dx * t, z0 + dz * t) < -1.2) { endT = t + 8; break; }
      endT = t + 8;
    }
    const ex = x0 + dx * endT, ez = z0 + dz * endT, m = 4 + 2;   // world.js margin 4 + 2 m tolerance
    out.push({ x0: Math.min(x0, ex) - m, x1: Math.max(x0, ex) + m, z0: Math.min(z0, ez) - m, z1: Math.max(z0, ez) + m });
  } catch { /* terrain data changed shape: no pier tolerance */ }
  return out;
}
export function onPier(x, z) {
  if (!piers) piers = buildPiers();
  for (const p of piers) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return true;
  return false;
}
export function pierRects() { if (!piers) piers = buildPiers(); return piers; }

// any point on a ring of radius r around (x, z) (8 directions) satisfies pred
function ringAny(x, z, r, pred) {
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (pred(x + r * Math.cos(a), z + r * Math.sin(a))) return true;
  }
  return false;
}
const notWater = (x, z) => !isWater(x, z);

// terrain deck (street bridges over water, arch bridges) — groundHeight lifts the surface above the water bed
export function onDeck(x, z) { return groundHeight(x, z) > LAND_H - 0.5; }

// Surface classification for a point: 0 land, 1 deck/bridge/pier over water, 2 water at a bank edge, 3 open water.
export function surfaceKind(x, z) {
  if (!isWater(x, z)) return 0;
  if (onDeck(x, z) || onBridge(x, z) || onPier(x, z)) return 1;
  if (ringAny(x, z, MOVE.EDGE_TOL_M, notWater)) return 2;
  return 3;
}
export function landOk(x, z) { return surfaceKind(x, z) !== 3; }
export function waterOk(x, z) {
  return isWater(x, z) || ringAny(x, z, MOVE.BOAT_SHORE_M * 0.5, isWater) || ringAny(x, z, MOVE.BOAT_SHORE_M, isWater);
}

// Height (ARCH §12 item 3, fixer round 1 NET-6): the client's y is CLAMPED into the plausible band before other
// players see it — ground (terrain incl. street decks) ± Y_TOL_M (+ JUMP_APEX in the AIR mode); anywhere inside a
// bridge / elevated-road corridor (BRIDGE_WAYS, ELEVATED_RI: HVT spans, spiral ramps) any level above ground − Y_TOL_M
// (deck heights are not modelled in js/shared); boats at most Y_TOL_M above city level. Clamping instead of a violation:
// no false CORRECT for an honest client whose local surface differs slightly, while a hover hack shows nobody a
// floating avatar. Returns the clamped y (NaN / non-finite → ground).
export const Y_MAX = 63.75;   // quantisation ceiling (js/shared/quant.js)
const standBounds = STAND_ZONES.map(zone => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of zone.ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { zone, x0, x1, z0, z1 };
});
// Return the shared descriptor (or null), with no allocation per sample.
export function inStandZone(x, z) {
  for (let k = 0; k < standBounds.length; k++) {
    const b = standBounds[k];
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
    const ring = b.zone.ring;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], c = ring[i];
      if ((a[1] > z) !== (c[1] > z) && x < (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]) inside = !inside;
    }
    if (inside) return b.zone;
  }
  return null;
}
export function clampY(x, z, y, mode) {
  const tol = VALIDATE.Y_TOL_M;
  mode &= 7;
  if (mode === MODE.BOAT) { const hi = LAND_H + tol; return Number.isFinite(y) ? (y > hi ? hi : y < 0 ? 0 : y) : 0; }
  const g = groundHeight(x, z);
  const lo = Math.max(0, g - tol);
  if (!Number.isFinite(y)) return g;
  if (y < lo) return lo;
  const hi = g + tol + (mode === MODE.AIR ? JUMP_APEX : 0);
  if (y <= hi) return y;
  if (onBridge(x, z)) return y > Y_MAX ? Y_MAX : y;
  const zone = inStandZone(x, z);
  if (zone) return Math.min(y, Y_MAX, Math.max(hi, zone.yMax + tol));
  return hi;
}

// metres allowed between two samples dtS apart (before the window slack)
export function stepAllowance(modeA, modeB, dtS) {
  const v = Math.max(vmaxOf(modeA), vmaxOf(modeB));
  return v * dtS;
}

// =====================================================================================================================
// MoveCheck — per-player sample classifier (no allocation per sample)
// =====================================================================================================================
// usage:
//   const mc = new MoveCheck();
//   mc.reset(x, z, mode, serverMs, bonus = true)    anchor (spawn / takeover); time base re-learned. bonus: the first
//                                                   sample gets FIRST_RADIUS_M + FIRST_RTT_S (fresh spawn only — a
//                                                   takeover starts exactly at the live avatar, NET-1)
//   const r = mc.check(clientMs16, x, z, mode, serverMs, flags)
//       flags: bit 1 = vehicleOk (the server confirmed the mounted vehicle), bit 2 = skipSurface (tests),
//              bit 4 = mountChange (the server dropped a busy-mount STATE: this sample is the dismount that follows,
//                      judged like a real WALK↔vehicle change — MOUNT_SLACK_M once and a window boundary for later
//                      samples; MOVE-BUSY-MOUNT-MODE-POINT)
//       r === MV.OK → sample accepted and recorded; else violation code (sample NOT recorded); mc.hard is true for
//       hard flags (teleport, far outside the disc). mc.lastDist / mc.lastLimit describe the failed window check.
//   mc.correctTo(x, z, mode)                        after a CORRECT: next samples are judged from here
export const MCF = Object.freeze({ VEHICLE_OK: 1, SKIP_SURFACE: 2, MOUNT_CHANGE: 4 });

export class MoveCheck {
  constructor() {
    const n = MOVE.RING;
    this.t = new Float64Array(n);       // client time (ms, unwrapped)
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.m = new Uint8Array(n);
    this.mk = new Uint8Array(n);        // 1 = this sample was judged as a mount change (busy-mount drop, MCF.MOUNT_CHANGE):
                                        //     the 1 s / 300 ms windows of later samples stop before it, like a real change
    this.allow = new Float64Array(n);   // cumulative allowance (m) up to this sample
    this.tog = new Float64Array(n);     // XE V2: cumulative TOGGLE_VREF extra (m) of motorbike segments (see MOVE.TOGGLE_VREF)
    this.head = -1; this.count = 0;
    this.reset(0, 0, MODE.WALK, 0);
  }
  // Anchor at a server-chosen position. The next sample is judged against it with real (server) elapsed time.
  reset(x, z, mode, serverMs, bonus = true) {
    this.head = -1; this.count = 0; this.bonus = !!bonus;
    this.ax = x; this.az = z; this.amode = mode; this.aServerMs = serverMs; this.anchored = true;
    this.lastClient16 = -1; this.clientT = 0; this.effT = 0; this.lastServerMs = serverMs;
    this.base = NaN; this.sbase = NaN; this.baseT = serverMs;
    this.lagMinCur = Infinity; this.lagMinPrev = Infinity; this.lagBucketT = serverMs; this.lagBuckets = 0;
    // the forgiveness bucket survives resets (ticket takeover): only the first reset fills it
    if (this.forgive === undefined) { this.forgive = MOVE.FORGIVE_BURST_MS; this.forgiveT = serverMs; }
    this.hard = false; this.lastDist = 0; this.lastLimit = 0; this.lastDt = 0; this.lastWin = 0; this.lastSpan = 0;
    this.accepted = 0;
  }
  // after a CORRECT: keep the time base, restart the window from the corrected point at the latest client time
  correctTo(x, z, mode, serverMs) {
    const t = this.clientT, e = this.effT, base = this.base, sbase = this.sbase, baseT = this.baseT, l16 = this.lastClient16, ls = this.lastServerMs;
    const lc = this.lagMinCur, lp = this.lagMinPrev, lb = this.lagBucketT, lbn = this.lagBuckets;
    this.reset(x, z, mode, serverMs, false);
    this.base = base; this.sbase = sbase; this.baseT = baseT; this.lastClient16 = l16; this.clientT = t; this.effT = e; this.lastServerMs = ls;
    this.lagMinCur = lc; this.lagMinPrev = lp; this.lagBucketT = lb; this.lagBuckets = lbn;
    if (l16 >= 0) { this.anchored = false; this._push(e, x, z, mode, 0); }
  }
  get lastX() { return this.count ? this.x[this.head] : this.ax; }
  get lastZ() { return this.count ? this.z[this.head] : this.az; }
  get lastMode() { return this.count ? this.m[this.head] : this.amode; }

  _push(t, x, z, mode, add, mount = 0, togAdd = 0) {
    const n = MOVE.RING;
    const prevAllow = this.count ? this.allow[this.head] : 0;
    const prevTog = this.count ? this.tog[this.head] : 0;
    this.head = (this.head + 1) % n;
    this.t[this.head] = t; this.x[this.head] = x; this.z[this.head] = z; this.m[this.head] = mode;
    this.mk[this.head] = mount;
    this.allow[this.head] = prevAllow + add;
    this.tog[this.head] = prevTog + togAdd;
    if (this.count < n) this.count++;
  }

  // distance from ring sample s to (x, z) beyond the allowance accumulated since s (+ this segment)? (sets lastDist/Limit)
  _over(s, x, z, segAllow, slack) {
    const wx = x - this.x[s], wz = z - this.z[s];
    const d = Math.sqrt(wx * wx + wz * wz);
    const lim = (this.allow[this.head] - this.allow[s] + segAllow) * MOVE.SLACK_MUL + slack;
    if (d <= lim) return false;
    this.lastDist = d; this.lastLimit = lim; this.lastSpan = this.t[this.head] - this.t[s];
    return true;
  }

  // ---- time budget: returns true when the sample's client time is plausible; sets clientT and effT -----------------
  _time(clientMs16, serverMs) {
    // unwrap the u16 client clock; long gaps are resolved with the real elapsed time
    let ct;
    if (this.lastClient16 < 0) ct = clientMs16;
    else {
      let d = (clientMs16 - this.lastClient16) & 0xffff;
      const real = serverMs - this.lastServerMs;
      if (real > 30000) d += 65536 * Math.max(0, Math.round((real - d) / 65536));
      ct = this.clientT + d;
    }
    this.lastClient16 = clientMs16; this.clientT = ct; this.lastServerMs = serverMs;
    if (serverMs > this.forgiveT) {   // forgiveness refill (real time)
      this.forgive = Math.min(MOVE.FORGIVE_BURST_MS, this.forgive + (MOVE.FORGIVE_PER_S * (serverMs - this.forgiveT)) / 1000);
      this.forgiveT = serverMs;
    }
    const o = serverMs - ct;
    if (Number.isNaN(this.base)) {
      this.base = o; this.sbase = o; this.baseT = serverMs; this.lagBucketT = serverMs;
      this.effT = ct;
      return true;
    }
    let ok = true;
    // base follows a falling offset no faster than the tolerated clock drift; a deeper drop is charged to the
    // forgiveness bucket; base never follows a lead beyond that (so effT below never runs ahead of real time)
    const drift = (MOVE.DRIFT_MS_PER_S * Math.max(0, serverMs - this.baseT)) / 1000;
    const floor = this.base - drift;
    if (o < floor) {
      let nb = floor;
      const excess = floor - o - MOVE.TIME_AHEAD_MS;
      if (excess > 0) { const f = Math.min(this.forgive, excess); this.forgive -= f; nb = floor - f; }
      this.base = nb;
    } else if (o < this.base) this.base = o;
    // scoring: a lead beyond base − TIME_AHEAD_MS is a TIME violation once per 200 ms of NEW lead (sbase re-anchors
    // 100 ms below the violating sample). Points are only the detection signal: the distance window runs on effT,
    // which a fast clock cannot advance, so the lead itself buys nothing.
    const sfloor = Math.min(this.sbase - drift, this.base);
    if (o < this.base - MOVE.TIME_AHEAD_MS) {
      if (o < sfloor - MOVE.TIME_AHEAD_MS) { ok = false; this.sbase = o - MOVE.TIME_AHEAD_MS; } else this.sbase = sfloor;
    } else this.sbase = this.base;
    this.baseT = serverMs;
    // lag cap: rolling minimum over two half-windows (≈ LAG_WINDOW_MS)
    if (o < this.lagMinCur) this.lagMinCur = o;
    if (serverMs - this.lagBucketT >= MOVE.LAG_WINDOW_MS / 2) {
      const winMin = Math.min(this.lagMinPrev, this.lagMinCur);
      this.lagMinPrev = this.lagMinCur; this.lagMinCur = Infinity; this.lagBucketT = serverMs; this.lagBuckets++;
      if (this.lagBuckets >= 2 && winMin - this.base > MOVE.LAG_BANK_MS) { this.base = winMin - MOVE.LAG_BANK_MS; this.sbase = this.base; }
    }
    // effective client time for the distance window: never ahead of real time by more than TIME_AHEAD_MS
    const lim = serverMs - this.base + MOVE.TIME_AHEAD_MS;
    const e = ct < lim ? ct : lim;
    if (e > this.effT) this.effT = e;
    return ok;
  }

  check(clientMs16, x, z, mode, serverMs, flags = 0) {
    this.hard = false; this.lastDist = 0; this.lastLimit = 0; this.lastWin = 0; this.lastSpan = 0;
    const timeOk = this._time(clientMs16 & 0xffff, serverMs);
    const t = this.effT;
    mode &= 15;   // XE V2: vmode (car / bicycle keep their own speed in the ring)

    // play disc
    const r2 = x * x + z * z;
    const rIn = PLAY_RADIUS + MOVE.PLAY_TOL_M;
    let outside = false;
    if (r2 > rIn * rIn) {
      const rh = PLAY_RADIUS + MOVE.PLAY_HARD_M;
      this.hard = r2 > rh * rh;
      if (this.hard) return MV.OUT_OF_BOUNDS;
      // soft band (≤ 50 m outside): still judged as a TELEPORT first (riders fixer 15/10/2026 — a 155 m jump that landed
      // 34 m outside the disc was scored 1 point per STATE, 3 s at 2 Hz before the CORRECT, instead of a hard flag)
      outside = true;
    }

    // movement against the previous accepted sample / the anchor
    let px, pz, pmode, dt;
    if (this.count === 0) {
      px = this.ax; pz = this.az; pmode = this.amode;
      dt = Math.min(MOVE.MAX_GAP_S, Math.max(0, (serverMs - this.aServerMs) / 1000) + (this.bonus ? MOVE.FIRST_RTT_S : 0));
    } else {
      px = this.x[this.head]; pz = this.z[this.head]; pmode = this.m[this.head];
      dt = Math.min(MOVE.MAX_GAP_S, Math.max(0, (t - this.t[this.head]) / 1000));
    }
    const sx = x - px, sz = z - pz;
    const step = Math.sqrt(sx * sx + sz * sz);
    const segAllow = stepAllowance(pmode, mode, dt);
    // XE V2: what this segment would have been allowed at the old 16 m/s motorbike reference (only segments touching a
    // MOTO/PILLION sample; counted in the 4 s window only when that window contains a mount change)
    const m7p = pmode & 7, m7c = mode & 7;
    const togSeg = m7p === MODE.MOTO || m7c === MODE.MOTO || m7p === MODE.PILLION || m7c === MODE.PILLION
      ? Math.max(0, MOVE.TOGGLE_VREF * dt - segAllow) : 0;
    // a real WALK↔vehicle transition, or a server-dropped busy-mount STATE standing in for one (MCF.MOUNT_CHANGE):
    // the honest client force-dismounts beside a vehicle another session holds, which visually was a mount + dismount
    const forcedMount = (flags & MCF.MOUNT_CHANGE) !== 0;
    const mountChange = forcedMount || isMountedMode(pmode) !== isMountedMode(mode);
    let stepLim = segAllow * MOVE.SLACK_MUL + MOVE.SLACK_ADD_M + (mountChange ? MOVE.MOUNT_SLACK_M : 0);
    const first = this.count === 0 && this.bonus ? MOVE.FIRST_RADIUS_M : 0;
    stepLim += first;
    this.lastDt = dt;
    if (step > Math.max(MOVE.TELEPORT_MIN_M + first, MOVE.TELEPORT_MUL * stepLim)) {
      this.hard = true; this.lastDist = step; this.lastLimit = stepLim;
      return MV.TELEPORT;
    }
    if (outside) return MV.OUT_OF_BOUNDS;

    // sliding window (client time): oldest accepted sample within WINDOW_MS
    if (this.count > 0) {
      const n = MOVE.RING;
      // The window never reaches back across a mount / dismount: the (up to 8 m) mount jump is judged once, on its own
      // step (mountChange → window = that single segment + MOUNT_SLACK_M), and the samples after it are judged against
      // the new mode only. (Integration 15/10/2026: before, a dismount kept +9 m slack and the previous mode's speed in
      // the window for a whole second, so a walk-mode speed hack right after riding went unflagged for ~1.2 s.)
      // one walk back: i = oldest sample within WINDOW_MS, ib = within BURST_MS, il = within LONG_MS
      // The LONG window (4 s) DOES reach back across mounts / dismounts (fixer round 1 MP-2b, EXPLOIT-MOUNT-TOGGLE: a
      // client toggling WALK↔MOTO on every STATE got + MOUNT_SLACK_M on every step and no window at all — 120 m/s for
      // 25 s, 0 CORRECT). Its slack is MOUNT_SLACK_M per mount change inside it, counted at most MOUNT_SLACK_MAX times:
      // a toggler is held to vmax(moto)·1.2 + (SLACK_ADD_M + 2·MOUNT_SLACK_M) / 4 s, while honest E-spam (mount snaps to
      // a bike ≤ 2.4 m ahead / a parked vehicle, dismount ≤ 8 m from it) stays far inside that.
      let i = this.head, k = 0, ib = this.head, il = this.head;
      let crossed = mountChange, changes = mountChange ? 1 : 0;
      while (k + 1 < this.count) {
        const j = (il - 1 + n) % n;
        const age = t - this.t[j];
        if (age > MOVE.LONG_MS) break;
        // a real mode change, or a sample judged as a mount change by the server (busy-mount drop): both stop the
        // 1 s / 300 ms windows there and count once toward MOUNT_SLACK_MAX in the 4 s window
        if (this.mk[il] || isMountedMode(this.m[j]) !== isMountedMode(this.m[il])) { crossed = true; changes++; }
        il = j; k++;
        if (!crossed) {
          if (age <= MOVE.WINDOW_MS) i = j;
          if (age <= MOVE.BURST_MS) ib = j;
        }
      }
      const slack = MOVE.SLACK_ADD_M + (mountChange ? MOVE.MOUNT_SLACK_M : 0);
      const slackLong = MOVE.SLACK_ADD_M + Math.min(MOVE.MOUNT_SLACK_MAX, changes) * MOVE.MOUNT_SLACK_M
        + (changes > 0 ? (this.tog[this.head] - this.tog[il] + togSeg) * MOVE.SLACK_MUL : 0);
      // lastWin (diagnostics, server CORRECT log): 1 = 1 s window, 2 = 300 ms burst window, 3 = 4 s long window,
      // 4 = first step after an anchor; lastSpan = client ms between the window start and the previous sample
      if (this._over(i, x, z, segAllow, slack)) { this.lastWin = 1; return MV.SPEED; }
      if (ib !== i && this._over(ib, x, z, segAllow, slack)) { this.lastWin = 2; return MV.SPEED; }
      if (il !== i && this._over(il, x, z, segAllow, slackLong)) { this.lastWin = 3; return MV.SPEED; }
    } else if (step > stepLim) {
      this.lastDist = step; this.lastLimit = stepLim; this.lastWin = 4;
      return MV.SPEED;
    }

    if (!timeOk) return MV.TIME;

    // vehicle rules: shared vehicles / boats / pillion need the server's confirmation
    const m7 = mode & 7;
    if (m7 === MODE.CYCLO || m7 === MODE.BOAT || m7 === MODE.PILLION || mode === VMODE.CAR) {
      if (!(flags & MCF.VEHICLE_OK)) return MV.MODE;
    }
    // surface
    if (!(flags & MCF.SKIP_SURFACE)) {
      if (m7 === MODE.BOAT) { if (!waterOk(x, z)) return MV.MODE; }
      else if (!landOk(x, z)) return MV.WATER;
    }

    this._push(t, x, z, mode, segAllow, forcedMount ? 1 : 0, togSeg);
    this.anchored = false;
    this.accepted++;
    return MV.OK;
  }
}
