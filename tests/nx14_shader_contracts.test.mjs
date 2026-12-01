import test from 'node:test';
import assert from 'node:assert/strict';

// Imports stay inside tests: BASE failures must be assertions against existing APIs.
const load = () => import('../tools/gfx/patch_audit.mjs');
const three = {ShaderChunk:{common:'#include <common>'},ShaderLib:{}};
async function classify(source) {
  const {extract, checkTargets, insertedTexts} = await load();
  return checkTargets(extract(source, 'fixture.js'), three, insertedTexts(source, 'fixture.js'));
}

test('NX14 generated target provenance', async () => {
  const source = "const generated='float projectMarker'; s.vertexShader=s.vertexShader.replace('#include <common>',generated); s.vertexShader=s.vertexShader.replace('float projectMarker','float changed');";
  assert.deepEqual((await classify(source)).map(t => t.status), ['found', 'self']);
});

test('NX14 dead generated constant stays missing', async () => {
  const source = "const generated='float projectMarker'; s.vertexShader=s.vertexShader.replace('float projectMarker','float changed');";
  assert.deepEqual((await classify(source)).map(t => t.status), ['missing']);
});

test('NX14 inline producer on a cannot satisfy b', async () => {
  const source = "a.vertexShader=a.vertexShader.replace('#include <common>','float projectMarker'); b.vertexShader=b.vertexShader.replace('float projectMarker','float changed');";
  assert.deepEqual((await classify(source)).map(t => t.status), ['found', 'missing']);
});

test('NX14 inline producer control already worked on BASE', async () => {
  const source = "s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker'); s.vertexShader=s.vertexShader.replace('float projectMarker','float changed');";
  assert.deepEqual((await classify(source)).map(t => t.status), ['found', 'self']);
});

