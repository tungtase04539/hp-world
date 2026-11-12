// Fractional RAF scheduler. Use RAF timestamps (vsync time), not callback wall time.
export function frameDue(state, ts, cap, refreshHz) {
  if (state.lastTs === null || !Number.isFinite(state.lastTs)) {
    state.lastTs = ts;
    state.credit = 0;
    return true;
  }
  const elapsed = Math.max(0, ts - state.lastTs);
  state.lastTs = ts;
  if (cap >= refreshHz) { state.credit = 0; return true; }
  // A stalled/background tab cannot bank many future frames.
  state.credit += Math.min(elapsed, 1000 / cap) * cap / 1000;
  if (state.credit + 1e-9 < 1) return false;
  state.credit = Math.max(0, state.credit - 1);
  return true;
}
