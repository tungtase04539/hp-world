import {createSoloFleet} from '../v2/solo/fleet.js';
import {validateFleetIntent} from '../shared/v2/fleet.js';
import {loadApps4Style} from './apps4-ui.js';

export const TEXT = Object.freeze({
  title: {vi: 'Đội xe', en: 'Fleet'}, loading: {vi: 'Đang tải đội xe…', en: 'Loading fleet…'},
  unavailable: {vi: 'Chưa tải được đội xe. Bạn thử lại nhé.', en: 'Could not load your fleet. Please retry.'},
  refresh: {vi: 'Tải lại', en: 'Refresh'}, balance: {vi: 'Tiền trong ví', en: 'Wallet'},
  licence: {vi: 'Mua giấy phép', en: 'Buy licence'}, licensed: {vi: 'Đã có giấy phép đội xe', en: 'Fleet licensed'},
  rank: {vi: 'Cần đạt cấp 10 ở một nghề Vận tải để mua giấy phép.', en: 'Reach level 10 in a Transport job to buy a licence.'},
  slots: {vi: 'Ô đội xe', en: 'Fleet slots'}, expand: {vi: 'Mở 4 ô', en: 'Open 4 slots'},
  buy: {vi: 'Mua xe', en: 'Buy vehicle'}, vehicles: {vi: 'Xe của bạn', en: 'Your vehicles'},
  empty: {vi: 'Chưa có xe. Chọn xe ở bên dưới để bắt đầu.', en: 'No vehicles yet. Choose a vehicle below to begin.'},
  stored: {vi: 'Trong kho', en: 'Stored'}, assign: {vi: 'Xếp vào ô', en: 'Assign to slot'},
  unassign: {vi: 'Cất xe', en: 'Store vehicle'}, tier: {vi: 'Nâng tầng', en: 'Upgrade tier'},
  hire: {vi: 'Thuê lái 24 giờ', en: 'Hire driver for 24 hours'}, release: {vi: 'Cho lái nghỉ', en: 'Release driver'},
  driver: {vi: 'Lái xe đến', en: 'Driver until'}, till: {vi: 'Tiền trong két', en: 'Till'},
  collect: {vi: 'Thu tiền', en: 'Collect'}, cap: {vi: 'Trần thụ động mỗi ngày', en: 'Daily passive cap'},
  earned: {vi: 'Đã vào két hôm nay', en: 'Accrued today'}, saved: {vi: 'Đã lưu.', en: 'Saved.'},
  failed: {vi: 'Giao dịch chưa xong. Bạn thử lại nhé.', en: 'Transaction incomplete. Please retry.'},
  retry: {vi: 'Thử lại giao dịch đang chờ', en: 'Retry pending transaction'},
  waiting: {vi: 'Hãy hoàn tất giao dịch đang chờ trước.', en: 'Complete the pending transaction first.'},
  insufficient_funds: {vi: 'Ví chưa đủ tiền hoặc đã đầy. Tiền chưa thu vẫn ở trong két.', en: 'Wallet funds or capacity are insufficient. Uncollected money stays in the till.'},
  not_available: {vi: 'Tính năng này chưa mở.', en: 'This feature is not available yet.'},
  lease: {vi: 'Thuê lái trả trước 24 giờ. Hết hạn có thể thuê tiếp.', en: 'Drivers are prepaid for 24 hours. Hire again after expiry.'},
});
const soloByGame = new WeakMap(), pendingByAccount = new Map();
const node = (parent, tag, value, cls) => {
  const el = document.createElement(tag); if (value != null) el.textContent = value;
  if (cls) el.className = cls; parent?.append(el); return el;
};

