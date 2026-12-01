// An explicit node:test controller lets the owner observe actual worker exits.
import assert from 'node:assert/strict';
import {run} from 'node:test';
import {tap} from 'node:test/reporters';
import {finished} from 'node:stream/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {childOwner} from './child-owner.mjs';

const args = process.argv.slice(2);
assert.deepEqual(args.slice(0, 5), ['--import', './tests/net/register.mjs', '--test', '--test-concurrency=1', '--test-reporter=tap']);
assert.equal(args.length, 6, 'one complete, unfiltered child test file');
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('NODE_TEST_') && key !== 'NODE_OPTIONS'));
const controller = new AbortController();
const stop = () => controller.abort(new Error('owned capture controller cancelled'));
process.once('SIGTERM', stop); process.once('SIGINT', stop);
const execArgv = ['--import', './tests/net/register.mjs', '--import', pathToFileURL(fileURLToPath(new URL('./child-owner.mjs', import.meta.url))).href];
if (env.NX79_SESSION) execArgv.push('--import', pathToFileURL(fileURLToPath(new URL('./instrument.mjs', import.meta.url))).href);
const stream = run({files: [args[5]], concurrency: 1, execArgv, env: {...env, NX37_PARENT_OWNER: '1'}, signal: controller.signal});
stream.on('test:fail', () => { process.exitCode = 1; });
const reporter = stream.compose(tap);
reporter.pipe(process.stdout, {end: false});
try {
  await finished(reporter);
  await childOwner.settle();
} finally {
  process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
  childOwner.close();
}
