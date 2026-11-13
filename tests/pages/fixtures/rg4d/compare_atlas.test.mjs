// RG4dFU: compare cached glyph cells without depending on LRU slot order.
// CLI: node <this file> --base1 <absolute PNG> --base2 <absolute PNG>
//      --candidate <absolute PNG> [--candidate <absolute PNG>] --output <absolute JSON>
// Regression: node --test <this file> (also supports the repository register).
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodePng} from '../../../../tools/qa/gfx/png.mjs';

export const GRID = Object.freeze({width:256, height:64, columns:4, rows:16});
const CHANNELS = 4;

export function atlasCells(image) {
  const {width, height, data} = image;
  assert.equal(width, GRID.width * GRID.columns, 'Atlas must be 1024 pixels wide');
  assert.equal(height, GRID.height * GRID.rows, 'Atlas must be 1024 pixels high');
  assert.equal(data?.length, width * height * CHANNELS, 'Atlas must contain all RGBA bytes');
  return Array.from({length:GRID.columns * GRID.rows}, (_, cell) => {
    const column = cell % GRID.columns, row = Math.floor(cell / GRID.columns);
    const x = column * GRID.width, y = row * GRID.height;
    const bytes = Buffer.alloc(GRID.width * GRID.height * CHANNELS);
    for (let line = 0; line < GRID.height; line++) {
      const start = ((y + line) * width + x) * CHANNELS;
      bytes.set(data.subarray(start, start + GRID.width * CHANNELS), line * GRID.width * CHANNELS);
    }
    return {cell, row, column, x, y, bytes, sha256:createHash('sha256').update(bytes).digest('hex')};
  });
}

// Early exit is valid only when this reference cannot improve the current best.
function sad(a, b, ceiling = Infinity) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += Math.abs(a[i] - b[i]);
    if (sum >= ceiling) break;
  }
  return sum;
}

function nearest(cells, references) {
  const exact = new Map();
  for (const reference of references) if (!exact.has(reference.sha256)) exact.set(reference.sha256, reference);
  return cells.map(source => {
    let best = exact.get(source.sha256), minSad = best ? 0 : Infinity;
    if (!best) for (const reference of references) {
      const value = sad(source.bytes, reference.bytes, minSad);
      if (value < minSad) { minSad = value; best = reference; }
    }
    const {bytes, ...reference} = best;
    return {cell:source.cell, row:source.row, column:source.column, x:source.x, y:source.y,
      sha256:source.sha256, minSad, bestBase:reference};
  });
}

export function compareAtlases(base1, base2, candidate, names = {}) {
  const first = atlasCells(base1).map(cell => ({...cell, file:names.base1 ?? 'BASE1'}));
  const second = atlasCells(base2).map(cell => ({...cell, file:names.base2 ?? 'BASE2'}));
  const cells = atlasCells(candidate);
  const forward = nearest(first, second), reverse = nearest(second, first);
  // The same directed nearest-cell SAD is used for calibration and candidate.
  // Include both directions so the choice of BASE1/BASE2 cannot change the gate.
  const noiseSad = Math.max(...forward.map(row => row.minSad), ...reverse.map(row => row.minSad));
  const againstFirst = nearest(cells, first), againstSecond = nearest(cells, second);
  const rows = nearest(cells, [...first, ...second]).map((row, i) => ({...row,
    againstBase1:againstFirst[i], againstBase2:againstSecond[i], noiseSad, pass:row.minSad <= noiseSad}));
  return {pass:rows.every(row => row.pass), grid:GRID, channels:'RGBA, including transparent RGB',
    definition:'Each candidate cell selects minimum SAD over every cell in BASE1 and BASE2. No normalization, masks or additive tolerance. BASE noise is the maximum nearest-cell SAD in both BASE1-to-BASE2 directions; reference reuse is allowed (LRU cache, not a bijective inventory).',
    inputs:names, noiseSad, baseline:{forward, reverse}, cells:rows,
    exactCells:rows.filter(row => row.minSad === 0).length,
    maxCandidateSad:Math.max(...rows.map(row => row.minSad)), failedCells:rows.filter(row => !row.pass)};
}

