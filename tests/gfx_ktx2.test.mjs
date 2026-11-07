import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { register } from 'node:module';
import { predictFormat, levelBytes, chainBytes, pickVariant, residentBytes, fitsBudget } from '../js/gfx/tex_formats.js';
import { BUDGET } from '../js/gfx/budget.js';
import { textureBytes } from '../js/gfx/stats.js';
import { normalisePackage } from '../tools/gfx/ingest_adapters.mjs';
import { checkKtx2Assets } from '../tools/gfx/ktx2_assets.mjs';
// Match the browser import map even when this suite is run without --import.
register('./net/loader.mjs', import.meta.url);
const { createTextureSystem } = await import('../js/gfx/textures.js');

// Only texproc's missing optional image dependency may skip image/ingest cases.
// Failures in the other modules must still fail this file; static/vendor cases run.
let processPixels,seamMetric,normalFromHeight,detectStrips,resizeImage,writeImage,encodeKtx2,parseHeader,decodeKtx2,qualityMetrics,verifyKtx2,cacheKey,workerLimit,runIngest,contactPreview;
let needSharp=false;
try {
  ({ processPixels, seamMetric, normalFromHeight, detectStrips, resizeImage, writeImage } = await import('../tools/gfx/texproc.mjs'));
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND' || !/^Cannot find module ['"]sharp['"]/.test(e.message)) throw e;
  needSharp = 'sharp is missing from root/server node_modules; host dependency: server/package.json (sharp 0.35.5). Image/ingest case skipped; static/vendor checks remain enabled';
}
if (!needSharp) {
  ({ encodeKtx2 } = await import('../tools/gfx/ktx2_pack.mjs'));
  ({ parseHeader, decodeKtx2, qualityMetrics, verifyKtx2 } = await import('../tools/gfx/ktx2_verify.mjs'));
  ({ cacheKey, workerLimit, runIngest, contactPreview } = await import('../tools/gfx/ingest.mjs'));
}
const S = { skip: needSharp };
const root = new URL('../', import.meta.url);
const rules = JSON.parse(fs.readFileSync(new URL('tools/gfx/tex_rules.json', root)));
const budget = { profiles: BUDGET, rules };
const allCaps = n => Object.fromEntries(['astc','bptc','s3tc','etc2','etc1'].map((k,i)=>[k,!!(n & (1<<i))]));
const synthetic = (w=64,h=64,alpha=false) => {
  const data = new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const i=(y*w+x)*4,v=Math.round(140+20*Math.sin(x*2*Math.PI/w)*Math.cos(y*2*Math.PI/h));
    data.set([v,v+8,v-6,alpha?(x<w/2?0:255):255],i);
  }
  return {data,w,h};
};
const row = {uid:'test/paint',id:'paint',pkg:'test',class:'wall.plaster',kind:'mat',hero:false,tiling:true,lite:512,w:2048,h:2048,tokens:{}};

test('format priorities match the vendored r186 table for every capability subset',()=>{
  for(let n=0;n<32;n++)for(const kind of ['albedo','albedoA','mask','nrao']) {
    const c=allCaps(n),alpha=kind==='albedoA'||kind==='nrao';
    const expected=kind==='nrao'
      ? c.astc?'ASTC_4x4':c.bptc?'BC7':c.etc2?'ETC2_RGBA':c.s3tc?'BC3':'RGBA32'
      : c.etc2?(alpha?'ETC2_RGBA':'ETC2_RGB'):c.etc1&&!alpha?'ETC1':c.bptc?'BC7':c.s3tc?(alpha?'BC3':'BC1'):'RGBA32';
    const t=predictFormat(kind,c);assert.equal(t.name,expected);assert.equal(t.fallback,expected==='RGBA32');
  }
  assert.throws(()=>predictFormat('other',{}));
});

