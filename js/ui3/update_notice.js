// UPDATE1: keep the first build identity; a running module graph cannot be upgraded in place.
import { tx, onLangChange } from '../i18n.js';
import { markBootNavigation } from '../boot_session.js';
import { persistBeforeSessionReload } from '../net/session.js'; // SESS1

export const UPDATE_TIMING = Object.freeze({ poll: 180000, backoff: 600000, hidden: 60000, dismiss: 900000 });
export const UPDATE_COPY = {
  available: { vi: 'Có bản cập nhật mới. Tải lại để chơi bản mới nhất.', en: 'A new version is available. Reload to play the latest version.' },
  failed: { vi: 'Có bản cập nhật mới. Tải lại để tiếp tục.', en: 'A new version is available. Reload to continue.' },
  reload: { vi: 'Tải lại', en: 'Reload' },
  close: { vi: 'Đóng', en: 'Close' },
};
export const isModuleLoadFailure = reason => /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(typeof reason === 'string' ? reason : reason?.message || '');
export const isUpdateDevHost = host => !host || /^(?:localhost|127(?:\.\d+){3}|\[?::1\]?|0\.0\.0\.0)$|\.(?:localhost|local|test)$/i.test(host);

// Injected clock/network/view keep the retry policy testable without real requests.
export function createUpdateNotice({ request, show, hide, busy = () => false, entered = () => true,
  online = () => true, now = Date.now, later = setTimeout, cancel = clearTimeout,
  onBaseline = () => {}, onPending = () => {}, poll = UPDATE_TIMING.poll }) {
  let baseline = null, failures = 0, pending = false, failed = false, visible = false;
  let dismissedUntil = 0, hiddenAt = null, stopped = false, flight = null, pollTimer = null, retryTimer = null;
  const clearPoll = () => { cancel(pollTimer); pollTimer = null; };
  function refresh() {
    cancel(retryTimer); retryTimer = null;
    const allowed = !stopped && pending && entered() && hiddenAt === null && now() >= dismissedUntil && !busy();
    if (allowed) { show(failed ? 'failed' : 'available'); visible = true; }
    else if (visible) { hide(); visible = false; }
    if (!stopped && pending) retryTimer = later(refresh, Math.max(1000, dismissedUntil - now()));
  }
  function queue(importFailed = false) {
    failed ||= importFailed;
    if (!pending) { pending = true; onPending(); }
    refresh();
  }
  function schedule() {
    clearPoll();
    if (!stopped && online()) pollTimer = later(check, failures >= 5 ? UPDATE_TIMING.backoff : poll);
  }
  function check() {
    if (stopped || !online()) { clearPoll(); return Promise.resolve(); }
    if (flight) return flight;
    clearPoll();
    flight = (async () => {
      try {
        const response = await request();
        if (stopped) return;
        if (!baseline && (response.status === 404 || response.status === 410)) { stop(); return; }
        if (!response.ok) throw Error('version request');
        const value = await response.json();
        if (stopped) return;
        if (!/^[0-9a-f]{7,40}$/i.test(value?.sha || '')) throw Error('version identity');
        failures = 0;
        if (baseline === null) { baseline = value.sha; onBaseline(baseline); }
        else if (value.sha !== baseline) queue();
      } catch { if (!stopped) failures++; }
      finally { flight = null; schedule(); }
    })();
    return flight;
  }
  function stop() {
    stopped = true; clearPoll(); cancel(retryTimer); retryTimer = null;
    if (visible) hide(); visible = false;
  }
  return {
    check, refresh, stop,
    dismiss() { dismissedUntil = now() + UPDATE_TIMING.dismiss; refresh(); },
    rejection(reason) { if (stopped || !isModuleLoadFailure(reason)) return false; queue(true); void check(); return true; },
    visibility(hidden) {
      const previous = hiddenAt;
      hiddenAt = hidden ? (hiddenAt ?? now()) : null;
      refresh();
      if (!hidden && previous !== null && now() - previous >= UPDATE_TIMING.hidden) void check();
    },
    connection() { if (online()) void check(); else clearPoll(); },
    get state() { return { baseline, failures, pending, failed, visible, stopped }; },
  };
}

