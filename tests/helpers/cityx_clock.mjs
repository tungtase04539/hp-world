// Deterministic timers shared by IO/backoff/lifecycle tests; no wall-clock waits.
export function manualClock() {
  let time = 0, next = 0;
  const timers = new Map();
  return {
    now: () => time,
    setTimer(fn, delay) { const id = ++next; timers.set(id, {fn, at: time + delay, delay}); return id; },
    clearTimer(id) { timers.delete(id); },
    advance(at) {
      for (;;) {
        const entry = [...timers].filter(([, t]) => t.at <= at).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!entry) break;
        time = entry[1].at; timers.delete(entry[0]); entry[1].fn();
      }
      time = at;
    },
    work(ms) { time += ms; },
    timers,
  };
}
export async function flushMicrotasks() {
  // load() and the loader's guarded completion use consecutive promise jobs.
  for (let i = 0; i < 5; i++) await Promise.resolve();
}
