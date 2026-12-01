import test from 'node:test';
import assert from 'node:assert/strict';
import {remapHorizonColours} from '../js/gfx/lod/horizon_buffers.js';
import {HLOD_DATA} from '../js/gfx/lod/horizon_data.js';

const validPalette = () => ({roof: [[10, 20, 30]], wall: [[70, 80, 90]]});
const vertex = (y = 127) => ({
  pos: new Float32Array(3), nrm: new Int8Array([0, y, 0]), col: new Uint8Array([40, 50, 60]),
});
const layout = view => [view.buffer, view.byteOffset, view.byteLength, view.length];

function refuseWithoutWrites(input, palette, pattern = /HLOD/i, label = '') {
  const views = [input.pos, input.nrm, input.col];
  const layouts = views.map(layout);
  const buffers = [...new Set(views.map(view => view.buffer))];
  const before = buffers.map(buffer => new Uint8Array(buffer).slice());
  assert.throws(() => remapHorizonColours(...views, palette), pattern, label);
  for (const [i, buffer] of buffers.entries()) assert.deepEqual(new Uint8Array(buffer), before[i], label);
  for (const [i, view] of views.entries()) assert.deepEqual(layout(view), layouts[i], label);
}

function packedFixture(ys = [127, 0, 89, 88]) {
  const count = ys.length * 3, posStart = 16, nrmStart = posStart + count * 4 + 7;
  const colStart = nrmStart + count + 11, buffer = new ArrayBuffer(colStart + count + 13);
  new Uint8Array(buffer).fill(0xa5);
  const pos = new Float32Array(buffer, posStart - 8, count + 2).subarray(2);
  const nrm = new Int8Array(buffer, nrmStart - 2, count + 4).subarray(2, -2);
  const col = new Uint8Array(buffer, colStart - 3, count + 6).subarray(3, -3);
  pos.set(Array.from({length: count}, (_, i) => i / 4 - 2));
  for (const [i, y] of ys.entries()) {
    nrm.set([17, y, -17], i * 3);
    col.set([40 + i, 50 + i, 60 + i], i * 3);
  }
  return {pos, nrm, col};
}

// Independent reference: rank all authored candidates by squared RGB distance,
// then authored index. Read each source vertex before writing its three bytes.
function reference(nrm, col, palette) {
  for (let offset = 0; offset < col.length; offset += 3) {
    const candidates = palette[nrm[offset + 1] >= 89 ? 'roof' : 'wall'];
    const ranked = candidates.map((rgb, index) => ({rgb, index,
      distance: rgb.slice(0, 3).reduce((sum, channel, i) => sum + (channel - col[offset + i]) ** 2, 0),
    })).sort((a, b) => a.distance - b.distance || a.index - b.index);
    col.set(ranked[0].rgb.slice(0, 3), offset);
  }
  return col;
}

test('NX287 corrupt roof components reject before the first packed colour write', () => {
  refuseWithoutWrites(vertex(), {roof: [[300, -1, NaN]], wall: [[10, 20, 30]]}, /HLOD.*roof.*(?:token|index).*0/i);
});

