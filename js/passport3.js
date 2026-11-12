import { PASSPORT_IDS, addStamp, passportSummary, stampFromEvidence } from './passport3_core.js';
export * from './passport3_core.js';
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
