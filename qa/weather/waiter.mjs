// Match the shared fast queue's polling cadence; ownership, heartbeat and exclusion
// are still enforced entirely by tools/qa/gpulock.mjs.
const weatherNativeTimeout=globalThis.setTimeout;
globalThis.setTimeout=(callback,delay,...args)=>weatherNativeTimeout(callback,delay>=3000&&delay<=5000?150:delay,...args);
