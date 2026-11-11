import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runProcess, TEST_ARGS, sleep} from './process.mjs';
import {ENTRIES, checkAttempt, checkBatch} from './check-evidence.mjs';
const options = {};
for (let i = 2; i < process.argv.length; i += 2) options[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
assert.ok(['isolated', 'contended'].includes(options.mode), '--mode isolated|contended required');
assert.equal(Number(options.runs), 20, 'exactly 20 runs required');
assert.ok(options.out, '--out required');
const out = path.resolve(options.out), mode = options.mode, runs = 20;
await fs.mkdir(out, {recursive: true});
await fs.writeFile(path.join(out, 'batch.json'), JSON.stringify({mode, runs, seed: 75, complete: false, started: Date.now()}, null, 2) + '\n', {flag: 'wx'});
const observer = fileURLToPath(new URL('./observe.mjs', import.meta.url));
const competitorFile = fileURLToPath(new URL('./competitor.mjs', import.meta.url));
const controller = new AbortController();
for (const name of ['SIGTERM', 'SIGINT']) process.once(name, () => controller.abort(new Error(name)));
let failures = 0;
for (let run = 1; run <= runs; run++) {
  for (const entry of ENTRIES) {
    if (controller.signal.aborted) throw controller.signal.reason;
    const relative = `${String(run).padStart(2, '0')}-${entry.key}`, dir = path.join(out, relative);
    await fs.mkdir(dir);
    const control = path.join(dir, 'control');
    await fs.mkdir(control);
    const nested = path.join(dir, 'nested');
    let competitor, competitorResult, readiness, competitorReady, error, result, ended = false;
    const entryWork = runProcess({command: [process.execPath, ...TEST_ARGS, entry.file], out: path.join(dir, 'runner'), timeoutMs: 300000,
      signal: controller.signal, absoluteDeadline: Number(process.env.NX75_JOB_END) || undefined,
      env: {NX07_EVIDENCE_DIR: nested, NX75_CONTROL_DIR: control, NX75_BATCH_CONTROL: control, NX75_LABEL: 'repeat',
        NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import=${observer}`.trim()}})
      .then(value => {result = value;}, caught => {error = caught;}).finally(() => {ended = true;});
    try {
      if (mode === 'contended') {
        const readyEnd = Date.now() + 45000;
        while (!ended && Date.now() < readyEnd) {
          try {
            const events = (await fs.readFile(path.join(control, 'events.ndjson'), 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
            readiness = events.find(row => row.kind === 'db-ready');
          } catch (caught) {if (caught.code !== 'ENOENT') throw caught;}
          if (readiness) break;
          await sleep(10);
        }
        assert.ok(readiness, 'recorded real DB readiness required before contention');
        competitor = runProcess({command: [process.execPath, competitorFile, control], out: path.join(dir, 'competitor'), timeoutMs: 190000,
          signal: controller.signal, absoluteDeadline: Number(process.env.NX75_JOB_END) || undefined,
          env: {NX75_CONTROL_DIR: '', NX75_LABEL: 'competitor', NODE_OPTIONS: process.env.NODE_OPTIONS || ''}});
        // Attach rejection immediately, retaining it for the attempt verdict.
        competitor = competitor.then(value => {competitorResult = value;}, caught => {error ||= caught;});
        const competitorEnd = Date.now() + 35000;
        while (!competitorReady && !ended && Date.now() < competitorEnd) {
          try {competitorReady = JSON.parse(await fs.readFile(path.join(control, 'competitor-ready.json'), 'utf8'));}
          catch (caught) {if (caught.code !== 'ENOENT') throw caught;}
          if (!competitorReady) await sleep(10);
        }
        assert.ok(competitorReady, 'one live competitor must overlap actual target startup');
      }
      await entryWork;
      if (error) throw error;
      await checkAttempt(entry, result, nested);
    } catch (caught) {error ||= caught;}
    finally {
      await entryWork;
      await fs.writeFile(path.join(control, 'competitor-release'), 'release\n');
      if (competitor) await competitor;
    }
    if (competitorResult) {
      try {
        assert.equal(competitorResult.code, 0);
        assert.equal(competitorResult.signal, null);
        assert.equal(competitorResult.stopReason, null);
      } catch (caught) {error ||= caught;}
    }
    if (result) await fs.writeFile(path.join(dir, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    const row = {run, entry: entry.key, file: entry.file, directory: relative, seed: 75, mode, ok: !error, error: error?.stack,
      command: result?.command, started: result?.started, ended: result?.ended, durationMs: result?.durationMs,
      code: result?.code, signal: result?.signal, summary: result?.summary, treeRssPeakBytes: result?.treeRssPeakBytes,
      competitors: competitor ? 1 : 0, readiness, competitorReady, competitor: competitorResult};
    await fs.appendFile(path.join(out, 'summary.ndjson'), JSON.stringify(row) + '\n');
    console.log(JSON.stringify({run, entry: entry.key, ok: !error, ms: result?.durationMs, error: error?.message}));
    if (error) failures++;
  }
}
await fs.writeFile(path.join(out, 'batch.json'), JSON.stringify({mode, runs, seed: 75, complete: true, failures, ended: Date.now()}, null, 2) + '\n');
console.log(JSON.stringify(await checkBatch(out, {runs, mode})));
process.exitCode = failures ? 1 : 0;
