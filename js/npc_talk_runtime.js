import { on } from './gamehooks.js';
import { selectNpcTalk } from './npc_talk.js';
import { TALK_AGES } from './npc_talk_data.js';

let provider = () => ({});
let outfitUntil = 0;
const sessionStarted = Date.now();
let slangEnabled = true;
// Explicit integration surface for wardrobe modules; no polling or stored player data.
on('npcTalkOutfitChanged', active => { outfitUntil = active === false ? 0 : Date.now() + 10 * 60000; });
on('npcTalkSlangEnabled', value => { slangEnabled = value === true; });
export function setNpcTalkContext(fn) { provider = fn; }
export function everydayTalk(role, speaker, npcFacts = {}) {
  const now = Date.now();
  const context = provider();
  return selectNpcTalk(role, speaker, { ...context, now, slangEnabled,
    newPlayer:context.newPlayer === true && now - sessionStarted < 10 * 60000,
    newOutfit: now < outfitUntil, ...npcFacts, npcAge:npcFacts.npcAge ?? TALK_AGES[role] });
}
