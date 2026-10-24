// Pure passport rules. Geometry, clock and trusted position come from the caller.
import { PASSPORT_IDS } from './shared/quest3_catalog.js';
export { PASSPORT_IDS };

export function addStamp(ids, id) {
  const result = [...new Set((Array.isArray(ids) ? ids : []).filter(x => PASSPORT_IDS.includes(x)))];
  if (PASSPORT_IDS.includes(id) && !result.includes(id)) result.push(id);
  return result;
}

// Discovery saves and DOT2 badges never prove a new passport visit.
export function stampsFromLegacy(_progress) { return []; }

export function collectionFromLegacy(progress = {}) {
  const discovered = progress?.discovered instanceof Set ? [...progress.discovered] : progress?.discovered;
  return {
    flowers: Number.isInteger(progress?.flowers) ? Math.max(0, Math.min(10, progress.flowers)) : 0,
    food: progress?.food === true,
    discovered: [...new Set((Array.isArray(discovered) ? discovered : []).filter(x => typeof x === 'string'))],
    allDone: progress?.allDone === true,
  };
}

export function validatePassportCatalog(playLandmarks = []) {
  const missing = PASSPORT_IDS.filter(id => !playLandmarks.some(l => l.id === id && l.reachable !== false && l.playable !== false && Number.isFinite(l.x) && Number.isFinite(l.z)));
  return { ok: missing.length === 0, missing };
}

export function passportSummary(ids = []) {
  const stamps = addStamp(ids);
  const complete = stamps.length === PASSPORT_IDS.length;
  return { stamps, count: stamps.length, total: 14, complete,
    title: complete ? { vi: 'Người quen phố Cảng', en: 'A familiar face in the Port City' } : null };
}

/** Solo evidence only. Online must use server state after a committed command.
 * enteredAt is recorded by the host when entering the landmark radius; boardRead
 * is emitted by the host's board UI. Photo metadata contains yaw radians only.
 */
export function stampFromEvidence(ids, evidence, ctx = {}) {
  const unchanged = () => addStamp(ids);
  if (ctx.online || !evidence || !validatePassportCatalog(ctx.playLandmarks).ok) return unchanged();
  const lm = ctx.playLandmarks.find(l => l.id === evidence.landmarkId);
  const p = ctx.position;
  if (!lm || !p || !Number.isFinite(p.x) || !Number.isFinite(p.z) || ctx.corrected || ctx.teleported) return unchanged();
  const distance = Math.hypot(lm.x - p.x, lm.z - p.z);
  if (!Number.isFinite(ctx.now) || !Number.isFinite(ctx.enteredAt) || ctx.now - ctx.enteredAt < 1000) return unchanged();
  if (evidence.kind === 'board_read' && distance <= 4) return addStamp(ids, lm.id);
  if (evidence.kind !== 'photo_pose' || distance > 30 || !Number.isFinite(evidence.yaw)) return unchanged();
  const angle = Math.atan2(lm.x - p.x, lm.z - p.z);
  const error = Math.atan2(Math.sin(evidence.yaw - angle), Math.cos(evidence.yaw - angle));
  return Math.abs(error) <= 35 * Math.PI / 180 ? addStamp(ids, lm.id) : unchanged();
}

// Client adapter: online requests never change stamps optimistically. The
// integration owns subscription/authentication and calls applyServerState.
export function createPassport({ online = false, playLandmarks = [], sendIntent, onChange = () => {} } = {}) {
  let stamps = [], revision = -1;
  return {
    snapshot: () => passportSummary(stamps),
    record(evidence, ctx) {
      if (online) {
        if (!PASSPORT_IDS.includes(evidence?.landmarkId) || !['board_read', 'photo_pose'].includes(evidence?.kind)) return false;
        return typeof sendIntent === 'function' ? sendIntent({ kind: evidence.kind === 'board_read' ? 'read' : 'photo', targetId: evidence.landmarkId }) : false;
      }
      const next = stampFromEvidence(stamps, evidence, { ...ctx, online: false, playLandmarks });
      if (next.length !== stamps.length) { stamps = next; onChange(passportSummary(stamps)); }
      return passportSummary(stamps);
    },
    applyServerState(state) {
      if (!online || !Number.isSafeInteger(state?.revision) || state.revision < 0 || state.revision <= revision || !Array.isArray(state.stamps)) return false;
      revision = state.revision; stamps = addStamp(state.stamps.map(x => typeof x === 'string' ? x : x?.landmark_id)); onChange(passportSummary(stamps)); return true;
    },
  };
}
