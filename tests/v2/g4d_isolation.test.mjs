import test from 'node:test';
import {offGraph} from '../../tools/qa/i1_offgraph.mjs';
const integrationEdge=p=>/^(?:js\/v2\/integration\/|server\/src\/game\/v2\/(?:integration|features)\/)/.test(p);
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url);
const own=['js/shared/v2/jobs/food/banh_da_cua.js','js/shared/v2/jobs/food/banh_mi_que.js','js/jobs4/food/banh_da_cua.js','js/jobs4/food/banh_mi_que.js'];
test('G4d flag off: no external game/server/phone entry imports pair modules',()=>{
 for(const f of own)assert.ok(fs.existsSync(new URL(f,root)),f);
 function scan(dir){for(const d of fs.readdirSync(new URL(dir,root),{withFileTypes:true})){const f=dir+'/'+d.name;if(d.isDirectory())scan(f);else if(/\.(?:js|mjs|html)$/.test(f)&&!own.includes(f)&&!integrationEdge(f)&&!f.startsWith('js/jobs4/food/')&&!f.startsWith('js/shared/v2/jobs/food/')&&!f.startsWith('tools/qa/')){
  const s=fs.readFileSync(new URL(f,root),'utf8');
  assert.doesNotMatch(s,/(?:import|export)[^;\n]*(?:food\/banh_da_cua|food\/banh_mi_que)(?:\.js)?['"]/u,f);
 }}}
 scan('js');scan('server/src');assert.doesNotMatch(fs.readFileSync(new URL('index.html',root),'utf8'),/food\/banh_(?:da_cua|mi_que)\.js/);
});
test('G4d pure shared modules, frozen exports, inert mount imports',async()=>{
 for(const f of own){const s=fs.readFileSync(new URL(f,root),'utf8');assert.doesNotMatch(s,/\b(?:fetch|localStorage|setInterval|setTimeout|requestAnimationFrame)\s*\(/,f);
  if(f.includes('/shared/'))assert.doesNotMatch(s,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/,f);
  const mod=await import(new URL(f,root));for(const [k,v]of Object.entries(mod))if(v&&['object','function'].includes(typeof v))assert.ok(Object.isFrozen(v),f+':'+k);
 }
});
test('G4d immutable G0 contracts remain byte-identical to dispatch',()=>{
 const pins=JSON.parse(fs.readFileSync(new URL('./fixtures/g4d_pins.json',import.meta.url)));
 assert.ok(own.every(f=>fs.existsSync(new URL(f,root))));
 for(const [f,hash]of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(new URL(f,root))).digest('hex'),hash,f);
});

test('G4d no entrypoint imports any jobs4/food/ module',()=>{
 const re=/jobs4\/food\//u;
 function scan(dir){for(const d of fs.readdirSync(new URL(dir,root),{withFileTypes:true})){const f=dir+'/'+d.name;if(integrationEdge(f)||f.startsWith('js/jobs4/food/'))continue;if(d.isDirectory())scan(f);else if(/\.(?:js|mjs|html)$/.test(f))assert.doesNotMatch(fs.readFileSync(new URL(f,root),'utf8'),re,f);}}
 scan('js');scan('server/src');assert.doesNotMatch(fs.readFileSync(new URL('index.html',root),'utf8'),re);
});

test('G4D I1 incoming edges stay behind the verified off graph',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 assert.deepEqual(offGraph().files.filter(isFood),[]);
});

test('G4D I1 synthetic eager default import is rejected',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 const read=file=>fs.readFileSync(new URL(file,root),'utf8');
 const eager=offGraph(undefined,{readFile:file=>read(file)+(file==='js/main.js'?"\nimport './jobs4/food/index.js';\n":'')});
 assert.ok(eager.edges.some(edge=>edge.file==='js/main.js'&&edge.target==='js/jobs4/food/index.js'&&!edge.gated));
 assert.throws(()=>assert.deepEqual(eager.files.filter(isFood),[]),assert.AssertionError);
});
