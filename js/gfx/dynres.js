const percentile90 = values => { values.sort((a, b) => a - b); return values[Math.max(0, Math.ceil(values.length * .9) - 1)] || 0; };
/** Pure controller: caller supplies the clock, actual rendered-frame gaps and budgets. */
export function createDynres({ range = [.5, 1], step = .05, holdMs = 1000, now = () => performance.now(), fixed = false, pinned = null } = {}) {
  const floor = range[0], ceiling = Math.min(1, range[1]);
  const clamp = n => Math.max(floor, Math.min(ceiling, Math.round(n * 1e6) / 1e6));
  let scale = clamp(pinned ?? ceiling), pin = pinned, began = null, lastMove = -Infinity, stableAt = null;
  let blockedUntil = 0, backoffMs = 0, probe = null, cpuBound = 0, cpuBoundNow = false, overBudget = false;
  let frames = [], cpus = [], gpus = [], records = [];
  const record = (at, reason, previous) => { records.push({ at, reason, previous, scale }); if (records.length > 128) records.shift(); };
  function move(value, at, reason) { const previous = scale; scale = clamp(value); lastMove = at; stableAt = null; record(at, reason, previous); }
  function resetWindow(at) { began = at; frames = []; cpus = []; gpus = []; }
  const api = {
    get scale() { return scale; }, get floor() { return floor; }, get range() { return [floor, ceiling]; },
    get pinned() { return pin !== null || fixed; }, get cpuBound() { return cpuBound; }, get cpuBoundNow() { return cpuBoundNow; },
    get overBudget() { return overBudget; }, get backoffMs() { return backoffMs; },
    history(n = 20) { return n > 0 ? records.slice(-n) : []; },
    pin(value) {
      pin = value === null ? null : clamp(Number.isFinite(value) ? value : scale);
      if (pin !== null) move(pin, now(), 'pin');
      resetWindow(null); stableAt = null; probe = null;
      return scale;
    },
    push({ frameMs, cpuMs, gpuMs, targetMs, cpuBudgetMs, gpuBudgetMs = targetMs }) {
      const at = now();
      if (began === null || at < began) resetWindow(at);
      if (!Number.isFinite(frameMs) || !Number.isFinite(cpuMs) || !(targetMs > 0)) return scale;
      frames.push(frameMs); cpus.push(cpuMs); if (Number.isFinite(gpuMs)) gpus.push(gpuMs);
      if (at - began < holdMs) return scale;
      const frame90 = percentile90(frames), cpu90 = percentile90(cpus), gpu90 = gpus.length ? percentile90(gpus) : null;
      overBudget = frame90 > targetMs * 1.05;
      cpuBoundNow = overBudget && cpu90 > cpuBudgetMs;
      if (cpuBoundNow) cpuBound++;
      const gpuPressure = overBudget && !cpuBoundNow && (gpu90 === null || gpu90 > gpuBudgetMs);
      resetWindow(at);
      if (pin !== null || fixed || at - lastMove < holdMs) return scale;
      if (probe) {
        if (gpuPressure) {
          move(probe.previous, at, 'probe-revert');
          backoffMs = Math.min(60000, backoffMs ? backoffMs * 2 : 10000); blockedUntil = at + backoffMs;
          probe = null; return scale;
        }
        probe = null;
      }
      if (overBudget) {
        stableAt = null;
        if (gpuPressure && scale > floor) move(scale - step, at, 'lower');
      } else if (frame90 <= targetMs) {
        if (stableAt === null) stableAt = at - holdMs;
        if (at - stableAt >= 3000 && at >= blockedUntil && scale < ceiling) {
          probe = { previous: scale }; move(scale + step, at, 'probe');
        }
      } else stableAt = null;
      return scale;
    },
  };
  return api;
}
