import {unlocks} from './shared/v2/npc80/rel.js';
export const stories = n => unlocks(n).story ? ['private_scene'] : [];
export const forwarding = n => ({flags: unlocks(n), title: unlocks(n).title});
// meetings and title are metadata here, with no behaviour consumer.
export const words = 'meetings title';