test('block rounding and actual mip buffers agree with X0b textureBytes for every target',()=>{
  const targets=new Map();for(let i=0;i<32;i++)for(const k of ['albedo','albedoA','nrao']){const t=predictFormat(k,allCaps(i));targets.set(t.name,t);}
  for(const t of targets.values())for(const [w,h] of [[1,1],[7,9],[64,32]]) {
    const levels=Math.floor(Math.log2(Math.max(w,h)))+1;
    const mipmaps=Array.from({length:levels},(_,i)=>({width:Math.max(1,w>>i),height:Math.max(1,h>>i),data:new Uint8Array(levelBytes(Math.max(1,w>>i),Math.max(1,h>>i),t))}));
    assert.equal(chainBytes(w,h,levels,t,1),textureBytes({isCompressedTexture:true,format:t.format,image:{width:w,height:h},mipmaps,generateMipmaps:false}));
    assert.equal(levelBytes(w,h,t),textureBytes({format:t.format,image:{width:w,height:h},type:1009,generateMipmaps:false}));
    assert.equal(chainBytes(w,h,levels,t,3),mipmaps.reduce((s,m)=>s+m.data.length,0)*3);
  }
});

test('profile variants derive their dimensions from the owner budget, preserve aspect and never upscale',()=>{
  const hero={...row,hero:true};
  const expected={T3:['full',2048,0],T2:['full',1024,1],T2M:['lite',1024,0],T1:['lite',512,1],T0:['lite',256,2]};
  for(const [p,e]of Object.entries(expected)){const v=pickVariant(p,hero,budget);assert.deepEqual([v.file,v.topSize,v.skipLevels],e);}
  assert.equal(pickVariant('T1',{...row,class:'metal.rust',lite:256},budget).topSize,256);
  assert.equal(pickVariant('T3',{...row,w:128,h:64},budget).topSize,128);
  assert.equal(pickVariant('T3',{...row,kind:'mask'},budget).topSize,512);
  const b={profiles:structuredClone(BUDGET),rules};b.profiles.T3.tilingTexRes=256;
  assert.equal(pickVariant('T3',row,b).topSize,256);
  assert.ok(residentBytes([row],'T2',allCaps(31),budget).bytes>0);
  assert.equal(fitsBudget([row],'T2',allCaps(31),budget).fits,true);
});

test('float processing fixes the periodic boundary and removes a fitted ground lighting plane',S,()=>{
  const image=synthetic(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++)for(let c=0;c<3;c++)image.data[(y*128+x)*4+c]+=Math.round(30*x/128);
  const p=processPixels(image,{...row,class:'ground.asphalt',view:'top'},rules);
  assert.equal(p.qc.status,'ok');assert.ok(p.qc.seam.after.ratio<=rules.processing.seamRejectRatio);
  assert.ok(p.qc.delight.after<=p.qc.delight.before+1e-6);assert.equal(p.maps.nrao.data.length,128*128*4);
  assert.equal(seamMetric(p.linear,128,128,true).axes.length,2);
  const no=processPixels(image,{...row,kind:'card',tiling:false},rules);assert.equal(no.qc.delight.applied,false);
});

