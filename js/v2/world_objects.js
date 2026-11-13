import {v2Online} from './net_binding.js';
import { on, addInteraction, addPose } from '../gamehooks.js';
import { standUp, benchChannels } from '../ui/bench.js';
import { activeBenches, benchSeatWorld } from '../shared/benches.js';
import { ACTION, ACTION_RESULT, BENCH_KIND } from '../shared/protocol.js';
import { t, lang } from '../i18n.js';
import { worldObjects, zoneOf, quote } from '../shared/v2/world/objects.js';
import objectCopy from '../../content/v2/objects.json' with { type: 'json' };
import { contentTable } from '../shared/ui_text.js';
import { activeStreetEvents, eventPresentation, markerQuota, drawWorldMarkers, copyText, localText } from './street_events.js';

const OBJECTS = contentTable(objectCopy, 'content/v2/objects.json');

let fuelTank = null;
let fuelSerial = 0;
export function registerFuelTank(provider) {
  if (provider !== null && (!provider || !['vehicleClass', 'missingKm', 'refill'].every(k => typeof provider[k] === 'function'))) throw new TypeError('invalid_fuel_tank_provider');
  fuelTank = provider;
  fuelSerial++;
  return () => { if (fuelTank === provider) fuelTank = null; };
}
const unavailable = code => ({ ok: false, code });

export function extendedSeatPose(index, seat, groundY = 0) {
  const b = activeBenches()[index], p = benchSeatWorld(index, seat);
  if (index < 16 || !Number.isInteger(seat) || !b || !p || !b.seats[seat]) return null;
  const offset = b.seats[seat];
  // D7 stone seat .44m; XD3 low stool .28m. The legacy 0..15
  // controller retains its original heights. main.applyPose uses the same .86 hip.
  return { x: p.x, z: p.z, y: groundY + (b.kind === 'tea' ? .28 : .44) - .86, yaw: b.yaw + (b.kind === 'tea' ? Math.atan2(-offset[0], -offset[1]) : 0), sit: true };
}

