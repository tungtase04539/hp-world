await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {execFileSync} = await import('node:child_process');
import {gitHas} from './helpers/env_gate.mjs';

test('RG2FFUFU reviewed boot bytes and live Do Son boundary remain intact', () => {
  const root = new URL('../', import.meta.url);
  // CIFIX80 reviewed these exact bytes. Later independent work is not part of
  // that snapshot; keep its pins immutable and inspect the live boundary below.
  const reviewedCommit = 'd353850399b1960e479313bff13804a882441d6b';
  assert.ok(gitHas(reviewedCommit), 'boot byte proof requires local reviewed history: ' + reviewedCommit);
  const pins = JSON.parse(readFileSync(new URL('./fixtures/doson_m1c/live_pins.json', import.meta.url), 'utf8'));
  const reviewed = {}, live = {};
  for (const file of ['js/main.js', 'js/world.js']) {
    const bytes = execFileSync('git', ['show', `${reviewedCommit}:${file}`],
      {cwd: root, timeout: 30000, maxBuffer: 8 * 1024 * 1024});
    assert.equal(createHash('sha256').update(bytes).digest('hex'), pins[file], file + ': reviewed boot pin');
    reviewed[file] = bytes.toString('utf8');
    live[file] = readFileSync(new URL(file, root), 'utf8');
    assert.doesNotMatch(live[file], /doson(?:_loader)?\.js/,
      file + ': live boot must not admit a Do Son runtime or loader edge');
  }
  // Preserve the complete legacy build, plus Do Son statements elsewhere (gulls,
  // etc.). Missing/duplicate/reversed markers must never yield an empty proof.
  const projectWorld = source => {
    const begin = '  // ---------- ĐỒ SƠN: bãi tắm + Bến Nghiêng + biệt thự Bảo Đại ----------\n';
    const end = '  // ---------- HẢI ĐĂNG HÒN DẤU ----------\n';
    assert.equal(source.split(begin).length, 2, 'Do Son legacy begin marker must be unique');
    assert.equal(source.split(end).length, 2, 'Do Son legacy end marker must be unique');
    const a = source.indexOf(begin), b = source.indexOf(end);
    assert.ok(b > a, 'Do Son legacy markers must be ordered');
    return {
      block: source.slice(a, b),
      outside: (source.slice(0, a) + source.slice(b)).match(/^.*(?:doson|đồ sơn).*$/gim) ?? [],
    };
  };
  assert.deepEqual(projectWorld(live['js/world.js']), projectWorld(reviewed['js/world.js']),
    'live Do Son legacy bytes must retain the reviewed build and outlying statements');
});
