// game/world.js — OWNER: S2. The entity table of the single-process world (ARCH §3.3 stage A): one Entity per player
// (visible to others once READY), the 128 m cell grid used by AOI and SAY chat, and netId allocation.
// Đợt 2 D2-7 (§0.1 "Kênh"): ONE world, one netId space, one `recent` table — but one 128 m grid PER CHANNEL, so every
// grid walk is structurally isolated (a caller cannot forget a filter: it must name the channel it walks). Channel 1
// keeps the original `cells` array, so old tests / code that read `world.cells` still see the main channel.
// Pure module (no app, no I/O) so the AOI / snapshot code can be unit-tested and benchmarked without sockets.
import { CELL_COUNT, cellOf, cellWithHysteresis, cellsInRange } from '../../../js/shared/grid.js';
import { qPos, qY, qYaw, qSpd, packState } from '../../../js/shared/quant.js';
import { MODE, AOI } from '../../../js/shared/constants.js';
import { APPEARANCE_BYTES } from '../../../js/shared/codec.js';

let GEN = 0;

export class Entity {
  constructor(netId, accountId) {
    this.gen = ++GEN;              // unique per entity instance (netIds are reused; names caches compare gen)
    this.netId = netId;
    this.accountId = accountId;
    this.channel = 1;              // Đợt 2: the channel whose grid holds this entity (assigned by game/channels.js)
    this.session = null;
    this.name = '';
    this.badge = 0;
    this.appearance = new Uint8Array(APPEARANCE_BYTES);
    this.x = 0; this.z = 0; this.y = 2; this.yaw = 0; this.spd = 0;
    this.mode = MODE.WALK; this.flags = 0; this.vehicleRef = 0;
    // quantised wire values (recomputed once per accepted STATE, never per snapshot)
    this.qx = 0; this.qz = 0; this.qy = 0; this.qyaw = 0; this.qspd = 0; this.state = 0;
    this.k1 = 0; this.k2 = 0;      // change keys: k1 = qx | qz << 16, k2 = qy | qyaw << 8 | qspd << 16 | state << 24
    this.cell = -1; this.cellIdx = -1;
    this.inWorld = false;
    this.moved = 0;                // monotonically increasing change counter
    this._aoiTok = 0; this._aoiSlot = -1;   // scratch of the AOI step currently running (aoi.js)
  }
  setPose(x, z, y, yaw, spd, mode, flags) {
    this.x = x; this.z = z; this.y = y; this.yaw = yaw; this.spd = spd; this.mode = mode & 7; this.flags = flags & 31;
    this.requant();
  }
  requant() {
    this.qx = qPos(this.x); this.qz = qPos(this.z); this.qy = qY(this.y); this.qyaw = qYaw(this.yaw);
    this.qspd = qSpd(this.spd); this.state = packState(this.mode, this.flags);
    const k1 = (this.qx | (this.qz << 16)) >>> 0;
    const k2 = (this.qy | (this.qyaw << 8) | (this.qspd << 16) | (this.state << 24)) >>> 0;
    if (k1 !== this.k1 || k2 !== this.k2) { this.k1 = k1; this.k2 = k2; this.moved++; }
  }
}

