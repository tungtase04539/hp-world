await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const root=fileURLToPath(new URL('../',import.meta.url));
const include='    {"glob": "content/places/info.json", "why": "LMSIGN1: original bilingual landmark reader; research sources stay off the client"},\n';
const hvt1='    {"glob": "content/traffic/hvt_turnaround.json", "why": "HVT1: original bilingual construction boundary and return sign"},\n'; // HVT1 owner: package the minimum turnaround sign.
test('LMSIGN1 regression: exactly the authorized reader include, all other manifest bytes pinned',()=>{
  assert.ok(gitHas('57cb59fe3c602c21d1eb1fe8c75a18487340520d'),'required dispatch pin; never skip');
  const file='tools/pages_manifest.json',current=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  const base=execFileSync('git',['show','57cb59fe3c602c21d1eb1fe8c75a18487340520d:'+file],{cwd:root,encoding:'utf8',timeout:10000});
  assert.equal(current.split(include).length,2,'one literal reader include, never a wildcard');
  assert.equal(current,base.replace('  "include": [\n','  "include": [\n'+hvt1+include),'only the two owner-authorized literal content rows change');
});
