import * as HPW from './env.mjs';
import fs from 'node:fs';
const d = `${HPW.HPW_WORK}/phaseD/`;
function dedupe(f, keep) {
  const seen = new Set();
  const out = fs.readFileSync(f, 'utf8').split('\n').filter(l => {
    if (!l.includes('XB2cHFUFU')) return true;
    const k = keep(l);
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
  fs.writeFileSync(f, out.join('\n'));
}
dedupe(d + 'jobs/BACKLOG_FU.md', l => l);
{
  let seenM = false;
  const f = d + 'final_gate.log';
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').filter(l => {
    if (!l.startsWith('NOIBO_MERGED XB2cHFUFU')) return true;
    if (seenM) return false;
    seenM = true; return true;
  }).join('\n'));
}
// QUYET_DINH_DEM: keep only the line carrying the merge sha
const f = d + 'jobs/QUYET_DINH_DEM.md';
const lines = fs.readFileSync(f, 'utf8').split('\n');
let kept = false;
fs.writeFileSync(f, lines.filter(l => {
  if (!l.includes('gộp box/XB2cHFUFU')) return true;
  if (kept || !l.includes('7a2fcf1a')) return false;
  kept = true; return true;
}).join('\n'));
console.log('done');