async function client(ctx, params) {
  if (params.api) return params.api;
  const game = ctx.game ?? ctx;
  if (!ctx.solo) {
    const net = ctx.net ?? game.net, account = net?.economyAccountId?.();
    if (!account || typeof net.fleet !== 'function') throw Error('unavailable');
    return {account, current: () => net.economyAccountId() === account && net.online,
      state: () => net.fleet(undefined, account), transact: body => net.fleet(body, account)};
  }
  if (!soloByGame.has(game)) soloByGame.set(game, (async () => {
    const names = ['economy', 'fleet', 'shops', 'jobs', 'fleet_running'];
    const entries = await Promise.all(names.map(async name => {
      const response = await fetch(new URL(`../../content/v2/${name}.json`, import.meta.url));
      if (!response.ok) throw Error('unavailable');
      return [name === 'fleet_running' ? 'running' : name, await response.json()];
    }));
    const tables = Object.fromEntries(entries);
    const {initSolo} = await import('../v2/solo/index.js');
    const shared = await initSolo({tables});
    if (!shared.ok) throw Error('unavailable');
    await game.prepareV2Story?.();
    const transportLevel = () => {
      const ranks = game.v2Origin?.facts?.().ranks ?? {};
      return tables.jobs.rows.some(row => row.group === 'transport' && ranks[row.id] === 'chu') ? 10 : 0;
    };
    const adapter = createSoloFleet({store: shared.store, wallet: shared.wallet, tables, transportLevel});
    return {account: 'solo', current: () => !game.net?.online,
      state: () => ({ok: true, data: adapter.state()}),
      transact: body => { const result = adapter.transact(body); return result.ok ? {ok: true, data: result} : {...result, error: result.code}; }};
  })().catch(error => {soloByGame.delete(game); throw error;}));
  return soloByGame.get(game);
}

