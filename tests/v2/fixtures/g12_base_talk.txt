import { TALK_ROLES, STORY_ROLES, YOUNG_TALK } from './npc_talk_data.js';

export function vietnamPeriod(now = Date.now()) {
  const hour = new Date(now + 7 * 3600000).getUTCHours();
  return hour >= 5 && hour < 11 ? 'morning' : hour < 14 && hour >= 11 ? 'noon'
    : hour >= 14 && hour < 18 ? 'afternoon' : hour >= 18 && hour < 22 ? 'evening' : 'late';
}

export function talkWeather(weather, period) {
  if (['drizzle','showers','thunderstorm','rain'].includes(weather?.state ?? weather)) return 'rain';
  if (weather?.wind >= .5 || ['cold','wind'].includes(weather?.state ?? weather)) return 'wind';
  if (['clear','sunny'].includes(weather?.state ?? weather) && ['morning','noon','afternoon'].includes(period)) return 'sunny';
  return undefined;
}

export function matchesTalk(line, context) {
  return Object.entries(line.when).every(([key, value]) => key === 'quest'
    ? value === 'active' ? typeof context.quest === 'string' && context.quest.length > 0 : context.quest === value
    : context[key] === value);
}

// Created once per controller. Selection is event-driven, no timer or frame callback.
// Bounded memory; also avoid adjacent identical text across different nearby speakers.
export function createTalkSelector({ random = Math.random, maxSpeakers = 256 } = {}) {
  const previous = new Map();
  let lastText = '';
  return function selectTalk(role, speaker, context = {}) {
    const resolved = Object.hasOwn(STORY_ROLES, role) ? STORY_ROLES[role] : role;
    const pool = Object.hasOwn(TALK_ROLES, resolved) ? TALK_ROLES[resolved] : TALK_ROLES['37'];
    const period = vietnamPeriod(context.now);
    const facts = { ...context, period, weather: talkWeather(context.weather, period) };
    const young = ['34','35'].includes(role) && Number.isFinite(context.npcAge) && context.npcAge >= 15 && context.npcAge <= 27;
    const slangAllowed = young && context.slangEnabled === true && context.important !== true
      && context.newPlayer !== true && !context.quest && context.riding !== true
      && (context.now ?? Date.now()) < Date.UTC(2027, 3, 24);
    const eligible = [...pool, ...(young ? YOUNG_TALK : [])].filter(line => matchesTalk(line, facts));
    const rendered = eligible.map(line => line.slang && !slangAllowed
      ? { ...line, vi:line.standardVi, en:line.standardEn, slang:undefined } : line);
    const available = rendered.filter(line => line.id !== previous.get(speaker) && line.vi !== lastText);
    // Every supported role has multiple unconditional lines, so this is always non-empty.
    const contextual = available.filter(line => Object.keys(line.when).length > 0);
    const choices = contextual.length && random() < .7 ? contextual : available;
    const roll = random();
    const line = choices[Math.min(choices.length - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * choices.length)))];
    previous.delete(speaker);
    previous.set(speaker, line.id);
    if (previous.size > maxSpeakers) previous.delete(previous.keys().next().value);
    lastText = line.vi;
    return { ...line, situation:'everyday', textOnly:true };
  };
}

export const selectNpcTalk = createTalkSelector();
