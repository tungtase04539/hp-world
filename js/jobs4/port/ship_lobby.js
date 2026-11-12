import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { SHIP_ROLES } from '../../shared/v2/jobs/port/ship_shift.js';
import { mountShipShift } from './ship_shift.js';
import { createPortKit } from './index.js';

const styles = new WeakMap(), noop = () => {};
const labels = Object.freeze({ lai_cau: 'Lái cẩu', ra_hieu: 'Ra hiệu', chang_buoc: 'Chằng buộc', xe_tai: 'Xe tải' });
const messages = { stale_revision: 'Ca đã thay đổi · đã tải lại', forbidden: 'Vai này chưa sẵn sàng', not_eligible: 'Chưa đủ điều kiện vào ca',
  not_found: 'Ca đã hết hoặc không thuộc đội của bạn', idempotency_conflict: 'Yêu cầu không khớp · hãy mở lại ca',
  bad_request: 'Thao tác chưa hợp lệ', payload_too_large: 'Nhật ký vượt giới hạn', service_unavailable: 'Dịch vụ chưa sẵn sàng' };
const disabled = Object.freeze({ root: null, update: noop, resize: noop, dispose: noop, poll: async () => null, snapshot: () => null });
export function ensurePortClientCss(doc) {
  let item = styles.get(doc);
  if (!item) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/port/lobby.css', import.meta.url).href;
    link.dataset.portCss = 'lobby'; doc.head.append(link); item = { link, refs: 0 }; styles.set(doc, item);
  }
  item.refs++;
  let released = false;
  return () => { if (released) return; released = true; if (--item.refs === 0) { item.link.remove(); styles.delete(doc); } };
}