// G0's existing lazy phone-app loader replaces its pending screen when this
// named mount export is present. No Activities/Board/fishing/kite host changes.
export function mount(host, ctx, params = {}) {
  const lang = ctx.lang === 'en' ? 'en' : 'vi', t = key => TEXT[key]?.[lang] ?? TEXT.failed[lang];
  const money = amount => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN').format(amount) + ' đ';
  loadApps4Style();
  const root = node(host, 'section', null, 'pc-kit pc-fleet u3-apps4 u3-apps4-fleet');
  root.dataset.app = 'fleet';
  for (const type of ['keydown','keyup','pointerdown','pointerup','click','wheel']) root.addEventListener(type, event => event.stopPropagation());
  if (!ctx.shell) node(root, 'h2', t('title'));
  const notice = node(root, 'p', t('loading')); notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
  const content = node(root, 'div');
  let api, state, alive = true, busy = false, pending;
  const current = () => alive && (!api || api.current());
  const pendingKey = () => 'hp3d.fleet.pending.' + api.account;
  const remember = () => {
    if (pending) pendingByAccount.set(api.account, pending); else pendingByAccount.delete(api.account);
    try {if (pending) localStorage.setItem(pendingKey(), JSON.stringify(pending)); else localStorage.removeItem(pendingKey());} catch {}
  };
  const button = (parent, label, run, disabled = false, primary = false) => {
    const el = node(parent, 'button', label, primary ? 'pc-btn a4-primary' : 'pc-btn'); el.type = 'button'; el.disabled = busy || disabled;
    el.onclick = run; return el;
  };
  const stat = (parent, label, amount) => {
    const row = node(parent, 'div', null, 'a4-fleet-stat');
    node(row, 'dt', label); node(row, 'dd', money(amount));
  };
  async function refresh() {
    if (!current() || busy) return;
    busy = true; render();
    try {
      const result = await api.state();
      if (!current()) return;
      if (result.ok) {state = result.data; notice.textContent = '';}
      else notice.textContent = t('unavailable');
    } catch {if (current()) notice.textContent = t('unavailable');}
    finally {busy = false; if (current()) render();}
  }
  async function transact(action, extra = {}) {
    if (!current() || busy) return;
    const intent = {action, ...extra};
    if (pending && JSON.stringify({...pending, requestId: undefined}) !== JSON.stringify(intent)) {
      notice.textContent = t('waiting'); return;
    }
    pending ??= {...intent, requestId: crypto.randomUUID()}; remember();
    busy = true; render();
    try {
      const result = await api.transact(pending);
      if (!current()) return;
      if (result.ok) {
        pending = null; remember(); state = result.data.state; notice.textContent = t('saved');
      } else {
        // Definite rejections can be retried as a new operation. Transport and
        // 5xx uncertainty retain the exact original request across remounts.
        if (result.status && (result.status < 500 || result.status === 501)) {pending = null; remember();}
        notice.textContent = t(result.error);
      }
    } catch {if (current()) notice.textContent = t('failed');}
    finally {busy = false; if (current()) render();}
  }
  function render() {
    if (!current()) return;
    content.replaceChildren();
    if (pending) button(content, t('retry'), () => {const {action, requestId, ...extra} = pending; transact(action, extra);});
    button(content, t('refresh'), refresh);
    if (!state) return;
    stat(node(content, 'dl', null, 'a4-fleet-stats'), t('balance'), state.balance);
    if (!state.licensed) {
      node(content, 'p', t('rank'));
      button(content, `${t('licence')} · ${money(state.licencePrice)}`, () => transact('licence'), !state.licenceEligible || state.balance < state.licencePrice, true);
      return;
    }
    node(content, 'p', t('licensed'));
    node(content, 'h3', `${t('slots')}: ${state.vehicles.filter(v => v.slot !== null).length} / ${state.slots}`);
    if (state.nextSlots) button(content, t('expand'), () => transact('level_up'));
    const till = node(content, 'section', null, 'pc-card a4-fleet-till');
    const stats = node(till, 'dl', null, 'a4-fleet-stats');
    stat(stats, t('till'), state.till);
    stat(stats, t('cap'), state.passiveCap);
    stat(stats, t('earned'), state.earnedPassive);
    button(till, t('collect'), () => transact('collect'), state.till === 0, true);
    node(content, 'h3', t('vehicles')); node(content, 'p', t('lease'));
    if (!state.vehicles.length) node(content, 'p', t('empty'));
    for (const v of state.vehicles) {
      const row = node(content, 'article', null, 'pc-card a4-fleet-vehicle'), kind = state.catalog.find(row => row.id === v.kind);
      node(row, 'h4', `${kind?.name[lang] ?? v.kind} · ${state.tiers[v.tier][lang]}`);
      const slot = v.slot === null ? t('stored') : `${t('slots')} ${v.slot}`;
      node(row, 'p', slot + (v.driverUntil === null ? '' : ` · ${t('driver')}: ${new Date(v.driverUntil).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN', {hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric'})}`), 'a4-fleet-meta');
      if (v.driverUntil !== null) {
        button(row, t('release'), () => transact('driver_release', {vehicleId: v.id}));
      } else if (v.slot !== null) {
        button(row, `${t('hire')} · ${money(state.driverWage)}`, () => transact('driver_hire', {vehicleId: v.id}), state.balance < state.driverWage);
        button(row, t('unassign'), () => transact('unassign', {vehicleId: v.id}));
      } else {
        const label = node(row, 'label', t('assign') + ' ', 'pc-field'), select = node(label, 'select');
        select.setAttribute('aria-label', t('assign'));
        for (let slot = 1; slot <= state.slots; slot++) if (!state.vehicles.some(other => other.slot === slot)) {
          const option = node(select, 'option', String(slot)); option.value = String(slot);
        }
        select.disabled = busy || select.options.length === 0;
        button(row, t('assign'), () => transact('assign', {vehicleId: v.id, slot: Number(select.value)}), select.disabled);
      }
      const next = state.tiers[v.tier + 1];
      if (next) button(row, `${t('tier')} · ${next[lang]} · ${money(next.price)}`, () => transact('tier_up', {vehicleId: v.id}), state.balance < next.price, true);
    }
    node(content, 'h3', t('buy'));
    for (const row of state.catalog) {
      const card = node(content, 'article', null, 'pc-card a4-fleet-buy'); node(card, 'h4', row.name[lang]);
      button(card, `${t('buy')} · ${money(row.price)}`, () => transact('buy', {kind: row.id}), state.balance < row.price, true);
    }
  }
  (async () => {
    try {
      api = await client(ctx, params);
      if (!current()) return;
      let saved; try {saved = JSON.parse(localStorage.getItem(pendingKey()));} catch {}
      const candidate = pendingByAccount.get(api.account) ?? saved;
      if (candidate && validateFleetIntent(candidate).ok !== false) pending = candidate;
      await refresh();
    } catch {if (alive) {notice.textContent = t('unavailable'); button(content, t('refresh'), () => ctx.openApp?.('fleet'));}}
  })();
  return () => {alive = false; root.remove();};
}
