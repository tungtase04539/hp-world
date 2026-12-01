import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {runChild, original, regression, assertClean} from './harness.mjs';
const get = key => { const i=process.argv.indexOf(key); return i < 0 ? undefined : process.argv[i+1]; };
const runs = Number(get('--runs'));
const output = get('--out');
if (!Number.isSafeInteger(runs) || runs < 20 || !output) throw Error('Usage: repeat.mjs --runs 20 --out <json>');
const inventory = JSON.parse(fs.readFileSync(new URL('./inventory.json', import.meta.url), 'utf8'));
const destination = path.resolve(output);
fs.mkdirSync(path.dirname(destination), {recursive:true});
const state = {node:process.version, startedUtc:new Date().toISOString(), runsRequested:runs,
  policy:'Every attempt is retained. Sequential fresh processes; no retries.', results:[], complete:false, ok:false};
const save = () => fs.writeFileSync(destination, JSON.stringify(state, null, 2) + '\n');
save();
let interrupted = false;
const abort = () => { interrupted = true; };
process.once('SIGTERM', abort); process.once('SIGINT', abort);
try {
  for (let iteration=1; iteration<=runs && !interrupted; iteration++) {
    const slots = iteration % 2 === 1 ? '1' : '3';
    for (const file of [original, regression]) {
      if (interrupted) break;
      let result;
      try {
        result = await runChild(file, {slots, label:`repeat-${iteration}-${file === original ? 'original' : 'regression'}`});
        result.iteration = iteration;
        assert.equal(result.exit, 0);
        assert.equal(result.signal, null);
        assertClean(result);
        assert.equal(result.tap.fail, 0);
        assert.equal(result.tap.skipped, 0);
        assert.equal(result.tap.todo, 0);
        assert.equal(result.tap.pass, result.tap.tests);
        assert.ok(result.observations.length, 'The observed child must execute');
        assert.ok(result.observations.every(o => o.restored && o.remainingReleaseHandles === 0));
        const pools = [...result.stdout.matchAll(/^# NX86_POOL (.+)$/gm)].map(m => JSON.parse(m[1]));
        assert.deepEqual(pools.map(p => p.slots), [1,3]);
        assert.ok(pools.every(p => p.environmentRestored && p.saturatedRejected && p.ownersUnchanged && p.scratchRemoved && p.releaseHandlesRemaining === 0));
        if (file === original) {
          assert.deepEqual(result.tap.names, [...inventory.names, ...inventory.addedNames]);
          assert.equal(result.tap.tests, 26);
          assert.ok(result.observations.some(o => o.roots.length));
        } else {
          assert.equal(result.tap.tests, 6);
          const consumers = [...result.stdout.matchAll(/^# NX86_CONSUMER (.+)$/gm)].map(m => JSON.parse(Buffer.from(m[1], 'base64').toString()));
          result.consumers = consumers;
          assert.equal(consumers.length, 1);
          assert.equal(consumers[0].outerSlots, '3');
          assert.equal(consumers[0].exit, 0);
          assert.equal(consumers[0].tap.tests, 26);
          assertClean(consumers[0]);
          assert.equal([...result.stdout.matchAll(/^# NX86_LIFECYCLE /gm)].length, 3);
        }
        result.ok = true;
      } catch (error) {
        result ??= {file, outerSlots:slots, iteration};
        result.ok = false;
        result.validationError = error.stack;
      }
      state.results.push(result);
      save();
      console.log(`NX86_REPEAT iteration=${iteration} slots=${slots} file=${file} ok=${result.ok} durationMs=${result.durationMs ?? 'unknown'}`);
    }
  }
} finally {
  process.removeListener('SIGTERM', abort); process.removeListener('SIGINT', abort);
  state.finishedUtc = new Date().toISOString();
  state.complete = state.results.length === runs * 2;
  state.ok = state.complete && state.results.every(r => r.ok);
  state.summary = [original, regression].map(file => ({file,
    runs:state.results.filter(r => r.file === file).length,
    pass:state.results.filter(r => r.file === file && r.ok).length,
    fail:state.results.filter(r => r.file === file && !r.ok).length}));
  save();
}
console.log(JSON.stringify(state.summary));
if (!state.ok) process.exitCode = 1;
