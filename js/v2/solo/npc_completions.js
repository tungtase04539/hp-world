import { assertSoloStore } from '../../shared/v2/index.js';
import { freezeData } from '../../shared/v2/econ.js';
import { npcId } from '../../shared/v2/npc.js';
import { gameTime, vnDay } from '../../shared/v2/clock.js';
import { applyRelEvent, relLevel, unlocks } from '../../shared/v2/npc80/rel.js';

export const SOLO_NPC_FACTS_VERSION = 'solo-npc-facts/1';
export const SOLO_NPC_FACT_KINDS = Object.freeze(['favour','buy','event']);

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const token = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);
const sourceToken = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,40}$/.test(value);
const fail = code => freezeData({ ok: false, code });
const sameAccount = (value, accountId) => !plain(value) || !('accountId' in value) || value.accountId === accountId;
const canonicalId = value => {
  const id = npcId(typeof value === 'string' && value.startsWith('npc.') ? value.slice(4) : value);
  return typeof id === 'string' ? id : null;
};
const recordFor = (records, giver) => {
  const id = canonicalId(giver);
  if (!id) return null;
  const matches = records.filter(record => record?.id === id &&
    (record.interimId === undefined || canonicalId(record.interimId) === id));
  return matches.length === 1 ? matches[0] : null;
};
const identity = completionId => {
  if (!token(completionId)) return null;
  const match = /^(v2vp\.[a-z0-9_.]{1,91}):([a-zA-Z0-9_.:-]+):pay$/.exec(completionId);
  return match ? { questId: match[1], cycle: match[2] } : null;
};

/**
 * Trusted synchronous transition, called inside the owner's SoloStore.tx.
 * fact is exactly {kind,npcId,completionId}, with a SOLO_NPC_FACT_KINDS kind.
 * source namespaces the completion token. record and at (UTC ms) are trusted
 * caller evidence.
 * Returns the same success receipt as createNpcSolo.trustedCompletion, or
 * {ok:false,code}. Store errors propagate so the outer transaction rolls back.
 * This function never creates a request receipt or samples a clock.
 */
export function applySoloNpcFact(tx, accountId, fact, { source, record, at } = {}) {
  if (assertSoloStore(tx) !== true || !token(accountId) || !sameAccount(tx, accountId) ||
      !sourceToken(source) || !plain(fact) || Reflect.ownKeys(fact).length !== 3 ||
      !['kind', 'npcId', 'completionId'].every(key => Object.hasOwn(fact, key)) ||
      !SOLO_NPC_FACT_KINDS.includes(fact.kind) || !token(fact.completionId)) return fail('COMPLETION_UNAVAILABLE');
  const key = 'npc80:' + accountId, completionKey = source + ':' + fact.completionId;
  const data = tx.get(key) ?? { state: { npcs: {}, completions: {} }, receipts: {}, completionReceipts: {} };
  if (!plain(data) || !plain(data.state) ||
      (data.completionReceipts !== undefined && !plain(data.completionReceipts))) return fail('INVALID_STATE');
  const completionReceipts = data.completionReceipts ?? {};
  if (Object.hasOwn(completionReceipts, completionKey)) return completionReceipts[completionKey];
  if (!record || typeof record.id !== 'string' || canonicalId(record.id) !== record.id || fact.npcId !== record.id ||
      (record.interimId !== undefined && canonicalId(record.interimId) !== record.id)) return fail('COMPLETION_UNAVAILABLE');
  const time = gameTime(at), day = vnDay(at);
  if (!Number.isSafeInteger(time.day) || typeof day !== 'string') return fail('INVALID_TIME');
  const reduced = applyRelEvent(data.state, { kind: fact.kind, npcId: fact.npcId, completionId: completionKey,
    gameDay: time.day, vnDay: day }, record);
  if (!['GAINED','DAILY_CAP'].includes(reduced.reason)) return fail(reduced.reason);
  // The reducer owns relationship counters. Retain unrelated envelope/state
  // fields as well as every existing day, completion and request receipt key.
  const state = { ...data.state, ...reduced.state,
    npcs: Object.fromEntries(Object.entries(reduced.state.npcs).map(([id, row]) => [id, { ...data.state.npcs?.[id], ...row }])) };
  const points = state.npcs[fact.npcId].points, level = relLevel(points);
  const result = freezeData({ ok: true, npcId: fact.npcId, gained: reduced.gained, points, level, unlocks: unlocks(level) });
  tx.set(key, { ...data, state, completionReceipts: { ...completionReceipts, [completionKey]: result } });
  return result;
}