test('normal convention, alpha precedence, masks and five measured trim strips',S,()=>{
  const w=64,h=64,height=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)height[y*w+x]=x/w+y/h;
  const n=normalFromHeight(height,w,h,1,false);assert.ok(n[(32*w+32)*2]<0);assert.ok(n[(32*w+32)*2+1]>0);
  const a=processPixels(synthetic(64,64,true),{...row,kind:'cut',hasAlpha:true,tiling:false},rules);assert.equal(a.qc.alphaMeaning,'cutout');assert.equal(a.qc.alphaCoverage,.5);
  const pixel={w:1,h:1,data:new Uint8Array([200,100,50,0])};
  assert.deepEqual([...contactPreview(pixel,'metalMask').data],[200,100,50,255]);
  assert.deepEqual([...contactPreview(pixel,'coverage').data],[32,32,32,255]);
  assert.deepEqual([...pixel.data],[200,100,50,0]);
  const premult=contactPreview({w:1,h:1,data:new Uint8Array([128,128,128,128])},'coverage',true);assert.ok(premult.data[0]>=128&&premult.data[0]<=136);
  const mask=processPixels(synthetic(),{...row,kind:'mask',tiling:false},rules);assert.deepEqual(Object.keys(mask.maps),['mask']);assert.equal(mask.maps.mask.data[0],mask.maps.mask.data[1]);
  const d=synthetic(100,100);for(let y=0;y<100;y++)for(let x=0;x<100;x++){const v=y%20===0?128:30+(Math.floor(y/20)*30);d.data.set([v,v,v,255],(y*100+x)*4);}
  const strips=Array.from({length:5},(_,i)=>({id:String(i),v0:i/5,v1:(i+1)/5}));
  const found=detectStrips(d,strips,rules);assert.equal(found.strips.length,5);assert.equal(found.detected,true);for(const s of found.strips)assert.ok(s.px.v1>s.px.v0);
});

test('64px encode, runtime decode, headers, quality, array and deterministic byte identity',S,async()=>{
  const image=synthetic();const p=processPixels(image,{...row,tiling:false},rules);
  for(const kind of ['albedo','nrao','mask']) {
    const img=kind==='mask'?processPixels(image,{...row,kind:'mask',tiling:false},rules).maps.mask:p.maps[kind];
    const bytes=await encodeKtx2([img],kind,rules,{tiling:false});const again=await encodeKtx2([img],kind,rules,{tiling:false});assert.deepEqual(bytes,again);
    const header=parseHeader(bytes);assert.equal(header.vkFormat,0);assert.equal(header.levelCount,7);assert.equal(header.supercompressionScheme,kind==='nrao'?2:1);assert.equal(header.transfer,kind==='albedo'?2:1);
    const v=await verifyKtx2(bytes,img,kind,rules);assert.equal(v.pass,true,JSON.stringify(v));assert.equal(v.decoder,'runtime');
    const decoded=await decodeKtx2(bytes,[0,2]);assert.equal(decoded[0].w,64);assert.equal(decoded[1].w,16);
  }
  const arr=await encodeKtx2([p.maps.albedo,p.maps.albedo],'albedo',rules,{array:true});assert.equal(parseHeader(arr).layerCount,2);assert.equal((await decodeKtx2(arr,[0],1))[0].w,64);
  assert.equal((await verifyKtx2(arr,[p.maps.albedo,p.maps.albedo],'albedo',rules)).pass,true);
  const numericArray=await encodeKtx2([p.maps.nrao,p.maps.nrao],'nrao',rules,{array:true});assert.equal(parseHeader(numericArray).layerCount,2);assert.equal((await verifyKtx2(numericArray,[p.maps.nrao,p.maps.nrao],'nrao',rules)).pass,true);
  await assert.rejects(()=>encodeKtx2([image,synthetic(32,32)],'albedo',rules,{array:true}),/size/i);
  await assert.rejects(()=>encodeKtx2([{...image,hasAlpha:false},{...image,hasAlpha:true}],'albedo',rules,{array:true}),/kind/i);
  const decal=processPixels(synthetic(64,64,true),{...row,kind:'decal',tiling:false,hasAlpha:true},rules).maps.albedo;
  const decalBytes=await encodeKtx2([decal],'albedo',rules,{premultipliedAlpha:true});assert.equal(parseHeader(decalBytes).flags&1,1);assert.equal((await verifyKtx2(decalBytes,decal,'albedo',rules,{kind:'decal'})).pass,true);

  assert.equal(qualityMetrics(image,image,'albedo').lumaPsnr,Infinity);
});

test('encoder factory also runs inside a worker thread',async()=>{
  const url=new URL('../tools/gfx/basis_node.mjs',import.meta.url).href;
  await new Promise((resolve,reject)=>{const w=new Worker(`const {parentPort}=require('node:worker_threads');import(${JSON.stringify(url)}).then(async m=>{const b=await m.loadEncoder();parentPort.postMessage(typeof b.BasisEncoder==='function')}).catch(e=>{throw e})`,{eval:true});w.once('message',ok=>{assert.equal(ok,true);resolve();});w.once('error',reject);});
});

