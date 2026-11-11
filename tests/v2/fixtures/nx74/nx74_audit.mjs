import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {scanBrandText} from '../../../../tools/ci_brand_grep.mjs';

const out=path.resolve(process.argv[2]),base=process.argv[3];
if(!out||!base)throw Error('usage: nx74_audit.mjs <evidence-dir> <base>');
const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:30000});
const changed=[...new Set([...git(['diff','--name-only',base]).trim().split('\n'),...git(['ls-files','--others','--exclude-standard']).trim().split('\n')])].filter(Boolean);
const allowed=f=>/^(?:tests\/v2\/g12_(?:registration|server|schedule)\.test\.mjs|tests\/v2\/nx74_npc_test_isolation\.test\.mjs|tests\/v2\/fixtures\/nx74\/[^\n]+|docs\/NX74_REPORT\.md)$/.test(f);
const scope=changed.map(file=>({file,allowed:allowed(file),regular:fs.lstatSync(file).isFile()}));
const brand=changed.map(file=>({file,...scanBrandText(file,fs.readFileSync(file,'utf8'))}));
const checks=[
 ['js/v2/solo/npc.js','export\\s+(?:const|function)\\s+createNpcSolo\\b'],
 ['server/src/db/db.js','export async function createDb'],
 ['server/src/db/migrate.js','export async function migrate'],
 ['tests/v2/g12_registration.test.mjs','G12 partial failure/stop is idempotent'],
 ['tests/v2/g12_server.test.mjs','G12 fresh DB authority'],
 ['tests/v2/g12_schedule.test.mjs','G12 generation is byte identical twice'],
 ['js/shared/v2/npc_schedule.js','export\\s+(?:const|function)\\s+npcStateAt\\b'],
 ['js/shared/v2/npc_schedule.js','export\\s+(?:const|function)\\s+npcsNear\\b'],
 ['server/src/game/npc_rel.js','export\\s+(?:const|function)\\s+createNpcRel\\b'],
 ['server/src/game/v2/features/npc80.js','export async function register\\b'],
 ['tools/ci_brand_grep.mjs','export function scanBrandText'],
 ['docs/NX74_REPORT.md','^STATUS:\\s*(GO|PARTIAL|NO-GO)(?::.*)?\\s*$'],
].map(([file,pattern])=>({file,pattern,ok:new RegExp(pattern,'m').test(fs.readFileSync(file,'utf8'))}));
const old=JSON.parse(fs.readFileSync(path.join(out,'unchanged-base-hashes.json'),'utf8'));
const immutable=Object.entries(old).map(([file,expected])=>({file,expected,actual:createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
const hashes={count:immutable.length,unchanged:immutable.every(r=>r.actual===r.expected),changed:immutable.filter(r=>r.actual!==r.expected)};
function calls(source){const result=[];for(const match of source.matchAll(/assert\.[a-zA-Z]+\(/g)){let depth=1,i=match.index+match[0].length;for(;i<source.length&&depth;i++){if(source[i]==='(')depth++;if(source[i]===')')depth--;}result.push({text:source.slice(match.index,i),line:source.slice(0,match.index).split('\n').length});}return result;}
const assertions={};
for(const file of changed.filter(f=>/^tests\/v2\/g12_/.test(f))){
 const original=calls(git(['show',base+':'+file])),final=calls(fs.readFileSync(file,'utf8'));
 const fixture='tests/v2/fixtures/nx74/nx74_host.mjs',moved=calls(fs.readFileSync(fixture,'utf8'));
 assertions[file]=original.map(row=>{const retained=final.find(f=>f.text===row.text),adapter=moved.find(f=>f.text===row.text);return {baseLine:row.line,assertion:row.text,retained:!!retained||!!adapter,file:retained?file:fixture,line:(retained??adapter)?.line};});
}
const contracts={checks,logGate:{pattern:'^NOIBO_MERGED G12c\\s',verification:'host-owned; flattened root has no ancestor log'},lastLine:fs.readFileSync('docs/NX74_REPORT.md','utf8').trimEnd().split('\n').at(-1)};
for(const [name,data] of Object.entries({scope,brand,contracts,'unchanged-hashes':hashes,'assertion-map':assertions}))fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2)+'\n');
const ok=scope.every(r=>r.allowed&&r.regular)&&brand.every(r=>r.hits.length===0)&&checks.every(r=>r.ok)&&hashes.unchanged&&Object.values(assertions).flat().every(r=>r.retained);
console.log(JSON.stringify({ok,changed:changed.length,brandHits:brand.reduce((n,r)=>n+r.hits.length,0),contracts:checks.filter(r=>r.ok).length,immutable:hashes,assertions:Object.values(assertions).flat().length}));
if(!ok)process.exitCode=1;
