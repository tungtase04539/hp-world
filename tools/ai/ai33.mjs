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
async function request(route, { method = 'GET', body, form = false } = {}) {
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
      if (response.status === 503 && !rejection.includes('"code":"server_busy"') && !/"code"\s*:\s*"server_busy"/.test(rejection)) {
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
async function locked(fn) {
  await fs.mkdir(ROOT, { recursive: true });
  const lockPath = path.join(ROOT, '.budget.lock');
  let lock;
  try { lock = await fs.open(lockPath, 'wx'); } catch {
    const pid = Number(await fs.readFile(lockPath, 'utf8'));
    if (!pid) throw new Error('Budget lock owner unknown; inspect lock before recovery');
    try { process.kill(pid, 0); throw new Error('Budget lock held by live process'); }
    catch (e) {
      if (e.code !== 'ESRCH') throw e;
      await fs.unlink(lockPath); lock = await fs.open(lockPath, 'wx');
    }
  }
  await lock.writeFile(String(process.pid));
  try { return await fn(); } finally { await lock.close(); await fs.unlink(lockPath); }
}
const statePath = path.join(ROOT, 'budget.json');
async function state() {
  return await exists(statePath) ? readJSON(statePath) : { cap: 100000, spent: 0, reservations: {}, tasks: {} };
}
async function saveState(s) { const tmp = statePath + '.tmp'; await fs.writeFile(tmp, JSON.stringify(s, null, 2)); await fs.rename(tmp, statePath); }
export async function create(kind, payload, { estimate, assetId, out, budget = 100000, provider, model } = {}) {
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
  if (form) {
    body = new FormData();
    for (const [k, v] of Object.entries(payload)) {
      if (k === 'file') body.append(k, new Blob([await fs.readFile(v)]), path.basename(v));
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
    s.reservations[requestId] = { estimate, assetId, kind, utc: stamp() };
    await saveState(s);
    await append('requests.jsonl', { utc: stamp(), requestId, assetId, kind, payload, estimate, provider, model });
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
  if (typeof object === 'string' && /^https:\/\//.test(object) && /audio_url|download_url|file_url/.test(key)) output.add(object);
  else if (Array.isArray(object)) object.forEach(v => urls(v, output, key));
  else if (object && typeof object === 'object') Object.entries(object).forEach(([k, v]) => urls(v, output, k));
  return [...output];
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
      await fs.writeFile(dest + '.part', bytes); await fs.rename(dest + '.part', dest);
    }
    const sha256 = createHash('sha256').update(await fs.readFile(dest)).digest('hex');
    await appendOnce('downloads.jsonl', { event_id: `${record.taskId}:${index[identity]}`, task_id: record.taskId, assetId: record.assetId, file: dest, sha256, utc: stamp() });
    if (!files.includes(dest)) files.push(dest);
  }
  return files;
}
export async function recover(requestId, taskId) {
  if (!/^[a-zA-Z0-9_-]+$/.test(taskId || '')) throw new Error('Invalid task ID');
  const rows = (await fs.readFile(path.join(ROOT, 'requests.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse);
  const r = rows.find(r => r.requestId === requestId);
  if (!r) throw new Error('Unknown request ID');
  const data = await get('/v1/task/' + encodeURIComponent(taskId));
  const submitted = r.payload.text || r.payload.gpt_description_prompt;
  const containsValue = (o, value) => o === value || (o && typeof o === 'object' && Object.values(o).some(v => containsValue(v, value)));
  if (submitted && !containsValue(data, submitted)) throw new Error('Task does not contain exact submitted prompt; inspect task list/full first');
  if (!submitted) {
    const fields = ['title', 'lyrics', 'tags'].filter(k => typeof r.payload[k] === 'string' && r.payload[k]);
    if (!fields.length || fields.some(k => !containsValue(data, r.payload[k]))) throw new Error('Recovery lacks matching original content; inspect task/full before binding');
  }
  if (r.payload.voice_id && !containsValue(data, r.payload.voice_id) && !containsValue(data, r.payload.voice_id.replace(/^[^_]+_/, ''))) throw new Error('Recovered task voice mismatch');
  const target = path.join(ROOT, 'tasks', taskId + '.json');
  if (await exists(target) && (await readJSON(target)).requestId !== requestId) throw new Error('Task is already bound to another request');
  const record = { ...r, taskId, out: path.join(ROOT, 'pilot', 'raw', r.assetId), provider: r.provider || r.payload.voice_id?.split('_')[0] || (r.kind === 'music' ? 'suno' : 'elevenlabs'), model: r.model || 'not-disclosed-by-reseller', created_utc: r.utc };
  await locked(async () => {
    const s = await state();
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
  const record = supplied || (await exists(rp) ? await readJSON(rp) : null);
  const started = Date.now();
  for (;;) {
    const response = await get('/v1/task/' + encodeURIComponent(taskId));
    const data = response.data && typeof response.data === 'object' ? response.data : response;
    await fs.mkdir(path.join(ROOT, 'responses'), { recursive: true });
    await fs.writeFile(path.join(ROOT, 'responses', taskId + '.json'), JSON.stringify(response, null, 2));
    const status = data.status ?? response.status;
    const terminal = ['done', 'completed', 'success', 'failed', 'error', 'cancelled'].includes(status);
    const observedCost = data.credit_cost ?? response.credit_cost;
    if (observedCost != null && (String(observedCost).trim() === '' || !Number.isFinite(Number(observedCost)) || Number(observedCost) < 0)) throw new Error('Invalid task credit cost; reservation retained');
    // Signed assets take precedence even if cost/balance reconciliation later fails.
    let downloaded = [], downloadError;
    try { downloaded = record ? await download(record, data) : []; } catch (e) { downloadError = e; }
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
    // Audio can be ready while the bundled speech-to-text is still processing.
    // Retrieve signed URLs immediately rather than waiting for terminal status.
    if (['done', 'completed', 'success', 'failed', 'error', 'cancelled'].includes(status)) {
      const costValue = data.credit_cost ?? response.credit_cost;
      if (costValue == null || !Number.isFinite(Number(costValue))) throw new Error('Task complete but actual cost unknown; reservation retained');
      const cost = Number(costValue);
      return { taskId, status, cost, files: downloaded, data };
    }
    if (!wait) return { taskId, status, files: downloaded, data };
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
