// One monotonic execution budget; importing this module performs no host IO.
export function createRetryDeadline({ timeoutMs, now }) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new RangeError('timeoutMs must be finite and positive');
  if (typeof now !== 'function') throw new TypeError('now must be a monotonic clock');
  const start = now();
  const expiry = start + timeoutMs;
  if (!Number.isFinite(start) || !Number.isFinite(expiry)) throw new RangeError('invalid deadline clock or expiry');
  let remaining = timeoutMs;
  const remainingMs = () => {
    const current = now();
    if (!Number.isFinite(current)) throw new RangeError('invalid deadline clock');
    // Even an accidentally regressing injected clock cannot replenish a budget.
    remaining = Math.max(0, Math.min(remaining, expiry - current));
    return remaining;
  };
  return Object.freeze({ remainingMs, expired: () => remainingMs() <= 0 });
}
