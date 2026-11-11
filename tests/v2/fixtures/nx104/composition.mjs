import {createI1JobComposition} from '../../../../server/src/game/v2/integration/jobs.js';

export const NX104_NOW = Date.UTC(2026, 10, 11, 3);

// Build the real I1 catalog. Every service/DB lookup is a test failure; none is
// needed to construct it. Weather is the one asynchronous production input.
export async function composition() {
  const app = {
    has: () => false,
    get: name => { throw Error('NX104 unexpected service: ' + name); },
    nowMs: () => NX104_NOW,
    get db() { throw Error('NX104 unexpected DB access'); },
  };
  const weather = {snapshot: () => ({
    weather: {kind: 'clear', key: 'clear', rain: false}, state: {wind: 0},
  })};
  return createI1JobComposition(app, {weather});
}