test('xd2-f789 style package: the row is refused without a qc/textcheck.json record and accepted with one',()=>{
  // The real index uses an array and status:ok, which is not a visual approval.
  const pkg='xd2-f789',index={ok:true,items:[{id:'paint',file:'img/paint.png',kind:'tile',class:'stucco',size:'64x64',status:'ok'}]};
  const listing={files:[{file:'img/paint.png',w:64,h:64,colorType:2,bytes:1,sha256:'a'.repeat(64)}]};
  const refused=normalisePackage({pkg,index,listing,materials:{},rules});
  assert.equal(refused.rows.length,0);assert.deepEqual(refused.errors,[{uid:'xd2-f789/paint',file:'img/paint.png',code:'NO_VISUAL_CHECK'}]);
  const record={by:'fixture reviewer',at:'2026-11-06',result:'pass'};
  const ok=normalisePackage({pkg,index,listing,materials:{},textcheck:{paint:record},rules});
  assert.equal(ok.rows.length,1);assert.deepEqual(ok.errors,[]);assert.deepEqual(ok.rows[0].provenance.visualTextCheck,record);
  const cases=[
    ['other id', {other:record}, 'NO_VISUAL_CHECK'],
    ['failed record', {paint:{...record,result:'fail',note:'redraw required'}}, 'VISUAL_CHECK_FAIL'],
    ['rejected record with checked_by', {paint:{checked_by:record.by,at:record.at,result:'REJECTED'}}, 'VISUAL_CHECK_FAIL'],
    ['missing reviewer', {paint:{...record,by:''}}, 'NO_VISUAL_CHECK'],
    ['missing date', {paint:{...record,at:''}}, 'NO_VISUAL_CHECK'],
    ['fail record without reviewer ⇒ NO_VISUAL_CHECK', {paint:{...record,result:'fail',by:''}}, 'NO_VISUAL_CHECK'],
    ['fail record without date', {paint:{...record,result:'fail',at:''}}, 'NO_VISUAL_CHECK'],
    ['failed string record keeps its existing rule', {paint:'Claude Design 2026-11-06 contact sheet fail'}, 'NO_VISUAL_CHECK'],
  ];
  for (const [name,textcheck,code] of cases) {
    const bad=normalisePackage({pkg,index,listing,materials:{},textcheck,rules});
    assert.equal(bad.rows.length,0,name);assert.deepEqual(bad.errors,[{uid:'xd2-f789/paint',file:'img/paint.png',code}],name);
    assert.deepEqual(bad.exclusions,[{pkg,file:'img/paint.png',reason:code,refused:true}],name);
  }
});

test('adapters cover listing entries, exclude look references and refuse missing visual provenance',()=>{
  const pkg='XD2-f456',index={items:{paint:{file:'img/paint.png',kind:'tileable',size:'64x64',tokens:['f4.wall'],visual_text_check:'Claude Design 2026-11-05 contact sheet'},concept:{file:'img/concept.png',kind:'concept',size:'64x64'}}};
  const listing={files:['paint','concept','orphan','raw/paint'].map(id=>({file:'img/'+id+'.png',w:64,h:64,colorType:2,bytes:1,sha256:'a'.repeat(64)}))};
  let n=normalisePackage({pkg,index,listing,materials:{},rules});assert.equal(n.rows.length,1);assert.equal(n.exclusions.length,3);assert.equal(n.rows[0].provenance.visualTextCheck.result,'pass');assert.equal(n.rows[0].kind,'mat');
  index.items.paint.visual_text_check='Claude Design 2026-11-05: no markings';assert.equal(normalisePackage({pkg,index,listing,materials:{},rules}).rows.length,1);
  index.items.paint.visual_text_check='Claude Design 2026-11-05';assert.equal(normalisePackage({pkg,index,listing,materials:{},rules}).rows.length,0);
  delete index.items.paint.visual_text_check;n=normalisePackage({pkg,index,listing,materials:{},rules});assert.ok(n.errors.some(e=>e.code==='NO_VISUAL_CHECK'));
  index.items.paint.visual_text_check='Claude Design 2026-11-05 contact sheet';index.items.paint.size='32x64';n=normalisePackage({pkg,index,listing,materials:{},rules});assert.ok(n.errors.some(e=>e.code==='SIZE_MISMATCH'));
});

