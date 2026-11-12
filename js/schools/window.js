import {ceremonyStateAt, createCeremonyClock, parseCeremonyOverrides} from '../nq/shared/ceremony.js';

export function schoolDecorOn(nowMs, table) {
  return ceremonyStateAt(nowMs, table).decorOn === true;
}

export function createDecorWindow({table, now = () => Date.now(), search = '', flagOn = false,
  onChange = () => {}, doc = globalThis.document}) {
  const overrides = parseCeremonyOverrides(search, {flagOn});
  const clock = createCeremonyClock({now, table, overrides});
  let evaluations = 0, enabled = false, deadline = -Infinity, disposed = false;

  function evaluate() {
    if (disposed) return enabled;
    const last = clock.nowMs(), state = clock.state();
    const next = state.nextChangeMs;
    deadline = Math.min(last + 60000, Number.isFinite(next) ? next : Infinity);
    const changed = evaluations === 0 || enabled !== (state.decorOn === true);
    enabled = state.decorOn === true;
    evaluations++;
    if (changed) onChange(enabled);
    return enabled;
  }
  function tick() {
    if (!disposed && clock.nowMs() >= deadline) evaluate();
    return enabled;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    doc?.removeEventListener?.('visibilitychange', evaluate);
  }
  evaluate();
  doc?.addEventListener?.('visibilitychange', evaluate);
  return {on: () => enabled, evaluate, tick, stats: () => ({evaluations, on: enabled}), dispose,
    rejected: overrides.rejected};
}
