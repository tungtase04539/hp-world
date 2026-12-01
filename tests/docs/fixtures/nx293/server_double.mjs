import { appendFileSync } from 'node:fs';

const state = globalThis[Symbol.for('nx293.inventory')];
const record = type => appendFileSync(process.env.NX293_EVENTS, JSON.stringify({ type }) + '\n');

export async function bootTestServer() {
  record('boot');
  state.boots++;
  if (state.gate) await state.gate.promise;
  if (state.failBoot) { state.failBoot = false; throw new Error('NX293 synthetic boot failure'); }
  state.active++;
  record('created');
  const routes = surface => {
    record(surface + '-routes');
    if (state.failGather === surface) throw new Error('NX293 synthetic route gathering failure');
    return surface === 'public' ? ['GET /nx293-ready'] : ['GET /nx293-admin'];
  };
  return { app: {
    http: { get routes() { return routes('public'); } },
    admin: { get routes() { return routes('admin'); } },
    async stop() { record('stop'); state.active--; },
  } };
}
