import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../../../../server/src/db/db.js';
import {runProcess, assertTap} from './process.mjs';

function aborted(signal) {
  if (signal?.aborted) throw signal.reason || new DOMException('Fixture cancelled', 'AbortError');
}

// A rejected body still owns its turn until finally has finished. Cleanup
// failure poisons this lifetime: another fixture must not start over live state.
export class FixtureLifetime {
  #tail = Promise.resolve();
  #cleanupFailure;
  run(work) {
    const previous = this.#tail;
    let release;
    this.#tail = new Promise(resolve => {release = resolve;});
    return (async () => {
      await previous;
      try {
        if (this.#cleanupFailure) throw this.#cleanupFailure;
        return await work(error => {this.#cleanupFailure = error;});
      } finally {release();}
    })();
  }
  withContext(t, work) {
    let disposed, cleanupFailure;
    const done = new Promise(resolve => {disposed = resolve;});
    // Register before acquisition: node:test can abort while createDb awaits.
    t?.after(async () => {await done; if (cleanupFailure) throw cleanupFailure;});
    return this.run(async poison => {
      return work(error => {cleanupFailure = error; poison(error);});
    }).finally(disposed);
  }
  withDb(t, callback, {create = createDb, reclaimMs = 2000} = {}) {
    assert.ok(Number.isFinite(reclaimMs) && reclaimMs > 0, 'positive DB reclamation bound required');
    return this.withContext(t, async poison => {
      aborted(t?.signal);
      let db, bodyError, closeError, value;
      // The owner survives a bounded cancellation rejection. Its finally is
      // still responsible for a handle delivered after the caller has left.
      const owner = (async () => {
        try {
          db = await create({driver: 'pglite', pgliteDir: 'memory'});
          aborted(t?.signal);
          value = await callback(db);
          aborted(t?.signal);
        } catch (error) {bodyError = error;}
        finally {
          try {await db?.close();}
          catch (error) {closeError = error; poison(error);}
        }
        if (bodyError && closeError) throw new AggregateError([bodyError, closeError], 'Fixture body and database close failed');
        if (closeError) throw closeError;
        if (bodyError) throw bodyError;
        return value;
      })();
      let timer, onAbort;
      const bound = new Promise((_, reject) => {
        onAbort = () => {
          timer = setTimeout(() => {
            const error = new Error(`NX75 database reclamation exceeded ${reclaimMs}ms after cancellation; next fixture is blocked`, {cause: t.signal.reason});
            error.code = 'NX75_DB_RECLAIM_TIMEOUT';
            error.cleanupIncomplete = true;
            error.reclamation = owner.then(() => ({closed: !!db}), failure => {
              if (closeError) throw closeError;
              if (failure !== t.signal.reason && failure.name !== 'AbortError') throw failure;
              return {closed: !!db};
            });
            // Retain late failure for inspection even if the caller has exited;
            // do not create an unhandled rejection or reopen the poisoned lane.
            error.reclamation.catch(failure => {error.reclaimError = failure;});
            poison(error);
            reject(error);
          }, reclaimMs);
        };
        t?.signal?.addEventListener('abort', onAbort, {once: true});
        if (t?.signal?.aborted) onAbort();
      });
      try {return await Promise.race([owner, bound]);}
      finally {
        clearTimeout(timer);
        t?.signal?.removeEventListener('abort', onAbort);
      }
    });
  }
}
const lifetime = new FixtureLifetime();
export const withSchemaDb = (t, callback) => lifetime.withDb(t, callback);
export const withFixture = (t, work) => lifetime.withContext(t, async () => {aborted(t?.signal); return work();});

export async function runTarget({file, pattern, label, timeoutMs = 75000, signal, context}) {
  // Capture caller environment before queuing; concurrent callers must retain
  // distinct evidence roots and cancellation ownership.
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const args = ['--import', './tests/v2/fixtures/nx07/wasm.mjs', '--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap'];
  if (pattern) args.push(`--test-name-pattern=${pattern}`);
  args.push(file);
  return lifetime.withContext(context, async poison => {
    aborted(signal);
    const evidence = env.NX07_EVIDENCE_DIR;
    const parent = evidence || os.tmpdir();
    await fs.mkdir(parent, {recursive: true});
    const out = await fs.mkdtemp(path.join(parent, `nx75-${label}-`));
    let result;
    try {
      result = await runProcess({command: [process.execPath, ...args], out, timeoutMs, signal, env,
        absoluteDeadline: Number(env.NX75_JOB_END) || undefined});
      result = {...result, file, args, timedOut: result.stopReason === 'deadline'};
      if (evidence) {
        await fs.writeFile(path.join(evidence, `${label}.json`), JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
        await fs.writeFile(path.join(evidence, `${label}.tap`), result.stdout, {flag: 'wx'});
      }
      if (signal?.aborted) {
        const error = signal.reason || new DOMException('Fixture cancelled', 'AbortError');
        error.result = result;
        throw error;
      }
      assertTap(result, {success: false});
      return result;
    } catch (error) {
      if (error.cleanupIncomplete) poison(error);
      throw error;
    } finally {if (!evidence && result) await fs.rm(out, {recursive: true});}
  });
}
