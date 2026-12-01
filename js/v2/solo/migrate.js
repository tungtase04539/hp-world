import {freezeData, ruleError} from '../../shared/v2/econ.js';
import {createSoloWallet, applyInternal} from './wallet.js';

export const LEGACY_WALLETS = freezeData({
  quest: {key: 'hp3d.quest3.v1', default: 150000},
  quan: {key: 'hp3d.quan.solo.v1', fallbackKey: 'hp3d.interior.solo.v1', default: 150000},
  life: {key: 'hp3d.life.solo.v1', default: 100000},
});
const META = 'v2.legacy';
const safeMoney = value => Number.isSafeInteger(value) && value >= 0;
const rawRead = (storage, key) => { try { return {ok: true, raw: storage?.getItem(key) ?? null}; } catch { return {ok: false, raw: null}; } };
const parse = raw => { try { return JSON.parse(raw) || {}; } catch { return {}; } };
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const checksum = text => {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  return (n >>> 0).toString(16).padStart(8, '0');
};
function questValue({ok, raw}) {
  if (ok && !raw) return {value: LEGACY_WALLETS.quest.default, from: 'absent'};
  try {
    const box = JSON.parse(raw);
    if (box.version !== 1 || typeof box.payload !== 'string' || checksum(box.payload) !== box.checksum) throw Error();
    const data = JSON.parse(box.payload);
    if (data.version !== 1 || !data.onboarding || !Number.isSafeInteger(data.wallet) || data.wallet < 0 || !Array.isArray(data.entitlements)) throw Error();
    return {value: data.wallet, from: 'save'};
  } catch { return {value: LEGACY_WALLETS.quest.default, from: 'corrupt'}; }
}
function lifeValue({ok, raw}) {
  if (ok && !raw) return {value: LEGACY_WALLETS.life.default, from: 'absent'};
  try {
    const data = JSON.parse(raw);
    if (data.version !== 1 || !safeMoney(data.balance)) throw Error();
    return {value: data.balance, from: 'save'};
  } catch { return {value: LEGACY_WALLETS.life.default, from: 'corrupt'}; }
}
function quanValue(storage) {
  const q = parse(rawRead(storage, LEGACY_WALLETS.quan.key).raw);
  const old = () => parse(rawRead(storage, LEGACY_WALLETS.quan.fallbackKey).raw).balance;
  let value = q.balance, from = 'quan';
  if (value == null) { value = old(); from = value == null ? 'absent' : 'interior'; }
  if (value == null) value = LEGACY_WALLETS.quan.default;
  if (!safeMoney(value)) return {value: LEGACY_WALLETS.quan.default, from: 'invalid'};
  return {value, from};
}
function baseFunds(storage) {
  const q = object(parse(rawRead(storage, LEGACY_WALLETS.quan.key).raw));
  q.balance ??= parse(rawRead(storage, LEGACY_WALLETS.quan.fallbackKey).raw).balance ?? LEGACY_WALLETS.quan.default;
  return q;
}
const validMirror = q => safeMoney(q.balance) && safeMoney(q.v2w?.m) && safeMoney(q.v2w?.s) && q.v2w.s < Number.MAX_SAFE_INTEGER;
const persistent = store => store.status?.().persistent === true;
const capMoney = (economy, total) => {
  total = total < 0n ? 0n : total;
  const cap = BigInt(economy.walletCap), balance = total < cap ? total : cap, pending = total - balance;
  return {balance: Number(balance), pendingCredit: pending <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(pending) : String(pending)};
};

export function readLegacyWallets(storage) {
  return freezeData({
    quest: questValue(rawRead(storage, LEGACY_WALLETS.quest.key)), quan: quanValue(storage),
    life: lifeValue(rawRead(storage, LEGACY_WALLETS.life.key)),
  });
}

export function mergeWallets(tables, legacy) {
  let total = BigInt(tables.economy.startMoney);
  for (const [source, row] of Object.entries(LEGACY_WALLETS)) total += BigInt(legacy[source].value) - BigInt(row.default);
  return freezeData(capMoney(tables.economy, total));
}

