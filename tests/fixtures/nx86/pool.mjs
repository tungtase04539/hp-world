import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export async function verifyPool(slots, moduleURL = new URL('../../../mac-kit/mac_gpulock.mjs', import.meta.url).href) {
  assert.ok(slots === 1 || slots === 3);
  const parent = path.resolve(os.tmpdir());
  const root = fs.mkdtempSync(path.join(parent, 'nx86-pool-'));
  const keys = ['HPW_WORK', 'HPW_MAC_LOCK_ROOT', 'HPW_MAC_GPU_SLOTS', 'HPW_MAC_GPU_LEASE'];
  const snapshot = () => keys.map(key => [key, Object.hasOwn(process.env, key), process.env[key]]);
  const before = snapshot(), handlesBefore = process.listeners('exit').length;
  const releases = [], acquired = [];
  const keep = release => { releases.push(release); acquired.push(path.basename(release.lockDir)); return release; };
  let unexpectedReleased = false, saturatedRejected = false, ownersUnchanged = false;
  process.env.HPW_WORK = path.join(root, 'work');
  process.env.HPW_MAC_LOCK_ROOT = path.join(root, 'locks');
  process.env.HPW_MAC_GPU_SLOTS = String(slots);
  delete process.env.HPW_MAC_GPU_LEASE;
  try {
    const {acquireGpu, SERVER_LIVE, GPU_SLOTS_OVERRIDE} = await import(moduleURL);
    // Both import-time markers must belong to a disposable fixture, even across calls.
    assert.ok(SERVER_LIVE.includes('nx86-pool-') || SERVER_LIVE.includes('hpw-mackit-test-'));
    assert.equal(path.dirname(SERVER_LIVE), path.dirname(GPU_SLOTS_OVERRIDE));
    const owners = [keep(await acquireGpu('pool primary', 1000))];
    if (slots === 3) {
      let contender;
      try {
        await assert.rejects(acquireGpu('unexpected fulfillment control', 100).then(r => { contender = keep(r); return r; }), /timeout/);
        assert.fail('A distinct free slot must be available');
      } catch (error) {
        assert.equal(error.code, 'ERR_ASSERTION');
        assert.match(error.message, /Missing expected rejection/);
        assert.ok(contender, 'Keep the real fulfilled lease before the assertion fails');
        assert.notEqual(contender.lockDir, owners[0].lockDir);
      } finally {
        if (contender) { contender(); unexpectedReleased = !fs.existsSync(contender.lockDir); }
      }
      assert.equal(unexpectedReleased, true);
      owners.push(keep(await acquireGpu('valid neighbor', 1000)));
      owners.push(keep(await acquireGpu('third live owner', 1000)));
      assert.equal(new Set(owners.map(r => r.lockDir)).size, 3);
    }
    for (const release of owners) fs.utimesSync(release.lockDir, new Date(0), new Date(0));
    const evidence = () => owners.map(r => ({dir:r.lockDir, inode:fs.statSync(r.lockDir).ino,
      mtimeMs:fs.statSync(r.lockDir).mtimeMs, owner:fs.readFileSync(path.join(r.lockDir, 'owner.json'), 'utf8')}));
    const held = evidence();
    await assert.rejects(acquireGpu('saturated contender', 100).then(keep), /GPU lock timeout/);
    saturatedRejected = true;
    assert.deepEqual(evidence(), held, 'Saturation must not move, rewrite or reap any live owner');
    ownersUnchanged = true;
  } finally {
    try {
      for (const release of releases.toReversed()) release();
      assert.equal(process.listeners('exit').length, handlesBefore, 'All release handles must be removed');
      const lockRoot = path.join(root, 'locks');
      assert.deepEqual(fs.existsSync(lockRoot) ? fs.readdirSync(lockRoot) : [], []);
    } finally {
      for (const [key, present, value] of before) { if (present) process.env[key] = value; else delete process.env[key]; }
      assert.ok(path.dirname(root) === parent && path.basename(root).startsWith('nx86-pool-'));
      fs.rmSync(root, {recursive:true, force:true});
    }
  }
  assert.deepEqual(snapshot(), before);
  return {slots, acquired, saturatedRejected, ownersUnchanged, unexpectedReleased,
    environmentRestored:true, scratchRemoved:!fs.existsSync(root), releaseHandlesRemaining:process.listeners('exit').length - handlesBefore};
}
