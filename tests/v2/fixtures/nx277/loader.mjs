const audio = new URL('../../../../js/audio.js', import.meta.url).href;
export async function resolve(specifier, context, nextResolve) {
  const resolved = await nextResolve(specifier, context);
  if (resolved.url === audio) return {url: new URL('./audio.mjs', import.meta.url).href, shortCircuit: true};
  return resolved;
}
