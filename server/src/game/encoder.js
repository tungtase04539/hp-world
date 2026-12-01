// game/encoder.js — OWNER: S2. Per-client snapshot assembly with js/shared/codec.js SnapshotBuilder from an AoiFrame
// (game/aoi.js). Entities are quantised once per accepted STATE (world.js Entity.requant), never per snapshot; one
// Writer is reused for every client (send() copies). NAMES for players a client sees for the first time this session.
// Backpressure (bufferedAmount > NET.DROP_SNAPSHOT_BUFFERED) is handled by the caller (game/sim.js): the snapshot is
// skipped BEFORE aoiStep and the next one is a keyframe.
import { SnapshotBuilder, encodeNames } from '../../../js/shared/codec.js';
import { SNAP_FLAG } from '../../../js/shared/protocol.js';

// Write the snapshot for `self` (the observer's Entity) from `frame`. Returns a Uint8Array view of w.
// `p2` = this connection has CAPS.SNAP2 and the server has SNAP_DELTA on (§2.3): UPDATE records become field deltas
// against the values the client received last (frame.updPK1/updPK2, captured by aoi.js before sentK moved on).
export function encodeFrame(sb, tick, self, corrEpoch, lastSeq, frame, degraded, p2 = false) {
  let flags = 0;
  if (frame.keyframe) flags |= SNAP_FLAG.KEYFRAME;
  if (degraded) flags |= SNAP_FLAG.DEGRADED;
  if (p2) sb.beginP2(tick >>> 0, flags, self.qx, self.qz, self.qy, corrEpoch & 255, lastSeq & 0xffff);
  else sb.begin(tick >>> 0, flags, self.qx, self.qz, self.qy, corrEpoch & 255, lastSeq & 0xffff);
  for (let i = 0; i < frame.nLeave; i++) sb.leave(frame.leaves[i]);
  sb.enters();
  for (let i = 0; i < frame.nEnter; i++) {
    const e = frame.enterEnt[i];
    sb.enter(frame.enterSlot[i], e.netId, e.qx, e.qz, e.qy, e.qyaw, e.qspd, e.state, e.appearance);
    frame.enterEnt[i] = null;
  }
  sb.updates();
  for (let i = 0; i < frame.nUpd; i++) {
    const e = frame.updEnt[i];
    if (p2) {
      const k1 = frame.updPK1[i], k2 = frame.updPK2[i];
      sb.updateP2(frame.updSlot[i], e.qx, e.qz, e.qy, e.qyaw, e.qspd, e.state,
        k1 & 0xffff, k1 >>> 16, k2 & 255, (k2 >>> 8) & 255, (k2 >>> 16) & 255, k2 >>> 24);
    } else sb.update(frame.updSlot[i], e.qx, e.qz, e.qy, e.qyaw, e.qspd, e.state);
    frame.updEnt[i] = null;
  }
  return sb.end();
}

// NAMES message for a list of entities
const nameScratch = [];
export function encodeNamesFor(w, ents) {
  nameScratch.length = 0;
  for (const e of ents) nameScratch.push({ netId: e.netId, name: e.name, badge: e.badge });
  return encodeNames(w, nameScratch);
}

export function createSnapshotBuilder(w) { return new SnapshotBuilder(w); }

export function register(app) { void app; }
