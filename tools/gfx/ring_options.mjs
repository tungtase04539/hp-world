// Offline sensitivity study. Recorded evidence and production policy are read-only.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deriveRows, TIERMAP } from './ring_budget.mjs';
import { worstNeedCells } from './ring_regions.mjs';
import { BUDGET, PROFILES } from '../../js/gfx/budget.js';
import { cityxBudget } from '../../js/cityx_policy.js';
import { toLedgerProfiles } from '../qa/mac/ring_env_probe.mjs';

export const INPUT_PATHS = Object.freeze([
  'docs/gfx/xb8c1_ledger.json', 'docs/gfx/ring_env_mac.json', 'docs/NX174_REPORT.md',
  'js/gfx/budget.js', 'tools/gfx/ring_budget.mjs', 'tools/gfx/ring_regions.mjs',
  'js/horizon_policy.js',
].sort());
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MIB = 2 ** 20;

/** Parse measured row labels, retaining the original text and 1-based lines. */
export function readNx174Factors(text) {
  if (typeof text !== 'string') throw Error('NX174 report text required');
  const lines = text.split(/\r?\n/), sources = [];
  const number = (token, name) => {
    if (!/^(?:[0-9]+|[1-9][0-9]{0,2}(?:,[0-9]{3})+)$/.test(token)) {
      throw Error(name + ': non-numeric measurement');
    }
    const value = Number(token.replaceAll(',', ''));
    if (!Number.isSafeInteger(value)) throw Error(name + ': invalid numeric measurement');
    return value;
  };
  const pair = (cell, name) => {
    const tokens = cell?.split('→').map(token => token.trim());
    if (tokens?.length !== 2) throw Error(name + ': missing numeric before/after pair');
    return tokens.map(token => number(token, name));
  };
  const factor = (before, after, name) => {
    const c = after / before;
    if (before <= 0 || !Number.isFinite(c) || c <= 0 || c > 1) {
      throw Error(name + ': before must be positive and factor must be in (0,1]');
    }
    return c;
  };
  const row = (name, excluded = false) => {
    const matches = lines.map((text, i) => ({ text, line: i + 1 }))
      .filter(source => source.text.trim().split('|')[1]?.trim() === name);
    if (matches.length !== 1) throw Error((matches.length ? 'duplicate ' : 'missing ') + name);
    const source = { name, ...matches[0] }, cells = source.text.trim().split('|');
    const [before, after] = pair(cells[2]?.trim(), name + ' triangles');
    const [callsBefore, callsAfter] = pair(cells[3]?.trim(), name + ' calls');
    if (callsBefore !== callsAfter || (!excluded && callsBefore <= 0)) {
      throw Error(name + ': calls before/after must be equal and positive');
    }
    if (excluded) {
      if (before !== 0 || after !== 0 || callsBefore !== 0) throw Error(name + ': excluded C8 must be 0 → 0');
    } else {
      factor(before, after, name);
      sources.push(source);
    }
    return { before, after };
  };
  row('T0/C8', true);
  const t0 = Array.from({ length: 4 }, (_, i) => row('T0/compass_' + i));
  const t1 = ['C8', ...Array.from({ length: 4 }, (_, i) => 'compass_' + i)]
    .map(view => row('T1+lite2/' + view));
  const geometry = lines.map((text, i) => ({ text, line: i + 1,
    match: /T1 lite2 outer rings reduce from (\S+) to (\S+) triangles/.exec(text) }))
    .filter(source => source.match);
  if (geometry.length !== 1) throw Error((geometry.length ? 'duplicate' : 'missing') + ' T1 outer-ring geometry sentence');
  const { text: geometryText, line, match } = geometry[0];
  const c_T1geom = factor(number(match[1], 'T1 geometry before'), number(match[2], 'T1 geometry after'), 'T1 geometry');
  sources.push({ name: 'T1 lite2 outer rings (built geometry only)', line, text: geometryText });
  const aggregate = (rows, name) => factor(rows.reduce((n, r) => n + r.before, 0),
    rows.reduce((n, r) => n + r.after, 0), name);
  return {
    c_T0: aggregate(t0, 'T0 drawn ring 0'),
    c_T0max: Math.max(...t0.map(r => r.after / r.before)),
    c_T1: aggregate(t1, 'T1 whole drawn HLOD'), c_T1geom, callsFactor: 1,
    sources: sources.sort((a, b) => a.line - b.line || a.name.localeCompare(b.name)),
  };
}

