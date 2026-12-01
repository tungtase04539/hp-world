import {pathToFileURL} from 'node:url';
import {corridorPass} from '../../js/signal_corridors.js';

function unavailableReport(reason) {
  return {speed: 8, links: [], valid: false, passed: false, reasons: [reason]};
}

function phaseProblem(plan, index) {
  if (!Number.isInteger(index) || !Array.isArray(plan?.phases) || !plan.phases[index]) return 'referenced phase is absent or its index is invalid';
  if (!Number.isFinite(plan.C) || plan.C <= 0) return 'phase cycle must be finite and positive';
  if (!Number.isFinite(plan.off)) return 'phase offset must be finite';
  const phase = plan.phases[index];
  if (!Number.isFinite(phase.g0) || !Number.isFinite(phase.g) || phase.g <= 0 || phase.g > plan.C) return 'phase timing must have a finite start and a positive green duration within the cycle';
  return null;
}

// Accept compounded junctions, as produced by the standard source graph. The
// optional measurement seam is for synthetic fixtures, not traffic tuning.
export function computeTrafficWaveReport(junctions, {legacy = null, corridorPass: measure = corridorPass} = {}) {
  const js = junctions.filter(j => j.signal);
  const links=js.filter(j => j.plan?.coordination).map((j, index) => {
    const c = j.plan.coordination;
    const label = `link ${index} (${c.x},${c.z} -> ${j.x},${j.z})`;
    const reasons = [], link = {};
    const reject = reason => reasons.push(`${label}: ${reason}`);
    if (Number.isFinite(c.x) && Number.isFinite(c.z)) link.from = [c.x, c.z];
    else reject('parent coordinates must be finite; corridor measurement unavailable');
    if (Number.isFinite(j.x) && Number.isFinite(j.z)) link.to = [j.x, j.z];
    else reject('child coordinates must be finite; corridor measurement unavailable');
    if (Number.isFinite(c.distance) && c.distance > 0) link.distance = c.distance;
    else reject('distance must be finite and positive; forward/backward unavailable');
    const parents = js.filter(p => p.x === c.x && p.z === c.z);
    const p = parents.length === 1 ? parents[0] : null;
    if (!parents.length) reject('missing parent; forward/backward unavailable');
    else if (parents.length !== 1) reject(`ambiguous parent coordinates (${parents.length} matches); forward/backward unavailable`);
    else if (p === j) reject('self reference is not a real coordination link; forward/backward unavailable');
    if (p) {
      const parentProblem = phaseProblem(p.plan, c.parentPhase);
      if (parentProblem) reject(`parent ${parentProblem}; forward/backward unavailable`);
    }
    const childProblem = phaseProblem(j.plan, c.phase);
    if (childProblem) reject(`child ${childProblem}; forward/backward unavailable`);
    if (!reasons.length) {
      for (const [direction, a, ai, b, bi] of [
        ['forward', p, c.parentPhase, j, c.phase],
        ['backward', j, c.phase, p, c.parentPhase],
      ]) {
        try {
          const probability = measure(a.plan, ai, b.plan, bi, c.distance);
          if (!Number.isFinite(probability) || probability < 0 || probability > 1) reject(`${direction} corridorPass probability must be a finite number in [0,1]; measurement unavailable`);
          else link[direction] = probability;
        } catch (error) {
          reject(`${direction} corridorPass measurement unavailable: ${error.message}`);
        }
      }
      if (legacy) {
        for (const [direction, a, ai, b, bi] of [
          ['baselineForward', p, c.parentPhase, j, c.phase],
          ['baselineBackward', j, c.phase, p, c.parentPhase],
        ]) {
          try {
            const ad = a.plan.phases[ai].arms?.[0]?.d, bd = b.plan.phases[bi].arms?.[0]?.d;
            const usableDirection = d => d && Number.isFinite(d[0]) && Number.isFinite(d[1]) && Math.hypot(d[0], d[1]) > 0;
            if (!usableDirection(ad) || !usableDirection(bd)) {
              reject(`${direction} measurement unavailable: referenced phase arm direction is absent or invalid`);
              continue;
            }
            const as = {jx: a.x, jz: a.z, phase: Math.abs(ad[0]) >= Math.abs(ad[1]) ? 0 : 1};
            const bs = {jx: b.x, jz: b.z, phase: Math.abs(bd[0]) >= Math.abs(bd[1]) ? 0 : 1};
            let total = 0, pass = 0;
            for (let t = 0; t < 102; t += .05) if (legacy.signalPhase(as, t).vehicle === 2) {
              total++;
              if (legacy.signalPhase(bs, t + c.distance / 8).vehicle === 2) pass++;
            }
            if (!total) reject(`${direction} measurement unavailable: zero eligible green samples in [0,102) step .05`);
            else link[direction] = pass / total;
          } catch (error) {
            reject(`${direction} measurement unavailable: ${error.message}`);
          }
        }
      } else {
        link.baselineForward = null;
        link.baselineBackward = null;
      }
    }
    return {...link, valid: reasons.length === 0, reasons};
  });
  if (!links.length) return unavailableReport('no real coordination links; corridor measurement unavailable');
  const reasons = links.flatMap(l => l.reasons);
  const report = {speed: 8, links, valid: reasons.length === 0, passed: false, reasons};
  // Do not average a partial subset or serialize unavailable summaries as null.
  if (!report.valid) return report;
  const mean = links.reduce((s, l) => s + l.forward + l.backward, 0) / (2 * links.length);
  const baselineMean = legacy ? links.reduce((s, l) => s + l.baselineForward + l.baselineBackward, 0) / (2 * links.length) : null;
  Object.assign(report, {mean, baselineMean, improvementPp: baselineMean === null ? null : 100 * (mean - baselineMean),
    minimumDirection: Math.min(...links.flatMap(l => [l.forward, l.backward]))});
  report.passed = !links.some(l => l.forward < .25 || l.backward < .25) && !(baselineMean !== null && mean < baselineMean + .15);
  return report;
}

export async function main(argv = process.argv.slice(2)) {
  let report, out;
  try {
    const option = flag => {
      const index = argv.indexOf(flag);
      if (index < 0) return null;
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error(`${flag} requires a path`);
      return value;
    };
    out = option('--out');
    const baselineRoot = option('--baseline-root');
    const [{buildRoadNet}, {ROADS_DT}, {OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE}, {compoundBoxes}] = await Promise.all([
      import('../../js/roadnet.js'), import('../../js/mapdata.js'), import('../../js/roadmarks.js'), import('../../js/traffic_boxes.js'),
    ]);
    const net = buildRoadNet(ROADS_DT, {groundHeightNoDeck: () => 2, isWater: () => false, R: 1600, OSM_SIGNALS, OSM_CROSSINGS, MARKS: ROAD_MARK_EVIDENCE});
    const legacy = baselineRoot ? await import(pathToFileURL(baselineRoot.replaceAll('\\', '/') + '/js/traffic_rules.js')) : null;
    report = computeTrafficWaveReport(compoundBoxes(net.junctions), {legacy});
  } catch (error) {
    report = unavailableReport(`traffic-wave measurement unavailable: ${error.message}`);
  }
  if (out) {
    try {
      const fs = await import('node:fs');
      fs.writeFileSync(out, JSON.stringify(report, null, 2));
    } catch (error) {
      report = unavailableReport(`--out diagnostic write unavailable: ${error.message}`);
    }
  }
  console.log(JSON.stringify(report));
  if (!report.passed) process.exitCode = 1;
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
