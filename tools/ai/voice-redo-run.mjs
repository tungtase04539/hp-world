// Resumable voice-redo session. Uses ai33's secret reader, global 100k cap and queue lock.
import fs from 'node:fs/promises';
import path from 'node:path';
import { create, task, ROOT } from './ai33.mjs';

const file = process.argv[2];
if (!file) throw Error('Usage: node tools/ai/voice-redo-run.mjs JOBS.json');
const jobs = JSON.parse(await fs.readFile(file, 'utf8'));
if (jobs.some(j => !/^redo_/.test(j.assetId))) throw Error('Only voice-redo jobs are supported');
let results = [];
try { results = JSON.parse(await fs.readFile(file + '.results.json', 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
const save = () => fs.writeFile(file + '.results.json', JSON.stringify(results, null, 2) + '\n');
const terminal = r => ['done', 'error', 'failed', 'deleted'].includes(r.status);
async function finish(r) {
  while (!terminal(r)) {
    Object.assign(r, await task(r.taskId, { wait: false }));
    await save();
    if (!terminal(r)) await new Promise(resolve => setTimeout(resolve, 3000));
  }
  if (r.status !== 'done' || !r.files?.length) throw Error(`Inspect terminal task ${r.taskId}`);
}
// Drain previously accepted tasks even if the prior runner hit its old casual-session cap.
for (const r of results) {
  const job = jobs.find(j => j.assetId === r.assetId);
  if (!job || JSON.stringify(job.payload) !== JSON.stringify(r.payload)) throw Error('Recorded payload differs');
  r.job = job;
  await finish(r);
}
for (let offset = 0; offset < jobs.length; offset += 3) {
  const batch = jobs.slice(offset, offset + 3);
  for (const job of batch) {
    if (results.some(r => r.assetId === job.assetId)) continue;
    const budget = JSON.parse(await fs.readFile(path.join(ROOT, 'budget.json'), 'utf8'));
    let spent = 0;
    for (const name of await fs.readdir(path.join(ROOT, 'tasks'))) {
      const record = JSON.parse(await fs.readFile(path.join(ROOT, 'tasks', name), 'utf8'));
      if (record.assetId?.startsWith('redo_')) spent += Number(budget.tasks[record.taskId] || 0);
    }
    const reserved = Object.values(budget.reservations).filter(r => r.assetId?.startsWith('redo_')).reduce((n, r) => n + r.estimate, 0);
    const estimate = [...job.payload.text].length * 4 + 100;
    if (spent + reserved + estimate > 8000) throw Error('Voice-redo session cap 8000 exceeded');
    const r = await create('tts', job.payload, { assetId: job.assetId, estimate,
      budget: Math.min(100000, budget.spent + 8000 - spent),
      out: path.join(ROOT, 'pilot/voice_redo/raw', job.assetId), model: 'eleven_v3' });
    results.push({ ...r, job });
    await save();
  }
  for (const job of batch) {
    const r = results.find(r => r.assetId === job.assetId);
    await finish(r);
    console.log(r.assetId, r.status, r.cost, r.files.length);
  }
}
