import {readFileSync} from 'node:fs';
import {fromInterim} from '../../../js/shared/v2/npc80/convert.js';
import {npcStateAt} from '../../../js/shared/v2/npc_schedule.js';
import {createStreetShelter} from '../../../js/shared/v2/npc80/shelter.js';
import {streetScheduleForDay} from '../../../js/shared/v2/world/street.js';
import {zoneOf} from '../../../js/shared/v2/world/objects.js';
import {musicianPlugin} from '../../../js/shared/v2/jobs/service/musician.js';
import {gameTime, gameHourFloat, GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../../js/shared/v2/clock.js';

const read = name => JSON.parse(readFileSync(new URL('../../../content/v2/' + name + '.json', import.meta.url)));
const lead = read('npc_index').rows.find(row => row.id === 'npc.n04_chi_mai');
const record = fromInterim(read('npc/n04_chi_mai'), lead);
const tables = Object.fromEntries(['jobs','economy','ranks','events','objects','world_v2','transit_geo'].map(k => [k, read(k)]));
export const festivalData = {policy: read('street_help'), tables, records: [record], anchors: read('npc80/anchors'), paths: read('npc80/paths')};
const shelter = createStreetShelter(tables);
export const maiAt = (at, raining = false) => npcStateAt(record, festivalData.anchors, festivalData.paths,
  {...gameTime(at), hourFloat: gameHourFloat(at)}, {raining, shelter});

export function nextFestival(after) {
  const duration = musicianPlugin.makeTask('chapter-matrix', 'hoc_viec').durationMs;
  const firstDay = gameTime(after).day;
  for (let day = firstDay; day < firstDay + 200; day++) {
    for (const row of streetScheduleForDay(tables, 'K1', day).filter(r => r.type === 'dem_nhac')) {
      for (let hour = Math.max(17, row.startHour) + 0.1; hour < Math.min(23, row.endHour); hour += 0.25) {
        const at = Math.ceil(V2_CLOCK_EPOCH_MS + (day + hour / 24) * GAME_DAY_S * 1000);
        if (at <= after || gameHourFloat(at + duration) >= row.endHour || gameTime(at + duration).day !== day) continue;
        if ([at, at + duration].every(ms => [true, false].every(rain => {
          const mai = maiAt(ms, rain);
          return mai.talkable && zoneOf(tables, mai.x, mai.z) === 'K1';
        }))) return {row, at};
      }
    }
  }
  throw Error('No playable G15 music night within the test window');
}
export function musicInputs(task) {
  const tap = (cue, kind, payload) => ({atMs: cue.targetAtMs, reactionMs: cue.targetAtMs - cue.scheduledMs, kind, payload});
  return [...task.stimuli.map(b => tap(b, 'tap', {beatId: b.id, lane: b.lane})), tap(task.completion, 'complete', {})];
}
