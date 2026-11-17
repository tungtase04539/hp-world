await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const {parityClockInit, restoreParityClockInPage} = await import('../tools/qa/gfx/xb10_probe.mjs');

test('XB10PF parity retains the drawing buffer across asynchronous capture and restores context creation', () => {
  const calls = [];
  class Canvas {
    getContext(kind, options) { calls.push({canvas: this, kind, options}); return {kind}; }
  }
  const original = Canvas.prototype.getContext;
  class TestDate extends Date {}
  const context = vm.createContext({
    HTMLCanvasElement: Canvas, Date: TestDate, performance: {now: () => 123},
    requestAnimationFrame() {}, cancelAnimationFrame() {},
  });
  context.window = context;
  vm.runInContext('(' + parityClockInit.toString() + ')(config)', Object.assign(context, {
    config: {seed: 314159, virtualSource: 'function ({seed}) { window.seed = seed; }'},
  }));
  const canvas = new Canvas(), attributes = {alpha: false, antialias: false, preserveDrawingBuffer: false};
  try {
    for (const kind of ['webgl2', 'webgl', 'experimental-webgl']) {
      assert.equal(canvas.getContext(kind, attributes).kind, kind);
      assert.equal(calls.at(-1).canvas, canvas);
      assert.equal(calls.at(-1).options.preserveDrawingBuffer, true, 'held parity frames must survive compositor consumption');
      assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).options)), {...attributes, preserveDrawingBuffer: true});
    }
    assert.equal(attributes.preserveDrawingBuffer, false, 'caller attributes remain unchanged');
    canvas.getContext('2d', attributes);
    assert.equal(calls.at(-1).options, attributes, 'canvas atlas contexts retain native arguments');
    canvas.getContext('webgl2');
    assert.equal(calls.at(-1).options.preserveDrawingBuffer, true);
    context.__hp = {aerialOff() {}};
    context.__goldenClock = {resume() {}};
    vm.runInContext('(' + restoreParityClockInPage.toString() + ')()', context);
    assert.equal(Canvas.prototype.getContext, original, 'counts restore native context creation');
  } finally { Canvas.prototype.getContext = original; }
});
