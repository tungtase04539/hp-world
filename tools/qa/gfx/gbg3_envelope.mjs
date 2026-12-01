// Hardware A/A bounds are BASE-only, per pose/tier/metric, with no added tolerance.
import { lab, deltaE } from '../../gfx/xb1_lib/colour.mjs';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function readRows(rows, field, label) {
  if (!Array.isArray(rows) || rows.length === 0) throw Error(`${label}: nonempty rows required`);
  const result = new Map();
  for (const row of rows) {
    if (!record(row) || typeof row.key !== 'string' || row.key.length === 0) throw Error(`${label}: invalid row key`);
    if (result.has(row.key)) throw Error(`${label}: duplicate key ${row.key}`);
    const values = row[field];
    if (!record(values) || Object.keys(values).length === 0) throw Error(`${label}: metrics required for ${row.key}`);
    const entries = Object.entries(values);
    for (const [name, value] of entries) {
      if (!name || typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw Error(`${label}: finite nonnegative metric required for ${row.key}/${name}`);
      }
    }
    result.set(row.key, Object.fromEntries(entries));
  }
  return result;
}

function sameShape(expected, actual, label) {
  if (expected.size !== actual.size) throw Error(`${label}: row keys differ`);
  for (const [key, metrics] of expected) {
    const other = actual.get(key);
    if (!other) throw Error(`${label}: missing key ${key}`);
    const names = Object.keys(metrics);
    if (names.length !== Object.keys(other).length || names.some(name => !Object.hasOwn(other, name))) {
      throw Error(`${label}: metric names differ for ${key}`);
    }
  }
}

const copyRows = (rows, field) => Array.from(rows, ([key, values]) => ({ key, [field]: { ...values } }));
const copyMap = rows => new Map(Array.from(rows, ([key, values]) => [key, { ...values }]));
function updateMaxima(maxima, rows) {
  for (const [key, values] of rows) {
    const bounds = maxima.get(key);
    for (const [name, value] of Object.entries(values)) bounds[name] = Math.max(bounds[name], value);
  }
}

/** Measure every i < j BASE pair. Pair indices are zero-based; inputs are never mutated. */
export function buildAAEnvelope(baseRuns, measurePair) {
  if (!Array.isArray(baseRuns) || baseRuns.length < 3) throw Error('At least three BASE runs required');
  if (typeof measurePair !== 'function') throw Error('Pair measurement function required');
  const pairs = [];
  let reference, maxima;
  for (let a = 0; a < baseRuns.length; a++) for (let b = a + 1; b < baseRuns.length; b++) {
    const label = `BASE pair ${a}/${b}`;
    const rows = readRows(measurePair(baseRuns[a], baseRuns[b]), 'metrics', label);
    if (!reference) {
      reference = rows;
      maxima = copyMap(rows);
    } else {
      sameShape(reference, rows, label);
      updateMaxima(maxima, rows);
    }
    pairs.push({ a, b, rows: copyRows(rows, 'metrics') });
  }
  return { baseRuns: baseRuns.length, pairs, rows: copyRows(maxima, 'envelope') };
}

function readCalibration(calibration) {
  if (!record(calibration) || !Number.isSafeInteger(calibration.baseRuns) || calibration.baseRuns < 3) {
    throw Error('Calibration requires at least three BASE runs');
  }
  const count = calibration.baseRuns * (calibration.baseRuns - 1) / 2;
  if (!Number.isSafeInteger(count) || !Array.isArray(calibration.pairs) || calibration.pairs.length !== count) {
    throw Error('Calibration requires every BASE pair');
  }
  const envelopes = readRows(calibration.rows, 'envelope', 'Calibration');
  const seen = new Set();
  let maxima;
  for (const pair of calibration.pairs) {
    if (!record(pair) || !Number.isSafeInteger(pair.a) || !Number.isSafeInteger(pair.b) ||
        pair.a < 0 || pair.a >= pair.b || pair.b >= calibration.baseRuns) throw Error('Invalid calibration pair');
    const key = `${pair.a}/${pair.b}`;
    if (seen.has(key)) throw Error(`Duplicate calibration pair ${key}`);
    seen.add(key);
    const rows = readRows(pair.rows, 'metrics', `Calibration pair ${key}`);
    sameShape(envelopes, rows, `Calibration pair ${key}`);
    if (!maxima) maxima = copyMap(rows);
    else updateMaxima(maxima, rows);
  }
  for (const [key, bounds] of envelopes) for (const [name, bound] of Object.entries(bounds)) {
    if (bound !== maxima.get(key)[name]) throw Error(`Calibration bound differs from BASE maximum: ${key}/${name}`);
  }
  return envelopes;
}

