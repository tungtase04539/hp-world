import { chapterQuestId } from '../shared/v2/story/ids.js';
import {v2Online,v2Account,v2BindingEnabled} from './net_binding.js';

// justChosen is a transient client transition, never part of the HTTP body.
// An origin read from a saved session always takes the stable 'none' branch.
export function firstHourStep({ v2, online, originState, legacy, onboarding, returning } = {}) {
  if (!v2 || originState?.available === false || online && !originState) return 'none';
  const existing = legacy ?? originState?.legacyAccount ?? (!!returning || onboarding?.finished === true);
  if (originState?.origin) return originState.justChosen === true && !existing && !returning ? 'ch0' : 'none';
  return originState?.pickerShown ? 'none' : 'picker';
}

/** Route client, with the same Bearer-token helper used by the existing net
 * phone APIs. Fetch/token/reqId are injected for offline contract tests. */
export function createOriginClient({ fetch: http = globalThis.fetch, getAccess, base = '', reqId, current = () => true, log = message => console.warn(message) } = {}) {
  let value = null, warned = false, issued = 0, committed = 0, sequence = Math.floor(Math.random() * 65536);
  const nextId = reqId ?? (() => (sequence = (sequence + 1) & 65535));
  function commit(gen, next) {
    if (next?.available === false) {
      if (gen <= committed) return;
    } else if (next?.origin == null) {
      if (gen <= committed || value?.origin != null) return;
    } else if (gen <= committed && (value?.origin != null || value?.available === false)) return;
    value = next;
    committed = Math.max(committed, gen);
  }
  async function request(path, body, gen) {
    try {
      if (!current()) return { ok: false, error: 'account_changed' };
      const access = await getAccess?.(), token = typeof access === 'string' ? access : access?.token;
      if (!current()) return { ok: false, error: 'account_changed' };
      if (!token) return { ok: false, error: 'unauthorized' };
      const response = await http(base + path, { method: body ? 'POST' : 'GET',
        headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(5000), cache: 'no-store', credentials: 'omit' });
      if (!current()) return { ok: false, error: 'account_changed' };
      if (response.status === 404) {
        commit(gen, { origin: null, available: false });
        if (!warned) { warned = true; log('[v2 origin] unavailable (404)'); }
        return { ok: false, status: 404, error: 'not_found' };
      }
      const data = await response.json();
      if (!current()) return { ok: false, error: 'account_changed' };
      if (!response.ok) return { ok: false, status: response.status, error: data.error };
      commit(gen, data);
      return { ok: true, data };
    } catch (_) { return { ok: false, error: 'network' }; }
  }
  const client = {
    current,
    state: () => value,
    refresh() {
      const gen = ++issued;
      return request('/v1/origin', undefined, gen);
    },
    async choose(origin) {
      const gen = ++issued;
      const result = await request('/v1/origin/choose', { origin, reqId: nextId() }, gen);
      if (result.status === 409) {
        const stored = await request('/v1/origin', undefined, gen);
        return stored.ok ? { ...stored, conflict: true } : stored;
      }
      return result;
    },
  };
  return Object.freeze(client);
}

export async function onlineOrigin(ctx) {
  const device=v2BindingEnabled(ctx)&&!v2Online(ctx);
  // The server rejects origin with 404 when quest3 is disabled. Its negotiated
  // capability is already available locally; do not probe that optional route.
  if(device||ctx.net?.quest3?.enabled?.()===false){
    const state=Object.freeze({available:false,origin:null,reason:device?'device_origin_not_ready':'server_origin_unavailable'});
    return Object.freeze({state:()=>state,refresh:async()=>({ok:true,data:state})});
  }
  // G0b does not expose its private session or a generic authenticated request.
  // Reuse createSession's shared-storage/refresh-lock implementation, without
  // creating an account, copying tokens or adding any storage key.
  const [{ createSession }, { resolveServer }] = await Promise.all([import('../net/session.js'), import('../server-config.js')]);
  const config = ctx.net?.cfg??resolveServer();
  if (!config || config.untrusted) return Object.freeze({ state: () => ({ available: false, origin: null }) });
  const session = createSession(config), account = v2Account(ctx) ?? session.account?.id;
  return createOriginClient({ base: config.http, getAccess: () => session.accessToken(),
    current: () => !!account && session.account?.id === account && v2Online(ctx) && v2Account(ctx) === account });
}

export async function startFirstHour(ctx, deps = {}) {
  if (!deps.v2) return { step: 'none', destroy() {} };
  const origin = deps.origin;
  if (deps.online && origin.state()?.available !== false) {
    const result = await origin.refresh?.();
    if (result && !result.ok && result.status !== 404) throw new Error('origin_state_unavailable');
  }
  const state = origin.state(), legacy = state?.legacyAccount ?? deps.legacy ?? !!ctx.returning;
  const step = firstHourStep({ v2: true, online: deps.online, originState: state, legacy, returning: ctx.returning, onboarding: deps.onboarding });
  if (step !== 'picker') return { step, destroy() {} };
  let dispose = () => {}, closed = false;
  const destroy = () => { if (!closed) { closed = true; dispose(); } };
  const onChosen = async (chosen, result = {}) => {
    if (closed) return;
    destroy();
    deps.onChosen?.(chosen);
    // A conflict refresh displays the stored card; it must never launch ch0.
    const next = firstHourStep({ v2: true, originState: { ...chosen, justChosen: !result.conflict }, legacy,
      returning: ctx.returning, onboarding: deps.onboarding });
    if (next === 'ch0') await deps.openStory(chapterQuestId(`ch0_${chosen.origin}.s01`), true);
  };
  if (deps.showPicker) {
    const cleanup = await deps.showPicker({ origin, tables: deps.tables, legacy, onChosen });
    if (typeof cleanup === 'function') dispose = cleanup;
  }
  else {
    const { mount } = await import('../phone/origin.js');
    const host = document.createElement('div'); host.className = 'v2-origin-layer'; document.body.append(host);
    const cleanup = mount(host, { game: ctx, lang: deps.lang ?? 'vi', solo: !deps.online }, { origin, tables: deps.tables, legacy, onChosen, preloaded: true });
    dispose = () => { cleanup(); host.remove(); };
  }
  if (closed) dispose();
  return { step, destroy };
}
