const baseDiag = 'file:///Users/macstudio/hp-world-work/jobs-out/NYEd/pinned-checkout/tools/diag.mjs';
const launch = new URL('../../../../tools/qa/launch.mjs', import.meta.url).href;
export async function resolve(specifier, context, next) {
  const result = await next(specifier, context);
  if (context.parentURL === baseDiag && specifier === './qa/launch.mjs') return { url: new URL('./base_diag_launch.mjs', import.meta.url).href, shortCircuit: true };
  if (context.parentURL === launch && specifier === './gpulock.mjs') return { url: new URL('./gpu_observer.mjs', import.meta.url).href, shortCircuit: true };
  return result;
}
