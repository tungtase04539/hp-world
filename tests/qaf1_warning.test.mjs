import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rgba, over, contrastRatio, compositeSurface, assessWarning } from '../tools/qa/qaf1_warning.mjs';

const layer = (selector, backgroundColor, extra = {}) => ({ selector, backgroundColor, backgroundImage: 'none', opacity: '1', filter: 'none', backdropFilter: 'none', mixBlendMode: 'normal', ...extra });
const baseline = () => [layer('.gpu-warn', 'rgba(255, 196, 0, 0.16)'), layer('.out-load-progress', 'rgb(255, 248, 238)'), layer('body', 'rgb(11, 28, 44)')];
const measured = (chain = baseline(), color = 'rgb(255, 243, 196)') => ({ chain, runs: [{ text: 'warning', fontSize: '13px', color }], visible: true, clipped: false, horizontalOverflow: false, occluded: false });

test('QAF1 baseline failure: composite the title card, not the dark body', () => {
  const result = assessWarning(measured());
  assert.deepEqual(result.surface.rgba, [255, 239.68, 199.92, 1]);
  assert.equal(result.surface.anchor, '.out-load-progress');
  assert.ok(Math.abs(result.minContrast - 1.0193217352279742) < 1e-12);
  assert.equal(result.pass, false);
  assert.ok(contrastRatio(rgba('rgb(255, 243, 196)'), rgba('rgb(11, 28, 44)')) > 4.5, 'using body would falsely pass the defect');
});

test('QAF1 uses all translucent parents until an opaque surface', () => {
  const chain = [layer('.gpu-warn', 'rgba(255, 196, 0, 0.16)'), layer('.parent', 'rgba(255, 248, 238, 0.8)'), layer('.title', 'rgb(20, 30, 40)')];
  const expectedParent = over([255, 248, 238, 0.8], [20, 30, 40, 1]);
  assert.deepEqual(compositeSurface(chain).rgba, over([255, 196, 0, 0.16], expectedParent));
  assert.notDeepEqual(compositeSurface(chain).rgba, compositeSurface(baseline()).rgba);
});

test('QAF1 applies the 4.5:1 boundary without rounding up near failures', () => {
  // A neutral channel with relative luminance .175 contrasts exactly 4.5 with black.
  const channel = (1.055 * 0.175 ** (1 / 2.4) - 0.055) * 255;
  const chain = [layer('.gpu-warn', 'rgb(0, 0, 0)')];
  const at = assessWarning(measured(chain, `rgb(${channel + 0.001}, ${channel + 0.001}, ${channel + 0.001})`));
  const below = assessWarning(measured(chain, `rgb(${channel - 0.001}, ${channel - 0.001}, ${channel - 0.001})`));
  assert.ok(at.minContrast >= 4.5);
  assert.ok(Math.abs(at.minContrast - 4.5) < 0.001);
  assert.equal(at.pass, true);
  assert.ok(below.minContrast < 4.5);
  assert.equal(below.minContrast.toFixed(3), '4.500');
  assert.equal(below.pass, false);
});

test('QAF1 contrast is symmetric and uses sRGB linearisation', () => {
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrastRatio([255, 255, 255], [0, 0, 0]), 21);
  assert.equal(contrastRatio([80, 80, 80], [80, 80, 80]), 1);
  assert.ok(Math.abs(contrastRatio([119, 119, 119], [255, 255, 255]) - 4.478089453577214) < 1e-12);
});

test('QAF1 composites foreground alpha and checks bold fragments separately', () => {
  const m = measured([layer('.gpu-warn', 'rgb(255, 255, 255)')], 'rgb(0, 0, 0)');
  assert.equal(assessWarning(m).pass, true);
  m.runs.push({ text: 'CPU', fontSize: '13px', fontWeight: '700', color: 'rgba(0, 0, 0, 0.1)' });
  const result = assessWarning(m);
  assert.equal(result.pass, false);
  assert.deepEqual(result.contrasts[1].foreground, [229.5, 229.5, 229.5, 1]);
});

test('QAF1 rejects missing/unsupported painted surfaces instead of assuming body', () => {
  for (const chain of [[layer('.gpu-warn', 'transparent')], [layer('.gpu-warn', 'rgb(255, 255, 255)', { backgroundImage: 'linear-gradient(white, black)' })], [layer('.gpu-warn', 'rgb(255, 255, 255)', { opacity: '0.5' })]]) {
    assert.equal(assessWarning(measured(chain, 'rgb(0, 0, 0)')).pass, false);
  }
  assert.throws(() => rgba('unresolved-token'), /Unsupported/);
});

test('QAF1 visibility, clipping, overflow, occlusion and font size remain hard failures', () => {
  const m = measured(baseline(), 'rgb(0, 0, 0)');
  assert.equal(assessWarning(m).pass, true);
  for (const bad of [{ visible: false }, { clipped: true }, { horizontalOverflow: true }, { occluded: true }, { runs: [] }, { runs: [{ ...m.runs[0], fontSize: '12px' }] }]) {
    assert.equal(assessWarning({ ...m, ...bad }).pass, false, JSON.stringify(bad));
  }
  for (const bad of [{ visibility: 'hidden' }, { display: 'none' }, { opacity: '0' }, { rects: [] }]) {
    assert.equal(assessWarning({ ...m, runs: [{ ...m.runs[0], ...bad }] }).pass, false, JSON.stringify(bad));
  }
});
