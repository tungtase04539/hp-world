import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeStudyLevel, codebookCounts } from '../tools/gfx/x0es3_etc1s_study.mjs';
import { parseHeader, decodeKtx2, verifyKtx2 } from '../tools/gfx/ktx2_verify.mjs';
import { readRules } from '../tools/gfx/texproc.mjs';

test('per-level studies use real manual ETC1S codebooks and cannot masquerade as a publishable mip chain', async () => {
  const w = 64, h = 64, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([60 + (x * 13 + y * 3) % 170, 80 + (x * 3 + y * 17) % 140, 95 + (x * 7 + y * 11) % 120, 255], (y * w + x) * 4);
  const image = { w, h, data, hasAlpha: false };
  const small = await encodeStudyLevel(image, { quality: -1, endpoints: 32, selectors: 32 });
  const large = await encodeStudyLevel(image, { quality: -1, endpoints: 256, selectors: 256 });
  const a = codebookCounts(small), b = codebookCounts(large);
  assert.ok(a.endpoints <= 32 && a.selectors <= 32);
  assert.ok(b.endpoints > a.endpoints && b.selectors > a.selectors, 'Explicit counts must actually reach the encoder');
  assert.notDeepEqual(small, large);
  const header = parseHeader(large);
  assert.equal(header.colorModel, 163); assert.equal(header.supercompressionScheme, 1);
  assert.equal(header.levelCount, 1); assert.equal(header.transfer, 2);
  const [decoded] = await decodeKtx2(large, [0]);
  assert.equal(decoded.data.length, data.length);
  await assert.rejects(verifyKtx2(large, image, 'albedo', await readRules()), /header contract mismatch/);
  await assert.rejects(encodeStudyLevel(image, { quality: -1, endpoints: 0, selectors: 32 }), /settings/);
});
