import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Execute the production scheduler functions without browser/network imports.
// The renderer models upload cost so slice/deadline assertions are independent
// of machine speed and exercise the actual queue ordering/cancellation code.
function fixture() {
  const source = fs.readFileSync(new URL('../js/assets.js', import.meta.url), 'utf8');
  const queue = source.slice(source.indexOf('export function queueWarmTextures('), source.indexOf('// Gọi MỖI KHUNG', source.indexOf('export function queueWarmTextures(')));
  const pump = source.slice(source.indexOf('export function pumpAssetUploads('), source.indexOf('// autoQuality', source.indexOf('export function pumpAssetUploads(')));
  for (const marker of ['// Gọi MỖI KHUNG', '// autoQuality']) assert.ok(source.includes(marker), `assets.js lost slice marker ${marker}`);
  return new Function(`
    let time = 0, _strip = null, _bigGap = 0;
    const _reveal = [], uploaded = [], performance = { now: () => time };
    const _renderer = { initTexture(t) { uploaded.push(t.id); time += 6; } };
    const canSplit = t => !!t.split, beginSplit = t => { _strip = { t }; return true; }, stepSplit = () => { time += 6; };
    ${queue.replace('export ', '')}\n${pump.replace('export ', '')}
    return { queueWarmTextures, pumpAssetUploads, uploaded, queue: _reveal, get strip() { return _strip; }, setTime(value) { time = value; } };`)();
}
const texture = id => ({ id, image: { width: 8, height: 8 } });

test('PERF1 warm uploads bypass a pending GLB compile and spread through slices without revealing it', async () => {
  const f = fixture(), blocker = { compiled: false, textures: [texture('glb')], roots: [] };
  f.queue.push(blocker);
  const done = f.queueWarmTextures([texture('a'), texture('b'), texture('c')], { deadlineAt: 100 });
  f.pumpAssetUploads(8);
  assert.deepEqual(f.uploaded, ['a', 'b']); assert.equal(f.queue[0], blocker);
  f.pumpAssetUploads(8); await done;
  assert.deepEqual(f.uploaded, ['a', 'b', 'c']); assert.deepEqual(f.queue, [blocker]);
});

test('PERF1 warm upload abort and expired deadline discard only warm queue entries', async () => {
  const f = fixture(), blocker = { compiled: false, textures: [texture('glb')], roots: [] };
  f.queue.push(blocker);
  const controller = new AbortController();
  const canceled = f.queueWarmTextures([texture('cancel')], { signal: controller.signal, deadlineAt: 1500 });
  controller.abort(); await canceled;
  const expired = f.queueWarmTextures([texture('late')], { deadlineAt: 1500 });
  f.setTime(1500); f.pumpAssetUploads(8); await expired;
  assert.deepEqual(f.uploaded, []); assert.deepEqual(f.queue, [blocker]);
});

test('PERF1 abort or deadline during a split upload invalidates the partial texture for a real retry', async () => {
  for (const abort of [true, false]) {
    const f = fixture(), controller = new AbortController(), large = { id: 'strip', image: { width: 2048, height: 2048 }, split: true };
    const done = f.queueWarmTextures([large], { signal: controller.signal, deadlineAt: 1500 });
    f.pumpAssetUploads(); assert.equal(f.strip.t, large);
    if (abort) controller.abort();
    else { f.setTime(1500); f.pumpAssetUploads(8); }
    await done;
    assert.equal(f.strip, null); assert.equal(large.needsUpdate, true); assert.equal(f.queue.length, 0);
  }
});