export function createExtendedSeating(ctx, gameCtx, { hooks = { on, addInteraction, addPose }, legacyStand = standUp, document: doc = globalThis.document } = {}) {
  let seated = null, pending = null, serial = 0, disposed = false, chatRestore = null, sendOff = null, sendRestore = null, inputFree = false;
  const social = () => gameCtx.net?.social;
  const online = () => v2Online(gameCtx);
  const connected = () => (v2Online(gameCtx) !== true) === ctx.solo && (!online() || (v2Online(gameCtx) === true && (gameCtx.net.conn === undefined || gameCtx.net.conn === 'live') && social()?.enabled?.() === true));
  const chat = () => gameCtx.net?.chat?.();
  function restoreChat() {
    sendOff?.(); sendOff = null;
    sendRestore?.(); sendRestore = null;
    if (chatRestore) {
      const { c, channels, channel } = chatRestore;
      c.setChannels(channels); c.setChannel(channel); chatRestore = null;
    }
    if (inputFree) { const c = chat(); c?.setMode?.(c.mode, c.modeReason, c.modeWaitMin); inputFree = false; }
  }
  function ensureChat() {
    if (!seated?.online) return;
    const c = chat(); if (!c) return;
    if (!chatRestore || chatRestore.c !== c) {
      restoreChat();
      chatRestore = { c, channels: c.channels().filter(x => x.id !== 'bench'), channel: c.channel(), freeHere: seated.freeHere };
      // Legacy bench.ensureChat retains its onSend subscriber after standing.
      // chat.sendThrough fans out synchronously to every subscriber. Scope a
      // coalescer to this seat so both adapters still use the one real sender.
      // Restore the exact method on leave, including a later owner's override.
      const s = social(), original = s?.sendBench;
      if (typeof original === 'function') {
        let sent = null;
        const once = function(text) {
          if (sent && sent.text === text) return sent.result;
          const entry = { text, result: original.call(this, text) }; sent = entry;
          queueMicrotask(() => { if (sent === entry) sent = null; });
          return entry.result;
        };
        s.sendBench = once;
        sendRestore = () => { if (s.sendBench === once) s.sendBench = original; sent = null; };
      }
      sendOff = c.onSend((channel, text) => channel === 'bench' ? !!social()?.sendBench?.(text) : undefined);
      c.setChannels(benchChannels(c.channels(), seated.freeHere));
    } else if (chatRestore.freeHere !== seated.freeHere) {
      chatRestore.freeHere = seated.freeHere;
      c.setChannels(benchChannels(c.channels(), seated.freeHere));
    }
    const free = seated.freeHere && c.channel() === 'bench';
    if (free) {
      for (const id of ['chatInput', 'chatSendBtn']) doc?.getElementById?.(id)?.classList.remove('hidden');
      inputFree = true;
    } else if (inputFree) { c.setMode?.(c.mode, c.modeReason, c.modeWaitMin); inputFree = false; }
  }
  function leave(tell = true) {
    const had = seated || pending;
    serial++; seated = pending = null; restoreChat();
    if (tell && had && online()) { try { Promise.resolve(social()?.action(ACTION.STAND)).catch(() => {}); } catch { /* disconnected */ } }
  }
  function confirm(index, seat, freeHere = false) {
    if (disposed || !connected()) return false;
    const p = benchSeatWorld(index, seat); if (!p) return false;
    const ground = gameCtx.surfaceY?.(p.x, p.z, gameCtx.pState.pos.y) ?? 0;
    const pose = extendedSeatPose(index, seat, ground); if (!pose) return false;
    const keep = seated?.index === index && seated.seat === seat;
    seated = { index, seat, ...pose, online: online(), freeHere: !!freeHere || !!(keep && seated.freeHere) };
    ensureChat(); return true;
  }
  async function sit(index, seat) {
    if (disposed || !Number.isInteger(index) || index < 16 || !Number.isInteger(seat) || seat<0 || seat>=activeBenches()[index]?.seats.length || !benchSeatWorld(index, seat) || gameCtx.pState.mounted || gameCtx.pState.ride) return false;
    if (pending) return false;
    const p = benchSeatWorld(index, seat), pos = ctx.player.pos();
    if (Math.hypot(pos.x - p.x, pos.z - p.z) > 2.5) return false;
    leave(true); legacyStand(gameCtx);
    if (!online()) return confirm(index, seat);
    if (!connected()) { ctx.toast(copyText(ctx.tables, 'errors', 'unavailable')); return false; }
    const token = ++serial; pending = { index, seat, token };
    try {
      const result = await social().action(ACTION.SIT, index + 1, seat);
      if (disposed || token !== serial) return false;
      pending = null;
      if (result === ACTION_RESULT.OK) return seated?.index === index && seated.seat === seat ? true : confirm(index, seat);
      leave(false);
      ctx.toast(result === ACTION_RESULT.BUSY ? t('benchBusy') : result === ACTION_RESULT.TOO_FAR ? t('actRes_6') : copyText(ctx.tables, 'errors', 'unavailable'));
      return false;
    } catch { if (token === serial) leave(false); return false; }
  }
  const offBench = social()?.on?.('bench', p => {
    if (disposed || !p) return;
    if (p.kind === BENCH_KIND.SEATED) {
      if (p.benchIdx < 16) { leave(false); return; }
      if ((pending?.index === p.benchIdx && pending.seat === p.seat) || (seated?.index === p.benchIdx && seated.seat === p.seat)) confirm(p.benchIdx, p.seat, p.freeHere);
    } else if (p.kind === BENCH_KIND.LEFT) {
      // A previous-seat LEFT may precede the new SIT ACK. Only its own
      // acknowledged seat is cleared; the in-flight new request remains valid.
      if (seated && p.benchIdx === seated.index) {
        if(pending?.index===seated.index) { serial++; pending=null; }
        seated = null; restoreChat();
      }
    }
  });
  const offPose = hooks.addPose(() => seated ? { ...seated } : null);
  const offInteraction = hooks.addInteraction(pos => {
    if (disposed || gameCtx.pState.mounted || gameCtx.pState.ride) return [];
    if (seated) return [{ kind: 'v2stand', label: t('ctxStand'), d: 0, run: () => leave(true) }];
    if (pending) return [];
    let nearest = null, distance = 2.5;
    for (let i = 16; i < activeBenches().length; i++) for (let k = 0; k < activeBenches()[i].seats.length; k++) {
      const p = benchSeatWorld(i, k), d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d <= distance) { distance = d; nearest = { i, k, d }; }
    }
    return nearest ? [{ kind: 'v2bench', label: t('ctxSit'), d: nearest.d, run: () => sit(nearest.i, nearest.k) }] : [];
  });
  const offFrame = hooks.on('frame', () => {
    if (!(seated || pending)) return;
    if (!connected()) { leave(false); return; }
    if (gameCtx.pState.mounted || gameCtx.pState.ride || Math.abs(gameCtx.input?.forward || 0) > .3 || Math.abs(gameCtx.input?.right || 0) > .3) { leave(true); return; }
    ensureChat();
  });
  const offMount = hooks.on('mount', v => { if (v) leave(true); });
  // The legacy provider reports kind=stand while its fixed controller owns a
  // seat, including a solo sitAt handoff. This adapter uses kind=v2stand.
  const offPrompt = hooks.on('prompt', p => { if (p?.kind === 'stand') leave(false); });
  return { sit, stand: () => leave(true), state: () => seated ? { ...seated } : null, dispose() { if (disposed) return; leave(true); disposed = true; offBench?.(); offPose(); offInteraction(); offFrame(); offMount(); offPrompt(); } };
}