test('NX14 late self dead and discarded producers remain rejected', async () => {
  const cases = [
    ["s.vertexShader=s.vertexShader.replace('float projectMarker','changed');s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');",['missing','found']],
    ["s.vertexShader=s.vertexShader.replace('float projectMarker','float projectMarker');",['missing']],
    ["s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','missing']],
    ["if(false)s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','missing']],
    ["function unused(){s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','missing']],
    ["s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','self','missing']],
    ["s.vertexShader=s.vertexShader.replace('#include <gone>','#include <gone>');",['missing']],
    ["s.vertexShader=s.vertexShader.replace('#include <common>','float actualMarker');s.vertexShader=s.vertexShader.replace('float missingMarker','changed');",['found','missing']],
    ["const s={vertexShader:''};s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','missing']],
  ];
  for(const [source,statuses] of cases)assert.deepEqual((await classify(source)).map(t=>t.status),statuses,source);
});

test('NX14 aliases snapshots chains regex and split join preserve order', async () => {
  const cases = [
    ["let v=s.vertexShader;v=v.replace('#include <common>','float projectMarker');s.vertexShader=v;s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','self']],
    ["const v=s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');v.replace('float projectMarker','changed');",['found','missing']],
    ["s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker').replace('float projectMarker','changed');",['found','self']],
    ["s.vertexShader=s.vertexShader.replace(/#include <common>/g,'float projectMarker').replace(/project(Marker)/g,'project$1Changed').replace('projectMarkerChanged','done');",['found','self','self']],
    ["s.vertexShader=s.vertexShader.split('#include <common>').join('float projectMarker');s.vertexShader=s.vertexShader.replaceAll('float projectMarker','changed');",['found','self']],
    ["s.vertexShader=s.vertexShader.replace('float projectMarker','changed').replace('#include <common>','float projectMarker');",['missing','found']],
    ["const alias=s;alias.vertexShader=alias.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",['found','self']],
    ["let value='old';function patch(s){value='float projectMarker';s.vertexShader=s.vertexShader.replace('#include <common>',value);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');}patch(s);",['found','self']],
  ];
  for(const [source,statuses] of cases)assert.deepEqual((await classify(source)).map(t=>t.status),statuses,source);
});

test('NX14 receiver branch lifetime and unreachable mutations remain rejected', async () => {
  const cases=[
    "function f(s){s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');return;s.vertexShader=s.vertexShader.replace('float projectMarker','changed');}",
    "function f(s){return;s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}f(s);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "if(flag)s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');else s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "if(flag)s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');if(!flag)s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader='';s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "function f(x){x.vertexShader=x.vertexShader.replace('#include <common>','float projectMarker');}f(a);b.vertexShader=b.vertexShader.replace('float projectMarker','changed');",
    "function f(x){if(true)return;x.vertexShader=x.vertexShader.replace('#include <common>','float projectMarker');}f(s);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "let s={};s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s={};s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "let s;{const s={};s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "b.vertexShader=a.vertexShader.replace('#include <common>','float projectMarker');a.vertexShader=a.vertexShader.replace('float projectMarker','changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.fragmentShader=s.fragmentShader.replace('float projectMarker','changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','');s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "while(false){s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "for(;false;){s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "for(const x of []){s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');}s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "const value={text:'float projectMarker'};const alias=value;alias.text='changed';s.vertexShader=s.vertexShader.replace('#include <common>',value.text);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
    "let value='float projectMarker';function mutate(){value='changed';}mutate();s.vertexShader=s.vertexShader.replace('#include <common>',value);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');",
  ];
  for(const source of cases)assert.equal((await classify(source)).at(-1).status,'missing',source);
});

test('NX14 replacement substitutions and missing literal or regex includes stay honest',async()=>{
  for(const source of [
    "s.vertexShader=s.vertexShader.replace('#include <common>','#include <gone>');s.vertexShader=s.vertexShader.replace(/#include <gone>/g,'changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','float project$&Marker');s.vertexShader=s.vertexShader.replace('float project$&Marker','changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace(/project(Marker)/,'$2');s.vertexShader=s.vertexShader.replace('projectMarker','changed');",
  ])assert.equal((await classify(source)).at(-1).status,'missing',source);
  const source="s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');s.vertexShader=s.vertexShader.replace(/project(Marker)/,'changed$1');s.vertexShader=s.vertexShader.replace('changedMarker','done');";
  assert.deepEqual((await classify(source)).map(t=>t.status),['found','self','self']);
});

test('NX14 prior hooks require a connected earlier call on the same shader', async () => {
  const template = (call,body="s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');")=>`
function decorate(mat){const prev=mat.onBeforeCompile;mat.onBeforeCompile=s=>{${call} s.vertexShader=s.vertexShader.replace('float projectMarker','changed');};}
const material={};material.onBeforeCompile=s=>{${body}};decorate(material);`;
  assert.deepEqual((await classify(template('prev.call(mat,s);'))).map(t=>t.status),['self','found']);
  for(const call of ['', 'prev.call(mat,other);'])assert.equal((await classify(template(call)))[0].status,'missing',call);
  assert.equal((await classify(template('prev.call(mat,s);',"s.vertexShader=s.vertexShader.replace('#include <common>','float differentMarker');")))[0].status,'missing');
  const late="function decorate(mat){const prev=mat.onBeforeCompile;mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('float projectMarker','changed');prev.call(mat,s);};}const material={};material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');};decorate(material);";
  assert.equal((await classify(late))[0].status,'missing');
  for(const suffix of ['if(false)decorate(material);','function unused(){decorate(material);}']){
    const source=template('prev.call(mat,s);').replace('decorate(material);',suffix);
    assert.equal((await classify(source))[0].status,'missing',suffix);
  }
});

test('NX14 regex assertions cannot infer unknown shader boundaries',async()=>{
  for(const source of [
    "s.vertexShader=s.vertexShader.replace('#include <common>',`float projectMarker${unknown};`);s.vertexShader=s.vertexShader.replace(/float projectMarker(?!bad)/,'changed');",
    "s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker;');s.vertexShader=s.vertexShader.replace(/^float projectMarker;/,'changed');s.vertexShader=s.vertexShader.replace('changed','done');",
  ])assert.equal((await classify(source)).at(-1).status,'missing',source);
});

test('NX14 inserted text alone cannot serve as provenance', async () => {
  const {extract,checkTargets,insertedTexts}=await load();
  const producer="s.vertexShader=s.vertexShader.replace('#include <common>','float projectMarker');";
  const consumer="s.vertexShader=s.vertexShader.replace('float projectMarker','changed');";
  assert.equal(checkTargets(extract(consumer,'b.js'),three,insertedTexts(producer,'a.js'))[0].status,'missing');
  assert.equal(checkTargets(extract(consumer,'b.js'),three,[{file:'b.js',line:1,text:'float projectMarker'}])[0].status,'missing');
});

test('NX14 regex wildcards bridge only proven generated alphabets',async()=>{
  const build=(declarations,expression,pattern='float projectMarker = [^\\n]*;')=>declarations+
    "s.vertexShader=s.vertexShader.replace('#include <common>',`float projectMarker = ${"+expression+"};`);"+
    "s.vertexShader=s.vertexShader.replace(/"+pattern+"/,'changed');";
  const positive=build('', '(unknownNumber*2).toFixed(2)');
  assert.equal((await classify(positive)).at(-1).status,'self');
  for(const source of [
    build('', 'unknownFactory()'),
    build('', '(unknownNumber*2).toFixed(2)','float absentMarker = [^\\n]*;'),
    build("const values=['safe'];values.push('unsafe\\nline');", "values.map(v=>v).join('')"),
    build("const values=['safe'];const alias=values;alias[0]='unsafe\\nline';", "values.map(v=>v).join('')"),
  ])assert.equal((await classify(source)).at(-1).status,'missing',source);
});

test('NX14 parse and walk preserve BASE AST locations traversal and import safety', async () => {
  const fs=await import('node:fs'),{createHash}=await import('node:crypto');
  const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/nx14/parser-contract.json',import.meta.url),'utf8'));
  const {parse,walk}=await load(),ast=parse(fixture.source),visits=[];
  assert.deepEqual(JSON.parse(JSON.stringify(ast)),fixture.ast);
  walk(ast,(n,p)=>visits.push({type:n.type,start:n.start,end:n.end,parent:p?.type||null,parentStart:p?.start??null}),{type:'NX14Parent',start:-1});
  assert.deepEqual(visits,fixture.visits);
  for(const [name,fn] of Object.entries({parse,walk}))assert.equal(createHash('sha256').update(fn.toString()).digest('hex'),fixture.functionSHA256[name]);
});

test('NX14 imported constants templates arrays and hooks resolve without execution',async t=>{
  globalThis.__NX14_RUNTIME_PROBE=true;t.after(()=>{delete globalThis.__NX14_RUNTIME_PROBE;});
  const fs=await import('node:fs'),{extract,checkTargets,insertedTexts}=await load();
  const imported=fs.readFileSync(new URL('./fixtures/nx14/provenance/source.js',import.meta.url),'utf8');
  const run=(source,other=imported)=>{
    const context={sources:new Map([['chunks/source.js',other],['fixture.js',source]])};
    return checkTargets(extract(source,'fixture.js',context),three,insertedTexts(source,'fixture.js',context));
  };
  const source="import {GLSL as code,CHUNKS} from './chunks/source.js';s.vertexShader=s.vertexShader.replace('#include <common>',code+CHUNKS.join('\\n'));s.vertexShader=s.vertexShader.replace('float projectMarker','changed');s.vertexShader=s.vertexShader.replace('vec3 secondMarker;','changed');";
  const rows=run(source);assert.deepEqual(rows.map(t=>t.status),['found','self','self']);
  for(const line of [3,4])assert.ok(rows[1].provenance.producers.some(p=>p.file==='chunks/source.js'&&p.line===line));
  assert.ok(rows[2].provenance.producers.some(p=>p.file==='chunks/source.js'&&p.line===6));
  assert.deepEqual(rows[1].provenance.consumer,{file:'fixture.js',line:1,receiver:'s.vertexShader'});
  const hook="import {prior} from './chunks/source.js';prior(s);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');";
  assert.equal(run(hook)[0].status,'self');
  assert.equal(run(hook.replace('prior(s)','prior(other)'))[0].status,'missing');
  assert.equal(run(hook.replace('prior(s);',''))[0].status,'missing');
  assert.equal(run(source,imported.replace("'projectMarker'","'differentMarker'"))[1].status,'missing');
  assert.equal(run(source,`throw new Error('unreachable module');\n${imported}`)[1].status,'missing');
  assert.equal(run(source,imported+"\nCHUNKS[0]='vec3 differentMarker;';")[2].status,'missing');
  for(const prefix of ["CHUNKS[0]='vec3 differentMarker;';","const alias=CHUNKS;alias[0]='vec3 differentMarker;';","CHUNKS.splice(0,1,'vec3 differentMarker;');"]){
    assert.equal(run(source.replace("s.vertexShader=",prefix+"s.vertexShader="))[2].status,'missing',prefix);
  }
  assert.equal(run(source,imported.replace("export const NAME = 'projectMarker';","export let NAME = 'projectMarker';\nNAME='differentMarker';"))[1].status,'missing');
  const dynamic=run(source,imported.replace("export const NAME = 'projectMarker';","export let NAME = 'projectMarker';\nexport function mutate(){NAME='differentMarker';}"));
  assert.equal(dynamic[1].status,'missing');
  const ns="import * as source from './chunks/source.js';s.vertexShader=s.vertexShader.replace('#include <common>',source.GLSL);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');";
  assert.equal(run(ns)[1].status,'self');
  const namespaceArray="import * as source from './chunks/source.js';const values=source.CHUNKS;values[0]='changed';s.vertexShader=s.vertexShader.replace('#include <common>',source.CHUNKS.join(''));s.vertexShader=s.vertexShader.replace('vec3 secondMarker;','changed');";
  assert.equal(run(namespaceArray)[1].status,'missing');
});

test('NX14 global library composition requires material identity and earlier invocation',async t=>{
  const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path'),{audit}=await load();
  const tree=fs.mkdtempSync(path.join(os.tmpdir(),'nx14-library-'));t.after(()=>fs.rmSync(tree,{force:true,recursive:true}));fs.mkdirSync(path.join(tree,'js'));
  fs.writeFileSync(path.join(tree,'three.mjs'),`const shaderIDs={MeshBasicMaterial:'basic',MeshPhongMaterial:'phong'};export const REVISION='186';export const ShaderChunk={common:'',opaque_fragment:''};export const ShaderLib={basic:{vertexShader:'#include <common>',fragmentShader:'#include <common>\\n#include <opaque_fragment>'},phong:{vertexShader:'#include <common>',fragmentShader:'#include <common>\\n#include <opaque_fragment>'}};`);
  const producer=`export function install(){const lib=THREE.ShaderLib.basic;lib.fragmentShader=lib.fragmentShader.replace('#include <opaque_fragment>','float projectMarker;\\n#include <opaque_fragment>');}`;
  const consumer=`export function create(){const material=new THREE.MeshBasicMaterial();material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('float projectMarker;','changed');};return material;}`;
  const main=`import {install} from './producer.js';import {create} from './consumer.js';install();create();`;
  const run=async(p=producer,c=consumer,m=main)=>{
    for(const [name,source]of Object.entries({'producer.js':p,'consumer.js':c,'main.js':m}))fs.writeFileSync(path.join(tree,'js',name),source);
    const result=await audit({three:path.join(tree,'three.mjs'),tree});return result.targets.find(t=>t.file==='js/consumer.js');
  };
  const positive=await run();assert.equal(positive.status,'self');assert.ok(positive.provenance.producers.some(p=>p.role==='module initialization'&&p.receiver.includes('ShaderLib.basic.fragmentShader')));
  for(const [p,c,m]of [
    [producer,consumer,main.replace('install();create();','create();install();')],
    [producer,consumer,main.replace('install();','')],
    [producer.replace('float projectMarker;','float differentMarker;'),consumer,main],
    [producer,consumer.replace('MeshBasicMaterial','MeshPhongMaterial'),main],
    [producer.replace('const lib','return;const lib'),consumer,main],
    [producer.replace('lib.fragmentShader=','if(false)lib.fragmentShader='),consumer,main],
  ])assert.equal((await run(p,c,m)).status,'missing',[p,c,m].join('\n'));
});

test('NX14 bounded unknown GLSL remains missing with unresolved source anchors',async()=>{
  const source="const generated=unknownFactory();s.vertexShader=s.vertexShader.replace('#include <common>',generated);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');";
  const rows=await classify(source);assert.equal(rows[1].status,'missing');assert.equal(rows[1].resolution.state,'unresolved');
  assert.ok(rows[1].resolution.anchors.some(a=>a.file==='fixture.js'&&a.line===1&&/unknownFactory/.test(a.reason)));
});

test('NX14 parser module import is inert in a fresh Node process',async()=>{
  const {spawnSync}=await import('node:child_process');
  const env={...process.env};delete env.NODE_TEST_CONTEXT;
  const url=new URL('../tools/gfx/patch_audit.mjs',import.meta.url).href;
  const code=`globalThis.window=new Proxy({}, {get(){throw Error('browser access');}});globalThis.document=globalThis.window;const p=await import(${JSON.stringify(url)});if(p.parse('const value=1').body[0].loc.start.line!==1)throw Error('parser did not run');console.log('NX14 import and parse ran');`;
  const child=spawnSync(process.execPath,['--input-type=module','-e',code],{env,encoding:'utf8',timeout:10000});
  assert.equal(child.status,0,child.stderr);assert.equal(child.stderr,'');assert.equal(child.stdout.trim(),'NX14 import and parse ran');
});

test('NX14 files and extraction return shapes survive target permutations',async()=>{
  const {fileURLToPath}=await import('node:url'),{files,extract,insertedTexts,checkTargets}=await load();
  const folder=fileURLToPath(new URL('./fixtures/nx14/provenance/',import.meta.url));
  assert.deepEqual(files(folder).map(f=>f.slice(folder.length)),['source.js']);
  const source="const code='float projectMarker';s.vertexShader=s.vertexShader.replace('#include <common>',code);s.vertexShader=s.vertexShader.replace('float projectMarker','changed');";
  const targets=extract(source,'fixture.js'),texts=insertedTexts(source,'fixture.js');
  const rows=checkTargets(targets,three,texts),reversed=checkTargets(targets.toReversed(),three,texts).toReversed();
  assert.deepEqual(rows,reversed);assert.ok(texts.some(p=>p.file==='fixture.js'&&p.line===1&&p.text==='float projectMarker'));
  for(const target of targets)for(const key of ['file','line','name','kind','target','regex','expression','receiver','offset','operation'])assert.ok(Object.hasOwn(target,key),key);
  assert.equal(targets[0].operation,'replace');assert.equal(rows[1].kind,'self');
});
