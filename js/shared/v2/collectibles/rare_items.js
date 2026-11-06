import {RARE_ITEM_IDS, RARE_ITEM_SOURCES} from './ids.js';
import {freezeData} from '../econ.js';
import {convertSide} from '../story/convert.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../clock.js';

const hasItem = (effects, id) => Array.isArray(effects) && effects.some(e => e?.kind === 'item' && e.id === id);
const time = n => Number.isSafeInteger(n) && n >= 0;
const boundary = (day, hour) => V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24;

/** The lookup plan is generated from authored content, never a second ID map. */
export const rareStorySources = Object.freeze(({sides = [], tables} = {}) => freezeData(RARE_ITEM_IDS.flatMap(entryId => {
  const source = RARE_ITEM_SOURCES[entryId];
  if (source.how !== 'side_story') return [];
  const side = sides.find(s => s.id === source.id);
  if (!side) return [];
  const converted = convertSide(side, tables), final = converted.quests.at(-1);
  const dialogue = converted.dialogues.find(d => d.id === final.steps.at(-1)?.dialogueId);
  const optionId = dialogue?.nodes.at(-1)?.options[0]?.id;
  if (!hasItem(final.v2?.effects?.[optionId], entryId.slice('so.rare.'.length))) return [];
  return [{entryId, sourceId: source.id, questId: final.id, optionId, stepId: final.steps.at(-1).id,
    dialogueId: final.steps.at(-1).dialogueId}];
})));

export const rareLandmarkRows = Object.freeze(catalog => freezeData((catalog?.rows ?? []).filter(r =>
  r.page === 'landmarks' && r.zone === 'K1' && r.waiting !== true && r.countsTowardProgress === true
).map(r => ({id: r.id, progressKey: r.progressKey ?? r.id}))));

/** NULL start is not evidence. A scheduler that has not closed a row must
 * never extend its scheduled end. All timestamps here are normalized ms. */
export const rareOccurrenceWindow = Object.freeze(occurrence => {
  if (!time(occurrence?.startedAt)) return null;
  const scheduled = Number.isSafeInteger(occurrence.gameDay) && Number.isInteger(occurrence.endHour) &&
    occurrence.endHour >= 1 && occurrence.endHour <= 24 ? boundary(occurrence.gameDay, occurrence.endHour) : NaN;
  const end = occurrence.endedAt == null ? scheduled : occurrence.endedAt;
  return Number.isFinite(end) && end > occurrence.startedAt ? Object.freeze({start: occurrence.startedAt, end}) : null;
});

function storyEvidence(row, plan, accountId) {
  if (row?.accountId !== accountId || row.status !== 'claimed' || row.questId !== plan.questId || row.cycle !== 'once') return null;
  const choices = row.choices, definition = choices?.definition;
  if (definition?.id !== plan.questId || definition.v2?.source !== 'G13c' || definition.v2.side !== plan.sourceId ||
      definition.version !== row.version || !Array.isArray(definition.steps)) return null;
  // Prose versions may change. The durable pinned definition and its final
  // acknowledgement remain authoritative; unrelated/choice rewards do not.
  const last = definition.steps?.at(-1), pinned = choices.dialogueDefinitions?.[last?.dialogueId] ??
    (choices.dialogueDefinition?.id === last?.dialogueId ? choices.dialogueDefinition : null);
  const finalNode = pinned && Array.isArray(pinned.nodes) ? pinned.nodes.at(-1) : null;
  if (pinned && (pinned.id !== last?.dialogueId || !Array.isArray(finalNode?.options) ||
      finalNode.options.length !== 1 || finalNode.options[0]?.next != null)) return null;
  const optionId = pinned ? finalNode.options[0]?.id : plan.optionId;
  if (last?.kind !== 'choice' || last.id !== plan.stepId || last.dialogueId !== plan.dialogueId ||
      optionId !== plan.optionId || !hasItem(definition.v2.effects?.[optionId], plan.entryId.slice('so.rare.'.length))) return null;
  if (choices.dialogue && (choices.dialogue.stepId !== last.id || choices.dialogue.nodeId !== null ||
      !Array.isArray(choices.dialogue.selected) || !choices.dialogue.selected.some(s => s?.optionId === optionId))) return null;
  return {questId: row.questId, cycle: row.cycle};
}

/** Pure predicate over normalized, same-account durable observations. No bus
 * fact, client boolean, wage, RNG, reducer or current time is an input rule. */
export const rareItemsForEvidence = Object.freeze(({accountId, sides = [], tables, catalog, stories = [], shifts = [],
  occurrences = [], landmarks} = {}) => {
  if (typeof accountId !== 'string' || !accountId) return freezeData({eligibleIds: [], provenance: []});
  const plans = rareStorySources({sides, tables}), provenance = [];
  const validShifts = shifts.filter(s => s?.accountId === accountId && s.status === 'done' && s.valid === true && time(s.finishedAt))
    .sort((a, b) => a.finishedAt - b.finishedAt || String(a.taskId).localeCompare(String(b.taskId)));
  for (const entryId of RARE_ITEM_IDS) {
    const source = RARE_ITEM_SOURCES[entryId];
    let sourceId, reference;
    if (source.how === 'side_story') {
      const plan = plans.find(p => p.entryId === entryId);
      if (plan) for (const row of stories) {
        reference = storyEvidence(row, plan, accountId);
        if (reference) { sourceId = source.id; break; }
      }
    } else if (source.how === 'job') {
      const shift = validShifts.find(s => s.jobId === source.job && typeof s.taskId === 'string');
      if (shift) { sourceId = source.job; reference = {taskId: shift.taskId}; }
    } else if (source.how === 'event') {
      const jobs = tables?.events?.rows?.find(e => e.id === source.event)?.jobModifiers?.map(m => m.jobId) ?? [];
      for (const shift of validShifts) {
        if (!jobs.includes(shift.jobId) || typeof shift.taskId !== 'string') continue;
        const event = occurrences.find(e => {
          if (e?.type !== source.event || typeof e.id !== 'string') return false;
          const window = rareOccurrenceWindow(e);
          return window && shift.finishedAt >= window.start && shift.finishedAt < window.end;
        });
        if (event) { sourceId = event.id; reference = {taskId: shift.taskId, occurrenceId: event.id}; break; }
      }
    } else if (source.how === 'so' && landmarks?.accountId === accountId) {
      const rows = rareLandmarkRows(catalog), keys = new Set(rows.map(r => r.progressKey));
      const confirmed = new Set(rows.filter(r => landmarks.entries?.[r.id]?.state === 'confirmed').map(r => r.progressKey));
      if (keys.size && [...keys].every(k => confirmed.has(k))) { sourceId = 'so'; reference = {page: 'landmarks', zone: 'K1'}; }
    }
    if (sourceId) provenance.push({entryId, sourceKind: source.how, sourceId, reference});
  }
  return freezeData({eligibleIds: provenance.map(p => p.entryId), provenance});
});
