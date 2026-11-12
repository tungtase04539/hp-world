// A real node:test cancellation, rather than a synthetic worker kill.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {observeChildren} from './owner.mjs';
import {run} from 'node:test';
import {tap} from 'node:test/reporters';
import {finished} from 'node:stream/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';

const session = process.env.NX79_SESSION;
const controller = new AbortController();
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS'));
const instrument = pathToFileURL(fileURLToPath(new URL('./instrument.mjs', import.meta.url))).href;
const events = () => {
  try { return fs.readFileSync(path.join(session, 'events.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
};
const alive = pid => {
  try { process.kill(pid, 0); return true; } catch (e) { if (e.code === 'ESRCH') return false; throw e; }
};
const owner = observeChildren({directory: session, journal: 'events.jsonl', roles: true});
const stream = run({files: ['tests/net/nx37_road_scope.test.mjs'], concurrency: 1,
  execArgv: ['--import', './tests/net/register.mjs', '--test-concurrency=1', '--import', instrument], env, signal: controller.signal});
const names = [], failures = [], summaries = [];
stream.on('test:diagnostic', data => { if (data.message?.includes('NX37_CHILD ')) fs.appendFileSync(path.join(session, 'children.jsonl'), data.message.split('NX37_CHILD ')[1] + '\n'); });
stream.on('test:pass', data => names.push(data.name));
stream.on('test:fail', data => failures.push({name: data.name, message: data.details?.error?.message}));
stream.on('test:summary', data => summaries.push(data));
const output = fs.createWriteStream(path.join(session, 'original.tap'));
stream.compose(tap).pipe(output);
let cancelled = false;
const watcher = setInterval(() => {
  if (!cancelled && env.NX79_SCHEDULE === 'abort' && events().some(e => e.type === 'barrier')) {
    cancelled = true;
    fs.appendFileSync(path.join(session, 'events.jsonl'), JSON.stringify({type:'abort-request', pid:process.pid, at:Date.now()})+'\n');
    if (env.NX79_FAULT === 'leak-worker') {
      spawn(process.execPath, ['--import', instrument, fileURLToPath(new URL('./leak.mjs', import.meta.url))],
        {env, stdio: ['pipe', 'ignore', 'ignore']});
    }
    controller.abort(new Error('NX79 controlled owner cancellation'));
  }
}, 10);
try {
  await finished(output);
  // Result writing requires OS exit events for every owned worker. A live
  // worker remains a failure; the existing three-second bound is unchanged.
  try { await owner.settle(); }
  catch (error) {
    fs.writeFileSync(path.join(session, 'failure.json'), JSON.stringify({message: error.message, events: events(),
      live: events().filter(row => row.type === 'start' && alive(row.pid)).map(row => row.pid)}, null, 2));
    throw error;
  }
  const live = events().filter(row => row.type === 'start' && alive(row.pid)).map(row => row.pid);
  const journals = events().filter(e => e.type === 'nested-close');
  const childResults = fs.existsSync(path.join(session, 'children.jsonl')) ? fs.readFileSync(path.join(session, 'children.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  fs.writeFileSync(path.join(session, 'result.json'), JSON.stringify({cancelled, names, failures, summaries, childResults, journals,
    live, scratch: fs.readdirSync(session).filter(x => /^(?:input-|nx37-scratch-)/.test(x)), events: events()}, null, 2));
} finally { clearInterval(watcher); owner.close(); }