test('incremental keys include every processing input, and pool accounts for encoder memory',S,()=>{
  const a=cacheKey(row,rules);assert.equal(a,cacheKey(structuredClone(row),rules));assert.notEqual(a,cacheKey({...row,srcSha256:'b'},rules));assert.notEqual(a,cacheKey({...row,tiling:false},rules));assert.notEqual(a,cacheKey(row,{...rules,version:99}));
  assert.notEqual(a,cacheKey(row,rules,{...BUDGET,T3:{...BUDGET.T3,tilingTexRes:BUDGET.T0.tilingTexRes}}));
  assert.equal(workerLimit(2,{cpus:4,availableBytes:2*1024**3}),2);assert.equal(workerLimit(8,{cpus:4,availableBytes:600*1024**2}),1);
});

test('numeric map resizing never associates roughness or normals with AO',S,async()=>{
  const image=synthetic(8,8);for(let p=0;p<64;p++)image.data.set([128,140,200,p%8<4?0:255],p*4);
  const result=await resizeImage(image,4,4,true);for(let p=0;p<16;p++)assert.deepEqual(Array.from(result.data.slice(p*4,p*4+3)),[128,140,200]);
});

test('worker ingestion verifies before publication and resumes unchanged rows from cache',S,async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ktx-run-'));
  try {
    const source=path.join(dir,'source.png');await writeImage(synthetic(),source);
    const sample={...row,w:64,h:64,srcFile:source,srcSha256:createHash('sha256').update(fs.readFileSync(source)).digest('hex'),provenance:{source:'ai:gpt-image-2.5-sunburst',ledgerTag:'test',visualTextCheck:{by:'test',at:'2026-11-06',result:'pass'}}};
    const options={out:path.join(dir,'out'),srcRoot:dir,jobs:1,rules};
    const first=await runIngest([sample],options);assert.equal(first.pass,true);assert.equal(first.manifest.files.length,4);
    const second=await runIngest([sample],options);assert.equal(second.results[0].skipped,true);assert.deepEqual(second.manifest,first.manifest);
    const file=path.join(options.out,first.manifest.files[0].path);fs.writeFileSync(file,'broken');
    const repaired=await runIngest([sample],options);assert.equal(repaired.pass,true);assert.ok(!repaired.results[0].skipped);assert.deepEqual(repaired.manifest,first.manifest);
    const other={...sample,id:'paint_two',uid:'test/paint_two'};
    assert.equal((await runIngest([sample,other],options)).pass,true);
    const targeted=await runIngest([other],options);assert.equal(targeted.pass,true);assert.equal(targeted.results[0].skipped,true);assert.equal(targeted.manifest.rows.length,2);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('immutable storage checker: absent, paired, missing twin, hash mismatch, unsafe path',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ktx-assets-'));const url=new URL('file://'+dir+'/');
  try {
    execFileSync('git',['init','-q',dir]);assert.deepEqual(checkKtx2Assets(url,'HEAD'),{files:0});
    const blob=Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a,0,0,0,0]);
    const files=['assets','assets_lite'].map(p=>({path:p+'/gfx/tex/test/a.albedo.ktx2',bytes:blob.length,sha256:createHash('sha256').update(blob).digest('hex')}));
    for(const f of files){fs.mkdirSync(path.dirname(path.join(dir,f.path)),{recursive:true});fs.writeFileSync(path.join(dir,f.path),blob);}
    execFileSync('git',['add','.'],{cwd:dir});execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','fixtures'],{cwd:dir});
    const manifest={version:1,files,rows:[{uid:'test/a',maps:{albedo:{full:files[0].path,lite:files[1].path}}}]};fs.mkdirSync(path.join(dir,'content/gfx'),{recursive:true});const write=m=>fs.writeFileSync(path.join(dir,'content/gfx/textures.json'),JSON.stringify(m));
    write(manifest);assert.deepEqual(checkKtx2Assets(url,'HEAD'),{files:2,rows:1,bytes:blob.length*2});
    write({...manifest,files:files.slice(0,1)});assert.throws(()=>checkKtx2Assets(url,'HEAD'),/twin/i);
    write({...manifest,files:[{...files[0],sha256:'0'.repeat(64)},files[1]]});assert.throws(()=>checkKtx2Assets(url,'HEAD'),/mismatch/i);
    write({...manifest,files:[{...files[0],path:'../bad.ktx2'},files[1]]});assert.throws(()=>checkKtx2Assets(url,'HEAD'),/path/i);
    write({...manifest,files:[...files,files[0]]});assert.throws(()=>checkKtx2Assets(url,'HEAD'),/duplicate/i);
    write({...manifest,rows:[{uid:'test/a',maps:{nrao:{full:files[0].path,lite:files[1].path}}}]});assert.throws(()=>checkKtx2Assets(url,'HEAD'),/path/i);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('vendor integrity, inert runtime imports, game isolation and WebGL2-only new code',async()=>{
  assert.equal(typeof createTextureSystem,'function');
  const vendor=JSON.parse(fs.readFileSync(new URL('tools/vendor/basis/VENDOR.json',root)));
  assert.equal(vendor.tag,'v1_50_0_2');for(const f of vendor.files){const bytes=fs.readFileSync(new URL('tools/vendor/basis/'+f.path,root));assert.equal(bytes.length,f.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);}
  for(const f of ['LICENSE','LICENSES/Apache-2.0.txt','LICENSES/BSD-3-clause.txt','LICENSES/MIT.txt','LICENSES/Zlib.txt'])assert.ok(fs.existsSync(new URL('tools/vendor/basis/'+f,root)));
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(e.name+'/',d)):[new URL(e.name,d)]);
  for(const f of walk(new URL('js/',root)).filter(f=>f.pathname.endsWith('.js')&&!/gfx\/(textures|tex_formats)\.js$/.test(f.pathname)&&!f.pathname.includes('/js/gfx/materials/'))){const text=fs.readFileSync(f,'utf8');for(const match of text.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)['\"]([^'\"]+)['\"]/g)){if(!match[1].startsWith('.'))continue;const target=new URL(match[1],f).pathname;assert.ok(['js/daynight.js','js/weatherfx.js','js/gfx/index.js','js/gfx/xb4_install.js'].some(p=>f.pathname===new URL(p,root).pathname)||!/\/js\/gfx\/(textures|tex_formats)\.js$/.test(target),f.pathname);}}
  const runtime=fs.readFileSync(new URL('js/gfx/textures.js',root),'utf8');assert.doesNotMatch(runtime,/from\s+['"][^'"]*tools\//);
  for(const file of ['js/gfx/textures.js','js/gfx/tex_formats.js','tools/qa/gfx/ktx2_probe.html','tools/qa/gfx/ktx2_probe.mjs',...walk(new URL('tools/gfx/',root)).filter(f=>/\/(basis_node|texproc|ktx2_pack|ktx2_verify|ingest_adapters|ingest|tex_budget|ktx2_assets)\.mjs$/.test(f.pathname)).map(f=>f.pathname)]) {
    const text=fs.readFileSync(file.startsWith('/')?file:new URL(file,root),'utf8');assert.doesNotMatch(text,/isWebGL2|getContext\(['"]webgl['"]|LuminanceFormat/);
  }
});
