import { createHash } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isUuid } from '../../chat/util.js';

export const NPC_FACTS_VERSION = 'npc-facts/1';
const dispatchers = new WeakMap();
const SOURCE = /^[a-z][a-z0-9_]{0,40}$/;
const COMPLETION = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/;
const NPC = /^npc\.n\d{2}_[a-z0-9_]+$/;
const LIMIT = 128;
const validIdentity = (source, id) => typeof source === 'string' && SOURCE.test(source) && typeof id === 'string' && COMPLETION.test(id);
const empty = () => ({ limit: LIMIT, sources: [], processed: 0, applied: 0, refused: 0, failed: 0, backlog: false });

// Exactly PostgreSQL md5('npc-facts/1:'||account_id::text||':'||source||':'||id)::uuid.
// Do not rewrite UUID version/variant bits: refusals also use this fixed identity.
export function factRequestId(accountId, source, completionId) {
  if (!isUuid(accountId) || !validIdentity(source, completionId)) throw new TypeError('npc_facts_identity');
  const hex = createHash('md5').update(`${NPC_FACTS_VERSION}:${accountId.toLowerCase()}:${source}:${completionId}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Server-only facade. Construction registers a dispatcher but performs no IO.
 * factsDir is a trusted test fixture directory, never an HTTP-selected path.
 * Immutable sources must anti-join both completion_key and factRequestId in list;
 * sources with acknowledge must list their durable pending work, even on replay.
 */
export function createNpcCompletions({ db, getNpcRel, content, now = Date.now, context = {}, factsDir = new URL('./npc_facts/', import.meta.url), log = console } = {}) {
  if (!db || typeof getNpcRel !== 'function') throw new TypeError('npc_facts_dependencies');
  const queues = new Map();
  let sourcesPromise, contextPromise, stopped = false, stopPromise;

  function sources() {
    return sourcesPromise ??= (async () => {
      const dir = factsDir instanceof URL ? factsDir : pathToFileURL(path.resolve(factsDir) + path.sep);
      const files = (await readdir(dir, { withFileTypes: true })).filter(f => f.isFile() && f.name.endsWith('.js')).map(f => f.name).sort();
      const found = new Map();
      const asyncFunction = fn => typeof fn === 'function' && Object.prototype.toString.call(fn) === '[object AsyncFunction]';
      for (const file of files) {
        const plugin = await import(new URL(file, dir).href);
        if (typeof plugin.source !== 'string' || !SOURCE.test(plugin.source) || !asyncFunction(plugin.list) || !asyncFunction(plugin.resolve) ||
            plugin.acknowledge !== undefined && !asyncFunction(plugin.acknowledge)) throw new TypeError('npc_facts_invalid_source');
        if (found.has(plugin.source)) throw new TypeError('npc_facts_duplicate_source');
        found.set(plugin.source, plugin);
      }
      return found;
    })().catch(error => { sourcesPromise = undefined; throw error; });
  }

  function sourceContext() {
    return contextPromise ??= (async () => {
      const loaded = await (typeof content === 'function' ? content() : content);
      if (!Array.isArray(loaded?.records) || !loaded.anchors || !loaded.paths) throw new TypeError('npc_facts_content_unavailable');
      // Trusted extras cannot replace core authority or increase a pass's bound.
      return Object.freeze({ ...context, records: loaded.records, anchors: loaded.anchors, paths: loaded.paths, now, limit: LIMIT });
    })().catch(error => { contextPromise = undefined; throw error; });
  }

  async function resolve(q, accountId, intent) {
    if (stopped) throw new Error('npc_facts_stopped');
    if (!isUuid(accountId) || !validIdentity(intent?.source, intent?.completionId)) return null;
    const [plugins, ctx] = await Promise.all([sources(), sourceContext()]);
    const plugin = plugins.get(intent.source);
    if (!plugin) return null;
    // DB/content faults intentionally escape: a transient fault is not a refusal.
    const fact = await plugin.resolve(q, accountId, intent.completionId, ctx);
    if (fact === null) return null;
    if (!fact || typeof fact !== 'object' || Array.isArray(fact) || Object.keys(fact).sort().join(',') !== 'completionId,kind,npcId' ||
        !['favour', 'event', 'buy'].includes(fact.kind) || fact.completionId !== intent.completionId ||
        typeof fact.npcId !== 'string' || !NPC.test(fact.npcId) || !ctx.records.some(row => row.id === fact.npcId)) throw new TypeError('npc_facts_invalid_fact');
    return Object.freeze({ kind: fact.kind, npcId: fact.npcId, completionId: fact.completionId });
  }

  async function pass(accountId) {
    const [plugins, ctx] = await Promise.all([sources(), sourceContext()]);
    const result = empty();
    let logs = 0;
    const failed = (row, phase) => {
      row.failed++; result.failed++; row.backlog = result.backlog = true;
      // No account, completion ID, SQL or exception text enters logs.
      if (logs++ < 8) { try { log?.warn?.('npc_facts_reconcile_failed', { source: row.source, phase }); } catch {} }
    };
    for (const plugin of plugins.values()) {
      const row = { source: plugin.source, listed: 0, processed: 0, failed: 0, backlog: false };
      result.sources.push(row);
      if (stopped) { row.backlog = result.backlog = true; break; }
      let ids;
      try {
        ids = await db.tx(async q => {
          if (!await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [accountId])) return [];
          return plugin.list(q, accountId, ctx);
        });
        if (!Array.isArray(ids) || ids.length > LIMIT || new Set(ids).size !== ids.length || ids.some(id => !validIdentity(plugin.source, id))) throw new TypeError('npc_facts_invalid_list');
      } catch { failed(row, 'list'); continue; }
      row.listed = ids.length;
      // A full page may have more work. Failed/unfinished rows also stay retryable.
      if (ids.length === LIMIT) row.backlog = result.backlog = true;
      for (const completionId of ids) {
        if (stopped) { row.backlog = result.backlog = true; break; }
        let committed;
        try {
          const raw = await getNpcRel();
          committed = await raw.trustedCompletion(accountId, { source: plugin.source, completionId, requestId: factRequestId(accountId, plugin.source, completionId) });
          if (typeof committed?.ok !== 'boolean') throw new TypeError('npc_facts_invalid_result');
        } catch { failed(row, 'completion'); continue; }
        row.processed++; result.processed++;
        if (committed.ok) result.applied++; else result.refused++;
        if (plugin.acknowledge) {
          try {
            // trustedCompletion has COMMITTED before this separate account lock.
            await db.tx(async q => {
              if (await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [accountId]))
                await plugin.acknowledge(q, accountId, completionId, ctx, { ok: committed.ok === true });
            });
          } catch { failed(row, 'acknowledge'); }
        }
      }
    }
    return result;
  }

  function drain(accountId) {
    if (stopped) return Promise.resolve(empty());
    if (!isUuid(accountId)) return Promise.reject(new TypeError('npc_facts_account'));
    const id = accountId.toLowerCase();
    const work = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(() => stopped ? empty() : pass(id));
    queues.set(id, work);
    work.finally(() => { if (queues.get(id) === work) queues.delete(id); }).catch(() => {});
    return work;
  }

  function stop() {
    if (stopPromise) return stopPromise;
    stopped = true;
    if (dispatchers.get(db) === facade) dispatchers.delete(db);
    return stopPromise = Promise.allSettled([...queues.values()]).then(() => undefined);
  }
  const facade = Object.freeze({ resolve, drain, stop });
  dispatchers.set(db, facade);
  return facade;
}

export async function drainNpcCompletions(db, accountId) {
  return dispatchers.get(db)?.drain(accountId) ?? empty();
}
