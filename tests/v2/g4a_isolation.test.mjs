import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {offGraph} from '../../tools/qa/i1_offgraph.mjs';
const root=new URL('../../',import.meta.url),g4='js/shared/v2/jobs/food/';
function files(dir){return readdirSync(new URL(dir,root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+e.name+'/'):e.isFile()?[dir+e.name]:[]);}

const G4D_MOUNTS=['js/jobs4/food/banh_da_cua.js','js/jobs4/food/banh_mi_que.js'];
test('G4a flag-off has no imports from existing client/server/entry paths',()=>{
 const G4F_ADAPTERS=['server/src/game/jobs4/food.js','js/v2/solo/food.js'];
 for(const p of [...files('js/'),...files('server/src/'),'index.html']){
  // mount js/jobs4/food/ (G4c, G4d) import replay thuần từ shared; mọi tệp khác vẫn bị quét
  if(p.startsWith(g4)||p.startsWith('js/jobs4/food/')||G4D_MOUNTS.includes(p)||G4F_ADAPTERS.includes(p)||
    ['js/v2/integration/','server/src/game/v2/integration/','server/src/game/v2/features/'].some(prefix=>p.startsWith(prefix))||!/\.(?:js|mjs|html)$/.test(p))continue;
  const text=readFileSync(new URL(p,root),'utf8');
  assert.doesNotMatch(text,/(?:import\s*(?:\([^)]*|[^;\n]*)|export[^;\n]*from\s*)['"][^'"]*(?:jobs\/food\/|jobs_food\.json|G4_FOOD_CONTRACTS)/,p);
 }
 const graph=offGraph(fileURLToPath(root));
 const eager=offGraph(fileURLToPath(root),{readFile:p=>{
  const text=readFileSync(new URL(p,root),'utf8');
  return p==='js/main.js'?text+"\nimport './shared/v2/jobs/food/index.js';\n":text;
 }});
 assert.ok(eager.files.some(p=>p.startsWith(g4)),'an eager default-graph import must violate isolation');
 assert.ok(graph.gated.every(row=>row.ok),'every excluded v2 gate must be verified');
 assert.deepEqual(graph.files.filter(p=>p.startsWith(g4)),[]);
});

test('G4a importing rules adds no globals, timers or listeners',()=>{
 const code=`
 const names=Reflect.ownKeys(globalThis),calls=[];
 for(const k of ['setTimeout','setInterval','setImmediate','addEventListener'])globalThis[k]=()=>{calls.push(k);throw Error(k)};
 const eventAdd=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=()=>{calls.push('event');throw Error('event')};
 const before=Reflect.ownKeys(globalThis);
 for(const name of ['catalog','recipes','common'])await import('./${g4}'+name+'.js');
 EventTarget.prototype.addEventListener=eventAdd;
 if(calls.length||JSON.stringify(before)!==JSON.stringify(Reflect.ownKeys(globalThis)))throw Error('import side effects: '+calls);
 console.log('PASS no G4 import side effects');`;
 const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:fileURLToPath(root),encoding:'utf8',timeout:15000});
 assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PASS no G4 import side effects/);
});
