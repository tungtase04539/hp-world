import { npcStateAt } from '../npc_schedule.js';

const canonical = /^npc\.n\d{2}_[a-z0-9_]+$/;

/** Position contract shared by story adapters. A supplied snapshot is the only
 * source in that mode; its record/state arrays are paired by index. */
export const resolveStoryNpcTarget = Object.freeze((target, options = {}) => {
  if (!options || typeof options !== 'object' || Array.isArray(options)) return null;
  const { records, anchors, paths, time, raining = false, snapshot, shelter } = options;
  if (!target || typeof target !== 'object' || Array.isArray(target) || typeof target.npcId !== 'string' || !canonical.test(target.npcId) ||
      Object.keys(target).some(key => !['npcId', 'radiusM'].includes(key)) ||
      target.radiusM !== undefined && (!Number.isFinite(target.radiusM) || target.radiusM <= 0)) return null;
  const supplied = Object.hasOwn(options, 'snapshot');
  if (supplied && snapshot?.status !== 'ready') return null;
  const rows = supplied ? snapshot.records : records;
  if (!Array.isArray(rows)) return null;
  const index = rows.findIndex(row => row?.id === target.npcId);
  if (index < 0) return null;
  const state = supplied ? Array.isArray(snapshot.states) && snapshot.states[index] : npcStateAt(rows[index], anchors, paths, time, { raining, shelter });
  if (!state || state.ok === false || !Number.isFinite(state.x) || !Number.isFinite(state.z) ||
      !Number.isInteger(state.blockIndex) || state.blockIndex < 0 || typeof state.activity !== 'string' || !state.activity ||
      typeof state.talkable !== 'boolean' || typeof state.moving !== 'boolean') return null;
  return Object.freeze({ id: target.npcId, x: state.x, z: state.z, talkable: state.activity !== 'sleep' && state.talkable,
    activity: state.activity, blockIndex: state.blockIndex, moving: state.moving });
});