for (const kind of ['roof', 'wall']) {
  test(`NX287 ${kind} last invalid entry rejects after an exact valid candidate, used or unused`, () => {
    for (const y of [127, 0]) for (const component of [0, 1, 2]) {
      const bad = [100, 110, 120]; bad[component] = Infinity;
      const palette = {...validPalette(), [kind]: [[40, 50, 60], bad]};
      refuseWithoutWrites(packedFixture([y, y]), palette, new RegExp(`HLOD.*${kind}.*(?:token|index).*1`, 'i'));
    }
  });

  test(`NX287 ${kind} rejects nonnumeric, missing, nonfinite and out-of-range components in every position`, () => {
    const invalid = [undefined, null, '12', true, false, NaN, Infinity, -Infinity, -1, 256, -0.1, 255.1, {}, [], 0n, Symbol('component')];
    const shapes = [rgb => rgb, rgb => ({rgb, hex: '#010203'}), srgb => ({srgb, hex: '#010203'})];
    for (const [caseIndex, value] of invalid.entries()) for (const component of [0, 1, 2]) for (const shape of shapes) {
      const rgb = [10, 20, 30]; rgb[component] = value;
      refuseWithoutWrites(vertex(), {...validPalette(), [kind]: [[40, 50, 60], shape(rgb)]},
        new RegExp(`HLOD.*${kind}.*(?:token|index).*1.*component.*${component}`, 'i'), `invalid case ${caseIndex}, component ${component}`);
    }
  });

  test(`NX287 ${kind} malformed and sparse entries cannot be filtered out of the authored palette`, () => {
    const malformed = [null, undefined, {}, [], [1], [1, 2], new Array(3), 'invalid', '#123', '#12345z',
      42, {hex: 123456}, {hex: {}}, {hex: '#abcdef00'}, {rgb: []}, {srgb: [1, 2]},
      {rgb: '123'}, {srgb: '123'}, {rgb: {0: 1, 1: 2, 2: 3}}, {rgb: [1, 2], srgb: [1, 2, 3], hex: '#010203'}];
    for (const entry of malformed) for (const last of [false, true]) {
      const tokens = last ? [[40, 50, 60], entry] : [entry, [40, 50, 60]];
      refuseWithoutWrites(vertex(), {...validPalette(), [kind]: tokens}, new RegExp(`HLOD.*${kind}.*(?:token|index).*${last ? 1 : 0}`, 'i'));
    }
    const sparse = [[40, 50, 60]]; sparse.length = 2;
    refuseWithoutWrites(vertex(), {...validPalette(), [kind]: sparse}, new RegExp(`HLOD.*${kind}.*(?:token|index).*1`, 'i'));
  });

  test(`NX287 ${kind} is fully validated for an empty vertex set`, () => {
    const empty = {pos: new Float32Array(0), nrm: new Int8Array(0), col: new Uint8Array(0)};
    refuseWithoutWrites(empty, {...validPalette(), [kind]: [[1, 2, 3], {rgb: [1, NaN, 3]}]},
      new RegExp(`HLOD.*${kind}.*(?:token|index).*1`, 'i'));
  });

  test(`NX287 ${kind} table aliases retain nullish precedence and never fall through invalid selected entries`, () => {
    const high = `${kind}Tokens`, middle = `${kind}s`;
    for (const [overrides, expected] of [
      [{[high]: [[1, 2, 3]], [middle]: [[4, 5, 6]], [kind]: [[7, 8, 9]]}, [1, 2, 3]],
      [{[high]: null, [middle]: [[4, 5, 6]], [kind]: [[7, 8, 9]]}, [4, 5, 6]],
      [{[high]: undefined, [middle]: null, [kind]: [[7, 8, 9]]}, [7, 8, 9]],
    ]) {
      const input = vertex(kind === 'roof' ? 127 : 0);
      assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, {...validPalette(), ...overrides}), input.col);
      assert.deepEqual([...input.col], expected);
    }
    for (const selected of [[], [null], [[300, 1, 2]], 'invalid', {}, 42, false]) {
      refuseWithoutWrites(vertex(), {...validPalette(), [high]: selected, [middle]: [[4, 5, 6]]});
    }
    for (const selected of [[], [null], [[1, 2, NaN]]]) {
      refuseWithoutWrites(vertex(), {...validPalette(), [middle]: selected});
    }
    refuseWithoutWrites(vertex(), {...validPalette(), [kind]: undefined});
  });
}

test('NX287 refusal preserves every backing byte with overlapping attribute aliases', () => {
  const buffer = new ArrayBuffer(40); new Uint8Array(buffer).fill(0xa5);
  const input = {pos: new Float32Array(buffer, 8, 6), nrm: new Int8Array(buffer, 8, 6), col: new Uint8Array(buffer, 8, 6)};
  input.nrm.set([0, 89, 0, 0, 88, 0]);
  for (const kind of ['roof', 'wall']) refuseWithoutWrites(input, {...validPalette(), [kind]: [[40, 50, 60], [1, 2, -1]]});
});

