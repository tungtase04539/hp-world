import fs from 'node:fs';
import {createRecorder} from '../../../../js/shared/v2/jobs/port/common.js';
import {createStevedoreCueProvider} from '../../../../js/shared/v2/jobs/port/stevedore.js';
import {createCraneCueProvider} from '../../../../js/shared/v2/jobs/port/crane_physics.js';
import {pilotCueProvider} from '../../../../js/shared/v2/jobs/port/pilot.js';
import {weldCues} from '../../../../js/shared/v2/jobs/port/welder.js';
import {stevedoreLog} from './stevedore_log.mjs';

const read = name => JSON.parse(fs.readFileSync(new URL('../' + name + '.json', import.meta.url), 'utf8'));

export function portFixture(plugin) {
  let seed, rank, context, events, source;
  if (plugin.id === 'boc_xep') {
    const f = read('g3b_traces').ordinary[0];
    ({seed, rank} = f); context = f.ctx; events = f.events; source = 'g3b_traces:ordinary[0]';
  } else if (plugin.id === 'lai_cau') {
    const f = read('g3c_controls');
    seed = 731; rank = 'hoc_viec'; context = f.context; events = f.perfect; source = 'g3c_controls:perfect';
  } else if (plugin.id === 'hoa_tieu') {
    const f = read('g3d_traces').profiles.find(f => f.name === 'tug-perfect');
    ({seed, rank, events} = f); context = f.context; source = 'g3d_traces:tug-perfect';
  } else {
    const f = read('g3e_traces').helper[0];
    ({seed, rank, events} = f); context = {role: f.role}; source = 'g3e_traces:helper[0]';
  }
  const task = plugin.makeTask(seed, rank, context);
  const uniformEvents = plugin.id === 'boc_xep' ? stevedoreLog(task) : null;
  const makeCueProvider = () => plugin.id === 'boc_xep' ? createStevedoreCueProvider(task) :
    plugin.id === 'lai_cau' ? createCraneCueProvider(task) :
      plugin.id === 'hoa_tieu' ? pilotCueProvider(task) : weldCues;
  const retime = inputs => {
    const recorder = createRecorder({task, cueProvider: makeCueProvider()});
    for (const e of inputs) {
      const r = recorder.record({atMs: e.atMs, kind: e.kind, payload: e.payload});
      if (r.ok !== true) throw Error('NX104 port recording: ' + JSON.stringify(r));
    }
    return recorder.snapshot().events;
  };
  let human = retime(events);
  if (uniformEvents) {
    const chock = uniformEvents.findIndex(e => e.kind === 'tap' && e.payload.c === 'chock');
    // One real chock response is 200 ms later. All payloads and every other
    // event stay identical to the accepted physical recording.
    human = retime(uniformEvents.map((e, i) => ({...e, atMs: e.atMs + (i === chock ? 200 : 0)})));
  }
  return {seed, rank, context, task, events: human, uniformEvents, makeCueProvider, retime,
    source: uniformEvents ? `NX104 stevedore_log.mjs physical recording; task metadata from ${source}` :
      `tests/v2/fixtures/${source}`, reactionKinds: ['tap', 'kd'],
    ...(plugin.id === 'hoa_tieu' ? {reactionIndices: [0], affine: {start: 120, step: 9000}} : {})};
}
