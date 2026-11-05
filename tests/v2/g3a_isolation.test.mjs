import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { envSkip, gitHas } from '../helpers/env_gate.mjs';
import { createPortFrame } from '../../js/jobs4/port/frame.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
const root = new URL('../../', import.meta.url);
const git = args => { const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const skip = envSkip('G3a dispatch snapshot', { missing: gitHas('g3-base') ? [] : ['g3-base'], owner: 'G3a/I1', hint: 'tag the reviewed dispatch baseline before running isolation proof' });

test('G3a no base-existing executable changed, boot import graph and flag decision remain dispatch bytes', { skip }, () => {
  assert.equal(typeof createPortFrame, 'function'); assert.equal(PORT_DESIGN.version, 1);
  const existing = git(['ls-tree', '-r', '--name-only', 'g3-base']).trim().split('\n').filter(p => /\.(m?js|html|css)$/.test(p));
  const ownedDormant = []; // None exist at this G3a dispatch base; no folder exemptions.
  for (const p of existing) {
    const bytes = fs.readFileSync(new URL(p, root)); const base = spawnSync('git', ['show', 'g3-base:' + p], { cwd: root, maxBuffer: 30 * 1024 * 1024 });
    assert.equal(base.status, 0); assert.deepEqual(bytes, base.stdout, p);
    if (!ownedDormant.includes(p)) {
      const old = base.stdout.toString();
      // Base may contain literal historical text. New imports are ruled out by byte identity.
      const newRefs = [...bytes.toString().matchAll(/(?:import|src=|href=)[^\n]*jobs4\/port\//g)];
      assert.deepEqual(newRefs.map(m => m[0]), [...old.matchAll(/(?:import|src=|href=)[^\n]*jobs4\/port\//g)].map(m => m[0]));
    }
  }
});
