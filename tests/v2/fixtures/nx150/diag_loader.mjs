const diag = new URL('../../../../tools/diag.mjs', import.meta.url).href;
const launch = new URL('../../../../tools/qa/launch.mjs', import.meta.url).href;
export async function resolve(specifier, context, next) {
  const result = await next(specifier, context);
  if (context.parentURL === diag && specifier === './qa/launch.mjs') return { url: new URL('./diag_launch.mjs', import.meta.url).href, shortCircuit: true };
  if (context.parentURL === launch && specifier === './gpulock.mjs') return { url: new URL('./gpu_observer.mjs', import.meta.url).href, shortCircuit: true };
  return result;
}
