// Adapter lessons when N1/map2/xe2 are closed. No vehicle, seat or map capability is opened.
// Online samples must be built from accepted STATE by the server, never from request positions.
export const PRACTICE_POINTS = Object.freeze({
  T7: [[0, 0], [24, 0]], T8: [[0, 0], [12, 8], [24, 0], [12, -8], [0, 0], [24, 0]],
  T9: [[0, 0], [24, 0], [32, 0]],
});
export const SAFETY_ANSWERS = Object.freeze(['slow', 'stop', 'helmet']);
export function createTutorialPractice() {
  let step, epoch, last, index = 0, runMs = 0, heldAt = null, flags = new Set(), answers = [];
  function reset(s, e) { step = s; epoch = e; last = null; index = 0; runMs = 0; heldAt = null; flags = new Set(); answers = []; }
  return Object.freeze({
    observe(t, sample, action = 'sample') {
      if (!sample || !Number.isFinite(sample.now) || !Number.isFinite(sample.x) || !Number.isFinite(sample.z) || !sample.station || !Number.isFinite(sample.station.x) || !Number.isFinite(sample.station.z)) return false;
      if (step !== t || epoch !== sample.epoch) reset(t, sample.epoch);
      const { x, z, now, station } = sample, d = Math.hypot(x - station.x, z - station.z);
      if (last && now <= last.now) return false;
      const dt = last ? now - last.now : 0;
      const speed = last && dt > 0 && dt <= 1500 ? Math.hypot(x - last.x, z - last.z) / dt * 1000 : 0;
      const continuous = dt > 0 && dt <= 1500;
      last = { x, z, now };
      if (d > 100 && !['T10', 'T11', 'T12'].includes(t)) return false;
      switch (t) {
        case 'T0': if (d <= 15) flags.add('spawn'); return flags.has('spawn') && d > 15 && d < 70;
        case 'T1': return d < 70 && action === 'appearance';
        case 'T2':
          if (d <= 6) flags.add('start');
          runMs = flags.has('start') && speed >= 6 && speed <= 13 && continuous ? runMs + dt : 0;
          if (runMs >= 2000) flags.add('run');
          return flags.has('run') && d >= 20 && d <= 55;
        case 'T3':
          // Closed camera telemetry: explicit public-board observation lesson, not invented camera proof.
          if (d <= 4 && action === 'read_sign') heldAt ??= now;
          if (d > 4) heldAt = null;
          return heldAt !== null && now - heldAt >= 1000 && action === 'read_sign';
        case 'T4': if (action === 'open_directions') flags.add('open'); return flags.has('open') && action === 'pin_guide' && d < 70;
        case 'T5':
          if (sample.nearGuide && action === 'talk') flags.add('talk');
          return flags.has('talk') && sample.seated === true;
        case 'T6': return sample.emoting === true;
        case 'T7': case 'T8': case 'T9': {
          const path = PRACTICE_POINTS[t], p = path[index];
          if (p && Math.hypot(x - station.x - p[0], z - station.z - p[1]) <= 3 && (index === 0 || continuous && speed <= 13)) index++;
          if (index < path.length) return false;
          if (t === 'T8') {
            if (action.startsWith('answer_') && answers.length < 3) answers.push(action.slice(7));
            if (answers.length < 3) return false;
            const correct = answers.filter((v, i) => v === SAFETY_ANSWERS[i]).length;
            if (correct < 2) { answers = []; return false; }
          }
          return t !== 'T9' || continuous && speed <= 2;
        }
        case 'T11': return sample.nearTea && action === 'voucher';
        case 'T12': return sample.nearTea && action === 'greet';
        case 'T13': if (sample.stationStamped) flags.add('stamp'); return flags.has('stamp') && action === 'passport';
        default: return false;
      }
    },
    get progress() { return { index, answers: answers.length }; },
  });
}
