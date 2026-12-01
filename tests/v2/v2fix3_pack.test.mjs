await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const {createI1Content}=await import('../../js/v2/integration/ports.js');
const {prepareI1JobTables}=await import('../../js/v2/integration/jobs.js');
const {i1ReleaseSource}=await import('../../tools/build_pages.mjs');
async function optional(file){
  if(!await fs.stat(new URL(file,import.meta.url)).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;}))return {};
  return import(file);
}
const {readI1Pack,I1_PACK_SCHEMA}=await optional('../../js/v2/i1_pack.js');
const {buildI1Pack,bundleI1Boot}=await optional('../../tools/v2/i1_pack.mjs');
const packPath='content/v2/i1_pack.json';
const source=file=>fs.readFile(path.join(root,file),'utf8');
function recorder(serve){
  const calls=[];
  return {calls,get count(){return calls.length;},async fetch(url,init){
    const file=path.relative(root,fileURLToPath(url)).split(path.sep).join('/');
    calls.push({file,init});
    return await serve(file,init);
  }};
}
async function prepare(content){
  const prepared=await content.preflight();
  const jobs=await prepareI1JobTables(prepared.tables,content,prepared.soContent);
  const prose=prepared.soContent.catalog.rows.map(row=>[row.id,jobs.prose.get(row.id)]);
  return {prepared,jobs,prose};
}
function hash(value){
  const json=JSON.stringify(value,(_key,v)=>v instanceof Map?[...v]:v instanceof Set?[...v]:v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  return createHash('sha256').update(json).digest('hex');
}
let once;
function pack(){return once??=(async()=>{
  if(buildI1Pack)return buildI1Pack({readFile:source,root});
  // The unmodified checkout can exercise the same input without the new build API.
  const files={};
  const r=recorder(async file=>{const body=await source(file);files[file]=JSON.parse(body);return new Response(body);});
  await prepare(createI1Content({fetch:r.fetch}));
  return {schema:'i1-pack/1',paths:Object.keys(files).sort(),files};
})();}

test('V2FIX3 preflight uses one pack request',async()=>{
  const bytes=JSON.stringify(await pack());
  const r=recorder(async file=>new Response(file===packPath?bytes:await source(file)));
  const content=createI1Content({fetch:r.fetch,pack:packPath});
  await Promise.all([content.preflight(),content.preflight()]);
  assert.ok(r.count <= 2, 'V2FIX3 preflight fetched ' + r.count + ' files');
  assert.deepEqual(r.calls.map(c=>c.file),[packPath]);
  assert.equal(r.calls[0].init.cache,'no-store');
  assert.ok(r.calls[0].init.signal instanceof AbortSignal);
});
test('recorded paths and complete pack are deterministic and match their sources',async()=>{
  assert.equal(typeof buildI1Pack,'function');assert.equal(typeof readI1Pack,'function');
  const a=await pack(),b=await buildI1Pack({readFile:source,root});
  assert.equal(I1_PACK_SCHEMA,'i1-pack/1');assert.equal(JSON.stringify(a),JSON.stringify(b));
  const docs=readI1Pack(a);assert.ok(docs instanceof Map);
  assert.deepEqual([...docs.keys()],a.paths);assert.deepEqual(a.paths,[...new Set(a.paths)].sort());
  const r=recorder(async file=>new Response(await source(file)));await prepare(createI1Content({fetch:r.fetch}));
  assert.deepEqual(a.paths,r.calls.map(c=>c.file).sort());
  for(const [file,value]of docs)assert.deepEqual(value,JSON.parse(await source(file)),file);
});
test('per-file and packed preflight, job catalogs and authored prose have the same canonical SHA',async()=>{
  assert.equal(typeof buildI1Pack,'function');
  const body=JSON.stringify(await pack()),r=recorder(async file=>new Response(await source(file)));
  const packed=recorder(async file=>{assert.equal(file,packPath);return new Response(body);});
  const a=await prepare(createI1Content({fetch:r.fetch})),b=await prepare(createI1Content({fetch:packed.fetch,pack:packPath}));
  for(const key of ['prepared','jobs','prose'])assert.equal(hash(a[key]),hash(b[key]),key);
  assert.equal(packed.count,1);
});
test('pack rejects malformed documents and paths outside the content seam',()=>{
  assert.equal(typeof readI1Pack,'function');
  const valid='content/v2/fixture.json';
  for(const [schema,file,value]of [['old',valid,{}],['i1-pack/1',valid,null],['i1-pack/1',valid,'raw'],
    ...['../outside.json','content/../outside.json','assets/other.json','https://example.invalid/content/a.json','/content/a.json','content/a.txt'].map(p=>['i1-pack/1',p,{}])]){
    assert.throws(()=>readI1Pack({schema,paths:[file],files:{[file]:value}}));
  }
});
test('bad pack falls back once, missing paths fall back individually and bad rule tables still fail',async t=>{
  const warn=t.mock.method(console,'warn',()=>{}),error=t.mock.method(console,'error',()=>{});
  const f='content/v2/economy.json',g='assets/v2/d2-icons.json';
  for(const bad of [()=>new Response('',{status:404}),()=>new Response('{')]){
    const r=recorder(async file=>file===packPath?bad():new Response(await source(file)));
    const c=createI1Content({fetch:r.fetch,pack:packPath}),before=warn.mock.callCount();
    const [a,b]=await Promise.all([c.json(f),c.json(g)]);assert.ok(a&&b);
    assert.equal(warn.mock.callCount(),before+1);assert.equal(error.mock.callCount(),0);
    assert.deepEqual(r.calls.map(c=>c.file).sort(),[packPath,f,g].sort());
  }
  const before=warn.mock.callCount();
  const r=recorder(async file=>new Response(file===packPath?JSON.stringify({schema:'i1-pack/1',paths:[f],files:{[f]:{}}}):await source(file)));
  const c=createI1Content({fetch:r.fetch,pack:packPath});
  await c.json(g);await assert.rejects(c.json(f),{message:'i1_content_unavailable:'+f+':invalid_rule_table'});
  assert.deepEqual(r.calls.map(c=>c.file),[packPath,g]);assert.equal(warn.mock.callCount(),before);
});
test('response serializes the frozen value on demand without retaining the original JSON formatting',async()=>{
  const file='content/fixture.json',doc={x:['a',3]};
  const r=recorder(()=>new Response(JSON.stringify(doc,null,4)));
  const c=createI1Content({fetch:r.fetch});const v=await c.json(file);
  assert.ok(Object.isFrozen(v.x));
  assert.equal(await (await c.response(file)).text(),JSON.stringify(doc));
  const src=await source('js/v2/integration/ports.js');assert.doesNotMatch(src,/return\s*\{\s*raw\s*,\s*value|\.raw\b/);
  assert.equal(r.count,1);
});
test('bundle preserves external identity for other pages, workers, external dynamics and URL-relative modules',async t=>{
  assert.equal(typeof bundleI1Boot,'function');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'v2fix3-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const boot='js/v2/integration/boot.js',output='js/v2/integration/boot.bundle.js';
  const files={
    'index.html':'<script type="module" src="./js/main.js"></script>',
    'guide/index.html':'<script type="module">import "../js/other.js"</script>',
    'js/main.js':"import './v2/registry.js'; new Worker(new URL('./worker.js',import.meta.url),{type:'module'});",
    'js/v2/registry.js':"export const start=()=>import('./integration/boot.js');",
    [boot]:"export * from '../only.js'; export * from '../unsafe.js'; export * from '../../shared.js'; export * from '../../wd.js'; export * from '../../lazy.js'; export * from '../../named.js'; export const later=()=>import('../dep.js');",
    'js/v2/only.js':"export const only=12;",'js/v2/dep.js':"export const dep=13;",
    'js/v2/unsafe.js':"export const url=new URL('./a.json',import.meta.url);",
    'js/shared.js':"export const shared={};",'js/other.js':"import './shared.js';",
    'js/worker.js':"import './wd.js';",'js/wd.js':"export const wd=15;",
    'js/unrelated.js':"export const load=()=>import('./lazy.js');",'js/lazy.js':"export const lazy=16;",
    'js/named.js':"export const named=17;",
  };
  for(const [file,body]of Object.entries(files)){await fs.mkdir(path.dirname(path.join(dir,file)),{recursive:true});await fs.writeFile(path.join(dir,file),body);}
  const meta=await bundleI1Boot({root:dir,outFile:path.join(dir,output),externals:['js/named.js']});
  assert.deepEqual([...meta.exclusive].sort(),[boot,'js/v2/only.js','js/v2/dep.js'].sort());
  const code=await fs.readFile(path.join(dir,output),'utf8');
  for(const file of ['js/lazy.js','js/shared.js','js/wd.js','js/v2/unsafe.js','js/named.js']){
    assert.ok(meta.externals.includes(file),file);assert.ok(code.includes(path.posix.relative(path.posix.dirname(output),file)),file);
  }
  for(const file of meta.externals){assert.ok(!meta.exclusive.includes(file),file);await fs.access(path.join(dir,file));}
  // An opaque external import could reach even the original boot URL.
  await fs.writeFile(path.join(dir,'js/other.js'),"export const load=spec=>import(spec);");
  const shared=await bundleI1Boot({root:dir,outFile:path.join(dir,output)});
  assert.deepEqual(shared.exclusive,[]);assert.deepEqual(shared.externals,[boot]);
  assert.match(await fs.readFile(path.join(dir,output),'utf8'),/from ["']\.\/boot\.js["']/);

  // A nested published page is an entry in a Git checkout too. Its committed
  // imports still govern module identity after the checkout file is edited.
  await fs.writeFile(path.join(dir,'js/other.js'),files['js/other.js']);
  const git=(...args)=>execFileSync('git',['-C',dir,'-c','user.name=Fixture','-c','user.email=fixture@example.invalid',
    '-c','core.hooksPath=/dev/null','-c','commit.gpgsign=false',...args]);
  const manifest='tools/pages_manifest.json',privatePage='unpublished/page.html';
  await fs.mkdir(path.join(dir,'tools'));await fs.mkdir(path.join(dir,'unpublished'));
  await fs.writeFile(path.join(dir,manifest),JSON.stringify({include:['js/**/*.js','index.html','guide/index.html'].map(glob=>({glob}))}));
  await fs.writeFile(path.join(dir,privatePage),'<script type="module" src="../js/v2/only.js"></script>');
  git('init','-q','-b','v2fix3-fixture');
  git('add','--',...Object.keys(files),manifest,privatePage);git('commit','-qm','fixture');
  await fs.writeFile(path.join(dir,'guide/index.html'),'<html></html>');
  await fs.writeFile(path.join(dir,manifest),'{}');
  const fromGit=await bundleI1Boot({root:dir,outFile:path.join(dir,output),externals:['js/named.js']});
  assert.deepEqual(fromGit,meta);
});
test('release hook rewrites each source literal exactly once',()=>{
  assert.equal(typeof i1ReleaseSource,'function');
  for(const [file,from,to]of [
    ['js/v2/integration/ports.js','export const I1_CONTENT_PACK=null;',packPath],
    ['js/v2/registry.js',"import('./integration/boot.js')",'./integration/boot.bundle.js'],
  ]){
    assert.ok(i1ReleaseSource(file,from).includes(to));
    assert.throws(()=>i1ReleaseSource(file,from+from),/exactly once/);
    assert.throws(()=>i1ReleaseSource(file,''),/exactly once/);
  }
  assert.equal(i1ReleaseSource('js/main.js','unchanged'),'unchanged');
});

test('V2 release callers share lazy module instances and preserve original data URLs',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'v2-entries-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const boot='js/v2/integration/boot.js',bundle='js/v2/integration/boot.bundle.js',entry='js/v2/feature.js';
  const files={
    'index.html':'<script type="module" src="./js/main.js"></script>',
    'js/main.js':"export const open=()=>import('./v2/feature.js'); export {shared} from './shared.js';",
    'js/shared.js':'export const shared={starts:0};',
    [boot]:"export const open=()=>import(new URL('../feature.js',import.meta.url).href);",
    [entry]:"import {shared} from '../shared.js'; shared.starts++; export {shared}; export const data=new URL('./table.json',import.meta.url);",
  };
  for(const [file,body] of Object.entries(files)){
    await fs.mkdir(path.join(dir,path.dirname(file)),{recursive:true});
    await fs.writeFile(path.join(dir,file),body);
  }
  const meta=await bundleI1Boot({root:dir,outFile:path.join(dir,bundle),entries:[boot,entry]});
  assert.deepEqual(meta.exclusive,[entry,boot]);
  assert.deepEqual(meta.externals,['js/shared.js']);
  assert.deepEqual(Object.keys(meta.rewrites),['js/main.js']);
  assert.equal(await fs.readFile(path.join(dir,'js/main.js'),'utf8'),files['js/main.js']);
  assert.equal(meta.sources[entry],createHash('sha256').update(files[entry]).digest('hex'));
  assert.equal(meta.outputHash,createHash('sha256').update(await fs.readFile(path.join(dir,bundle))).digest('hex'));
  await fs.writeFile(path.join(dir,'js/main.js'),meta.rewrites['js/main.js']);
  const main=await import(path.join(dir,'js/main.js')),linked=await import(path.join(dir,bundle));
  assert.equal(main.shared.starts,0);
  const [a,b]=await Promise.all([main.open(),linked.open()]);
  assert.equal(a,b);assert.equal(a.shared,main.shared);assert.equal(a.shared.starts,1);
  assert.equal(fileURLToPath(a.data),path.join(dir,'js/v2/table.json'));

  // Inline scripts keep their native URL. Their modules must stay canonical.
  await fs.writeFile(path.join(dir,'js/main.js'),files['js/main.js']);
  await fs.writeFile(path.join(dir,'other.html'),'<script type="module">import("./js/v2/feature.js")</script>');
  const nested=await bundleI1Boot({root:dir,outFile:path.join(dir,bundle),entries:[boot,entry]});
  assert.ok(nested.externals.includes(entry));assert.ok(!nested.exclusive.includes(entry));
});

test('the pack recorder can check exported ports without importing the browser bundle',async()=>{
  const contents=await source('js/v2/integration/ports.js');
  const exported=contents
    .replace("'../../shared/v2/econ.js'","'../../shared/v2/econ.js?rev=1#cache'")
    .replace("import('../i1_pack.js')","import('./boot.bundle.js').then(m=>m.loadReader())");
  const readFile=file=>{
    assert.notEqual(file,'js/v2/integration/boot.bundle.js');
    return file==='js/v2/integration/ports.js'?exported:source(file);
  };
  assert.deepEqual(await buildI1Pack({readFile}),await pack());
});

test('an OFF camera click stays standalone and a later V2 job shares its namespace',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'v2-camera-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const boot='js/v2/integration/boot.js',bundle='js/v2/integration/boot.bundle.js',photo='js/ui/photo4.js';
  const files={
    'index.html':'<script type="module" src="./js/main.js"></script>',
    'js/main.js':"export const camera=()=>import('./ui/photo4.js');",
    'js/v2/flag.js':'export const v2Requested=()=>false;',
    [boot]:"export const job=()=>import('../../ui/photo4.js');",
    [photo]:'export const cameraState={};',
  };
  for(const [file,body] of Object.entries(files)){
    await fs.mkdir(path.join(dir,path.dirname(file)),{recursive:true});
    await fs.writeFile(path.join(dir,file),body);
  }
  const result=await bundleI1Boot({root:dir,outFile:path.join(dir,bundle),entries:[boot,photo]});
  for(const [file,body] of Object.entries(result.rewrites))await fs.writeFile(path.join(dir,file),body);
  // Removing the generated file proves the legacy entry works before any link
  // to V2. Restore it for the subsequent enabled job in the same module realm.
  const linked=await fs.readFile(path.join(dir,bundle));
  await fs.unlink(path.join(dir,bundle));
  const main=await import(path.join(dir,'js/main.js')),legacy=await main.camera();
  assert.equal(legacy,await import(path.join(dir,photo)));
  await fs.writeFile(path.join(dir,bundle),linked);
  assert.equal(await (await import(path.join(dir,bundle))).job(),legacy);
});
