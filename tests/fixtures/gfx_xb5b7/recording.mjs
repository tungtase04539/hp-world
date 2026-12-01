import assert from 'node:assert/strict';

export const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
};
const mul = (a, b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
const point = (m, x, y) => [m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]];

// Deliberately exaggerated accent/overhang metrics. This records geometry, not raster ink.
export function recording({clock, textCost = 0, measureCost = 0, widthFactor = 1, fontGate, upload} = {}) {
  const canvases = [], draws = [], copies = [], textures = [], faces = [], checks = [], warm = new Set();
  const fontSet = {
    owned: new Set(), ready: fontGate?.promise ?? Promise.resolve(),
    add(face) { this.owned.add(face); }, delete(face) { return this.owned.delete(face); },
    async load(font, sample) { checks.push({font, sample}); return [...this.owned]; },
    check() { return true; },
  };
  class FontFace {
    constructor(family, source, descriptors) { Object.assign(this, {family, source, ...descriptors}); faces.push(this); }
    async load() { return this; }
  }
  function createCanvas({width, height, role}) {
    const canvas = {width, height, role};
    let matrix = [1, 0, 0, 1, 0, 0], stack = [];
    const g = {
      canvas, font: '700 20px "Be Vietnam Pro"', lineWidth: 1, globalAlpha: 1,
      save() { stack.push({matrix: [...matrix], font: this.font, lineWidth: this.lineWidth}); },
      restore() { const s = stack.pop(); assert.ok(s, 'balanced save/restore'); matrix = s.matrix; this.font = s.font; this.lineWidth = s.lineWidth; },
      setTransform(...v) { matrix = v; }, resetTransform() { matrix = [1, 0, 0, 1, 0, 0]; },
      translate(x, y) { matrix = mul(matrix, [1, 0, 0, 1, x, y]); },
      scale(x, y) { matrix = mul(matrix, [x, 0, 0, y, 0, 0]); },
      rotate(a) { matrix = mul(matrix, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
      measureText(text) {
        if(clock)clock.value+=measureCost;
        const px = +(this.font.match(/([\d.]+)px/)?.[1] ?? 20);
        const width = [...text].length * px * (this.font.includes('Saira') ? .47 : .61) * widthFactor;
        return {width, actualBoundingBoxLeft: px*.09, actualBoundingBoxRight: width+px*.08,
          actualBoundingBoxAscent: px*(/[\u0100-\u1fff]/u.test(text) ? 1.24 : .81), actualBoundingBoxDescent: px*.29};
      },
      fillText(text, x, y, maxWidth) { record.call(this, 'fillText', text, x, y, maxWidth); },
      strokeText(text, x, y, maxWidth) { record.call(this, 'strokeText', text, x, y, maxWidth); },
      drawImage(source, ...args) { assert.ok(canvases.includes(source), 'bakes copy owned canvases only'); copies.push({source, canvas, args}); },
      clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
      arc() {}, ellipse() {}, rect() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {}, clip() {},
    };
    function record(method, text, x, y, maxWidth) {
      assert.equal(maxWidth, undefined, 'implicit fillText maxWidth squash is forbidden');
      assert.ok(canvas.width > 0 && canvas.height > 0, 'cannot paint released canvas');
      const m = this.measureText(text), bleed = method === 'strokeText' ? this.lineWidth/2 : 0;
      const p = [[x-m.actualBoundingBoxLeft-bleed,y-m.actualBoundingBoxAscent-bleed], [x+m.actualBoundingBoxRight+bleed,y-m.actualBoundingBoxAscent-bleed],
        [x+m.actualBoundingBoxRight+bleed,y+m.actualBoundingBoxDescent+bleed], [x-m.actualBoundingBoxLeft-bleed,y+m.actualBoundingBoxDescent+bleed]].map(([a,b]) => point(matrix,a,b));
      draws.push({method, text, canvas, width:canvas.width, height:canvas.height, font:this.font, matrix:[...matrix], bounds:[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))]});
      if (clock) clock.value += textCost;
    }
    canvas.getContext = kind => { assert.equal(kind, '2d'); return g; };
    canvases.push(canvas);
    return canvas;
  }
  function createTexture(canvas) {
    const texture = {image:canvas, disposed:0, dispose() { this.disposed++; }};
    textures.push(texture);
    return texture;
  }
  return {
    canvases, draws, copies, textures, faces, fontSet, checks, warm,
    options: {createCanvas, createTexture, FontFace, fontSet, autoSchedule:false,
      clock:clock ? () => clock.value : () => 0,
      upload:upload ?? (() => {}),
      registerWarm({id}) { assert.ok(!warm.has(id)); warm.add(id); return () => warm.delete(id); }},
  };
}

export async function drain(atlas) {
  await atlas.fontsReady;
  for (let i=0; i<20000; i++) {
    atlas.paintSlice();
    await Promise.resolve();
    const s = atlas.frameStats();
    if (!s.queued && !s.painting) return;
  }
  assert.fail('paint queue did not drain in bounded iterations');
}
