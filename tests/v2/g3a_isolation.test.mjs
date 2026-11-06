import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createPortFrame } from '../../js/jobs4/port/frame.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
const root = new URL('../../', import.meta.url);
const git = args => { const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
// A merged G3a base already contains the dormant foundation and its tests/tools.
// An isolated checkout can name its reviewed base explicitly without shipping tags.
const baseline = process.env.HP_G3A_BASE || 'g3-base';
const ownedDormant = new Set([
  'js/jobs4/port/frame.js', 'js/jobs4/port/props.js',
  'js/shared/v2/jobs/port/common.js', 'js/shared/v2/jobs/port/design.js',
  'css/v2/port.css', 'tools/v2/gen_g3_design.mjs',
  'tools/qa/g3a_shots.mjs', 'tools/qa/g3a_stage.html',
  'tests/v2/g3a_common.test.mjs', 'tests/v2/g3a_design.test.mjs',
  'tests/v2/g3a_frame.test.mjs', 'tests/v2/g3a_isolation.test.mjs',
  'tests/v2/g3a_props.test.mjs', 'tests/v2/g3a_stage.test.mjs'
]);

test('G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist', () => {
  assert.equal(typeof createPortFrame, 'function'); assert.equal(PORT_DESIGN.version, 1);
  git(['rev-parse', '--verify', baseline + '^{commit}']); // Missing evidence fails, even without HP_TEST_STRICT.
  const changed = git(['diff', '--no-ext-diff', '--no-renames', '--name-only', baseline, '--']).trim().split('\n');
  const outside = changed.filter(p => /\.(m?js|html|css)$/.test(p) && !ownedDormant.has(p));
  assert.deepEqual(outside, [], 'live executables/import graph changed since ' + baseline);
});
