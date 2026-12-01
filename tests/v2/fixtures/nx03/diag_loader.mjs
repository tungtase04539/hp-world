const shim = new URL('./diag_launch.mjs', import.meta.url).href;
export async function resolve(specifier, context, next) {
  const result = await next(specifier, context);
  if (result.url.endsWith('/tools/qa/launch.mjs') && context.parentURL !== shim) return { url: shim, shortCircuit: true };
  return result;
}