function mirrorQuan(storage, wallet, seq) {
  const read = rawRead(storage, LEGACY_WALLETS.quan.key);
  if (!read.ok || !storage) return {written: false, error: 'legacy_storage_unavailable'};
  const q = object(parse(read.raw)), balance = wallet.balance();
  q.balance = balance; q.v2w = {m: balance, s: seq};
  const next = JSON.stringify(q);
  if (read.raw === next) return {written: false, funds: q};
  try { storage.setItem(LEGACY_WALLETS.quan.key, next); return {written: true, funds: q}; }
  catch { return {written: false, error: 'quan_mirror_write_failed'}; }
}

export function runSoloMigrations({storage, store, tables, now = Date.now, dryRun = false, steps = []}) {
  const ids = new Set(['wallet.v1']);
  for (const step of steps) {
    if (!step || typeof step.id !== 'string' || !/^[a-z][a-z0-9_.-]{0,95}$/.test(step.id) ||
        typeof step.run !== 'function' || ids.has(step.id)) throw new TypeError('invalid_migration_step');
    ids.add(step.id);
  }
  const changes = new Set(), completed = [];
  const observed = Object.freeze({
    get: key => store.get(key),
    set(key, value) {
      if (JSON.stringify(store.get(key)) !== JSON.stringify(value)) changes.add(key);
      return store.set(key, value);
    },
    tx: fn => store.tx(() => fn(observed)),
  });
  const wallet = createSoloWallet({store: observed, tables, now}), rollback = {};
  let inputs, result, recovered = false, merged = false;
  try {
    store.tx(() => {
      const receipt = store.get('v2.migrations.wallet.v1');
      if (!receipt) {
        inputs = readLegacyWallets(storage);
        const q = object(parse(rawRead(storage, LEGACY_WALLETS.quan.key).raw));
        recovered = validMirror(q);
        result = recovered ? capMoney(tables.economy, BigInt(q.balance)) : mergeWallets(tables, inputs);
        applyInternal(wallet, {key: 'merge:wallet.v1', kind: 'solo_merge', ...result, inputs, recovered});
        observed.set(META, {lastSeen: {quest: inputs.quest.value, life: inputs.life.value},
          counters: {quest: 0, life: 0, jobs4: 0}, quanSeq: 0, retired: {}, ignoredDecrease: {}});
        observed.set('v2.migrations.wallet.v1', {id: 'wallet.v1', at: now(), inputs, result, recovered});
        completed.push('wallet.v1'); merged = true;
      } else { inputs = receipt.inputs; result = {balance: wallet.balance(), pendingCredit: wallet.pendingCredit()}; recovered = receipt.recovered; }
      // Steps may read legacy storage, but write only ctx.store so dry runs can roll back everything.
      const readOnlyStorage = Object.freeze({getItem: key => rawRead(storage, key).raw});
      for (const step of steps) {
        const key = 'v2.migrations.' + step.id;
        if (store.get(key)) continue;
        const output = step.run({storage: readOnlyStorage, store: observed, wallet, tables, now, dryRun});
        if (output?.then) throw Error('synchronous_transaction_required');
        const receipt = {id: step.id, at: now()};
        if (output !== undefined) receipt.result = output;
        observed.set(key, receipt); completed.push(step.id);
      }
      if (dryRun) throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
  const persisted = !dryRun && persistent(store);
  const mirror = merged && persisted ? mirrorQuan(storage, wallet, 0) : {written: false};
  return freezeData({ok: true, dryRun, inputs, result, recovered: recovered === true,
    steps: completed, changes: [...changes],
    keys: [...(changes.size ? [store.status?.().key ?? 'hp3d.v2.solo.v1'] : []), ...(merged ? [LEGACY_WALLETS.quan.key] : [])],
    persisted, mirrorWritten: mirror.written, ...(mirror.error ? {mirrorError: mirror.error} : {}),
  });
}

export function createLegacyBridge({storage, store, wallet, now = Date.now}) {
  const seen = new Map();
  let lastError = null;
  const metadata = () => store.get(META) ?? {lastSeen: {}, counters: {quest: 0, life: 0, jobs4: 0},
    quanSeq: 0, retired: {}, ignoredDecrease: {}};
  const bridge = Object.freeze({
    sync() {
      const nextSeen = [];
      let seq;
      try {
        store.tx(() => {
          const meta = metadata(), before = JSON.stringify(meta);
          for (const source of ['quest', 'life']) {
            if (meta.retired[source]) continue;
            const read = rawRead(storage, LEGACY_WALLETS[source].key);
            if (!read.ok || seen.get(source) === read.raw) continue;
            nextSeen.push([source, read.raw]);
            const value = source === 'quest' ? questValue(read) : lifeValue(read);
            // Corrupt saves are not economic evidence. Missing/reset saves are decreases only.
            if (value.from === 'corrupt') continue;
            const previous = meta.lastSeen[source] ?? value.value, diff = value.value - previous;
            if (diff > 0) {
              const n = (meta.counters[source] ?? 0) + 1;
              const result = applyInternal(wallet, {key: `fold:${source}:${n}`, amount: diff, kind: 'legacy_fold', direction: 'credit'});
              if (!result.ok) throw Error(result.code);
              meta.counters[source] = n;
            } else if (diff < 0) meta.ignoredDecrease[source] = {from: previous, to: value.value, at: now()};
            meta.lastSeen[source] = value.value;
          }
          const q = object(parse(rawRead(storage, LEGACY_WALLETS.quan.key).raw));
          if (validMirror(q)) {
            const s = q.v2w.s, delta = q.balance - q.v2w.m, key = `fold:quan:${s}`;
            if (delta !== 0) {
              // The sequence watermark also protects folds older than the ordinary receipt FIFO.
              if (s >= meta.quanSeq && !wallet.receipt(key)) {
                const amount = delta > 0 ? delta : Math.min(-delta, wallet.balance());
                const result = applyInternal(wallet, {key, amount, kind: 'legacy_fold', direction: delta > 0 ? 'credit' : 'debit',
                  opts: {clamped: delta < 0 && amount < -delta}});
                if (!result.ok) throw Error(result.code);
              }
              meta.quanSeq = Math.max(meta.quanSeq, s + 1);
            } else meta.quanSeq = Math.max(meta.quanSeq, s);
          }
          // G2 is absent from this base: accept its specified numeric / {amount} fallback.
          const pending = store.get('v2.jobs4.pendingWallet'), amount = typeof pending === 'number' ? pending : pending?.amount;
          if (safeMoney(amount) && amount > 0) {
            const n = (meta.counters.jobs4 ?? 0) + 1;
            const result = applyInternal(wallet, {key: `pending:jobs4:${n}`, amount, kind: 'solo_pending', direction: 'credit'});
            if (!result.ok) throw Error(result.code);
            store.set('v2.jobs4.pendingWallet', typeof pending === 'number' ? 0 : {...pending, amount: 0});
            meta.counters.jobs4 = n;
          }
          if (before !== JSON.stringify(meta)) store.set(META, meta);
          seq = meta.quanSeq;
        });
        for (const [source, raw] of nextSeen) seen.set(source, raw);
        const mirror = mirrorQuan(storage, wallet, seq);
        lastError = mirror.error ?? null;
        return freezeData({ok: true, balance: wallet.balance(), pendingCredit: wallet.pendingCredit(), mirrorWritten: mirror.written});
      } catch (error) {
        lastError = error?.message ?? 'legacy_sync_failed';
        return ruleError('legacy_sync_failed');
      }
    },
    readFunds() {
      try { bridge.sync(); return baseFunds(storage); }
      catch { return {balance: LEGACY_WALLETS.quan.default}; }
    },
    retire(source) {
      if (!['quest', 'life'].includes(source)) return ruleError('invalid_source');
      return store.tx(() => {
        const meta = metadata();
        if (!meta.retired[source]) { meta.retired[source] = true; store.set(META, meta); }
        return freezeData({ok: true, source});
      });
    },
    status() {
      const meta = metadata();
      return freezeData({persistent: persistent(store), lastError, quanSeq: meta.quanSeq,
        retired: meta.retired, ignoredDecrease: meta.ignoredDecrease});
    },
  });
  return bridge;
}
