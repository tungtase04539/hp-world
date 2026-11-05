import { loadTables, createMemorySoloStore } from '../harness.mjs';
export const tables = { ...loadTables(), ...loadTables(undefined, ['foods']) };
export function memoryPersistence() {
  let data = { needs: new Map(), receipts: new Map(), days: new Map(), balances: new Map(), debits: new Map(), shorts: [] };
  let tail = Promise.resolve(), writes = 0;
  const db = {
    get data() { return data; }, get writes() { return writes; },
    tx(fn) {
      const work = tail.then(async () => {
        const draft = structuredClone(data), result = await fn({ data: draft });
        data = draft; return result;
      });
      tail = work.catch(() => {}); return work;
    },
  };
  const storage = {
    lock: async () => {}, load: async (q, id) => structuredClone(q.data.needs.get(id) ?? null),
    save: async (q, id, s) => { writes++; q.data.needs.set(id, { ...structuredClone(s), writtenAt: s.at }); },
    receipt: async (q, id, key) => structuredClone(q.data.receipts.get(id + ':' + key)),
    remember: async (q, id, key, intent, result) => { q.data.receipts.set(id + ':' + key, structuredClone({ intent, result })); },
  };
  const costStorage = {
    lock: async () => {}, done: async (q, id, day) => q.data.days.get(id + ':' + day),
    playedDays: async (q, id, day) => [...q.data.days.keys()].filter(k => k.startsWith(id + ':') && k.slice(id.length + 1) < day).length,
    balance: async (q, id) => q.data.balances.get(id) ?? 0,
    finish: async (q, id, day, result) => { q.data.days.set(id + ':' + day, { result }); },
  };
  const debit = async (q, id, key, kind, amount) => {
    if (q.data.debits.has(key)) return;
    const balance = q.data.balances.get(id) - amount;
    if (balance < 0) throw new Error('insufficient_funds');
    q.data.balances.set(id, balance); q.data.debits.set(key, { id, kind, amount, balance });
  };
  return { db, storage, costStorage, debit };
}
export function soloWallet(balance = 0, store = createMemorySoloStore()) {
  store.set('wallet', balance);
  const wallet = {
    balance: () => store.get('wallet'),
    debit(key, amount) {
      if (store.get('debit:' + key)) return true;
      const left = wallet.balance() - amount;
      if (left < 0) throw new Error('insufficient_funds');
      store.set('wallet', left); store.set('debit:' + key, { amount, balance: left }); return true;
    },
  };
  return { store, wallet };
}
