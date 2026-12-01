import { createJobHost } from '../shared/v2/jobs/host.js';
import { createRunner } from './runner.js';
import { logLimits } from '../shared/v2/jobs/score_util.js';

// I1 supplies the existing authenticated session's header callback. This never
// creates another session, refreshes a stored token or reads browser storage.
export function createHttpTransport({baseUrl, authHeaders, fetch: request = globalThis.fetch, current = () => true} = {}) {
  if (typeof authHeaders !== 'function' || typeof request !== 'function' || typeof baseUrl !== 'string') throw TypeError('jobs4_transport_dependencies');
  const call = async (path, body) => {
    if (!current()) throw Error('account_changed');
    const headers = await authHeaders();
    if (!current()) throw Error('account_changed');
    if (!headers || !(headers.authorization ?? headers.Authorization)) throw Error('unauthorized');
    const response = await request(baseUrl.replace(/\/$/, '') + '/v1/jobs4' + path, {method: body === undefined ? 'GET' : 'POST',
      headers: {...headers, 'content-type': 'application/json'}, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
    const data = await response.json();
    if (!current()) throw Error('account_changed');
    if (!response.ok) throw Object.assign(new Error(data?.error ?? 'service_unavailable'), {status: response.status});
    return data;
  };
  return Object.freeze({offers: () => call(''), accept: body => call('/accept', body), finish: body => call('/finish', body),
    group: Object.freeze(Object.fromEntries(['create','join','leave','start'].map(name => [name, body => call('/group/' + name, body)])))});
}
export function createSoloTransport(adapter, {accountId = 'solo', context = () => ({canPlay: true, age: '18+'})} = {}) {
  return Object.freeze({offers: async () => ({...adapter.state(accountId, context()), jobs: adapter.offers(accountId, context())}),
    accept: async body => adapter.accept(accountId, body, context()), finish: async body => adapter.finish(accountId, body, context())});
}
export function createJobs4Client({tables, plugins = [], transport, clock, onResult} = {}) {
  const host = createJobHost({tables, plugins});
  return Object.freeze({host, transport, runner: jobId => createRunner({host, plugin: host.plugin(jobId), transport, clock,
    limits: logLimits(tables.jobs), onResult})});
}