test('NX287 accepts every token representation and preserves metadata, extras and shape precedence', () => {
  const cases = [
    [[0, 255, 7], [0, 255, 7]],
    [{rgb: [12.5, 128.75, 255], source: 'fixture'}, [12, 128, 255]],
    [{rgb: new Float32Array([12.5, 128.5, 255])}, [12, 128, 255]],
    [{rgb: {0: 1, 1: 2, 2: 3, length: 3}}, [1, 2, 3]],
    [{srgb: [22, 33, 44, NaN, 'extra'], source: 'fixture'}, [22, 33, 44]],
    [{srgb: new Uint8Array([99, 0, 255, 3, 99]).subarray(1, 4)}, [0, 255, 3]],
    ['#00fF7a', [0, 255, 122]], ['Ff0080', [255, 0, 128]],
    [{hex: '#01aAFF', source: 'fixture'}, [1, 170, 255]], [{hex: '09fE00'}, [9, 254, 0]],
    [{hex: new String('#1234aB'), source: 'fixture'}, [18, 52, 171]],
    [Object.assign([17.5, 18.75, 19.5, NaN, 'extra'], {rgb: [255, 255, 255]}), [17, 18, 19]],
    [{rgb: [11, 22, 33], srgb: [300, 0, 0], hex: 'invalid'}, [11, 22, 33]],
    [{rgb: null, srgb: [44, 55, 66], hex: 'invalid'}, [44, 55, 66]],
    [{rgb: 0, srgb: false, hex: '#112233'}, [17, 34, 51]],
  ];
  for (const [token, expected] of cases) {
    const palette = {roofTokens: [token], wallTokens: [token]}, before = structuredClone(palette);
    const input = packedFixture();
    assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, palette), input.col);
    assert.deepEqual([...input.col], Array(4).fill(expected).flat());
    assert.deepEqual(palette, before, 'authored entries and metadata are untouched');
  }
});

test('NX287 keeps iterable and array-like table support', () => {
  const input = packedFixture([127, 0]);
  const palette = {roofTokens: new Set([[0, 255, 17]]), wallTokens: {0: {rgb: [255, 0, 19]}, length: 1}};
  assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, palette), input.col);
  assert.deepEqual([...input.col], [0, 255, 17, 255, 0, 19]);
});

test('NX287 zero and 255 boundaries, fractional conversion, squared distance and lower authored-index ties stay exact', () => {
  const cases = [
    [[0, 255, 0], [[0, 255, 0], [255, 0, 255]], [0, 255, 0]],
    [[255, 0, 255], [[0, 255, 0], [255, 0, 255]], [255, 0, 255]],
    [[0, 0, 0], [[4, 0, 0], [3, 2, 0]], [3, 2, 0]],
    [[1, 0, 0], [[0, 0, 0], [2, 0, 0]], [0, 0, 0]],
    [[1, 0, 0], [[2, 0, 0], [0, 0, 0]], [2, 0, 0]],
    [[0, 0, 0], [[1.9, 1.9, 0], [2.1, 0, 0]], [2, 0, 0]],
    [[0, 0, 0], [[-0, 254.9, 255, Infinity]], [0, 254, 255]],
  ];
  for (const [source, tokens, expected] of cases) for (const y of [127, 0]) {
    const input = vertex(y); input.col.set(source);
    assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, {roofs: tokens, walls: tokens}), input.col);
    assert.deepEqual([...input.col], expected);
  }
});

