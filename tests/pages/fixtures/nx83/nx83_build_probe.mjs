import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tiny} from './nx83_text_fixture.mjs';
import {planBuild, buildPages} from '../../../../tools/build_pages.mjs';

const mode = process.env.NX83_CONTROL;
if (mode === 'no-result') process.exit(0);
test('NX83 tiny real build success, refusal and owned output cleanup', () => {
  const a = tiny(), b = tiny();
  try {
    if (mode === 'early-exit') process.exit(7);
    const p = planBuild({repo: a.repo});
    assert.deepEqual(p.errors, []);
    if (mode === 'assertion') assert.equal(p.errors.length, 1, 'negative control: real plan has zero errors');
    const built = [a, b].map(f => buildPages({repo: f.repo, out: f.out}));
    assert.notEqual(built[0].out, built[1].out);
    for (const f of [a, b]) {
      assert.ok(fs.existsSync(path.join(f.out, '_headers')));
      assert.ok(fs.existsSync(f.out + '.build.json'));
      assert.ok(!fs.existsSync(f.out + '.tmp'));
      // Retain an unrelated directory and an unowned temporary sibling.
      const unsafe = path.join(f.root, 'unsafe'); fs.mkdirSync(unsafe); fs.writeFileSync(path.join(unsafe, 'keep.txt'), 'keep');
      assert.throws(() => buildPages({repo: f.repo, out: unsafe}), /không do build_pages tạo/);
      assert.equal(fs.readFileSync(path.join(unsafe, 'keep.txt'), 'utf8'), 'keep');
      const blocked = path.join(f.root, 'blocked'); fs.mkdirSync(blocked + '.tmp');
      assert.throws(() => buildPages({repo: f.repo, out: blocked}), /không do build_pages tạo/);
      assert.ok(fs.existsSync(blocked + '.tmp'));
    }
    a.write('assets/audio/unhashed.json', '{}'); a.commit();
    assert.throws(() => buildPages({repo: a.repo, out: a.out, manifest: {include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}, {glob: 'assets/audio/unhashed.json'}]}}), /TỪ CHỐI DỰNG:[\s\S]*unverified audio/);
    assert.ok(fs.existsSync(path.join(a.out, '_headers')), 'refusal preserves the prior owned build');
    if (mode === 'late-exit') process.on('exit', () => { process.exitCode = 9; });
    if (mode === 'torn-events') process.on('exit', () => { fs.appendFileSync(process.env.NX83_EVENTS, '{"torn":'); });
  } finally {
    for (const f of [a, b]) {
      f.cleanup(); f.cleanup();
      for (const target of [f.root, f.out, f.out + '.tmp', f.out + '.build.json']) assert.ok(!fs.existsSync(target), target);
    }
  }
});
