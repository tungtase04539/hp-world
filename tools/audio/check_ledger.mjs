import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function expectedStatus(entry, manifest) {
  const enabled = manifest.production === true && manifest.approvedKinds.includes(entry.kind) && manifest.enabledKinds.includes(entry.kind)
    && (entry.kind !== 'voice' || manifest.enabledRoles.includes(entry.role));
  if (!enabled) return entry.kind === 'music' ? 'disabled (owner 31/10: no rights evidence)' : 'disabled';
  return entry.kind === 'voice' ? 'enabled (chủ dự án duyệt toàn bộ 31/10/2026)' : 'enabled (owner 27/10/2026)';
}
export function checkLedger(manifest, rows) {
  const errors=[],seen=new Map();
  for(const row of rows){
    if(seen.has(row.id))errors.push(`Duplicate ledger id: ${row.id}`);
    seen.set(row.id,row);
    if(row.rights==='CC0-1.0'&&row.provider)errors.push(`CC0 has AI provider: ${row.id}`);
  }
  for(const entry of manifest.entries){
    const row=seen.get(entry.id);
    if(!row){errors.push(`Missing ledger id: ${entry.id}`);continue;}
    const expected=expectedStatus(entry,manifest);
    if(row.status!==expected)errors.push(`${entry.id}: status ${JSON.stringify(row.status)}, expected ${JSON.stringify(expected)}`);
    if(row.sha256!==entry.full.sha256)errors.push(`${entry.id}: full blob SHA differs from ledger`);
  }
  for(const id of seen.keys())if(!manifest.entries.some(e=>e.id===id))errors.push(`Unknown ledger id: ${id}`);
  return errors;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=new URL('../../',import.meta.url);
  const manifest=JSON.parse(fs.readFileSync(new URL('content/audio/manifest.json',root),'utf8'));
  const rows=fs.readFileSync(new URL('content/audio/provenance.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
  const errors=checkLedger(manifest,rows);
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
  else console.log(`Audio ledger OK: ${rows.length} ids, matching production/role status and full SHA; music OFF=${!manifest.enabledKinds.includes('music')}.`);
}
