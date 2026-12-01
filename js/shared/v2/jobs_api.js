import { ruleFunction, freezeData, ruleError } from './econ.js';
import { validId } from './ids.js';
export const definePlugin = ruleFunction(p => {
  if(!p||!validId('job',p.id)||!['port','food','transport','service'].includes(p.group)||!Array.isArray(p.roles)||!p.roles.length||
    p.roles.some(r=>typeof r!=='string'||!/^[a-z][a-z0-9_]*$/.test(r))||new Set(p.roles).size!==p.roles.length||
    !['makeTask','score','minDurationS'].every(k=>typeof p[k]==='function')) return ruleError('invalid_plugin');
  return Object.freeze({...p,roles:Object.freeze([...p.roles]),makeTask:Object.freeze(p.makeTask),score:Object.freeze(p.score),minDurationS:Object.freeze(p.minDurationS)});
});
// Event envelope: atMs from task start; reactionMs from an evidenced stimulus.
export const scoreLog = ruleFunction((table, plugin, events, task) => {
  const flags=[], policy=table?.validation;
  if(!policy || !definePlugin(plugin).id || !Array.isArray(events) || events.length<2 || events.some(e=>!e||!Number.isFinite(e.atMs)||e.atMs<0||!Number.isFinite(e.reactionMs)||e.reactionMs<0)) return ruleError('invalid_log');
  let minimum, scored;
  try { minimum=plugin.minDurationS(task); scored=plugin.score(freezeData(structuredClone(events)),freezeData(structuredClone(task))); }
  catch { return ruleError('plugin_error'); }
  if(!Number.isFinite(minimum)||minimum<0||!scored||typeof scored.valid!=='boolean'||!Number.isFinite(scored.quality)||!Array.isArray(scored.flags)||scored.flags.some(f=>typeof f!=='string')) return ruleError('invalid_score');
  if(events.at(-1).atMs/1000<minimum) flags.push('too_short');
  if(events.some(e=>e.reactionMs<policy.minReactionMs)) flags.push('reaction');
  const intervals=events.slice(1).map((e,i)=>e.atMs-events[i].atMs);
  if(intervals.some(n=>n<=0)) flags.push('event_order');
  if(intervals.length>=policy.minIntervalsForJitter) {
    const mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
    const deviation=Math.sqrt(intervals.reduce((a,b)=>a+(b-mean)**2,0)/intervals.length);
    if(deviation<policy.minIntervalStddevMs) flags.push('zero_jitter');
  }
  return freezeData({quality:Math.max(.8,Math.min(1.25,scored.quality)),valid:scored.valid&&flags.length===0,flags:[...scored.flags,...flags]});
});
