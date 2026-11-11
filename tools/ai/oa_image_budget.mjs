// Shared $40 image budget. Unknown/malformed ledger records fail closed.
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
export const WORK = 'C:/Users/Admin/hp-world-work/openai';
export const LEDGER = WORK + '/spend.jsonl';

const has = (row, field) => Object.hasOwn(row, field);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const invalid = (where, field, reason) => { throw Error(`Image budget ${where} field ${field}: ${reason}`); };
function money(value, where, field, positive = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (positive && value === 0)) {
    invalid(where, field, positive ? 'must be a finite positive number' : 'must be a finite nonnegative number');
  }
  return value;
}
function reservationId(value, where) {
  if (typeof value !== 'string' || !value || value.trim() !== value || /[\s\x00-\x1f\x7f]/.test(value)) {
    invalid(where, 'reservation', 'must be a nonempty ID without whitespace or control characters');
  }
  return value;
}
function usageCost(usage, batch, where) {
  if (!object(usage)) invalid(where, 'usage', 'must be a billable usage object');
  money(usage.output_tokens, where, 'usage.output_tokens');
  money(usage.input_tokens, where, 'usage.input_tokens');
  // Keep the original prices and arithmetic order; reject overflow rather than changing rounding.
  return money((usage.output_tokens * (batch ? 15 : 30) + usage.input_tokens * (batch ? 2.5 : 5)) / 1e6, where, 'usage.cost');
}
export function cost(usage, batch = false) {
  return usageCost(usage, batch, 'cost');
}
function validateRow(row, where) {
  if (!object(row)) invalid(where, 'record', 'must be an object');
  if (has(row, 'event') && (typeof row.event !== 'string' || !row.event)) invalid(where, 'event', 'must be a nonempty string');
  if (has(row, 'reservation') || ['reserve', 'settled', 'image'].includes(row.event)) reservationId(row.reservation, where);
  const usd = has(row, 'usd') ? money(row.usd, where, 'usd', row.event === 'reserve') : undefined;
  // A price or n=0 must never hide an explicitly invalid usage field.
  // A failed API call is logged as usage:null with an explicit usd (oa_image.mjs); that price stands on its own.
  const nullUsagePriced = row.usage === null && usd !== undefined && row.event !== 'reserve' && row.event !== 'settled';
  const derived = has(row, 'usage') && !nullUsagePriced ? usageCost(row.usage, row.batch === true, where) : undefined;
  if (row.event === 'reserve') {
    if (!has(row, 'usd')) invalid(where, 'usd', 'reserve requires an explicit positive amount');
    return { kind: 'reserve', amount: usd, id: row.reservation };
  }
  if (row.event === 'settled') return { kind: 'settled', amount: 0, id: row.reservation };
  if (usd !== undefined) return { kind: 'charge', amount: usd };
  if (derived !== undefined) return { kind: 'charge', amount: derived };
  if (!has(row, 'event') && row.n === 0) return { kind: 'charge', amount: 0 };
  invalid(where, 'price', 'unpriced ledger record; requires usd or billable usage');
}
function analyze(records) {
  const reservations = new Map();
  const priced = records.map(({ row, line }) => {
    const where = `line ${line}`;
    const info = validateRow(row, where);
    if (info.kind === 'reserve') {
      if (reservations.has(info.id)) invalid(where, 'reservation', 'duplicate reserve ID');
      reservations.set(info.id, { row, settled: false });
    } else if (info.kind === 'settled') {
      const reserve = reservations.get(info.id);
      if (!reserve) invalid(where, 'reservation', 'orphan settlement; requires an earlier reserve');
      if (reserve.settled) invalid(where, 'reservation', 'duplicate settlement');
      reserve.settled = true;
    }
    return { ...info, line };
  });
  // Validate every row before cancelling any reservation, including cancelled amounts.
  let total = 0;
  for (const info of priced) {
    const amount = info.kind === 'reserve' && reservations.get(info.id).settled ? 0 : info.amount;
    total = money(total + amount, `line ${info.line}`, 'total');
  }
  return { reservations, total };
}

function prepare(row, where) {
  if (!object(row)) invalid(where, 'record', 'must be an object');
  const value = { at: new Date().toISOString(), ...row };
  const before = validateRow(value, where);
  let json, parsed;
  try { json = JSON.stringify(value); parsed = JSON.parse(json); }
  catch { invalid(where, 'record', 'must be JSON serializable'); }
  const after = validateRow(parsed, where);
  for (const field of ['event', 'reservation', 'usd']) {
    if (has(value, field) !== has(parsed, field) || value[field] !== parsed[field]) invalid(where, field, 'changed during JSON serialization');
  }
  if (before.amount !== after.amount) invalid(where, 'price', 'changed during JSON serialization');
  return { row: parsed, json };
}

