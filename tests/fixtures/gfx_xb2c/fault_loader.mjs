// Expose private drain state only to this test URL; production exports stay unchanged.
export async function load(url, context, next) {
  const result = await next(url, context);
  if (url.endsWith('/js/gfx/kits/runtime.js?drain-fault-test')) {
    return { ...result, source: result.source +
      '\nexport { drain as testDrain, rescan as testRescan };\n' +
      'export { enqueue as testEnqueue, workerRequest as testWorkerRequest, prepareJob as testPrepareJob };\n' +
      'export function testContextRecovery(renderer) { return installContextRecovery(renderer); }\n' +
      'export function testSession(value) { session = value; }\n' };
  }
  return result;
}
