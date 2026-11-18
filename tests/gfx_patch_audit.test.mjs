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
let auditResult;
const treeAudit=()=>auditResult??=audit({three:path.join(root,'lib/three.module.js'),tree:root});
const assertApplied=(h,src)=>{assert.ok(src.includes(h.after),h.id+' after absent');assert.ok(!src.includes(h.before),h.id+' before remains');};
test('X0a target revision',async()=>assert.equal((await import(pathToFileURL(path.join(root,'lib/three.module.js')).href)).REVISION,target));
test('X0a all static shader targets exist',async()=>{
 const r=await treeAudit();assert.deepEqual(r.targets.filter(t=>t.status==='missing'),[]);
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
 assert.ok(ink.provenance.producers.some(p=>p.file==='js/main.js'&&p.line===125&&p.activation?.some(a=>a.file==='js/main.js'&&a.line===958))); // 18/11 HFF (07e2d56af): updateCamera +11 dòng ⇒ initLife(gameCtx) 947 → 958; dòng 125 không đổi
});
test('X0a WebGL2 only, deferred owner text is explicit',()=>{
 let hunks=[];try{hunks=manifest();}catch{}
 const bad=[];for(const f of files(path.join(root,'js'))){const src=fs.readFileSync(f,'utf8'),file=path.relative(root,f).split(path.sep).join('/');for(const m of webgl1Matches(src)){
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
test('X0a applied manifest agrees with current tree',()=>{for(const h of manifest().filter(h=>h.status==='applied')){const src=fs.readFileSync(path.join(root,h.file),'utf8');assertApplied(h,src);}});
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

test('NX227 material port has a guarded authored project anchor with explicit provenance',async()=>{
 const r=await treeAudit(),file='js/interior/special/material_port.js';
 const row=r.targets.find(t=>t.file===file&&t.line===10);
 assert.equal(row?.status,'guarded',JSON.stringify(row));
 assert.equal(row.target,'float gfxExposure=');
 assert.deepEqual(row.provenance.guard,{file,line:9});
 assert.deepEqual(row.provenance.consumer,{file,line:10,receiver:'source'});
 assert.ok(row.provenance.producers.some(p=>p.file==='js/gfx/materials/city_pbr.js'&&p.line===139&&p.role==='source'),JSON.stringify(row));
 assert.ok(row.provenance.producers.some(p=>p.file==='js/gfx/materials/city_pbr.js'&&p.line===236&&p.role==='transform'),JSON.stringify(row));
 assert.ok(row.provenance.producers.every(p=>!['js/interior/home_material_port.js','js/v2/world_material_port.js'].includes(p.file)));
 assert.match(row.provenance.ordering,/guard before replace/);
 assert.match(row.provenance.scope,/not statically connected/);
 assert.equal(r.counts.guarded,1);assert.equal(r.counts.missing,0);assert.equal(r.resolution,'complete');
 assert.equal(r.targets.find(t=>t.file==='js/interior/home_material_port.js'&&t.line===13)?.status,'dynamic');
});

for(const [id,file,receiver]of [
 ['X0a-064','js/net/nametags.js','attr'],
 ['X0a-069','js/net/remote_avatars.js','ib'],
]){
 test(`NX227 ${id} keeps the public preallocated update range`,()=>{
  const src=fs.readFileSync(path.join(root,file),'utf8'),functions=[];
  walk(parse(src),n=>{if(n.type==='FunctionDeclaration'&&n.id.name==='markRange')functions.push(n);});
  assert.equal(functions.length,1,file);
  const body=src.slice(functions[0].body.start,functions[0].body.end);
  assert.ok(body.includes(`const u = ${receiver}.hpUpdateRange;`),file);
  assert.ok(body.includes(`u.count = n; ${receiver}.updateRanges[0] = u; ${receiver}.updateRanges.length = 1;`),file);
  assert.doesNotMatch(body,/_updateRange|\.\s*updateRange\b|\b(?:clearUpdateRanges|addUpdateRange)\b/,file);
  assert.match(src,/\.hpUpdateRange = \{ start: 0, count: 0 \}/,file);
 });
 test(`NX227 ${id} applied after is present exactly once and before is absent`,()=>{
  const h=manifest().find(h=>h.id===id),src=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(h);assert.equal(h.file,file);assert.equal(h.status,'applied');assert.ok(h.after.length>0);
  assert.equal(src.split(h.after).length-1,1,id+' after count');
  assertApplied(h,src);
 });
}

const fixtureText=name=>fs.readFileSync(new URL('./fixtures/gfx_patch_audit/'+name,import.meta.url),'utf8');
const fixtureThree={ShaderChunk:{map_fragment:'',common:''},ShaderLib:{basic:{fragmentShader:'#include <map_fragment>\n#include <common>'}}};
const fixtureRows=(consumer=fixtureText('guarded.js'),producer=fixtureText('producer.js'),producerFile='js/producer.js')=>{
 const context={sources:new Map([['js/consumer.js',consumer],[producerFile,producer]])};
 return checkTargets(extract(consumer,'js/consumer.js',context),fixtureThree,[]);
};
test('NX227 fixture i: guarded project helper records the independent producer and guard',()=>{
 const rows=fixtureRows();assert.equal(rows.length,1);const row=rows[0];
 assert.equal(row.status,'guarded',JSON.stringify(row));assert.equal(row.target,'float nxGuardedExposure=');
 assert.deepEqual(row.provenance.guard,{file:'js/consumer.js',line:2});
 assert.deepEqual(row.provenance.consumer,{file:'js/consumer.js',line:3,receiver:'source'});
 assert.ok(row.provenance.producers.some(p=>p.file==='js/producer.js'&&p.line===2&&p.role==='source'),JSON.stringify(row));
 assert.ok(row.provenance.producers.some(p=>p.file==='js/producer.js'&&p.line===5&&p.role==='transform'),JSON.stringify(row));
 assert.match(row.provenance.ordering,/guard before replace/);
 assert.match(row.provenance.scope,/not statically connected/);
});
test('NX227 fixture ii: the same project helper without a throw guard stays missing',()=>{
 const row=fixtureRows(fixtureText('unguarded.js'))[0];
 assert.equal(row.status,'missing');assert.equal(row.target,'float nxGuardedExposure=');assert.equal(row.provenance,undefined);
});
test('NX227 fixture iii: guarded project text without a producer stays missing',()=>{
 const row=fixtureRows(fixtureText('no_producer.js'))[0];
 assert.equal(row.status,'missing');assert.equal(row.target,'float nxAbsentExposure=');assert.equal(row.provenance,undefined);
});
test('NX227 fixture iv: an unguarded missing three anchor keeps a hint',()=>{
 const rows=fixtureRows(fixtureText('missing_three.js')),row=rows[0];assert.equal(rows.length,1);
 assert.equal(row.status,'missing');assert.equal(row.target,'#include <nxAbsentChunk>');assert.ok(row.hint);assert.equal(row.provenance,undefined);
});
test('NX227 fixture v: stale applied after still fails the manifest assertion',()=>{
 const {hunk,source}=JSON.parse(fixtureText('stale_manifest.json'));
 assert.equal(hunk.status,'applied');assert.ok(!source.includes(hunk.before));
 assert.throws(()=>assertApplied(hunk,source),{code:'ERR_ASSERTION',message:'stale-fixture after absent'});
});
test('NX227 fixture vi: another consumer reinserting the anchor is not a producer',()=>{
 const original=fixtureText('reinsertion.js');
 const split=original.replace(".replace(anchor,'float nxOther=1.0;\\n'+anchor)",".split(anchor).join('float nxOther=1.0;\\n'+anchor)");
 assert.notEqual(split,original);
 const helper="const checked=(source,anchor,value)=>source.replace(anchor,value);\n"+original.replace('.replace(anchor,',',anchor,').replace('shader.fragmentShader=shader.fragmentShader,','shader.fragmentShader=checked(shader.fragmentShader,');
 assert.notEqual(helper,original);
 for(const producer of [original,split,helper]){
  const row=fixtureRows(fixtureText('guarded.js'),producer)[0];
  assert.equal(row.status,'missing',producer);assert.equal(row.provenance,undefined);
 }
});
test('NX227 incomplete, late, caught or unrelated guards never certify a replace',()=>{
 const src=fixtureText('guarded.js'),guard="if(source.indexOf(anchor)<0||source.indexOf(anchor)!==source.lastIndexOf(anchor))throw Error('missing or ambiguous anchor');";
 assert.ok(src.includes(guard));
 const bad=[
  guard.replace('||','&&'),
  "if(source.indexOf(anchor)<0)throw Error('missing');",
  "if(source.indexOf(anchor)!==source.lastIndexOf(anchor))throw Error('ambiguous');",
  guard.replace('<0','<1'),
  guard.replace('throw Error','void Error'),
  `if(flag){${guard}}`,
  `try{${guard}}catch{}`,
  guard.replaceAll('indexOf(anchor)','indexOf(value)').replace('lastIndexOf(anchor)','lastIndexOf(value)'),
  guard+"\n source='';",
  guard+"\n ++anchor;",
 ];
 for(const replacement of bad){
  const row=fixtureRows(src.replace(guard,replacement))[0];assert.equal(row.status,'missing',replacement);
 }
 const late=src.replace(guard,'').replace('return source.replace(anchor,value);','const result=source.replace(anchor,value);'+guard+'return result;');
 assert.equal(fixtureRows(late)[0].status,'missing');
});
test('NX227 guard does not certify chunk anchors, plain literals or external producer paths',()=>{
 const src=fixtureText('guarded.js'),producer=fixtureText('producer.js'),anchor='float nxGuardedExposure=';
 const chunk='#include <nxAbsentChunk>';
 assert.equal(fixtureRows(src.replaceAll(anchor,chunk),producer.replaceAll(anchor,chunk))[0].status,'missing');
 const literal=src.replace('source.replace(anchor,value)',"source.replace('float nxGuardedExposure=',value)");
 assert.equal(fixtureRows(literal)[0].status,'missing');
 assert.equal(fixtureRows(src,producer,'outside/producer.js')[0].status,'missing');
 assert.equal(fixtureRows(src,"// float nxGuardedExposure= is only a comment\nconst note='float nxGuardedExposure=';")[0].status,'missing');
});
test('NX227 connected input retains self provenance ahead of guarded fallback',()=>{
 const src=fixtureText('guarded.js').replace("const anchor='float nxGuardedExposure=';","shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','float nxGuardedExposure=1.0;');\n const anchor='float nxGuardedExposure=';");
 const row=fixtureRows(src)[0];assert.equal(row.status,'self');assert.equal(row.provenance.guard,undefined);
 assert.ok(row.provenance.producers.some(p=>p.file==='js/consumer.js'&&p.role==='transform'));
});