async function regressionTests() {
  const {default:test} = await import('node:test');
  const makeAtlas = () => {
    const width = GRID.width * GRID.columns, height = GRID.height * GRID.rows;
    const data = Buffer.alloc(width * height * CHANNELS);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const cell = Math.floor(y / GRID.height) * GRID.columns + Math.floor(x / GRID.width);
      const at = (y * width + x) * CHANNELS;
      data[at] = cell * 3; data[at + 1] = cell * 2; data[at + 2] = cell; data[at + 3] = 255;
    }
    return {width, height, data};
  };
  const clone = image => ({...image, data:Buffer.from(image.data)});

  test('RG4dFU LRU permutation passes zero cell noise while the legacy whole-PNG gate fails', () => {
    const base = makeAtlas(), candidate = clone(base), cells = atlasCells(base);
    for (let cell = 0; cell < cells.length; cell++) {
      const source = cells[(cell + 17) % cells.length].bytes;
      for (let y = 0; y < GRID.height; y++) {
        const at = ((Math.floor(cell / GRID.columns) * GRID.height + y) * base.width + cell % GRID.columns * GRID.width) * CHANNELS;
        source.copy(candidate.data, at, y * GRID.width * CHANNELS, (y + 1) * GRID.width * CHANNELS);
      }
    }
    const result = compareAtlases(base, base, candidate);
    assert.equal(result.noiseSad, 0);
    assert.equal(result.pass, true);
    assert.equal(result.exactCells, 64);
    assert.equal(result.cells[0].bestBase.cell, 17);
    assert.equal(sad(base.data, candidate.data) <= sad(base.data, base.data), false,
      'The previous whole-PNG acceptance rejects unchanged glyphs in different slots');
  });

  test('RG4dFU a changed glyph byte above BASE noise fails with exact cell evidence', () => {
    const base = makeAtlas(), candidate = clone(base), pixel = ((15 * GRID.height + 7) * base.width + 3 * GRID.width + 9) * CHANNELS;
    candidate.data[pixel]++;
    const result = compareAtlases(base, base, candidate);
    assert.equal(result.pass, false);
    assert.equal(result.failedCells.length, 1);
    assert.deepEqual([result.failedCells[0].cell, result.failedCells[0].row, result.failedCells[0].column], [63, 15, 3]);
    assert.equal(result.failedCells[0].minSad, 1);
    assert.equal(result.failedCells[0].bestBase.cell, 63);
  });

  test('RG4dFU measured nearest-cell noise has an inclusive, unmodified threshold', () => {
    const base1 = makeAtlas(), base2 = clone(base1), boundary = clone(base1), beyond = clone(base1);
    base2.data[0] = 2; boundary.data[0] = 4; beyond.data[0] = 5;
    const equal = compareAtlases(base1, base2, boundary), fail = compareAtlases(base1, base2, beyond);
    assert.equal(equal.noiseSad, 2);
    assert.equal(equal.cells[0].minSad, 2);
    assert.equal(equal.pass, true);
    assert.equal(fail.cells[0].minSad, 3);
    assert.equal(fail.pass, false);
    assert.equal(compareAtlases(base2, base1, boundary).noiseSad, equal.noiseSad);
  });

  test('RG4dFU alpha and transparent RGB differences remain in SAD', () => {
    const base = makeAtlas(), alpha = clone(base);
    alpha.data[3]--;
    assert.equal(compareAtlases(base, base, alpha).failedCells[0].minSad, 1);
    base.data[3] = 0;
    const hidden = clone(base); hidden.data[0] = 1;
    assert.equal(compareAtlases(base, base, hidden).failedCells[0].minSad, 1);
  });

  test('RG4dFU missing cells and malformed atlas dimensions fail closed', () => {
    const base = makeAtlas();
    assert.throws(() => atlasCells({...base, width:512}), /1024 pixels wide/);
    assert.throws(() => atlasCells({...base, height:512}), /1024 pixels high/);
    assert.throws(() => atlasCells({...base, data:base.data.subarray(4)}), /all RGBA bytes/);
  });
}

async function main(argv) {
  const options = {candidate:[]};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, ''), value = argv[i + 1];
    assert.ok(['base1', 'base2', 'candidate', 'output'].includes(key) && value && path.isAbsolute(value),
      'Use --base1, --base2, --candidate and --output with absolute paths');
    if (key === 'candidate') options.candidate.push(value); else options[key] = value;
  }
  assert.ok(options.base1 && options.base2 && options.candidate.length && options.output, 'Two BASE PNGs, a candidate and output are required');
  const base1 = decodePng(options.base1), base2 = decodePng(options.base2);
  const inputHashes = Object.fromEntries([options.base1, options.base2, ...options.candidate].map(file =>
    [file, createHash('sha256').update(readFileSync(file)).digest('hex')]));
  const candidates = options.candidate.map(candidate => compareAtlases(base1, base2, decodePng(candidate),
    {base1:options.base1, base2:options.base2, candidate}));
  const report = {pass:candidates.every(row => row.pass), inputHashes, candidates};
  writeFileSync(options.output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({pass:report.pass, output:options.output, candidates:candidates.map(row => ({
    file:row.inputs.candidate, noiseSad:row.noiseSad, maxCandidateSad:row.maxCandidateSad,
    exactCells:row.exactCells, cells:row.cells.length, failedCells:row.failedCells.map(cell => ({
      cell:cell.cell, row:cell.row, column:cell.column, minSad:cell.minSad, bestBase:cell.bestBase}))}))}, null, 2));
  process.exitCode = report.pass ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.env.NODE_TEST_CONTEXT || process.argv.includes('--self-test')) await regressionTests();
  else await main(process.argv.slice(2));
}
