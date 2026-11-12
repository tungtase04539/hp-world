import {getV2Enabled} from './registry.js';
import {createSoloRareItems} from './solo/rare_items.js';

const services = new WeakMap();
const unavailable = () => ({ok: false, error: 'unavailable'});
const off = Object.freeze({enabled: false, ready: Promise.resolve(), sync: async () => unavailable(), dispose() {}, whenIdle: async () => {}});
const enabled = game => (game?.v2?.getV2Enabled?.() ?? getV2Enabled()) === true;
const sameOwner = (a, b) => a?.mode === b?.mode && a?.accountId === b?.accountId && a?.epoch === b?.epoch;
function abortable(value, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { cleanup(); reject(Error('unavailable')); };
    const cleanup = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, {once: true});
    if (signal.aborted) { abort(); return; }
    Promise.resolve(value).then(v => { cleanup(); resolve(v); }, e => { cleanup(); reject(e); });
  });
}

/** I1 owns mounting and authenticated request/identity ports. No credentials,
 * network fallback, polling or implicit global localStorage are used here. */
export function startRareItems(game, ports = {}) {
  if (!enabled(game)) return off;
  const identity = ports.identity, value = identity?.();
  if (!value || !['solo', 'online'].includes(value.mode) || typeof value.accountId !== 'string' || !value.accountId) return off;
  const owner = Object.freeze({mode: value.mode, accountId: value.accountId, epoch: value.epoch});
  const existing = services.get(game);
  if (existing?.service.current() && sameOwner(existing.owner, owner)) return existing.service;
  existing?.service.dispose();
  const controller = new AbortController(), pending = new Set();
  let disposed = false, inflight, solo, again = false;
  const current = () => {
    const next = identity?.();
    return !disposed && !controller.signal.aborted && enabled(game) && sameOwner(next, owner);
  };
  const track = work => { pending.add(work); work.finally(() => pending.delete(work)).catch(() => {}); return work; };
  const service = Object.freeze({enabled: true, current, signal: controller.signal,
    sync() {
      if (!current()) { service.dispose(); return Promise.resolve(unavailable()); }
      if (inflight) { again = true; return inflight; }
      const once = async () => {
        const g16 = typeof ports.g16 === 'function' ? ports.g16() : ports.g16;
        if (owner.mode === 'online') await abortable(g16?.ready, controller.signal);
        if (!current()) return unavailable();
        let result;
        if (owner.mode === 'online') {
          if (typeof ports.request !== 'function') return unavailable();
          result = await abortable(ports.request('/v1/rare_items/sync', {method: 'GET', signal: controller.signal}), controller.signal);
        } else {
          solo ??= createSoloRareItems({...ports.solo, accountId: owner.accountId, g16: ports.g16, signal: controller.signal, isCurrent: current});
          result = await abortable(solo.reconcile(), controller.signal);
        }
        if (!current()) return unavailable();
        if (result?.ok && result.sources?.so !== 'unavailable' && typeof g16?.refresh === 'function') await abortable(g16.refresh(), controller.signal);
        return current() ? result : unavailable();
      };
      inflight = track((async () => {
        let result;
        do { again = false; result = await once(); } while (again && current());
        return result;
      })().catch(() => unavailable()).finally(() => { inflight = null; }));
      return inflight;
    },
    get ready() { return boot; },
    async whenIdle() { while (pending.size) await Promise.allSettled([...pending]); },
    dispose() {
      if (disposed) return;
      disposed = true; controller.abort(); solo?.dispose();
      ports.signal?.removeEventListener('abort', teardown);
      unsubscribe?.();
      if (services.get(game)?.service === service) services.delete(game);
    },
  });
  const teardown = () => service.dispose();
  let unsubscribe;
  ports.signal?.addEventListener('abort', teardown, {once: true});
  unsubscribe = ports.onIdentityChange?.(() => { if (!current()) service.dispose(); });
  services.set(game, {owner, service});
  if (ports.signal?.aborted) service.dispose();
  const boot = service.sync();
  return service;
}
