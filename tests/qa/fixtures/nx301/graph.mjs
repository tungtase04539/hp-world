import {corridorPass} from '../../../../js/signal_corridors.js';

// Synthetic signal plans exercise the audit, not real-city traffic performance.
export function syntheticGraph(name = 'valid') {
  const junction = x => ({
    x, z: 0, signal: true,
    plan: {C: 60, off: 0, phases: [
      {g0: 0, g: 25, arms: [{d: [1, 0]}]},
      {g0: 30, g: 25, arms: [{d: [0, 1]}]},
    ]},
  });
  const a = junction(0), b = junction(240), c = junction(480);
  b.plan.coordination = {x: 0, z: 0, parentPhase: 0, phase: 1, distance: 240};
  c.plan.coordination = {x: 240, z: 0, parentPhase: 1, phase: 0, distance: 240};
  if (name === 'empty') return [a];
  if (name === 'below-floor') b.plan.phases[1].g = 1;
  return [a, b, c];
}

export function legacySignalPhase(signal, t) {
  const clock = ((t + signal.phase * 7) % 102 + 102) % 102;
  return {vehicle: clock < 40 ? 2 : 0};
}

// The original arithmetic and sampling order are retained as the parity oracle.
export function originalReport(junctions, legacy = null) {
  const js = junctions.filter(j => j.signal);
  const links = js.filter(j => j.plan.coordination).map(j => {
    const c = j.plan.coordination, p = js.find(x => x.x === c.x && x.z === c.z);
    const forward = corridorPass(p.plan, c.parentPhase, j.plan, c.phase, c.distance);
    const backward = corridorPass(j.plan, c.phase, p.plan, c.parentPhase, c.distance);
    function baseline(a, aph, b, bph) {
      const ad = a.plan.phases[aph].arms[0].d, bd = b.plan.phases[bph].arms[0].d;
      const as = {jx: a.x, jz: a.z, phase: Math.abs(ad[0]) >= Math.abs(ad[1]) ? 0 : 1};
      const bs = {jx: b.x, jz: b.z, phase: Math.abs(bd[0]) >= Math.abs(bd[1]) ? 0 : 1};
      let total = 0, pass = 0;
      for (let t = 0; t < 102; t += .05) if (legacy.signalPhase(as, t).vehicle === 2) {
        total++;
        if (legacy.signalPhase(bs, t + c.distance / 8).vehicle === 2) pass++;
      }
      return pass / total;
    }
    return {from: [p.x, p.z], to: [j.x, j.z], distance: c.distance, forward, backward,
      baselineForward: legacy ? baseline(p, c.parentPhase, j, c.phase) : null,
      baselineBackward: legacy ? baseline(j, c.phase, p, c.parentPhase) : null};
  });
  const mean = links.reduce((s, l) => s + l.forward + l.backward, 0) / (2 * links.length);
  const baselineMean = legacy ? links.reduce((s, l) => s + l.baselineForward + l.baselineBackward, 0) / (2 * links.length) : null;
  return {speed: 8, links, mean, baselineMean,
    improvementPp: baselineMean === null ? null : 100 * (mean - baselineMean),
    minimumDirection: Math.min(...links.flatMap(l => [l.forward, l.backward]))};
}
