import {v2Online,v2NpcAccount} from './net_binding.js';
import { v2Requested } from './flag.js';
import * as registryModule from './registry.js';
import { streetEventsAt } from '../shared/v2/world/street.js';
import { streetHelpLead } from '../shared/v2/world/street_help.js';
import { zoneOf } from '../shared/v2/world/objects.js';
import { createSoloStreetHelp, listSoloStreetHelpSuccesses } from './solo/street_help.js';

const identity = game => v2NpcAccount(game);
const enabled = game => typeof game.v2?.getV2Enabled === 'function' ? game.v2.getV2Enabled() === true :
  game.v2?.buildFlag === true || v2Requested(game.v2?.search ?? globalThis.location?.search ?? '');
const occurrenceKeys = ['id', 'type', 'zone', 'gameDay', 'startHour', 'endHour'];
const occurrenceIdentity = row => Object.fromEntries(occurrenceKeys.map(key => [key, row[key]]));
const sameOccurrence = (a, b) => occurrenceKeys.every(key => a?.[key] === b?.[key]);
const unavailable = () => new Error('street_help_unavailable');

function abortable(promise, signal) {
  if (signal.aborted) return Promise.reject(unavailable());
  return new Promise((resolve, reject) => {
    const abort = () => { signal.removeEventListener('abort', abort); reject(unavailable()); };
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve(promise).then(value => { signal.removeEventListener('abort', abort); resolve(value); },
      error => { signal.removeEventListener('abort', abort); reject(error); });
  });
}

/** World owns installation, prompts and the clock; I1/NPC own identity and the
 * store. Readiness and all job content are borrowed only after a live action. */
