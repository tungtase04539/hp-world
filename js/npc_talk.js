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

// G12c additive authored-text selector. The caller owns each NPC's recent IDs.
export const selectNpc80Line=Object.freeze((profile,ctx={})=>{
 if(!profile||!Array.isArray(profile.lines)||!Number.isFinite(ctx.hour)||ctx.hour<0||ctx.hour>=24)return Object.freeze({error:'INVALID_TALK_CONTEXT'});
 const period=ctx.hour>=4&&ctx.hour<6?'sang_som':ctx.hour<11&&ctx.hour>=6?'sang':ctx.hour>=11&&ctx.hour<13?'trua':ctx.hour>=13&&ctx.hour<18?'chieu':ctx.hour>=18&&ctx.hour<22?'toi':'dem';
 const weather=({rain:'mua',showers:'mua',drizzle:'mua',thunderstorm:'mua',clear:'nang',sunny:'nang',cold:'lanh'})[ctx.weather]??ctx.weather;
 const rank=['la','biet_mat','quen','than','tri_ky'],level=rank.indexOf(ctx.level??'la'),recent=Array.isArray(ctx.recent)?ctx.recent.slice(-3):[];
 const common=line=>line&&typeof line.id==='string'&&typeof line.vi==='string'&&typeof line.en==='string'&&Object.entries(line.ctx??{}).every(([key,v])=>key==='kind'||key==='period'?key==='kind'||v===period:key==='weather'?v===weather:key==='rel'?rank.indexOf(v)<=level:ctx[key]===v);
 let pool;
 if(ctx.kind==='rel')pool=(profile.relLines?.[ctx.level]??[]).filter(common);
 else if(ctx.kind==='gift')pool=(profile.giftLines?.[ctx.giftClass]??[]).filter(common);
 else pool=profile.lines.filter(l=>common(l)&&(!ctx.kind||l.ctx?.kind===ctx.kind));
 const exact=pool,free=pool.filter(l=>!recent.includes(l.id));let fallbackReason=null;
 if(free.length)pool=free;
 else {
  const fallback=profile.lines.filter(l=>common(l)&&['smalltalk','greet','tip'].includes(l.ctx?.kind)&&!recent.includes(l.id));
  if(fallback.length){pool=fallback;fallbackReason='eligible_authored_fallback';}
  else {pool=exact;fallbackReason='eligible_pool_exhausted';}
 }
 if(!pool?.length)return Object.freeze({error:'NO_ELIGIBLE_AUTHORED_LINE'});
 let roll;
 if(typeof ctx.random==='function')roll=ctx.random();
 else {let seed=Number.isSafeInteger(ctx.seed)?ctx.seed:0;for(const c of profile.id+':'+recent.join('|'))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;roll=((Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;}
 const line=pool[Math.min(pool.length-1,Math.max(0,Math.floor((Number.isFinite(roll)?roll:0)*pool.length)))];
 return Object.freeze({id:line.id,vi:line.vi,en:line.en,voiceRole:line.voiceRole,ctx:Object.freeze({...line.ctx}),textOnly:true,period,fallbackReason,history:Object.freeze([...recent,line.id].slice(-3))});
});