function factorOptions(profile, factors) {
  const baseline = { name: 'baseline', c: 1, label: 'baseline c=1', primary: false };
  if (profile === 'T0') return [baseline,
    { name: 'c_T0', c: factors.c_T0, label: 'T0 ring 0, default ON', primary: true },
    { name: 'c_T0max', c: factors.c_T0max, label: 'T0 worst view', primary: false }];
  if (profile === 'T1' || profile === 'T2M') return [baseline,
    { name: 'c_T1', c: factors.c_T1, label: 'flag hz=lite2, not default; whole drawn HLOD including ring 0', primary: true },
    { name: 'c_T1geom', c: factors.c_T1geom, label: 'optimistic bound: ignores unchanged ring 0', primary: false }];
  return [{ ...baseline, label: 'NX174 not applicable (T2/T3 unchanged)', primary: true }];
}

function radii(current) {
  const values = [];
  for (let radius = Math.ceil(.5 * current); radius <= current; radius += 10) values.push(radius);
  if (values.at(-1) !== current) values.push(current);
  return values;
}

const rowOrder = (a, b) => a.source.localeCompare(b.source) || a.profile.localeCompare(b.profile) ||
  a.c - b.c || a.factor.localeCompare(b.factor) || (a.radiusM ?? 0) - (b.radiusM ?? 0);

/** No caller-owned input is modified; deriveRows owns all remaining-budget formulas. */
export function sweepRingOptions({ ledger, macResult, nx174Text }) {
  if (!macResult) throw Error('missing ring_env_mac input');
  if (ledger?.schema !== 'hp.gfx.xb8c1-ledger/1') throw Error('ring ledger schema required');
  const factors = readNx174Factors(nx174Text), converted = toLedgerProfiles(macResult);
  const macLedger = structuredClone(ledger);
  for (const profile of PROFILES) {
    if (!ledger.profiles?.[profile]) throw Error('missing ledger profile ' + profile);
    if (!converted[profile]) throw Error('missing ring_env_mac profile ' + profile);
    macLedger.profiles[profile].environment = structuredClone(converted[profile].environment);
    macLedger.profiles[profile].stream = structuredClone(converted[profile].stream);
  }
  const grid = [], decisions = [], profiles = {};
  for (const [source, input] of Object.entries({ cpu: ledger, mac: macLedger })) {
    for (const profile of PROFILES) {
      const currentRadiusM = BUDGET[profile].kitLodRadiusM[1];
      const cityxCap = cityxBudget(TIERMAP[profile]).cells;
      for (const option of factorOptions(profile, factors)) {
        const clone = structuredClone(input);
        for (const frame of clone.profiles[profile].environment.frames) frame.hlod.tris *= option.c;
        const derived = deriveRows(clone)[profile];
        const { perCell, sharedCardBytes, errors, streamPass } = derived.source;
        const { calls, tris, residentMiB, residentCells } = derived;
        profiles[profile] = { currentRadiusM, cityxCap, perCell, sharedCardBytes };
        const capacityCells = residentMiB <= 0 ? 0 : Math.max(0, Math.min(cityxCap,
          Math.floor(Math.min(calls / perCell.calls, tris / perCell.tris))));
        const memoryPass = residentMiB > 0 &&
          sharedCardBytes + capacityCells * perCell.geometryBytes <= residentMiB * MIB;
        const rows = radii(currentRadiusM).map(radiusM => {
          const needCells = worstNeedCells(radiusM).count;
          const shortfall = {
            calls: Math.max(0, needCells * perCell.calls - calls),
            tris: Math.max(0, needCells * perCell.tris - tris),
            bytes: Math.max(0, sharedCardBytes + needCells * perCell.geometryBytes - residentMiB * MIB),
          };
          const binding = [];
          if (shortfall.calls > 0) binding.push('calls');
          if (shortfall.tris > 0) binding.push('tris');
          if (!memoryPass || shortfall.bytes > 0) binding.push('memory');
          if (needCells > cityxCap) binding.push('cityxCap');
          if (!streamPass) binding.push('stream');
          return { source, profile, factor: option.name, c: option.c, radiusM, needCells,
            calls, tris, residentMiB, residentCells, capacityCells,
            deficit: Math.max(0, needCells - capacityCells), memoryPass, streamPass,
            shortfall, binding: binding.sort(), errors: [...errors] };
        });
        grid.push(...rows);
        const best = rows.filter(row => row.capacityCells >= row.needCells && row.memoryPass).at(-1);
        decisions.push({ source, profile, factor: option.name, c: option.c,
          label: option.label, primary: option.primary, currentRadiusM,
          radiusM: best?.radiusM ?? null, reductionM: best ? currentRadiusM - best.radiusM : null,
          decision: best ? best.radiusM + ' m' : 'no fit in range',
          evidenceStatus: errors.length ? 'ungated: not a fit' : 'ungated capacity, provisional',
          errors: [...errors] });
      }
    }
  }
  return { schema: 'hp.gfx.ring-options/1', factors, profiles,
    sources: {
      cpu: { label: 'CPU SwiftShader; provisional recorded ledger' },
      mac: { label: 'Apple M5, not phone, not laptop' },
    },
    labels: { capacityCells: 'ungated capacity, provisional', residentCells: 'evidence-gated by deriveRows' },
    method: {
      scaling: 'Only each synchronized frame hlod.tris is multiplied by c; allocation and stream timings are unchanged.',
      memoryPass: 'Positive remaining MiB and sharedCardBytes + capacityCells * geometryBytes <= residentMiB * 2^20.',
      bindingMemory: 'Failed capacity memoryPass or positive required-cell byte shortfall.',
      decision: 'Largest swept radius with capacityCells >= needCells and memoryPass; open evidence errors still prevent a fit. Stream is reported separately.',
    },
    shareRecalibration: 'not evaluated', grid: grid.sort(rowOrder), decisions: decisions.sort(rowOrder) };
}

