export * from './clock.js';
export * from './econ.js';
export * from './own.js';
export * from './services.js';
export * from './needs.js';
export * from './ids.js';
export * from './jobs_api.js';
/** @typedef {{get: (key: string) => unknown, set: (key: string, value: unknown) => unknown, tx: (fn: Function) => unknown}} SoloStore */
export const assertSoloStore = Object.freeze(obj => obj && ['get','set','tx'].every(k=>typeof obj[k]==='function')
  ? true : Object.freeze({ok:false,code:'invalid_solo_store'}));
