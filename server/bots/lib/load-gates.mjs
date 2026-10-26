// Tick-only success must never override another existing harness acceptance gate.
export function assessLoadStage(stage) {
  const steady = stage.samples.filter(s => s.at >= stage.started + 70000);
  const acceptanceFailures = stage.report?.acceptance?.filter(check => check.result === 'FAIL') || [];
  const bad = steady.filter(s => s.error || (s.m?.hp_ccu ?? 0) < stage.n * .95 ||
    (s.m?.hp_sim_tick_ms_p99 ?? 1e9) > 40 || (s.m?.hp_degrade_level ?? 0) >= 2);
  return {
    acceptanceFailures,
    overloaded: stage.exitCode !== 0 || !stage.report || acceptanceFailures.length > 0 ||
      steady.length < 30 || bad.length > steady.length * .1,
  };
}
