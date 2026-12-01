// Owner: NX149. G0c discovers this before world_v2; all services are lazy.
import fs from 'node:fs';
import { fromInterim } from '../../../../../js/shared/v2/npc80/convert.js';
import { createStreetHelp } from '../street_help.js';
import { resolveV2Enabled } from '../registry.js';
import { isUuid } from '../../../chat/util.js';
import { httpError } from '../../../http/router.js';

function loadContent() {
  const read = file => JSON.parse(fs.readFileSync(new URL('../../../../../' + file, import.meta.url), 'utf8'));
  const index = read('content/v2/npc_index.json');
  const records = index.rows.map(row => {
    const record = fromInterim(read(row.interimFile), row);
    if (record.error) throw Error('npc_content_invalid:' + row.id);
    return record;
  });
  const names = ['jobs', 'economy', 'ranks', 'events', 'world_v2', 'world_copy', 'objects', 'transit_geo'];
  return { policy: read('content/v2/street_help.json'), records,
    anchors: read('content/v2/npc80/anchors.json'), paths: read('content/v2/npc80/paths.json'),
    tables: Object.fromEntries(names.map(name => [name, read(`content/v2/${name}.json`)])) };
}

export async function register(app, ctx = {}) {
  if (!resolveV2Enabled(app, ctx)) return;
  let service, stopped = false, stopping;
  const ensure = () => {
    if (stopped) throw httpError(503, 'SERVICE_STOPPED');
    return service ??= createStreetHelp({ app, data: loadContent });
  };
  const stop = () => {
    if (!stopping) { stopped = true; stopping = service?.stop() ?? Promise.resolve(); }
    return stopping;
  };
  const boundary = operation => async req => {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    try {
      const account = await app.db.one('SELECT status FROM accounts WHERE id=$1', [claims.sub]);
      if (account?.status !== 'active') throw httpError(401, 'unauthorized');
      const result = await ensure()[operation](claims.sub, req.json);
      if (!result.ok) throw httpError(({ BAD_REQUEST: 400, NOT_ELIGIBLE: 403, NO_SESSION: 403,
        SERVICE_STOPPED: 503, INVALID_TIME: 503 })[result.code] ?? 409, result.code);
      return result;
    } catch (error) {
      if (error.status) throw error;
      throw httpError(503, 'service_unavailable');
    }
  };
  try {
    app.onStop(stop);
    app.provide('streetHelp', Object.freeze({ start: (id, intent) => ensure().start(id, intent),
      submit: (id, intent) => ensure().submit(id, intent), stop }));
    for (const operation of ['start', 'submit']) app.http.post('/v1/street-help/' + operation, boundary(operation), { bodyLimit: 65536 });
  } catch (error) { await stop(); throw error; }
  return Object.freeze({ stop });
}
