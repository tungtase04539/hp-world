import test from 'node:test';
import {offGraph} from '../../tools/qa/i1_offgraph.mjs';
const integrationEdge=p=>/^(?:js\/v2\/integration\/|server\/src\/game\/v2\/(?:integration|features)\/)/.test(p);
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url),g4='js/shared/v2/jobs/food/';
function files(dir){return readdirSync(new URL(dir,root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+e.name+'/'):e.isFile()?[dir+e.name]:[]);}

const G4D_MOUNTS=['js/jobs4/food/banh_da_cua.js','js/jobs4/food/banh_mi_que.js'];
test('G4a flag-off has no imports from existing client/server/entry paths',()=>{
 const G4F_ADAPTERS=['server/src/game/jobs4/food.js','js/v2/solo/food.js'];
 for(const p of [...files('js/'),...files('server/src/'),'index.html']){
  // mount js/jobs4/food/ (G4c, G4d) import replay thuần từ shared; mọi tệp khác vẫn bị quét
  if(integrationEdge(p)||p.startsWith(g4)||p.startsWith('js/jobs4/food/')||G4D_MOUNTS.includes(p)||G4F_ADAPTERS.includes(p)||!/\.(?:js|mjs|html)$/.test(p))continue;
  const text=readFileSync(new URL(p,root),'utf8');
  assert.doesNotMatch(text,/(?:import\s*(?:\([^)]*|[^;\n]*)|export[^;\n]*from\s*)['"][^'"]*(?:jobs\/food\/|jobs_food\.json|G4_FOOD_CONTRACTS)/,p);
 }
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

test('G4A I1 incoming edges stay behind the verified off graph',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 assert.deepEqual(offGraph().files.filter(isFood),[]);
});

test('G4A I1 synthetic eager default import is rejected',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 const read=file=>readFileSync(new URL(file,root),'utf8');
 const eager=offGraph(undefined,{readFile:file=>read(file)+(file==='js/main.js'?"\nimport './jobs4/food/index.js';\n":'')});
 assert.ok(eager.edges.some(edge=>edge.file==='js/main.js'&&edge.target==='js/jobs4/food/index.js'&&!edge.gated));
 assert.throws(()=>assert.deepEqual(eager.files.filter(isFood),[]),assert.AssertionError);
});