const BLOCKERS = 'dialog[open], [aria-modal="true"], [role="dialog"], #minigame, #infoPanel, #helpModal, '
  + '#rotateHint, #mpOver, #mpGone, #chatBox.open, #phone, #story3-panel, [data-tutorial-ride], [data-nq-classphoto], .nq-classphoto-preview, '
  + '.nqBoardOverlay, .nqDialogClose, [data-nq-teacher-id], .nqDrum, [data-nq-timeline], '
  + '[data-nq-reader], [data-nq-keepsake], [data-nq-classroom], .nq-id-overlay';
export function updateNoticeBusy(doc) {
  if (doc.activeElement?.matches?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]') || doc.activeElement?.isContentEditable) return true;
  return [...doc.querySelectorAll(BLOCKERS)].some(node => node.getClientRects().length > 0 && !node.closest('[hidden], .hidden, [aria-hidden="true"]'));
}

const installs = new WeakMap();
export function installUpdateNotice({ onBaseline } = {}) {
  const win = globalThis.window, doc = win?.document, loc = win?.location;
  if (!doc?.body || !loc) return null;
  if (installs.has(win)) return installs.get(win);
  const query = new URLSearchParams(loc.search);
  // Local packaged QA only; ordinary development makes no version request.
  const qaPoll = isUpdateDevHost(loc.hostname) && query.get('qa') === '1' && Number(query.get('updateNoticePollMs'));
  if (isUpdateDevHost(loc.hostname) && !qaPoll) return null;
  let entered = false, root = null, message, reload, close, painted = null, observer;
  const paint = mode => {
    if (!root) {
      root = doc.createElement('aside'); root.id = 'updateNotice'; root.className = 'u3-toast update1-notice';
      root.hidden = true;
      message = doc.createElement('span'); message.id = 'updateNoticeMessage'; message.setAttribute('role', 'status');
      message.setAttribute('aria-live', 'polite'); message.setAttribute('aria-atomic', 'true');
      reload = doc.createElement('button'); reload.type = 'button'; reload.className = 'u3-toast-act';
      reload.dataset.updateReload = ''; reload.onclick = async () => {
        if (reload.disabled) return;
        reload.disabled = true;
        try { await persistBeforeSessionReload(() => { markBootNavigation(); loc.reload(); }); }
        finally { reload.disabled = false; }
      };
      close = doc.createElement('button'); close.type = 'button'; close.className = 'u3-toast-act';
      close.dataset.updateClose = ''; close.onclick = () => controller.dismiss();
      root.setAttribute('aria-describedby', message.id);
      root.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); controller.dismiss(); } });
      root.append(message, reload, close); doc.body.append(root);
    }
    if (painted !== mode) {
      message.textContent = tx(UPDATE_COPY[mode]); reload.textContent = tx(UPDATE_COPY.reload); close.textContent = tx(UPDATE_COPY.close);
      painted = mode;
    }
    if (root.hidden) root.hidden = false;
  };
  const controller = createUpdateNotice({
    onBaseline, entered: () => entered, busy: () => updateNoticeBusy(doc), online: () => win.navigator.onLine !== false,
    poll: qaPoll ? Math.max(250, Math.min(UPDATE_TIMING.poll, qaPoll)) : UPDATE_TIMING.poll,
    request: async () => {
      const abort = new AbortController(), timeout = setTimeout(() => abort.abort(), 10000);
      try {
        const response = await win.fetch('version.json', { cache: 'no-store', signal: abort.signal });
        const value = response.ok ? await response.json() : null;
        return { ok: response.ok, status: response.status, json: async () => value };
      }
      finally { clearTimeout(timeout); }
    },
    show: paint, hide: () => { if (root && !root.hidden) root.hidden = true; },
    onPending: () => {
      observer = new MutationObserver(() => controller.refresh());
      observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style', 'open', 'aria-hidden', 'aria-modal'] });
    },
  });
  installs.set(win, controller);
  win.addEventListener('hp3d:world-started', () => { entered = true; controller.refresh(); });
  win.addEventListener('unhandledrejection', event => controller.rejection(event.reason));
  win.addEventListener('online', controller.connection); win.addEventListener('offline', controller.connection);
  doc.addEventListener('visibilitychange', () => controller.visibility(doc.hidden));
  doc.addEventListener('focusin', controller.refresh); doc.addEventListener('focusout', () => queueMicrotask(controller.refresh));
  win.addEventListener('pagehide', event => { if (!event.persisted) { controller.stop(); observer?.disconnect(); } });
  onLangChange(() => { painted = null; controller.refresh(); });
  if (doc.hidden) controller.visibility(true);
  void controller.check();
  return controller;
}