// Construction is inert. Callers must explicitly supply their owned root.
export function createImageBudget({ work } = {}) {
  if (typeof work !== 'string' || !(path.isAbsolute(work) || path.win32.isAbsolute(work))) {
    throw Error('Image budget work must be an explicitly rooted directory');
  }
  const ledger = work + '/spend.jsonl', lock = work + '/image-budget.lock';
  function read() {
    let text;
    try { text = fs.readFileSync(ledger, 'utf8'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; text = ''; }
    const lines = text.split(/\r?\n/), records = [];
    for (const [index, line] of lines.entries()) {
      if (line === '') continue;
      let row;
      try { row = JSON.parse(line); }
      catch { invalid(`line ${index + 1}`, 'JSON', 'malformed or truncated record'); }
      records.push({ row, line: index + 1 });
    }
    return { text, records, nextLine: text ? lines.length + (text.endsWith('\n') ? 0 : 1) : 1, ...analyze(records) };
  }
  function appendValidated(state, candidate) {
    analyze([...state.records, { row: candidate.row, line: state.nextLine }]);
    fs.mkdirSync(work, { recursive: true });
    fs.appendFileSync(ledger, (state.text && !state.text.endsWith('\n') ? '\n' : '') + candidate.json + '\n');
  }
  function entries() { return read().records.map(record => record.row); }
  function spent() { return read().total; }
  function append(row) {
    const candidate = prepare(row, 'append row');
    appendValidated(read(), candidate);
  }
  async function locked(fn) {
    if (typeof fn !== 'function') throw Error('Image budget lock callback must be a function');
    fs.mkdirSync(work, { recursive: true });
    let fd;
    try { fd = fs.openSync(lock, 'wx'); }
    catch { throw Error('Image budget locked; inspect owner before retry'); }
    let failed = false;
    try {
      fs.writeFileSync(fd, String(process.pid));
      return await fn();
    } catch (error) { failed = true; throw error; }
    finally {
      let cleanupError;
      try { fs.closeSync(fd); } catch (error) { cleanupError = error; }
      try { fs.unlinkSync(lock); } catch (error) { cleanupError ??= error; }
      if (cleanupError && !failed) throw cleanupError;
    }
  }
  async function reserve(id, usd, extra = {}) {
    reservationId(id, 'reserve row');
    money(usd, 'reserve row', 'usd', true);
    if (!object(extra)) invalid('reserve row', 'extra', 'must be an object');
    const fields = { event: 'reserve', reservation: id, usd };
    for (const field of Object.keys(fields)) {
      if (has(extra, field) && extra[field] !== fields[field]) invalid('reserve row', field, 'conflicting reservation metadata');
    }
    const candidate = prepare({ ...extra, ...fields }, 'reserve row');
    return locked(() => {
      const state = read(), existing = state.reservations.get(id);
      if (existing) {
        const { at: oldAt, ...oldRow } = existing.row;
        const { at: newAt, ...newRow } = candidate.row;
        if (!isDeepStrictEqual(oldRow, newRow)) invalid('reserve row', 'reservation', 'conflicting reserve replay');
        return; // A validated retry never creates a second reserve, even after settlement.
      }
      const total = money(state.total + usd, 'reserve row', 'total');
      if (total > 40) throw Error('Image budget exceeds cumulative $40');
      appendValidated(state, candidate);
    });
  }
  async function settle(id) {
    const candidate = prepare({ event: 'settled', reservation: id }, 'settle row');
    return locked(() => {
      const state = read(), existing = state.reservations.get(id);
      if (!existing) invalid('settle row', 'reservation', 'orphan settlement');
      if (!existing.settled) appendValidated(state, candidate);
    });
  }
  return { entries, spent, append, locked, reserve, settle };
}

const defaultBudget = createImageBudget({ work: WORK });
export function entries() { return defaultBudget.entries(); }
export function spent() { return defaultBudget.spent(); }
export function append(row) { return defaultBudget.append(row); }
export async function locked(fn) { return defaultBudget.locked(fn); }
export async function reserve(id, usd, extra = {}) { return defaultBudget.reserve(id, usd, extra); }
export async function settle(id) { return defaultBudget.settle(id); }

// Conservative output bound for the approved 1024 square medium/high pilot configurations.
export function ceiling(row,batch=true) {
  if (!object(row)) invalid('ceiling', 'row', 'must be an object');
  const dims = typeof row.size === 'string' && /^(\d+)x(\d+)$/.exec(row.size);
  if(row.model!=='gpt-image-2.5-sunburst'||!dims||!['low','medium','high'].includes(row.quality))throw Error('Budget bound requires sunburst, explicit size and low/medium/high');
  const [w,h]=dims.slice(1).map(Number);
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w%16||h%16||Math.max(w,h)>3840||Math.max(w,h)/Math.min(w,h)>3||w*h<655360||w*h>8294400)throw Error('Invalid image dimensions');
  if (typeof row.prompt !== 'string') invalid('ceiling', 'prompt', 'must be a string');
  return money((Math.ceil(8192*w*h/1048576)*(batch?15:30)+Buffer.byteLength(row.prompt,'utf8')*(batch?2.5:5))/1e6, 'ceiling', 'usd');
}
