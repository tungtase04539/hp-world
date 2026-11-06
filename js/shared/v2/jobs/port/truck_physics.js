// Forward bay adapter. All tractor/trailer poses are integrated by the G5b solver.
import { freezeData } from '../../econ.js';
import { stepTractorTrailer, trailerPoseError } from '../transport/trailer.js';
import { PORT_DESIGN } from './design.js';
import { fixedStep, gradeBeat, qualityFromBeats, validatePortEvents } from './common.js';

const frozen = freezeData, fail = code => frozen({ ok: false, code });
const finite = Number.isFinite;
export const createPortTruckState = Object.freeze(task => frozen({
  ...structuredClone(task.tractorTrailer), input: { drive: 0, steer: 0 }, atMs: 0, index: 0, phase: 'approach',
  milestones: [], beats: [], flags: [], finished: false
}));

export const stepPortTruck = Object.freeze((state, input = {}, dtS, task, { stepTractorTrailer: solver = stepTractorTrailer } = {}) => {
  if (!finite(dtS) || dtS <= 0) return state;
  const drive = input.drive ?? state.input?.drive ?? 0, turn = input.steer ?? state.input?.steer ?? 0;
  if (!finite(drive) || drive < 0 || drive > 1 || !finite(turn) || Math.abs(turn) > 1) return fail('forward_only');
  if (state.phase === 'waiting' && drive > 0) return fail('premature_depart');
  const speed = drive * task.handling.maxSpeedMs;
  const pose = solver(state, { speed, turn }, Math.min(dtS, PORT_DESIGN.tuning.simulation.stepSeconds));
  if (!pose.ok) return pose;
  return frozen({ ...state, ...pose, atMs: state.atMs + pose.dtUsed * 1000, input: { drive, steer: turn } });
});

export const applyPortTruckEvent = Object.freeze((state, event, task) => {
  const { c, v, id } = event.payload;
  if (event.kind === 'ax') return frozen({ ...state, input: { ...state.input, [c]: v } });
  if (event.kind !== 'tap') return state;
  const current = task.containerSlots[state.index];
  const invalid = code => frozen({ ...state, flags: [...new Set([...state.flags, code])] });
  if (c === 'finish') return current || state.phase !== 'departed' ? invalid('incomplete') : frozen({ ...state, finished: true });
  if (!current || current.id !== id) return invalid('wrong_container');
  if (c === 'park') {
    if (state.phase !== 'approach' || state.input.drive !== 0) return invalid('park_moving');
    const error = trailerPoseError(state.trailer, current.bay);
    if (!error.ok) return invalid('invalid_bay');
    const beat = { id: `${id}_park`, ...gradeBeat('xe_tai', 'park', { offsetM: error.offsetM, yawDeg: error.angleDeg }) };
    return frozen({ ...state, phase: 'waiting', beats: [...state.beats, beat],
      milestones: [...state.milestones, { kind: 'truck_parked', containerId: id, atMs: event.atMs }] });
  }
  if (c === 'depart') {
    if (state.phase !== 'waiting' || state.input.drive !== 0) return invalid('not_waiting');
    return frozen({ ...state, phase: 'departing' });
  }
  if (c === 'left') {
    if (state.phase !== 'departing' || state.trailer.z < current.exitZ) return invalid('premature_depart');
    const index = state.index + 1;
    return frozen({ ...state, index, phase: index < task.containerSlots.length ? 'approach' : 'departed',
      milestones: [...state.milestones, { kind: 'truck_left', containerId: id, atMs: event.atMs }] });
  }
  return invalid('illegal_control');
});

export const createPortTruckReplay = Object.freeze(task => fixedStep({ initialState: createPortTruckState(task),
  applyInput: (state, event) => applyPortTruckEvent(state, event, task), step: (state, dtS) => {
    const next = stepPortTruck(state, state.input, dtS, task);
    if (next.ok === false) throw TypeError(next.code);
    return next;
  } }));

export const replayPortTruck = Object.freeze((events, task, { fps = 60 } = {}) => {
  const invalid = flags => frozen({ valid: false, quality: .8, flags, milestones: [], state: null });
  const validation = validatePortEvents(events, task);
  if (!validation.valid) return invalid(validation.flags);
  if (events.some(e => e.atMs > task.durationMs)) return invalid(['event_after_deadline']);
  if (events.some(e => e.kind === 'ax' && e.payload.c === 'drive' && e.payload.v < 0)) return invalid(['forward_only']);
  if (![20, 30, 60].includes(fps)) return invalid(['invalid_fps']);
  try {
    const driver = createPortTruckReplay(task); driver.enqueue(events);
    const stop = (events.at(-1)?.atMs ?? 0) + PORT_DESIGN.tuning.simulation.stepSeconds * 1000;
    for (let atMs = 1000 / fps; atMs < stop; atMs += 1000 / fps) driver.drainTo(atMs);
    let snapshot = driver.drainTo(stop);
    while (!snapshot.caughtUp) snapshot = driver.advance(0);
    const state = snapshot.state, scored = qualityFromBeats(state.beats, { jobId: 'xe_tai', required: task.requiredOperations });
    const flags = [...state.flags, ...scored.flags];
    if (!state.finished) flags.push('incomplete');
    if ((events.at(-1)?.atMs ?? 0) < task.minimumS * 1000) flags.push('early_finish');
    return frozen({ valid: flags.length === 0, quality: scored.quality, flags: [...new Set(flags)], milestones: state.milestones, state });
  } catch { return invalid(['invalid_log']); }
});