export function startStreetHelpUI(game, options = {}) {
  const { ctx, hooks, registry = registryModule, whenV2Ready = registryModule.whenV2Ready,
    document: doc = globalThis.document, fetch: fetchJSON = globalThis.fetch } = options;
  if (!enabled(game) || !ctx?.prompt || !hooks?.on) return Object.freeze({ dispose() {} });
  const online = v2Online(game) === true, accountId = identity(game);
  if (typeof accountId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(accountId)) return Object.freeze({ dispose() {} });
  const promptIds = new Set(), releases = [], finished = new Set();
  let disposed = false, active = null, binding = null, content = null, probingModal = false;
  const lang = doc?.documentElement?.lang === 'en' ? 'en' : 'vi', en = lang === 'en';
  const text = (vi, english) => lang === 'en' ? english : vi;
  const helpLabel = offer => offer.occurrence.type === 'dem_nhac' ?
    text('Đệm nhạc', 'Play accompaniment') : text('Giúp sửa xe', 'Help repair the vehicle');
  const hobbyActive = () => ['hobby-active', 'kite-active'].some(name => doc?.body?.classList?.contains(name) === true);
  const raining = () => {
    const precipitation = game.weather?.current?.precipitation;
    return Number.isFinite(precipitation) ? precipitation > .15 : null;
  };
  const hide = () => { for (const id of promptIds) ctx.prompt.hide(id); promptIds.clear(); };
  function current() {
    if (disposed) return false;
    let live = false;
    try {
      live = enabled(game) && (v2Online(game) === true) === online && identity(game) === accountId &&
        (!binding || binding.current() === true);
    } catch { /* A failed lease is terminal. */ }
    if (!live) dispose();
    return live;
  }
  function close(restoreFocus = true) {
    const item = active;
    if (!item) return;
    active = null; item.controller.abort();
    item.producer?.dispose(); item.mount?.dispose();
    for (const release of item.releases.splice(0).reverse()) release();
    const restore = item.root.contains(doc.activeElement);
    item.root.remove();
    if (restoreFocus && restore && item.previous?.isConnected) item.previous.focus?.({ preventScroll: true });
  }
  function dispose() {
    if (disposed) return;
    disposed = true; hide(); close();
    for (const release of releases.splice(0).reverse()) release();
  }
  const owns = item => current() && active === item && !item.controller.signal.aborted &&
    (!item.ready || item.ready.current?.() === true) && (!item.producer || item.producer.current());
  const check = item => {
    if (!owns(item)) { if (active === item) close(); throw unavailable(); }
    if (busy()) { close(false); throw unavailable(); }
  };
  const listen = (item, target, name, fn) => {
    target.addEventListener(name, fn); item.releases.push(() => target.removeEventListener(name, fn));
  };
  const node = (tag, label, className = '') => {
    const element = doc.createElement(tag); element.className = className;
    if (label !== undefined) element.textContent = label;
    return element;
  };
  function ensureCss() {
    // Same stylesheet the mechanic frame loads, needed earlier for the preparing/error states.
    if (doc.head?.querySelector?.('[data-g6-service-css]')) return;
    const link = doc.createElement('link'); link.rel = 'stylesheet';
    link.href = new URL('../../css/v2/service.css', import.meta.url).href; link.setAttribute('data-g6-service-css', ''); doc.head?.append(link);
  }
  function message(item, label, retry) {
    if (!owns(item)) return;
    item.status.replaceChildren(node('p', label));
    item.status.setAttribute('role', 'status');
    if (retry) {
      const button = node('button', undefined, 'g6-secondary'); button.type = 'button'; button.textContent = text('Thử lại', 'Retry');
      listen(item, button, 'click', () => { if (owns(item) && !item.sending) void retry(); }); item.status.append(button);
    }
  }
  function busy() {
    // Exclude our own registration while querying the host's modal registry.
    // Standalone first-hour dialogs also expose aria-modal without registering.
    const previous = probingModal; probingModal = true;
    try {
      const state = ctx.uiState?.();
      if (!state || state.unavailable || state.minigame || state.dialogue || state.currentJob || hobbyActive() ||
        game.pState?.mounted || game.pState?.sit || game.ui?.isAnyModalOpen?.()) return true;
      return [...(doc?.body?.querySelectorAll('dialog[open],[aria-modal="true"]') ?? [])].some(element =>
        !active?.root.contains(element) && !element.hidden && element.getAttribute('aria-hidden') !== 'true' &&
        !element.closest?.('[hidden],.hidden') && (typeof element.getClientRects !== 'function' || element.getClientRects().length > 0));
    } finally { probingModal = previous; }
  }
  function snapshot() {
    if (online) return game.npc80?.snapshot?.();
    const npc = registry.solo('npc');
    if (!npc || !Object.hasOwn(npc, 'accountId') || npc.accountId !== accountId || npc.current?.() !== true) return null;
    // Capture one adapter generation. Replacements cannot redirect pending work.
    if (!binding) binding = npc;
    if (binding !== npc) { dispose(); return null; }
    return npc.state?.();
  }
  function offers() {
    const state = snapshot(), p = ctx.player.pos(), now = ctx.nowMs();
    if (state?.status !== 'ready' || !Array.isArray(state.records) || !Array.isArray(state.states) || !p || raining() === null) return [];
    const zone = zoneOf(ctx.tables, p.x, p.z), rows = streetEventsAt(ctx.tables, zone, now);
    if (!Array.isArray(rows)) return [];
    // A finished or expired occurrence is never offered again (replaying its reservation cannot succeed).
    let done = finished;
    if (!online && binding?.store) {
      try { done = new Set([...finished, ...listSoloStreetHelpSuccesses(binding.store, accountId).map(help => help.occurrenceId)]); } catch { /* store reader unavailable */ }
    }
    return rows.flatMap(row => {
      if (done.has(row.id)) return [];
      const lead = streetHelpLead(row.type, row.zone), index = state.records.findIndex(record => record.id === lead), live = state.states[index];
      if (!lead || !live?.talkable || live.activity === 'sleep' || ![live.x, live.z].every(Number.isFinite) ||
        Math.hypot(live.x - p.x, live.z - p.z) > 4) return [];
      return [{ occurrence: occurrenceIdentity(row), leadNpcId: lead }];
    });
  }
  function tick() {
    if (!current()) return;
    hide();
    if (active) {
      if (!owns(active)) { close(); return; }
      if (busy()) { close(false); return; }
      if (active.start && ctx.nowMs() - active.start.startedAt > active.start.task.maxDurationMs) {
        finished.add(active.offer.occurrence.id); close(); ctx.toast(text('Việc giúp đã hết giờ.', 'This help task has expired.')); return;
      }
      active.mount?.update(); return;
    }
    if (busy()) return;
    for (const offer of offers()) {
      const id = 'street-help:' + offer.occurrence.id;
      ctx.prompt.show(id, helpLabel(offer), 'E', () => open(offer)); promptIds.add(id);
    }
  }
  async function loadContent(item) {
    if (!content) {
      const signal = item.controller.signal;
      const read = async name => {
        const response = await fetchJSON(new URL('../../content/v2/' + name + '.json', import.meta.url), { signal });
        check(item); if (!response.ok) throw unavailable();
        const value = await response.json(); check(item); return value;
      };
      const pending = Promise.all(['jobs', 'ranks', 'street_help', ...(!online ? ['npc80/anchors', 'npc80/paths'] : [])].map(read))
        .then(([jobs, ranks, policy, anchors, paths]) => ({ tables: { ...ctx.tables, jobs, ranks }, policy, anchors, paths }));
      content = pending;
      pending.catch(() => { if (content === pending) content = null; });
    }
    const result = await abortable(content, item.controller.signal); check(item); return result;
  }
  function bind(item) {
    const ready = item.ready;
    if (!ready?.enabled || ready.current?.() !== true || ready.ports?.current?.() !== true) throw unavailable();
    if (online) {
      if (ready.solo || typeof ready.ports.request !== 'function') throw unavailable();
      return;
    }
    const npc = registry.solo('npc'), wallet = registry.solo('wallet'), solo = ready.solo;
    if (!npc || npc !== binding || !solo || npc.current?.() !== true || !Object.hasOwn(npc, 'accountId') || npc.accountId !== accountId ||
      !npc.store || npc.store !== wallet?.store || npc.store !== solo.store || solo.current?.() !== true ||
      (solo.adapters?.npc && solo.adapters.npc !== npc)) throw unavailable();
    if ((item.npc && item.npc !== npc) || (item.wallet && item.wallet !== wallet) || (item.solo && item.solo !== solo)) throw unavailable();
    for (const host of [wallet, solo, npc.store]) {
      if (('accountId' in host && host.accountId !== accountId) || ('current' in host && host.current() !== true)) throw unavailable();
    }
    item.npc = npc; item.wallet = wallet; item.solo = solo;
  }
  function checkBinding(item) {
    check(item); bind(item); check(item);
  }
  async function request(item, operation, body) {
    checkBinding(item);
    if (!online) return item.producer[operation](body);
    const result = await abortable(item.ready.ports.request({ method: 'POST', path: '/v1/street-help/' + operation,
      body, expectedAccount: accountId, signal: item.controller.signal }), item.controller.signal);
    checkBinding(item);
    if (!result?.ok || result.data?.ok !== true) throw unavailable();
    return result.data;
  }
  async function submit(item) {
    if (!owns(item) || item.sending) return;
    item.sending = true;
    message(item, text('Đang xác nhận…', 'Confirming…'));
    try {
      const result = await request(item, 'submit', item.submitIntent); checkBinding(item);
      if (result?.ok !== true || result.receipt?.status !== 'succeeded' || result.receipt.accountId !== accountId ||
        result.receipt.helpId !== item.start.helpId) throw unavailable();
      // The producer committed a fact only. NXXb owns subsequent relationship gains.
      const refreshed = online ? game.npc80?.refresh?.() : item.npc.refresh?.();
      if (refreshed?.then) { await abortable(refreshed, item.controller.signal); checkBinding(item); }
      finished.add(item.offer.occurrence.id);
      const persistent = online || item.npc.store.status?.().persistent === true;
      close();
      if (current() && item.offer.occurrence.type === 'dem_nhac') ctx.toast(persistent ?
        text('Đã xác nhận buổi đệm nhạc.', 'Your performance was recorded.') :
        text('Đã đệm nhạc · chỉ lưu tạm trong phiên này.', 'Your performance was recorded for this session only.'));
      else if (current()) ctx.toast(persistent ? text('Đã giúp sửa xe.', 'Vehicle repair help recorded.') :
        text('Đã giúp sửa xe · chỉ lưu tạm trong phiên này.', 'Vehicle repair help recorded for this session only.'));
    } catch {
      if (owns(item)) message(item, text('Tạm thời chưa xác nhận được.', 'Confirmation is temporarily unavailable.'), () => submit(item));
    } finally { item.sending = false; }
  }
  async function launch(item) {
    if (!owns(item) || item.sending) return;
    item.sending = true;
    try {
      // I1 waits for world bootstrap. Awaiting here, inside a user action,
      // avoids the readiness/world cycle without creating another client.
      item.ready = await abortable(whenV2Ready(game), item.controller.signal); check(item); bind(item);
      if (item.ready.signal) {
        if (item.ready.signal.aborted) throw unavailable();
        listen(item, item.ready.signal, 'abort', dispose);
      }
      const loaded = await loadContent(item); checkBinding(item);
      const modules = await abortable((options.loadMechanic ?? (() => Promise.all([
        import('../jobs4/service/index.js'), import('../ui/v2kit.js'),
      ])))(), item.controller.signal); checkBinding(item);
      const [service, presentation] = modules;
      if (!online && !item.producer) {
        const state = item.npc.state(); checkBinding(item);
        if (state?.status !== 'ready' || !Array.isArray(state.records)) throw unavailable();
        item.producer = createSoloStreetHelp({ store: item.npc.store, accountId: item.npc.accountId, current: item.npc.current,
          data: { policy: loaded.policy, tables: loaded.tables, records: state.records, anchors: loaded.anchors, paths: loaded.paths },
          now: () => { checkBinding(item); const value = ctx.nowMs(); checkBinding(item); return value; },
          position: () => { checkBinding(item); const value = ctx.player.pos(); checkBinding(item); return value; },
          weather: () => { checkBinding(item); const value = raining(); checkBinding(item); return value; } });
      }
      const result = await request(item, 'start', item.startIntent); checkBinding(item);
      if (result?.ok !== true || result.occurrenceId !== item.offer.occurrence.id || result.leadNpcId !== item.offer.leadNpcId ||
        !Number.isSafeInteger(result.startedAt) || !result.task || typeof result.helpId !== 'string') throw unavailable();
      if (result.replayed && ctx.nowMs() - result.startedAt > result.task.maxDurationMs) {
        finished.add(item.offer.occurrence.id); close(); ctx.toast(text('Việc giúp đã hết giờ.', 'This help task has expired.')); return;
      }
      item.start = result; item.status.replaceChildren(); item.pendingCancel.remove();
      const kit = presentation.createV2Kit({ doc, tables: loaded.tables, lang: en ? 'en' : 'vi', tier: ctx.tier });
      item.mount = service.mountServiceJob({ enabled: true, jobId: result.task.jobId, hobbyActive, root: item.root, task: result.task, kit,
        tables: loaded.tables, tier: ctx.tier, input: { target: item.root },
        clock: { now: () => Math.max(0, ctx.nowMs() - result.startedAt) },
        runner: {
          record(event) { checkBinding(item); item.events.push(structuredClone(event)); },
          finish() {
            if (!owns(item) || item.submitIntent) return;
            item.submitIntent = { helpId: result.helpId, requestId: globalThis.crypto.randomUUID(), events: structuredClone(item.events) };
            void submit(item);
          },
          cancel: close,
        },
      });
      if (item.mount?.ok === false) throw unavailable();
      checkBinding(item);
    } catch {
      if (owns(item)) message(item, text('Việc giúp tạm thời chưa dùng được.', 'This help task is temporarily unavailable.'), () => launch(item));
    } finally { item.sending = false; }
  }
  async function open(offer) {
    if (!current() || active || busy() || !doc?.body) return;
    if (!offers().some(next => next.leadNpcId === offer.leadNpcId && sameOccurrence(next.occurrence, offer.occurrence))) return;
    hide();
    const root = node('section', undefined); root.setAttribute('data-street-help', ''); root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', helpLabel(offer));
    root.style.cssText = 'position:fixed;inset:0;z-index:100;pointer-events:auto;background:var(--bg);color:var(--ink)';
    root.tabIndex = 0;
    const item = { offer, root, previous: doc.activeElement, releases: [], controller: new AbortController(), events: [], sending: false,
      startIntent: { occurrenceId: offer.occurrence.id, requestId: globalThis.crypto.randomUUID() } };
    active = item;
    ensureCss();
    item.status = node('div', undefined);
    item.status.style.cssText = 'box-sizing:border-box;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(90vw,360px);' +
      'padding:20px;text-align:center;background:var(--glass-solid);color:var(--ink);border:1px solid var(--line);border-radius:14px;font:600 15px var(--font-ui)';
    root.append(item.status);
    item.pendingCancel = node('button', text('Huỷ · Esc', 'Cancel · Esc'), 'g6-secondary'); item.pendingCancel.type = 'button';
    item.pendingCancel.style.cssText = 'position:absolute;top:max(12px,env(safe-area-inset-top,0px));left:max(12px,env(safe-area-inset-left,0px))';
    root.append(item.pendingCancel); listen(item, item.pendingCancel, 'click', close);
    listen(item, root, 'keydown', event => {
      if (!current()) return;
      if (event.code === 'Escape' || event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Tab') {
        const controls = [...root.querySelectorAll('button,input,select,[tabindex]')].filter(el => !el.disabled && !el.hidden);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && (doc.activeElement === first || doc.activeElement === root)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && (doc.activeElement === last || doc.activeElement === root)) { event.preventDefault(); first?.focus(); }
      }
    });
    for (const name of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'wheel']) listen(item, root, name, event => event.stopPropagation());
    doc.body.append(root); game.releaseKeys?.(); root.focus();
    message(item, text('Đang chuẩn bị việc giúp…', 'Preparing the help task…'));
    await launch(item);
  }
  releases.push(hooks.on('frame', tick));
  const offModal = game.ui?.registerModal?.({ blocking: true, isOpen: () => !probingModal && active !== null, close });
  if (offModal) releases.push(offModal);
  const clientSignal = game.i1Client?.signal;
  if (clientSignal) { clientSignal.addEventListener('abort', dispose, { once: true }); releases.push(() => clientSignal.removeEventListener('abort', dispose)); }
  if (clientSignal?.aborted) dispose(); else tick();
  return Object.freeze({ dispose });
}
