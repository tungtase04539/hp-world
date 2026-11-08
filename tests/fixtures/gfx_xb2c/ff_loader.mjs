import fs from 'node:fs';

export async function load(url, context, next) {
  const result = await next(url, context);
  if (url.endsWith('/js/gfx/kits/runtime.js?ff-test')) return { ...result, source:
    (process.env.XB2C_TEST_RUNTIME ? fs.readFileSync(process.env.XB2C_TEST_RUNTIME, 'utf8') : result.source) +
    '\nexport { geometry as testGeometry, warmKitVariants as testWarm, publish as testPublish, installContextRecovery as testRecovery, drain as testDrain };' +
    '\nexport const testWorldDepth = (...args) => warmWorldDepth(...args);' +
    '\nexport const testPrepareJob = job => typeof prepareJob === "function" ? prepareJob(job) : Promise.resolve(null);' +
    '\nexport { startFade as testStartFade };' +
    '\nexport const testBatchLibrary = kind => typeof kitBatchLibrary === "function" ? kitBatchLibrary(kind) : session.library;' +
    '\nexport const testSignPlacement = (a,r) => typeof signPlacement === "function" ? signPlacement(a,r) : null;' +
    '\nexport const testInstallSigns = () => { if (typeof installSignAlignment === "function") installSignAlignment(); };' +
    '\nexport { fault as testFault, off as testOff };' +
    '\nexport const testReplacement = (index, enabled) => { if (typeof setReplacement === "function") setReplacement(index, enabled); };' +
    '\nexport const testFinishWarm = async () => { if (typeof finishWarmup === "function") return finishWarmup(); await warmKitVariants(); };' +
    '\nexport function testSession(value) { session = value; }\n' };
  return result;
}
