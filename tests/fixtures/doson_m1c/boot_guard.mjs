import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gitHas} from '../../helpers/env_gate.mjs';

export const reviewedCommit = 'd353850399b1960e479313bff13804a882441d6b';
export const paths = ['js/main.js', 'js/world.js'];
const testUrl = new URL('../../doson_rg2ffufu_boot.test.mjs', import.meta.url);
const root = new URL('../../../', import.meta.url);
const pinsUrl = new URL('./live_pins.json', import.meta.url);
export const pins = JSON.parse(readFileSync(pinsUrl, 'utf8'));
export const live = Object.fromEntries(paths.map(file => [file, readFileSync(new URL(file, root))]));
assert.ok(gitHas(reviewedCommit), 'boot guard controls require the reviewed local commit');
export const reviewed = Object.fromEntries(paths.map(file => [file,
  execFileSync('git', ['show', `${reviewedCommit}:${file}`], {cwd: root, timeout: 30000, maxBuffer: 8 * 1024 * 1024}),
]));

// Run the actual CI assertion body with isolated bytes, never rewriting runtime files.
const source = readFileSync(testUrl, 'utf8');
const marker = source.match(/test\('[^']+', \(\) => \{/);
assert.ok(marker, 'the boot guard callback must exist');
const start = marker.index + marker[0].length;
const end = source.indexOf('\n});', start);
assert.ok(end > start, 'the boot guard callback must be complete');
const guard = new Function('assert', 'readFileSync', 'createHash', 'execFileSync', 'gitHas', 'testUrl',
  source.slice(start, end).replaceAll('import.meta.url', 'testUrl'));

export function runGuard({live: liveChanges = {}, reviewed: reviewedChanges = {}, pins: pinChanges = pins, history = true} = {}) {
  const files = new Map(paths.map(file => [new URL(file, root).href, Buffer.from(liveChanges[file] ?? live[file])]));
  files.set(pinsUrl.href, Buffer.from(JSON.stringify(pinChanges)));
  const read = (url, encoding) => {
    assert.ok(files.has(url.href), 'unexpected boot guard read: ' + url.href);
    const bytes = files.get(url.href);
    return encoding ? bytes.toString(encoding) : bytes;
  };
  const git = (command, args) => {
    assert.equal(command, 'git');
    const file = paths.find(file => args[1] === `${reviewedCommit}:${file}`);
    assert.ok(file, 'unexpected reviewed source: ' + args.join(' '));
    assert.deepEqual(args, ['show', `${reviewedCommit}:${file}`]);
    assert.ok(history, 'unavailable history must fail before git show');
    return Buffer.from(reviewedChanges[file] ?? reviewed[file]);
  };
  return guard(assert, read, createHash, git, ref => {
    assert.equal(ref, reviewedCommit, 'the reviewed commit must remain fixed');
    return history;
  }, testUrl);
}
