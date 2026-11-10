// Observe G2's existing post-commit callback in both BASE and candidate.
// No task, score, payment or event condition is replaced.
export async function load(url,context,nextLoad){
 const loaded=await nextLoad(url,context);
 if(url.endsWith('/js/v2/solo/jobs4.js')){
  const source=String(loaded.source),anchor='rng, onEvent, flags = {}';
  if(source.split(anchor).length!==2)throw Error('nx02_g2_observer_anchor');
  return {...loaded,source:source.replace(anchor,'rng, onEvent = (kind, payload) => globalThis.__nx02ShiftEvents.push({kind, payload}), flags = {}')};
 }
 return loaded;
}
