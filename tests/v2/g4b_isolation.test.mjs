import test from 'node:test';
import {offGraph} from '../../tools/qa/i1_offgraph.mjs';
const integrationEdge=p=>/^(?:js\/v2\/integration\/|server\/src\/game\/v2\/(?:integration|features)\/)/.test(p);
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createFoodPresentation } from '../../js/jobs4/food/presentation.js';

const root=new URL('../../',import.meta.url);
const files=['presentation','servings','kitchen_line','stages','camera','hud'].map(n=>`js/jobs4/food/${n}.js`);
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);

test('G4b flag off: no incoming production edge and no G4a/G2/G14/world imports',()=>{
  assert.equal(typeof createFoodPresentation,'function');
  for(const dir of ['js','server/src'])for(const p of walk(fileURLToPath(new URL(dir,root)))){
    const rel=path.relative(new URL('.',root).pathname,p);if(integrationEdge(rel)||rel.startsWith('js/jobs4/food/'))continue;
    if(!/\.(?:js|mjs)$/.test(p))continue;
    const s=fs.readFileSync(p,'utf8');assert.doesNotMatch(s,/(?:import|export)[\s\S]{0,150}(?:jobs4\/food\/|jobs_food_look)/,rel);
  }
  assert.doesNotMatch(fs.readFileSync(new URL('index.html',root),'utf8'),/jobs4\/food|jobs_food_look/);
  for(const p of files){const s=fs.readFileSync(new URL(p,root),'utf8');for(const m of s.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)/g))assert.ok(m[1]==='three'||m[1].startsWith('three/addons/')||/^\.\/[^/]+\.js$/.test(m[1])||(p==='js/jobs4/food/presentation.js'&&s.startsWith("import('../../audio/job_sfx.js')",m.index)),p+':'+m[1]);assert.doesNotMatch(s,/localStorage|sessionStorage|fetch\s*\(|Date\.now|Math\.random|innerHTML/);}
});

test('G4b import time has no DOM/global/listener/timer effects',()=>{
  const script=`
    // The host already owns Three. Exclude its one-time engine revision marker
    // from the G4 factory boundary, then forbid every ambient browser access.
    await import('three');
    const before=new Set(Reflect.ownKeys(globalThis));
    const forbidden=()=>{throw Error('import_time_effect')};
    for(const k of ['document','window','navigator'])Object.defineProperty(globalThis,k,{configurable:true,get:forbidden});
    globalThis.setTimeout=forbidden;globalThis.setInterval=forbidden;globalThis.requestAnimationFrame=forbidden;
    globalThis.addEventListener=forbidden;
    for(const file of ${JSON.stringify(files)})await import('./'+file);
    const added=Reflect.ownKeys(globalThis).filter(k=>!before.has(k)&&!['requestAnimationFrame','addEventListener'].includes(k));
    if(added.length)throw Error('new_globals:'+added);
  `;
  const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',script],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);
});

test('G4b lazy CSS and isolated reusable stage stay scoped and free of text SVG',()=>{
  const css=fs.readFileSync(new URL('css/v2/food.css',root),'utf8');
  assert.doesNotMatch(css,/@import|@font-face|^\s*(?:body|html|:root|\*)\s*[{,]/m);
  for(const m of css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{/g)){if(m[1].trim().startsWith('@'))continue;for(const s of m[1].split(','))assert.match(s,/\.food-/,s);}
  assert.match(css,/prefers-reduced-motion/);assert.match(css,/focus-visible/);
  const stage=fs.readFileSync(new URL('tools/qa/g4b_stage.html',root),'utf8'),shots=fs.readFileSync(new URL('tools/qa/g4b_shots.mjs',root),'utf8');
  assert.doesNotMatch(stage,/js\/main\.js|interior\/scene|localStorage/);
  for(const profile of ['T3','T2','T2M','T1','T0'])assert.ok(stage.includes(profile));
  assert.match(shots,/connectOverCDP/);assert.match(shots,/--helper/);assert.match(shots,/--out/);
  assert.doesNotMatch(shots,/chromium\.launch|video:|tracing\.start/);
});

test('G4B I1 incoming edges stay behind the verified off graph',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 assert.deepEqual(offGraph().files.filter(isFood),[]);
});

test('G4B I1 synthetic eager default import is rejected',()=>{
 const isFood=p=>p.startsWith('js/jobs4/food/')||p.startsWith('js/shared/v2/jobs/food/');
 const read=file=>fs.readFileSync(new URL(file,root),'utf8');
 const eager=offGraph(undefined,{readFile:file=>read(file)+(file==='js/main.js'?"\nimport './jobs4/food/index.js';\n":'')});
 assert.ok(eager.edges.some(edge=>edge.file==='js/main.js'&&edge.target==='js/jobs4/food/index.js'&&!edge.gated));
 assert.throws(()=>assert.deepEqual(eager.files.filter(isFood),[]),assert.AssertionError);
});