/** Compact canonical JSON keeps all 330 rows within the 256 KiB artifact limit. */
export function serializeRingOptions(result) {
  const sorted = value => {
    if (Array.isArray(value)) return value.map(sorted);
    if (value && typeof value === 'object') return Object.fromEntries(
      Object.keys(value).sort().map(key => [key, sorted(value[key])]));
    return value;
  };
  const text = JSON.stringify(sorted(result)) + '\n';
  if (Buffer.byteLength(text) > 256 * 1024) throw Error('ring options exceeds 256 KiB');
  return text;
}

function main(args) {
  if (args.length !== 2 || args[0] !== '--out' || !args[1]) throw Error('usage: ring_options.mjs --out <file|->');
  const bytes = new Map(INPUT_PATHS.map(file => [file, fs.readFileSync(path.join(ROOT, file))]));
  const inputs = INPUT_PATHS.map(file => ({ path: file,
    sha256: createHash('sha256').update(bytes.get(file)).digest('hex') }));
  const result = sweepRingOptions({
    ledger: JSON.parse(bytes.get('docs/gfx/xb8c1_ledger.json')),
    macResult: JSON.parse(bytes.get('docs/gfx/ring_env_mac.json')),
    nx174Text: bytes.get('docs/NX174_REPORT.md').toString(),
  });
  const text = serializeRingOptions({ ...result, inputs });
  if (args[1] === '-') process.stdout.write(text);
  else {
    const out = path.resolve(args[1]);
    if (INPUT_PATHS.some(file => out === path.join(ROOT, file)) ||
      ['js/cityx_policy.js', 'tools/qa/mac/ring_env_probe.mjs'].some(file => out === path.join(ROOT, file))) {
      throw Error('cannot overwrite a read-only study input');
    }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error('ring-options: ' + error.message); process.exitCode = 1; }
}