export class World {
  constructor() {
    this.cells = this._newGrid();                 // channel 1 (kept as the plain `cells` for old callers/tests)
    this._grids = new Map([[1, this.cells]]);     // channel id → its own CELL_COUNT arrays (lazily created)
    this.byNetId = new Map();
    this.count = 0;               // entities in the grid (all channels)
    this.nextNetId = 1 + Math.floor(Math.random() * 1000);
    this.recent = new Map();      // netId → {accountId, channel, until} of entities that left (REPORT after they leave)
    this._nb = new Int32Array(49);
  }
  _newGrid() {
    const g = new Array(CELL_COUNT);
    for (let i = 0; i < CELL_COUNT; i++) g[i] = [];
    return g;
  }
  // The cell grid of one channel (created on first use). Junk ids fall back to channel 1 — a caller can never walk
  // "no grid"; the only question is WHICH grid, and the answer is always a positive integer channel.
  cellsOf(ch) {
    const k = Number.isInteger(ch) && ch >= 1 ? ch : 1;
    if (k === 1) return this.cells;
    let g = this._grids.get(k);
    if (!g) { g = this._newGrid(); this._grids.set(k, g); }
    return g;
  }
  allocNetId() {
    for (let i = 0; i < 65535; i++) {
      const id = this.nextNetId;
      this.nextNetId = id >= 65535 ? 1 : id + 1;
      if (!this.byNetId.has(id)) return id;
    }
    throw new Error('world: no free netId');
  }
  createEntity(accountId) {
    const e = new Entity(this.allocNetId(), accountId);
    this.byNetId.set(e.netId, e);
    return e;
  }
  // release the netId (entity must already be out of the grid)
  destroy(e, now = Date.now()) {
    if (e.inWorld) this.remove(e);
    if (this.byNetId.get(e.netId) === e) this.byNetId.delete(e.netId);
    this.recent.set(e.netId, { accountId: e.accountId, channel: e.channel ?? 1, until: now + 10 * 60 * 1000 });
  }
  // account behind a netId, current or recently left (for REPORT)
  accountOf(netId, now = Date.now()) {
    const e = this.byNetId.get(netId);
    if (e) return e.accountId;
    const r = this.recent.get(netId);
    return r && r.until > now ? r.accountId : null;
  }
  // channel of a netId, current or recently left; null = unknown (REPORT must not cross channels)
  channelOf(netId, now = Date.now()) {
    const e = this.byNetId.get(netId);
    if (e) return e.channel ?? 1;
    const r = this.recent.get(netId);
    return r && r.until > now ? (r.channel ?? 1) : null;
  }
  sweepRecent(now = Date.now()) {
    for (const [k, v] of this.recent) if (v.until <= now) this.recent.delete(k);
  }
  add(e) {
    if (e.inWorld) return;
    e.cell = cellOf(e.x, e.z);
    const arr = this.cellsOf(e.channel)[e.cell];
    e.cellIdx = arr.length;
    arr.push(e);
    e.inWorld = true;
    this.count++;
  }
  remove(e) {
    if (!e.inWorld) return;
    const arr = this.cellsOf(e.channel)[e.cell];
    const last = arr.pop();
    if (last !== e) { arr[e.cellIdx] = last; last.cellIdx = e.cellIdx; }
    e.cell = -1; e.cellIdx = -1; e.inWorld = false;
    this.count--;
  }
  // call after changing e.x / e.z: moves the entity between cells with hysteresis (AOI.HYST)
  relocate(e) {
    if (!e.inWorld) return;
    const c = cellWithHysteresis(e.cell, e.x, e.z, AOI.HYST);
    if (c === e.cell) return;
    const grid = this.cellsOf(e.channel);
    const arr = grid[e.cell];
    const last = arr.pop();
    if (last !== e) { arr[e.cellIdx] = last; last.cellIdx = e.cellIdx; }
    e.cell = c;
    const to = grid[c];
    e.cellIdx = to.length;
    to.push(e);
  }
  // visit every entity within radius r of (x, z) (cells overlapping the disc + hysteresis, NET-5); fn(e, d2) returning
  // true stops. Only the grid of `ch` is visited (§0.1 "Kênh": channels are structurally isolated). `cell` is accepted
  // for compatibility and ignored.
  forNear(x, z, r, fn, cell, ch = 1) {
    void cell;
    const nb = this._nb;
    const n = cellsInRange(x, z, r, nb);
    const grid = this.cellsOf(ch);
    const r2 = r * r;
    for (let i = 0; i < n; i++) {
      const arr = grid[nb[i]];
      for (let j = 0; j < arr.length; j++) {
        const e = arr[j];
        const dx = e.x - x, dz = e.z - z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= r2 && fn(e, d2)) return;
      }
    }
  }
  // number of entities of channel `ch` within r of each point (spawn crowding)
  countNear(points, r, ch = 1) {
    const out = new Array(points.length).fill(0);
    for (let i = 0; i < points.length; i++) this.forNear(points[i].x, points[i].z, r, () => { out[i]++; }, undefined, ch);
    return out;
  }
}