/** Fail closed on missing evidence; candidate deltas never modify the BASE calibration. */
export function compareAAEnvelope(calibration, deltas) {
  const envelopes = readCalibration(calibration);
  const measured = readRows(deltas, 'metrics', 'Candidate');
  sameShape(envelopes, measured, 'Candidate');
  const rows = Array.from(envelopes, ([key, bounds]) => {
    const values = measured.get(key);
    const metrics = Object.fromEntries(Object.entries(bounds).map(([name, envelope]) => {
      const delta = values[name];
      return [name, { delta, envelope, pass: delta <= envelope }];
    }));
    return { key, pass: Object.values(metrics).every(metric => metric.pass), metrics };
  });
  return { pass: rows.every(row => row.pass), rows };
}

function readImage(image) {
  if (!record(image) || !Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height) ||
      image.width <= 0 || image.height <= 0 || !Number.isSafeInteger(image.width * image.height * 4)) {
    throw Error('Invalid decoded image dimensions');
  }
  const { data } = image;
  if ((!Array.isArray(data) && !ArrayBuffer.isView(data)) || data.length !== image.width * image.height * 4) {
    throw Error('Invalid decoded RGBA buffer length');
  }
  return image;
}

/** All RGBA pixels count; CIEDE2000 uses RGB, all-image mean and nearest-rank p95. */
export function rgbaMetrics(decodedA, decodedB) {
  const a = readImage(decodedA), b = readImage(decodedB);
  if (a.width !== b.width || a.height !== b.height) throw Error('Image dimensions differ');
  const pixels = a.width * a.height, distances = new Float64Array(pixels), colours = new Map();
  const colour = rgb => {
    if (!colours.has(rgb)) colours.set(rgb, lab(rgb));
    return colours.get(rgb);
  };
  let diffPixels = 0, maxDelta = 0, sum = 0, deltaEMax = 0;
  for (let pixel = 0; pixel < pixels; pixel++) {
    const at = pixel * 4;
    let changed = false;
    for (let channel = 0; channel < 4; channel++) {
      const x = a.data[at + channel], y = b.data[at + channel];
      if (!Number.isInteger(x) || x < 0 || x > 255 || !Number.isInteger(y) || y < 0 || y > 255) {
        throw Error('Invalid decoded RGBA byte');
      }
      const difference = Math.abs(x - y);
      changed ||= difference !== 0;
      maxDelta = Math.max(maxDelta, difference);
    }
    if (changed) diffPixels++;
    const rgbA = (a.data[at] << 16) | (a.data[at + 1] << 8) | a.data[at + 2];
    const rgbB = (b.data[at] << 16) | (b.data[at + 1] << 8) | b.data[at + 2];
    const distance = rgbA === rgbB ? 0 : deltaE(colour(rgbA), colour(rgbB));
    distances[pixel] = distance;
    sum += distance;
    deltaEMax = Math.max(deltaEMax, distance);
  }
  distances.sort();
  return { diffPixels, deltaEMean: sum / pixels, deltaEP95: distances[Math.ceil(pixels * 0.95) - 1], deltaEMax, maxDelta };
}
