import { appendFileSync, readFileSync } from 'node:fs';

const HELPER = new URL('../../../../server/test/helpers/client.mjs', import.meta.url).href;
const TARGET = new URL('../../nx141_van_hanh_v2_refs.test.mjs', import.meta.url).href;
const events = process.env.NX293_EVENTS;
const record = type => appendFileSync(events, JSON.stringify({ type }) + '\n');

export async function resolve(specifier, context, nextResolve) {
  if (process.env.NX293_MODE === 'synthetic' && specifier === 'node:test' && context.parentURL === TARGET) {
    return { url: 'nx293:suppressed-test', shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === 'nx293:suppressed-test') {
    record('suppressed-test');
    return { format: 'module', shortCircuit: true, source: 'export default function suppressRegistration() {}' };
  }
  if (url !== HELPER) return nextLoad(url, context);
  record('helper-import');
  if (process.env.NX293_MODE === 'synthetic') {
    return { format: 'module', shortCircuit: true,
      source: readFileSync(new URL('./server_double.mjs', import.meta.url), 'utf8') };
  }
  const original = JSON.stringify(HELPER + '?nx293-original');
  return { format: 'module', shortCircuit: true, source: `
    import { appendFileSync } from 'node:fs';
    import { bootTestServer as boot } from ${original};
    export * from ${original};
    const record = type => appendFileSync(process.env.NX293_EVENTS, JSON.stringify({type}) + '\\n');
    export async function bootTestServer(...args) {
      record('boot');
      const server = await boot(...args);
      record('created');
      const stop = server.app.stop.bind(server.app);
      server.app.stop = async (...args) => { record('stop'); return stop(...args); };
      return server;
    }
  ` };
}