let requestSerial = 0;
const nextRequest = () => {
  const bytes = new Uint32Array(3);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else { bytes[0] = Math.floor(performance.now()); bytes[1] = Date.now() % 0xffffffff; }
  return `g15_${Array.from(bytes, n => n.toString(36)).join('_')}_${(++requestSerial).toString(36)}`;
};
export function createObjectActions(ctx) {
  const requests = new Map(), running = new Map(); let disposed = false;
  async function use(kind, objectId, itemId) {
    if (disposed) return unavailable('world_disposed');
    const key = `${kind}:${objectId}:${itemId || ''}`;
    if (running.has(key)) return running.get(key);
    if (!requests.has(key)) requests.set(key, nextRequest());
    const body = { objectId, reqId: requests.get(key), ...(itemId ? { itemId } : {}) };
    const task = Promise.resolve().then(() => disposed ? unavailable('world_disposed') : ctx.buy(kind, body)).catch(() => unavailable('world_unavailable')).then(result => {
      if (!disposed && result?.ok) requests.delete(key);
      return result || unavailable('world_unavailable');
    }).finally(() => { if (running.get(key) === task) running.delete(key); });
    running.set(key, task); return task;
  }
  async function refill(objectId) {
    if (disposed || !fuelTank) return unavailable('fuel_unavailable');
    const provider = fuelTank, serial = fuelSerial, key = `fuel:${objectId}`;
    if (running.has(key)) return running.get(key);
    let km;try{km=provider.missingKm();}catch{return unavailable('fuel_unavailable');}
    if (!Number.isFinite(km) || km <= 0) return unavailable('fuel_unavailable');
    const task = Promise.resolve().then(() => !disposed && fuelTank === provider && fuelSerial === serial ? provider.refill(km) : unavailable('fuel_unavailable')).catch(() => unavailable('fuel_unavailable')).finally(() => { if (running.get(key) === task) running.delete(key); });
    running.set(key, task); return task;
  }
  return { use, refill, dispose() { disposed = true; requests.clear(); } };
}
export function objectLabel(tables, kind) {
  const pair = { tea_stall: ['tea', 'title'], vending: ['vending', 'title'], public_tap: ['tap', 'title'], ward_board: ['wardBoard', 'title'], fuel: ['fuel', 'pump'] }[kind];
  return pair ? copyText(tables, ...pair) : localText(tables.objects.rows.find(r => r.id === kind)?.name);
}
export function objectLabelRef(tables, kind) {
  const pair = { tea_stall: ['tea', 'title'], vending: ['vending', 'title'], public_tap: ['tap', 'title'], ward_board: ['wardBoard', 'title'], fuel: ['fuel', 'pump'] }[kind];
  return pair ? { table: 'copy', key: ['ui', ...pair] }
    : { table: 'objects', key: ['rows', OBJECTS.rows.findIndex(r => r.id === kind), 'name'] };
}
const objectIcon = kind => ({bench:'obj-ghe-da',tea_stall:'obj-tra-da-via-he',vending:'obj-may-ban-nuoc',public_tap:'obj-voi-nuoc',ward_board:'obj-bang-tin',fuel:'tr-cay-xang',court:'obj-da-cau'}[kind]);

