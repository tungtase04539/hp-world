import {registerHooks} from 'node:module';

// Explicit, in-memory mutation testing only. Never write production sources,
// change a policy table, or silently enable an injected fault in normal runs.
export const injection = process.env.NX104_INJECT ?? 'none';
if (!['none', 'timing', 'fake-plugin', 'removed-adapter', 'duplicate-adapter'].includes(injection)) {
  throw Error('NX104 unknown injected fault: ' + injection);
}
let replacements = 0;
if (injection === 'timing') {
  const guard = "if(events.some(e=>e.reactionMs<policy.minReactionMs)) flags.push('reaction');";
  registerHooks({load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (!url.endsWith('/js/shared/v2/jobs_api.js')) return loaded;
    const source = String(loaded.source);
    if (!source.includes(guard)) throw Error('NX104 timing injection target changed');
    replacements++;
    return {...loaded, source: source.replace(guard, guard.replace('if(', 'if(false && '))};
  }});
}
export const injectedGuardCount = () => replacements;
