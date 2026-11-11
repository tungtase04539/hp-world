const consumers = new Set([
  new URL('../../ld_queue_server.test.mjs', import.meta.url).href,
  new URL('../../ld_queue_frontage.test.mjs', import.meta.url).href,
]);
export async function resolve(specifier, context, nextResolve) {
  if (consumers.has(context.parentURL) && specifier === '../server/test/core_util.mjs') {
    return { url: new URL('./observed-core.mjs', import.meta.url).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
