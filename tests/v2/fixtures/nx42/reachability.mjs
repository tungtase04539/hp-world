// Report-only data audit. This never edits NPC records, anchors or weather.
import { loadQuest3Content } from '../../../../server/src/game/quest3_engine.js';
import { loadV2StoryContent } from '../../../../server/src/game/quest3_world.js';
import { npcStateAt } from '../../../../js/shared/v2/npc_schedule.js';
import { inPlayDisc, landOk } from '../../../../js/shared/move.js';
import { content as npcContent } from '../g12_content.mjs';

const content = await loadV2StoryContent(await loadQuest3Content()), source = npcContent();
const quests = Object.values(content).flatMap(part => part?.quests ?? []).filter(q => q.v2);
const targets = q => [q.giver, ...q.steps.flatMap(step => [step, ...(step.anyOf ?? [])].map(branch => branch.target))].filter(Boolean);
const ids = [...new Set(quests.flatMap(targets).map(t => t.npcId).filter(id => /^npc\.n\d{2}_[a-z0-9_]+$/.test(id)))].sort();
const reachable = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.z) && inPlayDisc(p.x, p.z) && landOk(p.x, p.z);
const npcs = ids.map(id => {
  const record = source.records.find(r => r.id === id);
  const blocks = record.schedule.flatMap((block, index) => block.activity === 'sleep' ? [] : [{ index, from: block.from, to: block.to, activity: block.activity,
    ...Object.fromEntries(['dry', 'wet'].map(weather => {
      const anchorId = source.anchors.npcs[id].blocks[index][weather], p = source.anchors.points[anchorId];
      return [weather, { anchorId, x: p?.x, z: p?.z, inPlayDisc: inPlayDisc(p?.x, p?.z), landOk: landOk(p?.x, p?.z), reachable: reachable(p) }];
    })) }]);
  return { id, questIds: quests.filter(q => targets(q).some(t => t.npcId === id)).map(q => q.id), blocks,
    noReachableAwakeDry: !blocks.some(b => b.dry.reachable), noReachableAwakeWet: !blocks.some(b => b.wet.reachable) };
});
const rain = npcs.flatMap(npc => npc.blocks.map(block => {
  const { index, from, to, activity, dry, wet } = block, hourFloat = (from + to) / 2;
  const record = source.records.find(r => r.id === npc.id);
  const dryState = npcStateAt(record, source.anchors, source.paths, { day: 0, hourFloat }, { raining: false });
  const wetState = npcStateAt(record, source.anchors, source.paths, { day: 0, hourFloat }, { raining: true });
  const anchorDistanceM = Math.hypot(wet.x - dry.x, wet.z - dry.z), wetAnchorToDryServerM = Math.hypot(wet.x - dryState.x, wet.z - dryState.z);
  return { id: npc.id, index, from, to, activity, dry, wet, anchorDistanceM, hourFloat,
    dryServerPosition: { x: dryState.x, z: dryState.z, moving: dryState.moving }, wetClientPosition: { x: wetState.x, z: wetState.z, moving: wetState.moving },
    wetClientAtAnchor: Math.hypot(wetState.x - wet.x, wetState.z - wet.z) < 1e-9,
    wetAnchorToDryServerM, rejectedAtWetAnchor: !reachable(dryState) || !dryState.talkable || wetAnchorToDryServerM > 4,
    rejectedAtWetClientPosition: !reachable(dryState) || !dryState.talkable || Math.hypot(wetState.x - dryState.x, wetState.z - dryState.z) > 4 };
}));
console.log(JSON.stringify({ referencedCanonicalCount: ids.length, npcs, noReachable: npcs.filter(n => n.noReachableAwakeDry || n.noReachableAwakeWet).map(n => n.id),
  rain: { server: 'worldclock.weather(at).intensity = 0 (fixed clear)', client: 'npcRain: weather.current.precipitation > .15',
    anchorDifferencesOver4m: rain.filter(r => r.anchorDistanceM > 4), rejectedAtWetClientPosition: rain.filter(r => r.rejectedAtWetClientPosition), allAwakeBlocks: rain } }, null, 2));
