import {normalizeLog} from '../score_util.js';

const key = 'v2.service.draft';

function canResume(saved, offer, plugin) {
  if (saved?.taskId !== offer.taskId || saved.jobId !== offer.jobId ||
      !Number.isSafeInteger(saved.startedAt) || !Array.isArray(saved.photoIds) ||
      saved.photoIds.length > (offer.task.maxShots ?? 0) ||
      !Array.isArray(normalizeLog(saved.events, offer.task.logLimits))) return false;
  const {events, photoIds, selected} = saved;
  if (events.filter(e => e.kind === 'shot').length !== photoIds.length ||
      photoIds.some(id => typeof id !== 'string' || !id.length || id.length > 128) ||
      new Set(photoIds).size !== photoIds.length ||
      !(photoIds.length ? Number.isInteger(selected) && selected >= 1 && selected <= photoIds.length : selected === null)) return false;
  if (!events.length) return true;
  // Both scorers validate the input chain. A partial fishing log has state;
  // a complete photo prefix without its delivery has exactly this verdict.
  const score = plugin.score(events, offer.task);
  return score.valid === true || (offer.jobId === 'ngu_dan_song' ? !!score.state : score.flags?.includes('missing_delivery'));
}

// Called only after G2 has accepted this account's ordinary shift.
export function openServiceDraft(store, offer, now, plugin) {
  const saved = store.get(key);
  const resume = canResume(saved, offer, plugin);
  const data = resume ? saved : {taskId: offer.taskId, jobId: offer.jobId, startedAt: now,
    events: [], photoIds: [], selected: null};
  if (!resume) store.set(key, data);
  let previous = JSON.stringify(data);
  function write() {
    store.tx(q => {
      // A stale tab cannot replace a different prefix or resurrect a cleared shift.
      if (JSON.stringify(q.get(key)) !== previous) return;
      q.set(key, data);
      previous = JSON.stringify(data);
    });
  }
  return {
    data, offset: Math.max(0, now - data.startedAt, data.events.at(-1)?.atMs ?? 0),
    record(event, photoId) {
      data.events.push(event);
      if (event.kind === 'shot') {
        data.photoIds.push(photoId);
        data.selected = event.payload.s;
      }
      write();
    },
    select(ordinal) { data.selected = ordinal; write(); },
    clear() { store.tx(q => { if (q.get(key)?.taskId === data.taskId) q.set(key, null); }); },
  };
}