test('NX287 packed subarray views preserve offsets, lengths, guards, position and normal bytes at the roof boundary', () => {
  const ys = [-128, -89, 0, 88, 89, 90, 127], input = packedFixture(ys), views = [input.pos, input.nrm, input.col];
  const layouts = views.map(layout), before = new Uint8Array(input.col.buffer).slice();
  const expected = before.slice(), colourAlias = new Uint8Array(input.col.buffer, input.col.byteOffset, input.col.length);
  const palette = validPalette();
  reference(input.nrm, new Uint8Array(expected.buffer, input.col.byteOffset, input.col.length), palette);
  const returned = remapHorizonColours(...views, palette);
  assert.strictEqual(returned, input.col);
  assert.deepEqual(new Uint8Array(input.col.buffer), expected);
  assert.deepEqual(colourAlias, input.col);
  assert.deepEqual([...input.col], ys.flatMap(y => palette[y >= 89 ? 'roof' : 'wall'][0]));
  for (const [i, view] of views.entries()) assert.deepEqual(layout(view), layouts[i]);
  assert.deepEqual(new Uint8Array(input.pos.buffer, input.pos.byteOffset, input.pos.byteLength), before.subarray(input.pos.byteOffset, input.pos.byteOffset + input.pos.byteLength));
  assert.deepEqual(new Uint8Array(input.nrm.buffer, input.nrm.byteOffset, input.nrm.byteLength), before.subarray(input.nrm.byteOffset, input.nrm.byteOffset + input.nrm.byteLength));
});

test('NX287 valid overlapping views retain the existing sequential in-place behaviour', () => {
  const buffer = new ArrayBuffer(40); new Uint8Array(buffer).fill(0xa5);
  const pos = new Float32Array(buffer, 8, 6), nrm = new Int8Array(buffer, 8, 6);
  // The first colour write overlaps the next vertex normal; the reference
  // observes that alias in the same vertex order as the public function.
  const col = new Uint8Array(buffer, 11, 6); nrm.set([0, 89, 0, 0, 88, 0]);
  const expected = buffer.slice(0), palette = {roof: [[10, 100, 30]], wall: [[70, 80, 90]]};
  reference(new Int8Array(expected, nrm.byteOffset, nrm.length), new Uint8Array(expected, col.byteOffset, col.length), palette);
  assert.strictEqual(remapHorizonColours(pos, nrm, col, palette), col);
  assert.deepEqual(new Uint8Array(buffer), new Uint8Array(expected));
  assert.deepEqual([...col], [10, 100, 30, 10, 100, 30]);
});

test('NX287 generated HLOD_DATA matches the independent reference for a colour grid and every authored token', () => {
  const palette = {roof: HLOD_DATA.roofs.map(token => token.rgb), wall: HLOD_DATA.walls.map(token => token.rgb)};
  assert.ok(palette.roof.length && palette.wall.length);
  const beforeData = structuredClone(HLOD_DATA), colours = [], ys = [];
  const add = (rgb, y) => { colours.push(...rgb.slice(0, 3)); ys.push(y); };
  const levels = [0, 1, 17, 63, 127, 128, 191, 254, 255];
  for (const r of levels) for (const g of levels) for (const b of levels) for (const y of [88, 89]) add([r, g, b], y);
  for (const [kind, tokens] of Object.entries(palette)) for (const rgb of tokens) add(rgb, kind === 'roof' ? 127 : 0);
  const input = packedFixture(ys); input.col.set(colours);
  const before = new Uint8Array(input.col.buffer).slice(), expected = before.slice();
  reference(input.nrm, new Uint8Array(expected.buffer, input.col.byteOffset, input.col.length), palette);
  assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, HLOD_DATA), input.col);
  assert.deepEqual(new Uint8Array(input.col.buffer), expected, 'all backing bytes match the reference');
  assert.deepEqual(HLOD_DATA, beforeData);
});

test('NX287 valid empty buffers return the same colour view', () => {
  const input = {pos: new Float32Array(0), nrm: new Int8Array(0), col: new Uint8Array(0)};
  assert.strictEqual(remapHorizonColours(input.pos, input.nrm, input.col, validPalette()), input.col);
});
