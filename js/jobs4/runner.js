import { normalizeLog, logLimits } from '../shared/v2/jobs/score_util.js';
import { freezeData } from '../shared/v2/econ.js';

export function createRunner({host, plugin, transport, clock, limits = logLimits(), onResult = () => {}} = {}) {
  const now = typeof clock === 'function' ? clock : clock?.nowMs?.bind(clock) ?? clock?.now?.bind(clock);
  if (!host?.evaluate || !transport?.accept || !transport?.finish || typeof now !== 'function') throw TypeError('jobs4_runner_dependencies');
  let offer = null, events = [], started = null, disposed = false, accepting = false, submission = null, completed = null, disposeUI = null, sequence = 0;
  const nextRequest = () => sequence++ & 65535;
  const active = () => !disposed && offer && started !== null && !completed && !submission;
  function record(event) {
    if (!active() || !event || typeof event !== 'object') return false;
    // G3 records monotonic timestamps with sub-millisecond precision. Keep the
    // complete evidence envelope lossless; normalizeLog accepts finite
    // fractional milliseconds and still enforces strict ordering below.
    const atMs = now() - started;
    if (!Number.isFinite(atMs) || atMs < 0 || events.length && atMs <= events.at(-1).atMs) return false;
    let next;
    try { next = {...structuredClone(event), atMs}; } catch { return false; }
    // Validate, but keep G0 scorer-specific fields intact (e.g. dummy.value).
    const checked = normalizeLog([...events, next], limits);
    if (!Array.isArray(checked)) return false;
    events.push(next); return true;
  }
  async function start(next, {root, ctx = {}, reqId = nextRequest()} = {}) {
    if (disposed || accepting || active() || submission && !completed) throw Error('runner_busy');
    accepting = true;
    try {
      // Group start already accepts each role on the server. Reopening its UI
      // must not try to reserve that work slot a second time.
      const accepted = next.status === 'accepted' && Number.isFinite(next.acceptedAt)
        ? {accepted: true, taskId: next.taskId, acceptedAt: next.acceptedAt}
        : await transport.accept({taskId: next.taskId, reqId});
      if (accepted?.accepted !== true) throw Error(accepted?.error ?? 'not_eligible');
      if (disposed) return accepted;
      offer = structuredClone(next); events = []; started = now(); completed = null; submission = null;
      const mounted = plugin?.mount?.({root, task: offer.task, offer, ctx, host: {record, finish}, record,
        clock: {nowMs: () => now() - started}, onEvent: record});
      disposeUI = typeof mounted === 'function' ? mounted : mounted?.dispose?.bind(mounted) ?? null;
      return accepted;
    } finally { accepting = false; }
  }
  async function finish(reqId = nextRequest()) {
    if (disposed || !offer || started === null) throw Error('runner_inactive');
    if (completed) return completed;
    if (!submission && now() - started < offer.minDurationS * 1000) throw Error('not_eligible');
    // Retain the exact request across network retries; freeze recording at submit.
    submission ??= freezeData({taskId: offer.taskId, reqId, events: structuredClone(events)});
    const result = await transport.finish(submission);
    if (!disposed) { if (result?.finished === true) { completed = result; disposeUI?.(); disposeUI = null; } onResult(result); }
    return result;
  }
  return Object.freeze({start, record, finish,
    snapshot: () => freezeData({taskId: offer?.taskId ?? null, startedAt: started, elapsedMs: started === null ? 0 : Math.max(0, now() - started),
      eventCount: events.length, submitted: submission !== null, result: completed}),
    dispose() { disposed = true; disposeUI?.(); disposeUI = null; },
  });
}