export function mountShipLobby(options = {}) {
  if (!options.enabled || options.signal?.aborted) return disabled;
  const { root: host, transport, accountId, party, availability = {}, clock, kit } = options;
  const doc = host?.ownerDocument;
  if (!doc || typeof clock?.nowMs !== 'function' || !accountId || !['create', 'state', 'join', 'leave', 'start', 'cancel', 'action', 'submit'].every(k => typeof transport?.[k] === 'function')) throw TypeError('ship_lobby_dependencies');
  const timers = options.timers ?? { setTimeout: (...args) => globalThis.setTimeout(...args), clearTimeout: id => globalThis.clearTimeout(id) };
  const nextId = options.requestId ?? (() => doc.defaultView.crypto.randomUUID());
  let state = null, disposed = false, timer = null, pollFlight = null, pending = null, error = '', connected = true;
  let mount = null, mountKey = '', generation = 0, mutations = 0;
  let selectedRole = options.role ?? 'ra_hieu', shiftId = options.shiftId ?? options.state?.shiftId ?? null;
  const controllers = new Set(), subscribers = new Set(), removers = [];
  const make = (tag, cls, value = '') => { const node = doc.createElement(tag); node.className = cls; node.textContent = value; return node; };
  const root = make('section', 'pc-port pc-port-lobby'), panel = make('div', 'pc-lobby-panel'), arena = make('div', 'pc-lobby-arena');
  root.dataset.profile = options.profile ?? 'T1';
  const title = make('h2', 'pc-lobby-title', 'Ca tàu'), status = make('p', 'pc-lobby-status'), note = make('p', 'pc-lobby-availability');
  status.setAttribute('role', 'status');
  const roles = make('div', 'pc-lobby-roles'), members = make('ul', 'pc-lobby-members'), actions = make('div', 'pc-lobby-actions');
  const button = (label, action) => { const b = make('button', 'pc-lobby-action', label); b.type = 'button'; b.dataset.action = action; return b; };
  const roleButtons = new Map();
  for (const role of SHIP_ROLES) { const b = button(labels[role], 'role'); b.dataset.role = role; roles.append(b); roleButtons.set(role, b); }
  const buttons = Object.fromEntries([['create', 'Tạo ca'], ['join', 'Vào ca'], ['leave', 'Rời ca'], ['start', 'Bắt đầu'], ['cancel', 'Huỷ ca'], ['retry', 'Thử lại'], ['refresh', 'Kết nối lại']]
    .map(([action, label]) => { const b = button(label, action); actions.append(b); return [action, b]; }));
  panel.append(title, status, note, roles, members, actions); root.append(panel, arena); host.append(root);
  const dropCss = ensurePortClientCss(doc);
  const listen = (target, type, fn) => { target?.addEventListener(type, fn); removers.push(() => target?.removeEventListener(type, fn)); };
  const leader = () => party?.leaderId === accountId;
  const member = () => state?.members.find(m => m.accountId === accountId && !m.withdrawn);
  const interval = () => state?.status === 'running' ? PORT_DESIGN.tuning.lobby.runningPollMs : PORT_DESIGN.tuning.lobby.pollMs;
  const clearTimer = () => { if (timer !== null) { timers.clearTimeout(timer); timer = null; } };
  function schedule() {
    clearTimer(); if (disposed || !shiftId || ['done', 'cancelled'].includes(state?.status) || pollFlight || mutations) return;
    timer = timers.setTimeout(() => { timer = null; void poll(); }, interval()); timer?.unref?.();
  }
  function stopMount() { const old = mount; mount = null; mountKey = ''; old?.dispose(); }
  function render() {
    if (disposed) return;
    const local = member(), terminal = ['done', 'cancelled'].includes(state?.status);
    root.dataset.state = state?.status ?? 'idle'; root.dataset.connected = String(connected);
    status.textContent = error ? messages[error] ?? error : !state ? 'Chọn vai để tạo hoặc vào ca' : state.status === 'open' ? 'Chờ trưởng đội bắt đầu' :
      state.status === 'running' ? `Vòng ${state.round}/${state.roundCount}${local?.npc ? ' · NPC đã tiếp quản' : ''}` : state.status === 'done' ? 'Đã xong ca tàu' : 'Ca đã huỷ';
    note.textContent = [availability.windowOpen === false ? 'Ngoài giờ làm' : 'Sáu vòng · hai container/vòng',
      availability.weather === 'thunderstorm' ? 'Tạm nghỉ vì dông' : availability.weatherLabel ?? '', party?.member === false ? 'Cần cùng đội' : ''].filter(Boolean).join(' · ');
    for (const [role, b] of roleButtons) {
      const occupied = state?.members.find(m => m.role === role && m.accountId && !m.withdrawn);
      b.disabled = mutations > 0 || state?.status === 'running' || terminal || Boolean(occupied) || availability.roles?.[role]?.available === false;
      b.title = availability.roles?.[role]?.reason ?? '';
      b.setAttribute('aria-pressed', String(selectedRole === role));
    }
    members.replaceChildren();
    for (const role of SHIP_ROLES) {
      const m = state?.members.find(m => m.role === role), row = make('li', 'pc-lobby-member');
      row.textContent = `${labels[role]} · ${m?.npc || !m?.accountId ? 'NPC' : m.accountId === accountId ? 'Bạn' : 'Người cùng đội'}${m?.submitted ? ' · Đã nộp' : ''}`;
      row.dataset.npc = String(m?.npc ?? true); members.append(row);
    }
    const eligible = availability.windowOpen !== false && availability.weather !== 'thunderstorm' && availability.roles?.[selectedRole]?.available !== false;
    for (const b of Object.values(buttons)) b.disabled = mutations > 0;
    buttons.create.hidden = Boolean(shiftId) && !terminal; buttons.create.disabled ||= !leader() || !eligible;
    buttons.join.hidden = !shiftId || Boolean(local) || state?.status === 'running' || terminal; buttons.join.disabled ||= party?.member !== true || !eligible;
    buttons.start.hidden = state?.status !== 'open'; buttons.start.disabled ||= !leader() || !local || !eligible;
    buttons.leave.hidden = !local || terminal;
    buttons.cancel.hidden = !state || terminal; buttons.cancel.disabled ||= !leader();
    buttons.retry.hidden = !pending || connected; buttons.refresh.hidden = connected;
    panel.hidden = Boolean(mount) && connected; arena.hidden = !mount;
  }
  function receive(response) {
    if (disposed || !response?.state || response.state.kind !== 'ca_tau') return false;
    const next = response.state;
    if (shiftId && next.shiftId !== shiftId || state && next.revision < state.revision) return false;
    state = structuredClone(next); shiftId = next.shiftId; connected = true; error = '';
    const local = member(), key = state.status === 'running' && state.task && local && !local.npc ? `${state.shiftId}:${state.round}:${local.role}` : '';
    for (const subscriber of [...subscribers]) subscriber(response);
    if (key !== mountKey) { generation++; stopMount(); }
    if (key && !mount && options.mountRunning !== false) {
      const startedAt = state.deadlines.roundStartedAtMs;
      mountKey = key;
      mount = mountShipShift({ ...options, enabled: true, root: arena, state, kit: createPortKit(kit), transport: runningTransport,
        clock: { nowMs: () => Math.max(0, clock.nowMs() - startedAt) },
        host: { ...options.host, onRound: () => {}, cancel: reason => options.host?.cancel?.(reason) } });
    }
    render(); schedule(); return true;
  }
  function connectionLost(message) {
    connected = false; error = message || 'Mất kết nối · Thử lại';
    // Keep the captured log for exact submit retries, release held controls.
    doc.defaultView?.dispatchEvent(new (doc.defaultView.Event ?? Event)('blur'));
    render();
  }
  async function call(op, body, token = generation) {
    const controller = new AbortController(); controllers.add(controller);
    try {
      const reply = await transport[op](body, { signal: controller.signal });
      if (!disposed && token === generation) {
        if (reply?.error) { error = reply.error; render(); }
        else receive(reply);
      }
      return reply;
    } finally { controllers.delete(controller); }
  }
  async function poll() {
    if (disposed || !shiftId || pollFlight) return null;
    clearTimer(); const token = generation, id = shiftId;
    pollFlight = Promise.resolve().then(() => call('state', { shiftId: id }, token))
      .catch(error => { if (!disposed && token === generation) connectionLost(error.message); return null; })
      .finally(() => { pollFlight = null; schedule(); });
    return pollFlight;
  }
  async function send(op, body, retry = false) {
    if (disposed) return null;
    if (op !== 'create' && !shiftId) return null;
    if (['create', 'start', 'cancel'].includes(op) && !leader() || op === 'join' && party?.member !== true) return { error: 'forbidden' };
    if (mutations) return null;
    mutations++; generation++; clearTimer(); render();
    const request = retry ? pending : { op, body: structuredClone(body) };
    pending = request;
    try {
      const reply = await call(request.op, request.body);
      if (!disposed && reply?.error === 'stale_revision') {
        pending = null; if (pollFlight) await pollFlight; await poll(); error = 'stale_revision'; render();
      } else pending = null;
      return reply;
    } catch (error) { if (!disposed) connectionLost(error.message); return null; }
    finally { mutations--; if (!disposed) { render(); schedule(); } }
  }
  function command(op) {
    if (disposed) return Promise.resolve(null);
    if (op === 'retry') return pending ? send(pending.op, pending.body, true) : Promise.resolve(null);
    if (op === 'refresh') return poll();
    if (!['create', 'join', 'leave', 'start', 'cancel'].includes(op)) return Promise.resolve({ error: 'bad_request' });
    const reqId = String(nextId()), body = op === 'create' ? { role: selectedRole, reqId } :
      op === 'join' ? { shiftId, role: selectedRole, revision: state?.revision ?? 0, reqId } : { shiftId, revision: state?.revision ?? 0, reqId };
    if (op === 'create' && ['done', 'cancelled'].includes(state?.status)) { generation++; shiftId = null; state = null; }
    return send(op, body);
  }
  // G3f subscribes to the lobby's state feed. It must not start a second poll.
  const runningTransport = Object.freeze({
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
    state: () => poll(),
    ...Object.fromEntries(['action', 'submit', 'cancel'].map(op => [op, async body => {
      const token = generation;
      try { return await call(op === 'cancel' && !leader() ? 'leave' : op, body, token); }
      catch (error) { if (!disposed && token === generation) connectionLost(error.message); throw error; }
    }])),
  });
  listen(root, 'click', event => {
    const button = event.target?.closest?.('button'); if (!button || button.disabled || disposed) return;
    if (button.dataset.action === 'role') { selectedRole = button.dataset.role; generation++; render(); return; }
    if (buttons[button.dataset.action]) void command(button.dataset.action);
  });
  listen(options.signal, 'abort', dispose);
  listen(doc.defaultView, 'offline', () => connectionLost());
  listen(doc.defaultView, 'online', () => void poll());
  function dispose() {
    if (disposed) return; disposed = true; generation++; clearTimer();
    for (const controller of controllers) controller.abort(); controllers.clear();
    for (const remove of removers.splice(0).reverse()) remove();
    stopMount(); subscribers.clear(); root.remove(); dropCss();
  }
  try { if (options.state) receive({ state: options.state }); else { render(); if (shiftId) void poll(); } }
  catch (error) { dispose(); throw error; }
  return Object.freeze({ root, poll, command, update: arg => mount?.update(arg), resize: size => mount?.resize(size), dispose,
    snapshot: () => ({ state: state && structuredClone(state), disposed, pending: pending && structuredClone(pending),
      pollInFlight: Boolean(pollFlight), connected, error, selectedRole, running: mount?.snapshot() ?? null }) });
}
