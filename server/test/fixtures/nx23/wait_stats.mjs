// Test-only accounting barrier: a client close does not acknowledge server cleanup.
export async function waitProbeStats(app, expected, { timeoutMs = 2000 } = {}) {
  if (!Number.isInteger(expected.open) || !Number.isInteger(expected.perIpKeys)) {
    throw new TypeError('explicit open and perIpKeys expectations required');
  }
  const deadline = performance.now() + timeoutMs;
  let last;
  for (;;) {
    last = app.get('netprobe').stats();
    if (last.open === expected.open && last.perIpKeys === expected.perIpKeys) return last;
    if (performance.now() >= deadline) {
      throw new Error(`netprobe accounting deadline (${timeoutMs}ms): expected ${JSON.stringify(expected)}, last ${JSON.stringify(last)}`);
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
}

export async function deadline(promise, timeoutMs, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} deadline (${timeoutMs}ms)`)), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
