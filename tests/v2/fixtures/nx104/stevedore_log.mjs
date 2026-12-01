import {createStevedoreReplay, createStevedoreCueProvider} from '../../../../js/shared/v2/jobs/port/stevedore.js';
import {createRecorder} from '../../../../js/shared/v2/jobs/port/common.js';
import {PORT_DESIGN} from '../../../../js/shared/v2/jobs/port/design.js';

// Construct a complete apprentice performance on the production physics grid.
// Pointer samples track the carried load's destination while walking; they are
// never selected as human reactions. Every sample and physical operation is
// accepted by the real recorder/replay, including release and final completion.
export function stevedoreLog(task) {
  const driver = createStevedoreReplay(task);
  const recorder = createRecorder({task, cueProvider: createStevedoreCueProvider(task)});
  let atMs = -880, samples = 0;
  const state = () => driver.snapshot().state;
  const drain = time => {
    let snapshot = driver.drainTo(time);
    while (!snapshot.caughtUp) snapshot = driver.advance(0);
    return snapshot.state;
  };
  const pointer = (s, target) => {
    // Subpixel hand motion keeps clamped samples distinct without changing
    // their intended aim. The exact final placement uses the target below.
    samples++;
    const noise = (samples % 2 ? 1 : -1) * (.01 + (samples % 19) * .001);
    const [left, top, right, bottom] = task.controls.pointer.bounds;
    return {kind: 'pt', payload: {
      x: Math.min(right - Math.abs(noise), Math.max(left + Math.abs(noise), (target.x - s.actor.x) * 100 + noise)),
      y: Math.min(bottom - Math.abs(noise), Math.max(top + Math.abs(noise), (target.z - s.actor.z) * 100 + noise)),
    }};
  };
  const emit = input => {
    atMs += 1000;
    const before = drain(atMs), action = typeof input === 'function' ? input(before) : input;
    const recorded = recorder.record({...action, atMs});
    if (!recorded.ok) throw Error('NX104 constructive recorder: ' + recorded.code);
    driver.enqueue([recorded.event]);
    drain(atMs + PORT_DESIGN.tuning.simulation.stepSeconds * 1000);
    if (state().flags.length || atMs > task.durationMs) throw Error('NX104 constructive physical replay: ' + JSON.stringify(state().flags));
  };
  const move = (axis, target) => {
    const coordinate = axis === 'move_x' ? 'x' : 'z';
    if (Math.abs(target[coordinate] - state().actor[coordinate]) < .21 && !state().axes[axis]) return;
    for (let step = 0; step < 100; step++) {
      let stopped = false;
      emit(s => {
        const delta = target[coordinate] - s.actor[coordinate];
        const tuning = PORT_DESIGN.tuning.stevedore;
        const speed = s.carrying ? tuning.carrySpeedMs : tuning.moveSpeedMs;
        const quantum = PORT_DESIGN.tuning.recorder.axisQuantum;
        const value = Math.abs(delta) < (s.carrying ? .13 : .21) ? 0 : Math.sign(delta) *
          Math.min(.75, Math.max(quantum, Math.round(Math.abs(delta) / speed / quantum) * quantum));
        if (value === 0) {
          stopped = true;
          return s.axes[axis] ? {kind: 'ax', payload: {c: axis, v: 0}} : pointer(s, target);
        }
        return value !== s.axes[axis] ? {kind: 'ax', payload: {c: axis, v: value}} : pointer(s, target);
      });
      if (stopped) return;
    }
    throw Error('NX104 constructive movement did not converge');
  };
  for (const piece of task.pieces) {
    move('move_x', piece.from); move('move_z', piece.from);
    emit({kind: 'kd', payload: {c: 'lift'}});
    while (!state().carrying) emit(s => pointer(s, piece.slot));
    move('move_x', piece.slot); move('move_z', piece.slot);
    emit(s => ({kind: 'pt', payload: {x: (piece.slot.x - s.actor.x) * 100, y: (piece.slot.z - s.actor.z) * 100}}));
    emit({kind: 'ku', payload: {c: 'lift'}});
    emit({kind: 'tap', payload: {c: 'chock', id: piece.id + '_gap'}});
    if (state().pieces.find(p => p.id === piece.id).status !== 'done') throw Error('NX104 load not completed');
  }
  emit({kind: 'tap', payload: {c: 'finish', id: task.id}});
  if (!state().finished || state().drops) throw Error('NX104 incomplete physical performance');
  return recorder.snapshot().events;
}
