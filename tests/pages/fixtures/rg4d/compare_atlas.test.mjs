// RG4dFU: compare cached glyph cells without depending on LRU slot order.
// CLI: node <this file> --base1 <absolute PNG> --base2 <absolute PNG>
//      --candidate <absolute PNG> [--candidate <absolute PNG>] --output <absolute JSON>
// Optional: --labels <absolute JSON mapping PNG paths to 64 cell labels>
//           --mode label|split (split descriptors also provide two pixel regions).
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

function regionBytes(cell, region) {
  const {x, y, width, height} = region;
  assert.ok([x, y, width, height].every(Number.isInteger) && x >= 0 && y >= 0 && width > 0 && height > 0 &&
    x + width <= GRID.width && y + height <= GRID.height, 'Region must be inside its atlas cell');
  const bytes = Buffer.alloc(width * height * CHANNELS);
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * GRID.width + x) * CHANNELS;
    cell.bytes.copy(bytes, row * width * CHANNELS, start, start + width * CHANNELS);
  }
  return bytes;
}

function labelledCells(image, labels, file, mode) {
  if (labels !== undefined) assert.ok(Array.isArray(labels) && labels.length === GRID.columns * GRID.rows,
    'Labels must describe all 64 cells');
  return atlasCells(image).map((cell, index) => {
    const descriptor = typeof labels?.[index] === 'string' ? {label:labels[index]} : labels?.[index];
    if (labels) assert.ok(typeof descriptor?.label === 'string' && descriptor.label.trim(), 'Every cell needs a label');
    const label = descriptor?.label, nickname = label?.replace(/#\d{1,6}$/, '');
    const split = mode === 'split' && nickname !== label;
    let comparisonBytes = cell.bytes;
    if (split) {
      assert.ok(descriptor.nameRegion && descriptor.discriminatorRegion, 'Split labels need name and discriminator regions');
      comparisonBytes = regionBytes(cell, descriptor.nameRegion);
      // Validate both regions, and forbid overlap that could omit changed nickname ink.
      regionBytes(cell, descriptor.discriminatorRegion);
      assert.equal(descriptor.nameRegion.x, 0, 'Name region starts at the cell left edge');
      assert.equal(descriptor.nameRegion.y, 0, 'Name region retains full cell height');
      assert.equal(descriptor.nameRegion.height, GRID.height, 'Name region retains full cell height');
      assert.ok(descriptor.discriminatorRegion.x >= descriptor.nameRegion.width, 'Name and discriminator regions cannot overlap');
    }
    return {...cell, file, label, nickname, nameRegion:split ? descriptor.nameRegion : undefined,
      discriminatorRegion:split ? descriptor.discriminatorRegion : undefined, matchKey:split ? nickname : label, comparisonBytes,
      comparisonSha256:createHash('sha256').update(comparisonBytes).digest('hex')};
  });
}

// Discriminator digits are variable content in split mode. Check that their
// recorded ink box contains legible ink, without claiming digit pixel parity.
function discriminatorInk(cell) {
  const bytes = regionBytes(cell, cell.discriminatorRegion);
  const luminance = rgb => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
  const background = luminance([14, 20, 30]);
  let inkPixels = 0, maxContrast = 1;
  for (let i = 0; i < bytes.length; i += CHANNELS) {
    const [r, g, b, a] = bytes.subarray(i, i + CHANNELS);
    // #a9bfd6 discriminator ink; exclude white nickname, dark pill and cyan border.
    if (a && r >= 80 && g > r && b > g && b - r >= 15 && r / g > 0.8 && g / b > 0.8) {
      inkPixels++;
      maxContrast = Math.max(maxContrast, (luminance([r, g, b]) + 0.05) / (background + 0.05));
    }
  }
  return {inkPixels, maxContrast, minInkPixels:8, minContrast:3, pass:inkPixels >= 8 && maxContrast >= 3,
    definition:'Unpremultiplied RGB contrast against the nametag pill colour; intended atlas fade alpha is retained in name SAD.'};
}

function nearest(cells, references) {
  return cells.map(source => {
    const sameName = source.matchKey === undefined ? [] : references.filter(ref => ref.matchKey === source.matchKey);
    const pool = sameName.length ? sameName : references;
    let best = pool.find(ref => sameName.length ? ref.comparisonSha256 === source.comparisonSha256 : ref.sha256 === source.sha256);
    let minSad = best ? 0 : Infinity;
    if (best && sameName.length && source.nameRegion && best.nameRegion) assert.deepEqual(source.nameRegion, best.nameRegion,
      'Compared name regions must have identical coordinates; no registration shifts');
    if (!best) for (const reference of pool) {
      const a = sameName.length ? source.comparisonBytes : source.bytes;
      const b = sameName.length ? reference.comparisonBytes : reference.bytes;
      assert.equal(a.length, b.length, 'Compared name regions must have equal dimensions');
      if (sameName.length && source.nameRegion && reference.nameRegion) assert.deepEqual(source.nameRegion, reference.nameRegion,
        'Compared name regions must have identical coordinates; no registration shifts');
      const value = sad(a, b, minSad);
      if (value < minSad) { minSad = value; best = reference; }
      if (minSad === 0) break;
    }
    const {bytes, comparisonBytes, matchKey, comparisonSha256, ...reference} = best;
    return {cell:source.cell, row:source.row, column:source.column, x:source.x, y:source.y,
      sha256:source.sha256, label:source.label, nameRegion:source.nameRegion, minSad, bestBase:reference,
      evidence:source.matchKey === undefined ? 'legacy nearest SAD' : sameName.length ? 'same-name evidence' : 'no same-name evidence'};
  });
}

export function compareAtlases(base1, base2, candidate, names = {}, options = {}) {
  const mode = options.mode ?? 'label';
  assert.ok(['label', 'split'].includes(mode), 'Mode must be label or split');
  const labels = options.labels;
  if (labels || mode === 'split') assert.ok(labels?.base1 && labels?.base2 && labels?.candidate, 'All three label inventories are required');
  const first = labelledCells(base1, labels?.base1, names.base1 ?? 'BASE1', mode);
  const second = labelledCells(base2, labels?.base2, names.base2 ?? 'BASE2', mode);
  const cells = labelledCells(candidate, labels?.candidate, names.candidate ?? 'candidate', mode);
  const forward = nearest(first, second), reverse = nearest(second, first);
  // The same directed nearest-cell SAD is used for calibration and candidate.
  // Include both directions so the choice of BASE1/BASE2 cannot change the gate.
  const calibrated = [...forward, ...reverse].filter(row => row.evidence !== 'no same-name evidence');
  assert.ok(calibrated.length, 'BASE captures need at least one matched label to calibrate noise');
  const noiseSad = Math.max(...calibrated.map(row => row.minSad));
  const againstFirst = nearest(cells, first), againstSecond = nearest(cells, second);
  const rows = nearest(cells, [...first, ...second]).map((row, i) => {
    const unmatched = row.evidence === 'no same-name evidence';
    const discriminator = mode === 'split' && cells[i].discriminatorRegion ? discriminatorInk(cells[i]) : undefined;
    return {...row, againstBase1:againstFirst[i], againstBase2:againstSecond[i], noiseSad, discriminator,
      pass:discriminator && !discriminator.pass ? false : unmatched ? null : row.minSad <= noiseSad};
  });
  const unmatchedLabelCells = rows.filter(row => row.evidence === 'no same-name evidence');
  return {pass:rows.every(row => row.pass !== false), completeEvidence:unmatchedLabelCells.length === 0,
    mode:labels ? mode : 'legacy', grid:GRID, channels:'RGBA, including transparent RGB',
    definition:'Prefer cells with the same label (nickname in split mode); only otherwise report nearest SAD as no same-name evidence, not FAIL. Calibrate with matched BASE1-to-BASE2 cells in both directions. Split mode compares the recorded name region and checks discriminator ink/contrast only. No normalization, registration shifts or additive tolerance; reference reuse is allowed.',
    inputs:names, noiseSad, baseline:{forward, reverse, noiseMatchedCells:calibrated.length,
      unmatchedLabelCells:[...forward.filter(row => row.evidence === 'no same-name evidence').map(row => ({direction:'BASE1→BASE2', ...row})),
        ...reverse.filter(row => row.evidence === 'no same-name evidence').map(row => ({direction:'BASE2→BASE1', ...row}))]}, cells:rows,
    exactCells:rows.filter(row => row.evidence !== 'no same-name evidence' && row.sha256 === row.bestBase.sha256).length,
    exactNameCells:mode === 'split' ? rows.filter(row => row.nameRegion && row.minSad === 0).length : undefined,
    maxCandidateSad:Math.max(...rows.map(row => row.minSad)),
    maxMatchedSad:Math.max(0, ...rows.filter(row => row.evidence !== 'no same-name evidence').map(row => row.minSad)),
    failedCells:rows.filter(row => row.pass === false), unmatchedLabelCells};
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

  test('RG4dFUFU same label takes priority over closer pixels; absent labels have no same-name evidence', () => {
    const base = makeAtlas(), candidate = clone(base), labels = Array.from({length:64}, (_, i) => 'Name ' + i + '#1234');
    const cell = atlasCells(base)[1];
    for (let y = 0; y < GRID.height; y++) cell.bytes.copy(candidate.data, y * base.width * CHANNELS,
      y * GRID.width * CHANNELS, (y + 1) * GRID.width * CHANNELS);
    const inventories = {base1:labels, base2:labels, candidate:[...labels]};
    const matched = compareAtlases(base, base, candidate, {}, {labels:inventories});
    assert.equal(matched.pass, false, 'A pixel-exact different label must not conceal a changed same-label glyph');
    assert.equal(matched.failedCells.length, 1);
    assert.equal(matched.cells[0].bestBase.cell, 0);
    assert.equal(matched.cells[0].bestBase.label, labels[0]);
    assert.equal(matched.cells[0].evidence, 'same-name evidence');
    inventories.candidate[0] = 'Absent#6903';
    const absent = compareAtlases(base, base, candidate, {}, {labels:inventories});
    assert.equal(absent.pass, true);
    assert.equal(absent.completeEvidence, false);
    assert.equal(absent.failedCells.length, 0);
    assert.equal(absent.unmatchedLabelCells.length, 1);
    assert.equal(absent.unmatchedLabelCells[0].evidence, 'no same-name evidence');
    assert.equal(absent.cells[0].pass, null);
    assert.equal(absent.cells[0].bestBase.cell, 1, 'Unmatched labels still report the nearest SAD fallback');
    assert.throws(() => compareAtlases(base, base, candidate, {}, {labels:{...inventories, candidate:labels.slice(1)}}), /all 64 cells/);
  });

  test('RG4dFUFU split mode preserves nickname pixels and checks discriminator ink and contrast', () => {
    const base = makeAtlas();
    const nameRegion = {x:0, y:0, width:192, height:64}, discriminatorRegion = {x:200, y:24, width:40, height:20};
    const label = {label:'Lê Thị Ứng#7691', nameRegion, discriminatorRegion};
    const labels = Array.from({length:64}, (_, i) => i ? 'static:' + i : label);
    const putInk = (image, x, colour) => {
      for (let y = 28; y < 36; y++) for (let dx = 0; dx < 4; dx++) {
        const at = (y * image.width + x + dx) * CHANNELS;
        image.data.set([...colour, 255], at);
      }
    };
    putInk(base, 204, [169, 191, 214]);
    const candidate = clone(base); putInk(candidate, 220, [169, 191, 214]);
    const inventories = {base1:labels, base2:labels, candidate:[{...label, label:'Lê Thị Ứng#6903'}, ...labels.slice(1)]};
    const options = {mode:'split', labels:inventories};
    const result = compareAtlases(base, base, candidate, {}, options);
    assert.equal(result.pass, true);
    assert.equal(result.completeEvidence, true);
    assert.equal(result.cells[0].minSad, 0);
    assert.equal(result.cells[0].bestBase.label, 'Lê Thị Ứng#7691');
    assert.ok(result.cells[0].discriminator.inkPixels >= 8);
    const glyph = clone(candidate); glyph.data[0]++;
    assert.equal(compareAtlases(base, base, glyph, {}, options).pass, false, 'Changed nickname ink must fail split mode');
    const blank = clone(base);
    for (let y = 24; y < 44; y++) blank.data.fill(0, (y * blank.width + 200) * CHANNELS, (y * blank.width + 240) * CHANNELS);
    assert.equal(compareAtlases(base, base, blank, {}, options).cells[0].discriminator.pass, false, 'Missing digits cannot pass');
    putInk(blank, 204, [80, 81, 95]);
    const lowContrast = compareAtlases(base, base, blank, {}, options);
    assert.ok(lowContrast.cells[0].discriminator.inkPixels >= 8);
    assert.equal(lowContrast.pass, false, 'Low contrast digits cannot pass');
    const invalid = {labels:{...inventories, candidate:[{...inventories.candidate[0], discriminatorRegion:null}, ...labels.slice(1)]}, mode:'split'};
    assert.throws(() => compareAtlases(base, base, candidate, {}, invalid), /name and discriminator regions/);
  });
}

async function main(argv) {
  const options = {candidate:[], mode:'label'};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, ''), value = argv[i + 1];
    assert.ok(['base1', 'base2', 'candidate', 'output', 'labels', 'mode'].includes(key) && value &&
      (key === 'mode' ? ['label', 'split'].includes(value) : path.isAbsolute(value)),
      'Use absolute PNG/JSON paths; --mode accepts label or split');
    if (key === 'candidate') options.candidate.push(value); else options[key] = value;
  }
  assert.ok(options.base1 && options.base2 && options.candidate.length && options.output, 'Two BASE PNGs, a candidate and output are required');
  const base1 = decodePng(options.base1), base2 = decodePng(options.base2);
  const labels = options.labels ? JSON.parse(readFileSync(options.labels, 'utf8')) : undefined;
  const inputHashes = Object.fromEntries([options.base1, options.base2, ...options.candidate].map(file =>
    [file, createHash('sha256').update(readFileSync(file)).digest('hex')]));
  const candidates = options.candidate.map(candidate => compareAtlases(base1, base2, decodePng(candidate),
    {base1:options.base1, base2:options.base2, candidate}, {mode:options.mode,
      labels:labels && {base1:labels[options.base1], base2:labels[options.base2], candidate:labels[candidate]}}));
  if (options.labels) inputHashes[options.labels] = createHash('sha256').update(readFileSync(options.labels)).digest('hex');
  const report = {pass:candidates.every(row => row.pass), completeEvidence:candidates.every(row => row.completeEvidence), inputHashes, candidates};
  writeFileSync(options.output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({pass:report.pass, completeEvidence:report.completeEvidence, output:options.output, candidates:candidates.map(row => ({
    file:row.inputs.candidate, mode:row.mode, noiseSad:row.noiseSad, maxCandidateSad:row.maxCandidateSad, maxMatchedSad:row.maxMatchedSad,
    unmatchedLabelCells:row.unmatchedLabelCells.map(cell => ({cell:cell.cell, label:cell.label, evidence:cell.evidence, minSad:cell.minSad})),
    exactCells:row.exactCells, cells:row.cells.length, failedCells:row.failedCells.map(cell => ({
      cell:cell.cell, row:cell.row, column:cell.column, minSad:cell.minSad, bestBase:cell.bestBase}))}))}, null, 2));
  process.exitCode = report.pass ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.env.NODE_TEST_CONTEXT || process.argv.includes('--self-test')) await regressionTests();
  else await main(process.argv.slice(2));
}
