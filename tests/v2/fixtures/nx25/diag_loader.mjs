export async function resolve(specifier, context, next) {
  if (specifier === './qa/launch.mjs' && context.parentURL?.endsWith('/tools/diag.mjs')) {
    return { url: new URL('./diag_session.mjs', import.meta.url).href, shortCircuit: true };
  }
  return next(specifier, context);
}
