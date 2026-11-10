import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {audit,extract,checkTargets,insertedTexts,files,webgl1Matches,parse,walk} from '../tools/gfx/patch_audit.mjs';
import {applyHunks} from '../tools/gfx/apply_migration.mjs';
const root=path.resolve(process.env.X0A_TEST_TREE||fileURLToPath(new URL('..',import.meta.url))),target='186';
const manifest=()=>JSON.parse(fs.readFileSync(path.join(root,'docs/gfx/X0a_migration.json'),'utf8'));
test('X0a target revision',async()=>assert.equal((await import(pathToFileURL(path.join(root,'lib/three.module.js')).href)).REVISION,target));
test('X0a all static shader targets exist',async()=>{
 const r=await audit({three:path.join(root,'lib/three.module.js'),tree:root});assert.deepEqual(r.targets.filter(t=>t.status==='missing'),[]);
 assert.equal(r.revision,target);assert.equal(r.resolution,'complete');assert.deepEqual(r.unresolved,[]);
 for(const [file,line,producer]of [
  ['js/gfx/surfaces/ground.js',12,'js/landuse.js'],
  ['js/gfx/surfaces/road.js',38,'js/roadtex.js'],
  ['js/gfx/surfaces/road.js',43,'js/roadtex.js'],
  ['js/gfx/surfaces/road.js',52,'js/roadtex.js'],
  ['js/cityx_materials.js',50,'js/citygen.js'],
  ['js/act3d/chess-fx.js',21,'js/post.js'],
 ]){
  const row=r.targets.find(t=>t.file===file&&t.line===line);assert.equal(row?.status,'self',file+':'+line);
  assert.ok(row.provenance.producers.some(p=>p.file===producer&&p.line>0&&p.role==='transform'),JSON.stringify(row));
  assert.deepEqual(row.provenance.consumer,{file,line,receiver:row.receiver});assert.match(row.provenance.ordering,/input before consumer/);
 }
 const ground=r.targets.find(t=>t.file==='js/gfx/surfaces/ground.js'&&t.line===12);
 assert.ok(ground.provenance.producers.some(p=>p.role==='hook call'&&p.file===ground.file&&p.line===10));
 const ink=r.targets.find(t=>t.file==='js/act3d/chess-fx.js'&&t.line===21);
 assert.ok(ink.provenance.producers.some(p=>p.file==='js/main.js'&&p.line===125&&p.activation?.some(a=>a.file==='js/main.js'&&a.line===945)));
});
test('X0a WebGL2 only, deferred owner text is explicit',()=>{
 let hunks=[];try{hunks=manifest();}catch{}
 const bad=[];for(const f of files(path.join(root,'js'))){const src=fs.readFileSync(f,'utf8'),file=path.relative(root,f);for(const m of webgl1Matches(src)){
  const covered=/^js\/(traffic[^/]*|device)\.js$/.test(file)&&hunks.some(h=>h.file===file&&h.status==='deferred'&&src.includes(h.before)&&m.offset>=src.indexOf(h.before)&&m.offset<src.indexOf(h.before)+h.before.length);
  if(!covered)bad.push({file,...m});
 }}assert.deepEqual(bad,[]);
});
test('X0a KTX2 transitive imports and basis license are shipped',()=>{
 const seen=new Set(),visit=file=>{assert.ok(file.startsWith(path.join(root,'lib')+path.sep));assert.ok(fs.existsSync(file),file);if(seen.has(file))return;seen.add(file);walk(parse(fs.readFileSync(file,'utf8')),n=>{if((n.type==='ImportDeclaration'||n.type==='ExportNamedDeclaration'||n.type==='ExportAllDeclaration')&&n.source){const s=n.source.value;const next=s==='three'?path.join(root,'lib/three.module.js'):s.startsWith('.')?path.resolve(path.dirname(file),s):null;assert.ok(next,`unresolved ${s}`);visit(next);}});};
 visit(path.join(root,'lib/jsm/loaders/KTX2Loader.js'));
 for(const name of ['basis_transcoder.js','basis_transcoder.wasm','LICENSE'])assert.ok(fs.statSync(path.join(root,'lib/jsm/libs/basis',name)).size>0);
 assert.match(fs.readFileSync(path.join(root,'lib/jsm/libs/basis/LICENSE'),'utf8'),/Apache License/);
});
test('X0a applied manifest agrees with current tree',()=>{for(const h of manifest().filter(h=>h.status==='applied')){const src=fs.readFileSync(path.join(root,h.file),'utf8');assert.ok(src.includes(h.after),h.id+' after absent');assert.ok(!src.includes(h.before),h.id+' before remains');}});
test('X0a extractor literal, regex, self and dynamic fixtures',()=>{
 const src=fs.readFileSync(new URL('./fixtures/gfx_patch_audit/edits.js',import.meta.url),'utf8');const t=extract(src);
 const r=checkTargets(t,{ShaderChunk:{common:'',map_fragment:''},ShaderLib:{basic:{vertexShader:'#include <common>',fragmentShader:'#include <map_fragment>'}}},insertedTexts(src,'fixture'));
 assert.deepEqual(r.map(t=>t.status),['found','found','self','dynamic']);assert.equal(r[1].regex.pattern,'#include <map_fragment>');
 const missing=checkTargets(extract("s.vertexShader=s.vertexShader.replace('definitely absent','x');"),{ShaderChunk:{common:'other text'},ShaderLib:{}});assert.equal(missing[0].status,'missing');assert.ok(missing[0].hint);
});
test('X0a exact anchors: clean, missing and ambiguous; conflict is atomic',()=>{
 const tree=fs.mkdtempSync(path.join(os.tmpdir(),'x0a-')),file=path.join(tree,'a.js'),h={id:'fixture',file:'a.js',group:'free',status:'applied',before:'old();',after:'newCall();'};
 try{fs.writeFileSync(file,'old();');assert.equal(applyHunks({tree,hunks:[h],apply:false}).conflicts.length,0);assert.equal(fs.readFileSync(file,'utf8'),'old();');assert.equal(applyHunks({tree,hunks:[h],apply:true}).conflicts.length,0);assert.equal(fs.readFileSync(file,'utf8'),'newCall();');assert.equal(applyHunks({tree,hunks:[h]}).conflicts[0].reason,'missing anchor');fs.writeFileSync(file,'old();old();');assert.equal(applyHunks({tree,hunks:[h],apply:true}).conflicts[0].reason,'ambiguous anchor');assert.equal(fs.readFileSync(file,'utf8'),'old();old();');}finally{fs.rmSync(tree,{recursive:true,force:true});}
});
test('X0a idle worker direct Three URL also resolves the split core',async()=>{
 const {Worker}=await import('node:worker_threads');
 const scheduler=fs.readFileSync(path.join(root,'js/lm/idle_build.js'),'utf8');
 assert.ok(scheduler.includes("if(spec==='three')target=new URL('../lib/three.module.js',base).href;"));
 const base=pathToFileURL(path.join(root,'js/')).href;
 const source=`import {parentPort} from 'node:worker_threads';import(new URL('../lib/three.module.js',${JSON.stringify(base)})).then(T=>parentPort.postMessage({revision:T.REVISION,v:new T.Vector3(1,2,3).toArray()}));`;
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)),{execArgv:[]});
 try{const message=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);});assert.deepEqual(message,{revision:target,v:[1,2,3]});}finally{await worker.terminate();}
});
test('X0a extractor tracks aliases, replaceAll, split/join and global assignments',()=>{
 const source="const C=THREE.ShaderChunk; const local=shader.vertexShader; const target='#include <common>'; local.replaceAll(target,'A'); local.split(/#include <map_fragment>/).join('B'); C.common=C.common+'X'; THREE.ShaderLib.basic.fragmentShader='Y';";
 const r=extract(source);assert.deepEqual(r.map(t=>t.operation),['replaceAll','split','assignment','assignment']);assert.equal(r[0].target,'#include <common>');assert.equal(r[1].regex.pattern,'#include <map_fragment>');
 const missing=checkTargets(extract("s.vertexShader=s.vertexShader.replace('#include <gone>','#include <gone>');"),{ShaderChunk:{},ShaderLib:{}},insertedTexts("s.vertexShader=s.vertexShader.replace('#include <gone>','#include <gone>');",'fixture'));
 assert.equal(missing[0].status,'missing');
});
test('NX14 real ground target producer and previous-hook mutations stay missing',async()=>{
 const T=await import(pathToFileURL(path.join(root,'lib/three.module.js')).href),file='js/gfx/surfaces/ground.js';
 const sources=new Map(files(path.join(root,'js')).map(f=>[path.relative(root,f).split(path.sep).join('/'),fs.readFileSync(f,'utf8')]));
 const original=sources.get(file),run=(source,producer=sources.get('js/landuse.js'))=>{
  const context={sources:new Map(sources).set(file,source).set('js/landuse.js',producer)};
  return checkTargets(extract(source,file,context),T,[]).find(t=>t.line===12);
 };
 assert.equal(run(original).status,'self');
 assert.equal(run(original.replace(".replace('vec3 luClass(float c,'", ".replace('vec3 absentLuClass(float c,'")).status,'missing');
 assert.equal(run(original,sources.get('js/landuse.js').replace('vec3 luClass(float c,','vec3 renamedLuClass(float c,')).status,'missing');
 assert.equal(run(original.replace('prev.call(mat,sh,r);','')).status,'missing');
});
test('X0a WebGL1 scan excludes comments and ordinary shader/asset strings',()=>{
 assert.deepEqual(webgl1Matches("// isWebGL2 gl1\nconst a='base64gl1'; const b='texture2D(map, uv)';"),[]);
 assert.equal(webgl1Matches("const skinGL1=x=>x; canvas.getContext('webgl');").length,2);
});
test('X0a runtime audit restores live material userData and captured shader arrays',async()=>{
 const {runInNewContext}=await import('node:vm'),T=await import(pathToFileURL(path.join(root,'lib/three.module.js')).href);
 const source=fs.readFileSync(new URL('../tools/gfx/patch_audit_runtime.mjs',import.meta.url),'utf8').replace('export async function','async function').replace("await import('/lib/three.module.js')",'globalThis.TEST_THREE');
 const scene=new T.Scene();
 const sandbox={TEST_THREE:T,window:{__hp:{scene,renderer:{}}}};
 const code=source+`;const saved=[],material={type:'MeshBasicMaterial',name:'fixture',userData:{keep:1},onBeforeCompile(s){saved.push(s);material.userData.shader=s;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\\n// fixture');}};window.__hp.scene.traverse=fn=>fn({material});auditRuntime().then(r=>({misses:r.misses.length,errors:r.errors.length,tested:r.tested.length,kept:saved.length,keys:Object.keys(material.userData)}));`;
 const result=await runInNewContext(code,sandbox);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{misses:0,errors:0,tested:1,kept:0,keys:['keep']});
});
test('X0a unsupported browser explains WebGL2 and probes only a temporary canvas',async()=>{
 const {runInNewContext}=await import('node:vm');
 const src=fs.readFileSync(path.join(root,'js/main.js'),'utf8'),begin=src.indexOf('const _probe ='),end=src.indexOf("_probeGL.getExtension('WEBGL_lose_context')?.loseContext();",begin);
 assert.ok(begin>=0&&end>begin);const probe=src.slice(begin,end+"_probeGL.getExtension('WEBGL_lose_context')?.loseContext();".length),calls=[],document={body:{innerHTML:''},createElement:tag=>({getContext:kind=>{calls.push([tag,kind]);return null;}})};
 assert.throws(()=>runInNewContext(probe,{document}),/WebGL2/);
 assert.deepEqual(calls,[['canvas','webgl2']]);assert.match(document.body.innerHTML,/<h2>Trình duyệt không hỗ trợ WebGL2<\/h2>/);
 assert.ok(document.body.innerHTML.indexOf('cần WebGL2')<document.body.innerHTML.indexOf('Browser does not support WebGL2'));
 let lost=0;runInNewContext(probe,{document:{createElement:()=>({getContext:()=>({getExtension:()=>({loseContext:()=>lost++})})})}});assert.equal(lost,1);
});