/**
 * Durable quest claims are the recoverable outbox; no quest save is mutated.
 * resolve is also the synchronous createNpcSolo({completions}) seam. It accepts
 * only this G20 store/tx, the bound account and source='quest3'.
 * drain returns {ok:true,applied,results:[{source,completionId,result}]}; applied
 * counts new grants, never replayed receipts. No I/O/await occurs in callbacks.
 */
export function createSoloNpcCompletions({ store, accountId = 'solo', records, getDurableState, now } = {}) {
  if (assertSoloStore(store) !== true || !token(accountId) || !sameAccount(store, accountId) ||
      !Array.isArray(records) || typeof getDurableState !== 'function' || typeof now !== 'function') throw Error('INVALID_SOLO_NPC_FACTS_HOST');
  const resolveFrom = (durable, account, intent) => {
    if (account !== accountId || intent?.source !== 'quest3' || !plain(durable) || durable.then || !sameAccount(durable, accountId) ||
        !sameAccount(durable?.v2, accountId) || !plain(durable?.quests)) return null;
    const parsed = identity(intent.completionId);
    if (!parsed) return null;
    const matches = Object.values(durable.quests).filter(row => row?.questId === parsed.questId && row.cycle === parsed.cycle);
    if (matches.length !== 1) return null;
    const row = matches[0], definition = row.choices?.definition, pay = definition?.v2?.pay;
    if (row.status !== 'claimed' || !sameAccount(row, accountId) || !Number.isSafeInteger(row.version) || row.version < 1 ||
        definition?.id !== parsed.questId || definition.version !== row.version || definition.kind !== 'daily' ||
        definition.v2?.source !== 'G13c' || definition.v2.task !== parsed.questId.slice(5) || pay?.rel !== 10) return null;
    const record = recordFor(records, pay.giver);
    return record ? freezeData({ kind: 'favour', npcId: record.id, completionId: intent.completionId }) : null;
  };
  return Object.freeze({
    resolve(tx, account, intent) {
      if (tx !== store || account !== accountId || intent?.source !== 'quest3' || !identity(intent.completionId)) return null;
      return resolveFrom(getDurableState(), account, intent);
    },
    drain() {
      // Sample the durable snapshot afresh AFTER the quest's synchronous save.
      const durable = getDurableState();
      const ids = new Set(Object.values(plain(durable?.quests) ? durable.quests : {}).filter(row =>
        row?.status === 'claimed' && typeof row.questId === 'string' && typeof row.cycle === 'string')
        .map(row => `${row.questId}:${row.cycle}:pay`));
      const facts = [...ids].map(completionId => resolveFrom(durable, accountId, { source: 'quest3', completionId })).filter(Boolean);
      if (!facts.length) return freezeData({ ok: true, applied: 0, results: [] });
      const applyFacts = tx => {
        if (tx !== store) throw Error('INVALID_SOLO_NPC_FACTS_TX');
        let applied = 0;
        const results = facts.map(fact => {
          const key = 'quest3:' + fact.completionId;
          const old = tx.get('npc80:' + accountId)?.completionReceipts;
          const replay = plain(old) && Object.hasOwn(old, key);
          const result = applySoloNpcFact(tx, accountId, fact, { source: 'quest3', record: recordFor(records, fact.npcId),
            at: replay ? undefined : now() });
          if (result?.ok === true && !replay) applied++;
          return { source: 'quest3', completionId: fact.completionId, result };
        });
        return freezeData({ ok: true, applied, results });
      };
      return store.tx(applyFacts);
    },
  });
}
