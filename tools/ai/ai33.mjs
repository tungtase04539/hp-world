#!/usr/bin/env node
// Offline production client. Secrets are read only here; all ledgers/assets live outside Git.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { BRAND_MAP } from '../../js/brands.js';

export const ROOT = 'C:/Users/Admin/hp-world-work/ai33';
const BASE = 'https://api.ai33.pro';
const KEY_FILE = 'C:/Users/Admin/.ai33/key';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const exists = async p => fs.access(p).then(() => true, () => false);
const readJSON = async p => JSON.parse(await fs.readFile(p, 'utf8'));
const append = async (name, row) => fs.appendFile(path.join(ROOT, name), JSON.stringify(row) + '\n');
async function appendOnce(name, row) {
  const p = path.join(ROOT, name);
  const rows = await exists(p) ? (await fs.readFile(p, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  if (!rows.some(r => r.event_id === row.event_id)) await append(name, row);
}
const stamp = () => new Date().toISOString();
let nextRead = 0;

// Defense in depth, not an exhaustive identity recognizer: production uses authored prompts.
export function guard(text) {
  const flat = text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const blocked = /in\s+the\s+style\s+of|sound(?:s)?\s+like|voice\s+of|clone|impersonat|bat chuoc|giong (?:ca si|nghe si|nguoi that)|taylor swift|ed sheeran|son tung|den vau|trinh cong son|phong cach cua|minecraft|gta\b|genshin|pokemon|nintendo|disney|coca.?cola|pepsi|nike|apple\b|samsung|vinfast|bohemian rhapsody|shape of you|noi nay co anh/i;
  const brandText = text.replace(/\bbamboo flute\b/ig, 'flute').replace(/\bsharp crack\b/ig, 'transient');
  if (blocked.test(flat) || BRAND_MAP.some(([pattern]) => pattern.test(brandText))) throw new Error('Prompt rejected: identity/style/brand reference');
}
async function request(route, { method = 'GET', body, form = false, retryRejected = true } = {}) {
  const key = (await fs.readFile(KEY_FILE, 'utf8')).trim();
  for (let attempt = 0; attempt < 7; attempt++) {
    await sleep(Math.max(0, nextRead - Date.now()));
    let response;
    try {
      response = await fetch(BASE + route, {
        method, headers: { 'xi-api-key': key, ...(body && !form ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? (form ? body : JSON.stringify(body)) : undefined,
        signal: AbortSignal.timeout(120000), redirect: 'error',
      });
    } catch {
      // Never re-submit an ambiguous creation. The reservation remains until task recovery.
      throw new Error(`${method} ${route.split('?')[0]} connection/timeout: DO NOT repeat creation; recover with task list`);
    }
    const limits = Object.fromEntries([...response.headers].filter(([k]) => /^(x-ratelimit|retry-after)/i.test(k)));
    await append('rate-limit.jsonl', { utc: stamp(), route: route.split('?')[0], status: response.status, ...limits });
    const retry = response.headers.get('retry-after');
    const retryMs = retry ? (/^\d+(\.\d+)?$/.test(retry) ? Number(retry) * 1000 : Math.max(0, Date.parse(retry) - Date.now())) : 0;
    if (response.headers.get('x-ratelimit-remaining') === '0') {
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      nextRead = Date.now() + Math.max(retryMs, reset > 1e9 ? reset * 1000 - Date.now() : (reset || 2) * 1000);
    }
    if ([429, 503].includes(response.status)) {
      const rejection = (await response.text()).replaceAll(key, '[REDACTED]');
      await append('rejections.jsonl', { utc: stamp(), route: route.split('?')[0], status: response.status, body: rejection.slice(0, 2000) });
      if (!retryRejected) throw new Error('Deletion response uncertain; inspect task list before manual reconciliation');
      if (method !== 'GET' && response.status === 503 && !rejection.includes('"code":"server_busy"') && !/"code"\s*:\s*"server_busy"/.test(rejection)) {
        throw new Error('Ambiguous HTTP 503; retain reservation and recover task before any creation retry');
      }
      if (response.status === 429 && rejection.includes('active_task_limit')) {
        const error = new Error('Active task queue full; poll existing tasks before any further creation');
        error.definiteRejection = true;
        throw error;
      }
      await sleep(Math.max(retryMs, Math.min(30000, 1000 * 2 ** attempt)) + Math.random() * 800);
      continue; // Explicit rejection only, never a transport timeout retry.
    }
    let data;
    try { data = await response.json(); } catch { throw new Error(`HTTP ${response.status}: invalid JSON; recover task, do not repeat creation`); }
    if (!response.ok || data.success === false) {
      const error = new Error(`HTTP ${response.status}: ${JSON.stringify(data).replaceAll(key, '[REDACTED]').slice(0, 1600)}`);
      error.definiteRejection = response.status >= 400 && response.status < 500;
      throw error;
    }
    return data;
  }
  const error = new Error('Rate limit/server busy retry ceiling reached; no creation accepted');
  error.definiteRejection = true;
  throw error;
}
export async function get(route) { await fs.mkdir(ROOT, { recursive: true }); return request(route); }
let localLockTail = Promise.resolve();
async function locked(fn) {
  const previous = localLockTail;
  let release;
  localLockTail = new Promise(resolve => { release = resolve; });
  await previous;
  try { return await fileLocked(fn); }
  finally { release(); }
}
async function fileLocked(fn) {
  await fs.mkdir(ROOT, { recursive: true });
  const lockPath = path.join(ROOT, '.budget.lock');
  let lock;
  const deadline = Date.now() + 120000;
  const waitForLock = async () => {
    if (Date.now() >= deadline) throw new Error('Budget lock timeout; inspect owner');
    await sleep(100 + Math.random() * 100);
  };
  while (!lock) try { lock = await fs.open(lockPath, 'wx'); } catch (openError) {
    if (openError.code !== 'EEXIST' && !(['EPERM', 'EACCES'].includes(openError.code) && await exists(lockPath))) throw openError;
    let owner;
    try { owner = await fs.readFile(lockPath, 'utf8'); }
    catch (error) {
      if (error.code === 'ENOENT') { await waitForLock(); continue; }
      if (['EPERM', 'EACCES'].includes(error.code)) {
        // The observed lock may disappear between the sharing error and access().
        // Retry acquisition; its absent-path permission failures still propagate.
        await waitForLock();
        continue;
      }
      throw error;
    }
    if (owner === null) continue;
    const pid = Number(owner);
    try { if (pid) process.kill(pid, 0); }
    catch (e) {
      if (e.code !== 'ESRCH') throw e;
      throw new Error('Stale budget lock; inspect and recover manually before proceeding');
    }
    if (!lock) {
      await waitForLock();
    }
  }
  await lock.writeFile(String(process.pid));
  try { return await fn(); } finally { await lock.close(); await fs.unlink(lockPath); }
}
const TERMINAL = new Set(['done', 'completed', 'success', 'failed', 'error', 'cancelled', 'canceled']);
const RUNNING = new Set(['doing', 'processing', 'pending', 'queued', 'running', 'waiting', 'in_progress']);
const TASK_TYPES = new Set(['tts', 'dialogue', 'music', 'suno_music', 'sfx', 'sound_effect', 'sound-effect', 'elevenlabs_sound_effect', 'stt', 'speech_to_text', 'speech-to-text', 'elevenlabs_stt', 'dubbing', 'text-to-speech', ...['elevenlabs', 'minimax', 'vbee', 'fishaudio', 'kokoro'].map(provider => provider + '_tts')]);
// Read every page under the admission lock. Missing counts/statuses must never
// turn an unknown queue into an apparently empty queue.
async function queueSlots(reservations) {
  const active = new Map();
  const seen = new Set();
  let expected;
  for (let page = 1; page <= 10000; page++) {
    const response = await get('/v1/tasks?' + new URLSearchParams({ page: String(page), limit: '100' }));
    const rows = response.data;
    const total = Number(response.total);
    if (!Array.isArray(rows) || response.total == null || String(response.total).trim() === '' || !Number.isSafeInteger(total) || total < 0 || (expected != null && total !== expected)) throw new Error('Unknown/changing queue count; admission blocked');
    expected = total;
    if (response.page != null && Number(response.page) !== page) throw new Error('Queue pagination mismatch; admission blocked');
    for (const row of rows) {
      const id = row.id ?? row.task_id;
      const status = typeof row.status === 'string' ? row.status.toLowerCase() : '';
      if (!id || seen.has(id) || (!TERMINAL.has(status) && !RUNNING.has(status))) throw new Error('Unknown queue task/status; admission blocked');
      seen.add(id);
      if (!TERMINAL.has(status)) {
        const type = row.type ?? row.kind;
        if (!TASK_TYPES.has(type)) throw new Error('Unknown running task type; admission blocked');
        active.set(id, /speech.to.text|stt/i.test(type));
      }
    }
    if (seen.size === expected) break;
    if (!rows.length || seen.size > expected || page === 10000) throw new Error('Incomplete queue pagination; admission blocked');
  }
  let total = active.size, stt = [...active.values()].filter(Boolean).length;
  for (const reservation of Object.values(reservations)) {
    if (reservation.slotReleased || (reservation.taskId && seen.has(reservation.taskId))) continue;
    total++;
    // Ambiguous unbound submissions and local reservations consume their own slot.
    if (reservation.kind === 'stt') stt++;
  }
  return { total, stt };
}
const statePath = path.join(ROOT, 'budget.json');
async function state() {
  return await exists(statePath) ? readJSON(statePath) : { cap: 100000, spent: 0, reservations: {}, tasks: {} };
}
async function saveState(s) { const tmp = statePath + '.tmp'; await fs.writeFile(tmp, JSON.stringify(s, null, 2)); await fs.rename(tmp, statePath); }
export async function create(kind, payload, { estimate, assetId, out, budget = 100000, provider, model } = {}) {
  if (payload.with_transcript) throw new Error('with_transcript forbidden; use independent STT after audio generation');
  payload = { ...payload };
  delete payload.with_transcript;
  if (!Number.isFinite(estimate) || estimate <= 0 || !assetId) throw new Error('Positive --estimate (upper bound) and --asset required');
  if (!Number.isFinite(budget) || budget <= 0) throw new Error('Invalid budget');
  if (!/^[a-zA-Z0-9_-]+$/.test(assetId)) throw new Error('Asset ID must be a safe filename');
  const output = path.resolve(out || path.join(ROOT, 'pilot', 'raw', assetId));
  const pilot = path.resolve(ROOT, 'pilot');
  if (output !== pilot && !output.startsWith(pilot + path.sep)) throw new Error('Audio output must remain in the external ai33/pilot directory');
  if (payload.voice_id?.startsWith('edge_') || payload.voice_id?.startsWith('clone_')) throw new Error('Edge/cloned voices forbidden');
  if (payload.speakers) for (const s of typeof payload.speakers === 'string' ? JSON.parse(payload.speakers) : payload.speakers) {
    if (/^(edge_|clone_)/.test(s.voice_id)) throw new Error('Edge/cloned voices forbidden');
  }
  for (const k of ['text', 'prompt', 'gpt_description_prompt', 'lyrics', 'tags', 'title']) if (payload[k]) guard(payload[k]);
  const routes = { tts: '/v3/text-to-speech', dialogue: '/v3/text-to-speech/dialogue', sfx: '/v1/task/sound-effect', music: '/v1s/task/music-generation', stt: '/v1/task/speech-to-text' };
  if (!routes[kind]) throw new Error('Unsupported creation kind');
  // Local upper-bound envelope, deliberately above measured pilot prices. The reseller
  // has no server-side max_cost parameter; any unexpected overrun blocks further creation.
  const chars = [...(payload.text || '')].length;
  const floor = kind === 'music' ? 5000 : kind === 'sfx' ? (Number(payload.duration_seconds) * 50 + 100) : kind === 'stt' ? 100 : chars * 4 + 100 + (payload.with_transcript ? 50 : 0);
  if (!Number.isFinite(floor) || estimate < floor) throw new Error(`Estimate must reserve at least ${floor} credits for this payload`);
  const form = ['tts', 'dialogue', 'stt'].includes(kind);
  let body = payload;
  let inputSha256;
  if (form) {
    body = new FormData();
    for (const [k, v] of Object.entries(payload)) {
      if (k === 'file') {
        const bytes = await fs.readFile(v);
        if (kind === 'stt') inputSha256 = createHash('sha256').update(bytes).digest('hex');
        body.append(k, new Blob([bytes]), path.basename(v));
      }
      else body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
  }
  const requestId = randomUUID();
  await locked(async () => {
    const s = await state();
    if (s.creationBlocked) throw new Error('Creation blocked after pricing overrun; reconcile budget first');
    if (Object.values(s.reservations).some(r => r.assetId === assetId)) throw new Error('Asset already reserved; recover existing task');
    if (await exists(path.join(ROOT, 'tasks'))) for (const f of await fs.readdir(path.join(ROOT, 'tasks'))) {
      if ((await readJSON(path.join(ROOT, 'tasks', f))).assetId === assetId) throw new Error('Asset already submitted; use task to resume');
    }
    const reserved = Object.values(s.reservations).reduce((n, r) => n + r.estimate, 0);
    if (s.spent + reserved + estimate > Math.min(s.cap, budget, 100000)) throw new Error('Pilot credit cap would be exceeded');
    const slots = await queueSlots(s.reservations);
    if (slots.total >= 8 || (kind === 'stt' && slots.stt >= 3)) throw new Error('Task concurrency limit reached (8 total, 3 STT); poll existing tasks');
    s.reservations[requestId] = { estimate, assetId, kind, utc: stamp() };
    await saveState(s);
    await append('requests.jsonl', { utc: stamp(), requestId, assetId, kind, payload, inputSha256, estimate, provider, model });
  });
  let data;
  try { data = await request(routes[kind], { method: 'POST', body, form }); }
  catch (e) {
    if (e.definiteRejection) await locked(async () => { const s = await state(); delete s.reservations[requestId]; await saveState(s); });
    await append('errors.jsonl', { utc: stamp(), requestId, assetId, error: e.message });
    throw e;
  }
  const taskId = data.task_id ?? data.data?.task_id;
  if (!taskId) throw new Error('No task_id: reservation retained; recover from task list');
  const record = { taskId, requestId, kind, payload, assetId, estimate, out: output, provider: provider || payload.voice_id?.split('_')[0] || (kind === 'music' ? 'suno' : 'elevenlabs'), model: model || 'not-disclosed-by-reseller', created_utc: stamp() };
  await fs.mkdir(path.join(ROOT, 'tasks'), { recursive: true });
  await fs.writeFile(path.join(ROOT, 'tasks', taskId + '.json'), JSON.stringify(record, null, 2));
  await locked(async () => { const s = await state(); s.reservations[requestId].taskId = taskId; await saveState(s); });
  return record;
}
function urls(object, output = new Set(), key = '') {
  if (typeof object === 'string' && /^https:\/\//.test(object) && /^(audio_url|download_url|file_url)$/.test(key)) output.add(object);
  else if (Array.isArray(object)) object.forEach(v => urls(v, output, key));
  else if (object && typeof object === 'object') Object.entries(object).forEach(([k, v]) => urls(v, output, k));
  return [...output];
}
function audioUrls(object) {
  if (!object || typeof object !== 'object') return [];
  return Object.entries(object).flatMap(([key, value]) => key === 'audio_url' && typeof value === 'string' && value.startsWith('https://') ? [value] : audioUrls(value));
}
async function confirmAudio(files) {
  for (const file of files) {
    const bytes = await fs.readFile(file);
    const ascii = bytes.toString('ascii', 0, 12);
    const signature = (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE') || ascii.startsWith('ID3') || ascii.startsWith('OggS') || ascii.startsWith('fLaC') || ascii.slice(4, 8) === 'ftyp' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    if (bytes.length < 12 || !signature) throw new Error('Saved asset lacks audio signature; deletion blocked');
  }
}
async function download(record, data) {
  await fs.mkdir(record.out, { recursive: true });
  const indexPath = path.join(record.out, '_url-map.json');
  const index = await exists(indexPath) ? await readJSON(indexPath) : {};
  const files = [];
  for (const url of urls(data)) {
    const parsed = new URL(url);
    const identity = parsed.origin + parsed.pathname;
    if (!index[identity]) {
      index[identity] = `result-${Object.keys(index).length + 1}${/\.wav$/i.test(parsed.pathname) ? '.wav' : '.mp3'}`;
      await fs.writeFile(indexPath, JSON.stringify(index, null, 2));
    }
    const dest = path.join(record.out, index[identity]);
    if (!await exists(dest)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error(`Asset download HTTP ${r.status}; rerun task, never creation`);
      const bytes = Buffer.from(await r.arrayBuffer());
      if (!bytes.length) throw new Error('Empty asset; resume task download');
      const temporary = dest + '.' + randomUUID() + '.part';
      await fs.writeFile(temporary, bytes);
      try { await fs.rename(temporary, dest); }
      catch (error) {
        // Another resumption may have published this exact result meanwhile.
        const concurrent = await fs.readFile(dest).catch(() => null);
        if (!concurrent?.length || !createHash('sha256').update(concurrent).digest().equals(createHash('sha256').update(bytes).digest())) throw error;
        await fs.unlink(temporary);
      }
    }
    const saved = await fs.readFile(dest);
    if (!saved.length) throw new Error('Empty saved asset; task retained');
    const sha256 = createHash('sha256').update(saved).digest('hex');
    await locked(() => appendOnce('downloads.jsonl', { event_id: `${record.taskId}:${index[identity]}`, task_id: record.taskId, assetId: record.assetId, file: dest, sha256, utc: stamp() }));
    if (!files.includes(dest)) files.push(dest);
  }
  return files;
}
async function downloadTranscripts(record, data) {
  if (record.kind !== 'stt') return [];
  const found = new Map();
  const collect = object => {
    if (!object || typeof object !== 'object') return;
    for (const [key, value] of Object.entries(object)) {
      if (['json_url', 'srt_url'].includes(key) && typeof value === 'string' && value.startsWith('https://')) {
        if (found.has(key) && found.get(key) !== value) throw new Error('Multiple STT transcript URLs; inspect before saving');
        found.set(key, value);
      } else collect(value);
    }
  };
  collect(data);
  const artifacts = [];
  await fs.mkdir(record.out, { recursive: true });
  for (const [key, url] of found) {
    const name = key === 'json_url' ? 'transcript.json' : 'transcript.srt';
    const dest = path.join(record.out, name);
    const validate = bytes => {
      if (!bytes.length || !bytes.toString('utf8').trim()) throw new Error('Empty STT transcript; resume task download');
      if (key === 'json_url') JSON.parse(bytes.toString('utf8'));
    };
    if (!await exists(dest)) {
      const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!response.ok) throw new Error(`STT transcript download HTTP ${response.status}; resume task, never creation`);
      const bytes = Buffer.from(await response.arrayBuffer());
      validate(bytes);
      const temporary = dest + '.' + randomUUID() + '.part';
      await fs.writeFile(temporary, bytes);
      try { await fs.rename(temporary, dest); }
      catch (error) {
        const concurrent = await fs.readFile(dest).catch(() => null);
        if (!concurrent?.length || !createHash('sha256').update(concurrent).digest().equals(createHash('sha256').update(bytes).digest())) throw error;
        await fs.unlink(temporary);
      }
    }
    const saved = await fs.readFile(dest);
    validate(saved);
    const sha256 = createHash('sha256').update(saved).digest('hex');
    await locked(() => appendOnce('downloads.jsonl', { event_id: `${record.taskId}:${name}`, task_id: record.taskId, assetId: record.assetId, file: dest, sha256, artifact: 'transcript', utc: stamp() }));
    artifacts.push(dest);
  }
  return artifacts;
}
export async function recover(requestId, taskId) {
  if (!/^[a-zA-Z0-9_-]+$/.test(taskId || '')) throw new Error('Invalid task ID');
  const rows = (await fs.readFile(path.join(ROOT, 'requests.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
  const r = rows.find(r => r.requestId === requestId);
  if (!r) throw new Error('Unknown request ID');
  const data = await get('/v1/task/' + encodeURIComponent(taskId));
  const submitted = r.payload.text || r.payload.gpt_description_prompt;
  const containsValue = (o, value) => o === value || (o && typeof o === 'object' && Object.values(o).some(v => containsValue(v, value)));
  if (r.kind === 'stt') {
    if (!/^[a-f0-9]{64}$/.test(r.inputSha256 || '')) throw new Error('STT recovery lacks immutable uploaded input hash; manual reconciliation required');
    const inputUrls = new Set();
    const collectInputs = object => {
      if (!object || typeof object !== 'object') return;
      for (const [key, value] of Object.entries(object)) {
        if (key === 'input_file_url' && typeof value === 'string' && value.startsWith('https://')) inputUrls.add(value);
        else collectInputs(value);
      }
    };
    collectInputs(data);
    if (inputUrls.size !== 1) throw new Error('STT recovery needs exactly one remote input_file_url');
    const input = await fetch([...inputUrls][0], { signal: AbortSignal.timeout(120000), redirect: 'error' });
    if (!input.ok) throw new Error(`STT recovery input download HTTP ${input.status}; reservation retained`);
    const bytes = Buffer.from(await input.arrayBuffer());
    if (!bytes.length || createHash('sha256').update(bytes).digest('hex') !== r.inputSha256) throw new Error('STT recovered input hash mismatch; reservation retained');
  } else if (submitted && !containsValue(data, submitted)) throw new Error('Task does not contain exact submitted prompt; inspect task list/full first');
  if (r.kind !== 'stt' && !submitted) {
    const fields = ['title', 'lyrics', 'tags'].filter(k => typeof r.payload[k] === 'string' && r.payload[k]);
    if (!fields.length || fields.some(k => !containsValue(data, r.payload[k]))) throw new Error('Recovery lacks matching original content; inspect task/full before binding');
  }
  if (r.payload.voice_id && !containsValue(data, r.payload.voice_id) && !containsValue(data, r.payload.voice_id.replace(/^[^_]+_/, ''))) throw new Error('Recovered task voice mismatch');
  const target = path.join(ROOT, 'tasks', taskId + '.json');
  const existing = await exists(target) ? await readJSON(target) : null;
  if (existing && existing.requestId !== requestId) throw new Error('Task is already bound to another request');
  if (existing?.deletionAttempt) throw new Error('Deletion already attempted; recovery cannot clear deletion intent');
  const record = { ...r, taskId, out: path.join(ROOT, 'pilot', 'raw', r.assetId), provider: r.provider || r.payload.voice_id?.split('_')[0] || (r.kind === 'music' ? 'suno' : 'elevenlabs'), model: r.model || 'not-disclosed-by-reseller', created_utc: r.utc };
  await locked(async () => {
    const s = await state();
    const current = await exists(target) ? await readJSON(target) : null;
    if (current?.deletionAttempt) throw new Error('Deletion already attempted; recovery cannot clear deletion intent');
    if (current && current.requestId !== requestId) throw new Error('Task is already bound to another request');
    if (!s.reservations[requestId]) throw new Error('Request is not reserved');
    s.reservations[requestId].taskId = taskId;
    await fs.mkdir(path.join(ROOT, 'tasks'), { recursive: true });
    await fs.writeFile(path.join(ROOT, 'tasks', taskId + '.json'), JSON.stringify(record, null, 2));
    await saveState(s);
  });
  return record;
}
export async function task(taskId, { wait = true, record: supplied } = {}) {
  if (!/^[a-zA-Z0-9_-]+$/.test(taskId)) throw new Error('Invalid task ID');
  const rp = path.join(ROOT, 'tasks', taskId + '.json');
  const record = await exists(rp) ? await readJSON(rp) : supplied || null;
  if (record?.salvaged) {
    const cached = record.salvaged;
    if (!Array.isArray(cached.files) || !cached.files.length) throw new Error('Confirmed salvage lacks saved files; manual reconciliation required');
    await confirmAudio(cached.files);
    return { taskId, status: 'salvaged', cost: cached.cost, files: cached.files, artifacts: cached.artifacts || [], data: cached.data };
  }
  if (record?.deletionAttempt) throw new Error('Deletion already attempted; inspect task list and reconcile manually, never retry deletion or creation');
  const started = Date.now();
  for (;;) {
    const response = await get('/v1/task/' + encodeURIComponent(taskId));
    const data = response.data && typeof response.data === 'object' ? response.data : response;
    await fs.mkdir(path.join(ROOT, 'responses'), { recursive: true });
    await fs.writeFile(path.join(ROOT, 'responses', taskId + '.json'), JSON.stringify(response, null, 2));
    const status = String(data.status ?? response.status).toLowerCase();
    const terminal = TERMINAL.has(status);
    const observedCost = data.credit_cost ?? response.credit_cost;
    // Signed assets take precedence even if cost/balance reconciliation later fails.
    let downloaded = [], artifacts = [], downloadError;
    try { downloaded = record ? await download(record, data) : []; } catch (e) { downloadError = e; }
    try { artifacts = record ? await downloadTranscripts(record, data) : []; } catch (e) { downloadError ||= e; }
    if (observedCost != null && (String(observedCost).trim() === '' || !Number.isFinite(Number(observedCost)) || Number(observedCost) < 0)) throw new Error('Invalid task credit cost; reservation retained');
    // Some providers debit credits before STT finishes. Book observed cost immediately.
    if (record && observedCost != null && Number.isFinite(Number(observedCost))) await locked(async () => {
      const s = await state();
      const cost = Number(observedCost);
      const previous = s.tasks[taskId];
      if (previous !== cost) {
        const credits = await get('/v1/credits');
        const remain = data.ec_remain_credits ?? response.ec_remain_credits ?? credits.ec_remain_credits ?? credits.credits;
        const event_id = `${taskId}:${cost}`;
        await appendOnce('spend.jsonl', { event_id, utc: stamp(), task_id: taskId, type: record.kind, credit_cost: cost, credit_delta: cost - (previous || 0), ec_remain_credits: remain, task_status: status });
        await appendOnce('provenance.jsonl', { event_id, assetId: record.assetId, provider: 'ai33.pro', upstream: record.provider, model: data.model_id ?? data.metadata?.data?.model_id ?? data.metadata?.model ?? record.model, voice_id: record.payload.voice_id ?? null, text: record.payload.text ?? null, prompt: record.payload.gpt_description_prompt ?? null, payload: record.payload, utc: record.created_utc, task_id: taskId, credit: cost, rights: 'owner-authorized-ai33-pilot-2026-10-24', status: 'quarantine' });
        s.spent += cost - (previous || 0); s.tasks[taskId] = cost;
      }
      if (terminal) delete s.reservations[record.requestId];
      else if (s.reservations[record.requestId]) s.reservations[record.requestId].estimate = Math.max(0, record.estimate - cost);
      if (cost > record.estimate) s.creationBlocked = true;
      await saveState(s);
      if (cost > record.estimate) throw new Error('Actual cost exceeded reserved upper bound; stop and revise pricing');
    });
    if (downloadError) throw downloadError;
    const created = [data.created_at, response.created_at, record?.created_utc].map(value => Date.parse(value)).find(Number.isFinite);
    if (record && RUNNING.has(status) && Number.isFinite(created) && Date.now() - created > 600000 && audioUrls(data).length) {
      if (!downloaded.length) throw new Error('Stuck task audio not confirmed; deletion blocked');
      await confirmAudio(downloaded);
      // Persist intent before the one permitted deletion attempt, including crashes.
      await locked(async () => {
        const saved = await exists(rp) ? await readJSON(rp) : record;
        if (saved.deletionAttempt) throw new Error('Deletion already attempted; manual reconciliation required');
        record.deletionAttempt = { utc: stamp(), files: downloaded };
        await fs.writeFile(rp, JSON.stringify(record, null, 2));
        await appendOnce('deletions.jsonl', { event_id: taskId + ':attempt', task_id: taskId, ...record.deletionAttempt, status: 'attempting' });
      });
      const deletion = await request('/v1/task/delete', { method: 'POST', body: { task_ids: [taskId] }, retryRejected: false });
      if (deletion.success !== true) throw new Error('Deletion not explicitly confirmed; retain reservation and reconcile manually');
      await locked(async () => {
        const s = await state();
        await appendOnce('deletions.jsonl', { event_id: taskId + ':confirmed', task_id: taskId, utc: stamp(), files: downloaded, status: 'deleted', credit_cost: observedCost ?? null });
        if (observedCost != null) delete s.reservations[record.requestId];
        else if (s.reservations[record.requestId]) s.reservations[record.requestId].slotReleased = true; // retain unknown cost envelope
        await saveState(s);
        record.salvaged = { cost: observedCost ?? null, files: downloaded, artifacts, data };
        await fs.writeFile(rp, JSON.stringify(record, null, 2));
      });
      return { taskId, status: 'salvaged', cost: observedCost ?? null, files: downloaded, artifacts, data };
    }
    // Audio can be ready while the bundled speech-to-text is still processing.
    // Retrieve signed URLs immediately rather than waiting for terminal status.
    if (terminal) {
      const costValue = data.credit_cost ?? response.credit_cost;
      if (costValue == null || !Number.isFinite(Number(costValue))) throw new Error('Task complete but actual cost unknown; reservation retained');
      const cost = Number(costValue);
      return { taskId, status, cost, files: downloaded, artifacts, data };
    }
    if (!wait) return { taskId, status, files: downloaded, artifacts, data };
    if (Date.now() - started > 1200000) throw new Error('Task still processing after 20 minutes; resume with task ID, never recreate');
    await sleep(4000 + Math.random() * 700);
  }
}
export async function generate(kind, payload, options) { const r = await create(kind, payload, options); return task(r.taskId, { record: r }); }

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[i + 1]?.startsWith('--') ? true : args[++i] ?? true; else opts.id = args[i]; }
  if (command === 'credits') console.log(JSON.stringify(await get('/v1/credits'), null, 2));
  else if (command === 'voices') { const q = new URLSearchParams({ provider: opts.provider || 'elevenlabs', page_size: '100' }); for (const k of ['search', 'q', 'page', 'language', 'locale', 'accent']) if (opts[k]) q.set(k, opts[k]); console.log(JSON.stringify(await get('/v3/voices?' + q), null, 2)); }
  else if (command === 'task') {
    if (opts['recover-request']) await recover(opts['recover-request'], opts.id);
    console.log(JSON.stringify(opts.id ? await task(opts.id, { wait: !opts['no-wait'] }) : await get('/v1/tasks?' + new URLSearchParams({ page: opts.page || '1', limit: opts.limit || '100', ...(opts.type ? { type: opts.type } : {}) })), null, 2));
  }
  else if (['tts', 'dialogue', 'sfx', 'music', 'stt'].includes(command)) {
    if (!opts.json) throw new Error('--json request-file required (no secrets in request)');
    console.log(JSON.stringify(await generate(command, await readJSON(opts.json), { estimate: Number(opts.estimate), assetId: opts.asset, out: opts.out, budget: Number(opts.budget || 100000), model: opts.model }), null, 2));
  } else console.log('ai33 credits | voices --provider NAME [--search TEXT] | task [ID] | tts|dialogue|sfx|music|stt --json FILE --asset ID --estimate MAX_CREDIT [--out DIR] [--budget CAP]');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(e => { console.error(e.message); process.exitCode = 1; });