export function startWorldObjects(ctx, gameCtx, { hooks = { on, addInteraction, addPose }, meshes = null, events = null, unregisterLayer = () => {}, consumers = {}, document: doc = globalThis.document } = {}) {
  const seating = createExtendedSeating(ctx, gameCtx, { hooks, document: doc }), actions = createObjectActions(ctx);
  const rows = worldObjects(ctx.tables), sockets = ctx.tables.transit_geo.objects;
  let panel = null, returnFocus = null, disposed = false;
  function close() { const old = panel; panel = null; old?.remove(); returnFocus?.focus?.(); returnFocus = null; }
  function errorText(r) { return copyText(ctx.tables, 'errors', r?.code === 'insufficient_funds' ? 'funds' : r?.code === 'too_far' ? 'tooFar' : 'unavailable'); }
  function button(parent, text, run, disabled = false) {
    const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; b.disabled = disabled;
    b.onclick = async () => { if (b.disabled || disposed) return; b.disabled = true; try { await run(); } finally { if (!disposed) b.disabled = disabled; } };
    parent.append(b); return b;
  }
  function message(parent, text, className = '') { const p = doc.createElement('p'); p.className = className; p.textContent = text; parent.append(p); return p; }
  function open(row) {
    if (disposed || !doc?.body) return;
    close(); returnFocus = doc.activeElement; gameCtx.releaseKeys?.();
    panel = doc.createElement('section'); panel.className = 'v2-world-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    const title = doc.createElement('h2'); title.id = 'v2-world-title'; title.textContent = objectLabel(ctx.tables, row.kind); panel.setAttribute('aria-labelledby', title.id); panel.append(title);
    const host = panel, status = message(host, '', 'v2-world-error'); status.setAttribute('role', 'status');
    const buy = (kind, itemId, label) => button(host, label, async () => { const r = await actions.use(kind, row.id, itemId); if (!disposed) status.textContent = r.ok ? copyText(ctx.tables, kind === 'tea' ? 'tea' : kind === 'tap' ? 'tap' : 'vending', 'success') : errorText(r); });
    if (row.kind === 'tea_stall') {
      const q = quote(ctx.tables, 'tea', { objectId: row.id });
      if (q.ok) buy('tea', q.itemId, copyText(ctx.tables, 'tea', 'order', { price: new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN').format(q.price) }));
    } else if (row.kind === 'vending') {
      for (const item of ctx.tables.world_v2.vending) {
        const q = quote(ctx.tables, 'vending', { objectId: row.id, itemId: item.id });
        const key = { water: 'water', tea: 'bottledTea', juice: 'fruitDrink' }[item.id];
        if (q.ok) buy('vending', item.id, key ? copyText(ctx.tables, 'vending', key, { price: new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN').format(q.price) }) : `${localText(item.name)} · ${q.price} đ`);
      }
    } else if (row.kind === 'public_tap') buy('tap', 'water', copyText(ctx.tables, 'tap', 'drink'));
    else if (row.kind === 'fuel') button(host, copyText(ctx.tables, 'fuel', 'pump'), async () => { const r = await actions.refill(row.id); if (!disposed) status.textContent = copyText(ctx.tables, 'fuel', r?.ok ? 'success' : 'unavailable'); });
    if (['ward_board', 'tea_stall'].includes(row.kind)) {
      message(host, copyText(ctx.tables, row.kind === 'tea_stall' ? 'tea' : 'wardBoard', row.kind === 'tea_stall' ? 'news' : 'events'));
      const zone = zoneOf(ctx.tables, row.x, row.z), active = events?.active().filter(e => e.zone === zone) || [];
      const today = events?.today(zone) || [];
      const news = [...active, ...today.filter(e => !active.some(a => a.id === e.id))];
      if (!news.length) message(host, copyText(ctx.tables, 'tea', 'newsUnavailable'));
      for (const event of news) {
        message(host, `${event.lead} · ${event.startHour}:00–${event.endHour}:00 · ${event.tail}`);
        if (event.position) button(host, `${lang === 'en' ? 'Directions' : 'Chỉ đường'} · ${event.lead}`, () => { ctx.map.setDestination(event.position); close(); });
      }
      for (const [id, key] of [['jobs', 'jobs'], ['so', 'so']]) {
        const available = consumers[id]?.available?.() === true;
        button(host, copyText(ctx.tables, 'wardBoard', key) + (available ? '' : ` · ${copyText(ctx.tables, 'wardBoard', 'unavailable')}`), () => { consumers[id]?.open?.(); close(); }, !available);
      }
    }
    button(host, lang === 'en' ? 'Close' : 'Đóng', close);
    doc.body.append(host); host.querySelector?.('button')?.focus();
  }
  function interactions(pos) {
    if (disposed || gameCtx.pState.ride) return [];
    const out = [];
    for (const row of rows) {
      if (!['tea_stall', 'vending', 'public_tap', 'ward_board', 'fuel'].includes(row.kind)) continue;
      const socket = sockets.find(s => s.id === row.id)?.interaction; if (!socket) continue;
      const d = Math.hypot(pos.x - socket.x, pos.z - socket.z); if (d > socket.radiusM) continue;
      if (row.kind === 'fuel') {
        if (!fuelTank || Math.hypot(pos.x - row.x, pos.z - row.z) > 8) continue;
        let vehicleClass,missing;try{vehicleClass=fuelTank.vehicleClass();missing=fuelTank.missingKm();}catch{continue;}
        if (!Object.hasOwn(ctx.tables.world_v2.fuel.classMap, vehicleClass) || vehicleClass === 'container_tractor' || ctx.tables.world_v2.fuel.classMap[vehicleClass] === null || !Number.isFinite(missing) || missing <= 0) continue;
      } else if (gameCtx.pState.mounted) continue;
      out.push({ kind: `v2object:${row.kind}`, label: row.kind === 'ward_board' ? (lang === 'en' ? 'Read noticeboard' : 'Đọc bảng tin') : objectLabel(ctx.tables, row.kind), d, run: () => open(row) });
    }
    return out;
  }
  const offInteractions = hooks.addInteraction(interactions);
  const offModal = gameCtx.ui?.registerModal?.({ blocking: true, isOpen: () => !!panel, close });
  const key = e => {
    if (!panel) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') {
      const buttons = [...panel.querySelectorAll('button:not(:disabled)')], first = buttons[0], last = buttons.at(-1);
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first?.focus(); }
    }
  };
  doc?.addEventListener?.('keydown', key);
  ctx.map.registerLayer('v2objects', { enabled: false, label: copyText(ctx.tables, 'layers', 'objects'), draw(draw) {
    const now = Math.floor(ctx.nowMs()), count = activeStreetEvents(ctx.tables, now).length, quota = markerQuota(ctx.tables, count, ctx.tier);
    return drawWorldMarkers(rows.filter(r => !['bus_stop', 'ferry'].includes(r.kind)).map(r => ({ ...r, icon:objectIcon(r.kind), labelRef: objectLabelRef(ctx.tables, r.kind) })), draw, { shape: 'circle', limit: quota.objects, icons:ctx.icons });
  } });
  return { seating, actions, interactions, open, close, isOpen: () => !!panel, meshes, dispose() { if (disposed) return; disposed = true; close(); seating.dispose(); actions.dispose(); offInteractions(); offModal?.(); doc?.removeEventListener?.('keydown', key); unregisterLayer('v2objects'); meshes?.dispose(); } };
}
