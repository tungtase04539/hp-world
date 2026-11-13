await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const T=await import('../lib/three.module.js');
const {createPool}=await import('../js/gfx/materials/pool.js');
const {createMaterialLibrary}=await import('../js/gfx/materials/library.js');
const {levelBytes,predictFormat,formatTarget}=await import('../js/gfx/tex_formats.js');
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));

// Execute the actual vendored renderer method with its actual format converter.
// Only WebGL and the renderer's state/storage boundary are doubled.
const rendererSource=T.WebGLRenderer.toString();
const copySource=rendererSource.match(/this\.copyTextureToTexture = (function[^]*?)\n\t\t};/)[1]+'\n}';
const oldCopySource=copySource.replace('dstTexture.format, dstTexture.colorSpace','dstTexture.format')
 .replace('dstTexture.isData3DTexture || dstTexture.isCompressedArrayTexture','dstTexture.isData3DTexture');
function harness(source=copySource){
 const calls=[],inits=[],extensions={COMPRESSED_RGB8_ETC2:0x9274,COMPRESSED_SRGB8_ETC2:0x9275,
  COMPRESSED_RGBA8_ETC2_EAC:0x9278,COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:0x9279,
  COMPRESSED_RGBA_ASTC_4x4_KHR:0x93b0,COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:0x93d0};
 const constants={TEXTURE_2D:0x0de1,TEXTURE_2D_ARRAY:0x8c1a,TEXTURE_3D:0x806f,TEXTURE0:0x84c0,RGBA:0x1908,UNSIGNED_BYTE:0x1401};
 const methods=new Set(['texSubImage2D','compressedTexSubImage2D','texSubImage3D','compressedTexSubImage3D','copyTexSubImage2D','copyTexSubImage3D','framebufferTexture2D','framebufferTextureLayer','blitFramebuffer','generateMipmap']);
 const gl=new Proxy(constants,{get:(o,k)=>methods.has(k)?(...args)=>calls.push([k,...args]):o[k]??k});
 const state={getParameter:()=>0};
 for(const name of ['activeTexture','pixelStorei','bindFramebuffer','unbindTexture'])state[name]=(...args)=>calls.push([name,...args]);
 const textures={};for(const name of ['setTexture2D','setTexture2DArray','setTexture3D'])textures[name]=()=>{};
 const copy=new Function('_gl','state','textures','utils','properties','return '+source)(gl,state,textures,new T.WebGLUtils(gl,{get:()=>extensions}),new Map());
 const renderer={isWebGLRenderer:true,domElement:new EventTarget(),capabilities:{getMaxAnisotropy:()=>1},initTexture:t=>inits.push(t),copyTextureToTexture:copy};
 return {renderer,calls,inits};
}
function sourceFor(target,w=4,h=4,levels=3){
 return new T.CompressedTexture(Array.from({length:levels},(_,i)=>{
  const width=Math.max(1,w>>i),height=Math.max(1,h>>i);
  return {width,height,data:new Uint8Array(levelBytes(width,height,target)).fill(23+i)};
 }),w,h,target.format);
}
test('GBDCpinR vendored r186 copies compressed array layers',t=>{
 const h=harness(),target=predictFormat('albedo',{etc2:true});
 const pool=createPool({key:'real-r186',capacity:4,profile:'T2M',renderer:h.renderer,target,levels:3,releaseCpuAfterUpload:true});t.after(()=>pool.dispose());
 assert.equal(pool.bytes().uploadFallback,null);
 assert.equal(pool.cpuBacked,false);
 assert.equal(pool.bytes().uploadPath,'copyTextureToTexture');
 const src=sourceFor(target),data=src.mipmaps.map(m=>m.data);
 pool.enqueue(pool.acquire('published',2),src);assert.equal(pool.tick(),1);
 const copies=h.calls.filter(c=>c[0]==='compressedTexSubImage3D');
 assert.equal(copies.length,3);
 copies.forEach((c,i)=>assert.deepEqual(c,['compressedTexSubImage3D',0x8c1a,i,0,0,2,Math.max(1,4>>i),Math.max(1,4>>i),1,0x9275,data[i]]));
 assert.deepEqual(src.mipmaps,[]);
 assert.equal(pool.bytes().cpuRetainedBytes,pool.bytes().tableBytes);
});
for(const [kind,format,expected]of [
 ['albedo',T.RGB_ETC2_Format,0x9275],['decal',T.RGBA_ETC2_EAC_Format,0x9279],
 ['nrao',T.RGBA_ETC2_EAC_Format,0x9278],['albedo',T.RGBA_ASTC_4x4_Format,0x93d0],
 ['decal',T.RGBA_ASTC_4x4_Format,0x93d0],['nrao',T.RGBA_ASTC_4x4_Format,0x93b0],
])test('GBDCpinR real format conversion '+kind+'/'+format,t=>{
 const h=harness(),target=formatTarget(format),pool=createPool({key:'enum',capacity:3,profile:'T2M',renderer:h.renderer,target,mapKind:kind,levels:3});t.after(()=>pool.dispose());
 pool.enqueue(pool.acquire('row',1),sourceFor(target));pool.tick();
 const copies=h.calls.filter(c=>c[0]==='compressedTexSubImage3D');
 assert.equal(copies.length,3);assert.deepEqual(copies.map(c=>[c[2],c[5],c[9]]),[0,1,2].map(i=>[i,1,expected]));
});
test('GBDCpinR DataTexture and Canvas 2D GL calls equal the pre-backport method',()=>{
 for(const make of [()=>new T.DataTexture(new Uint8Array(64),4,4),()=>new T.CanvasTexture({width:4,height:4})]){
  const src=make(),dst=new T.Texture();dst.colorSpace=T.SRGBColorSpace;dst.generateMipmaps=false;
  const current=harness(),base=harness(oldCopySource);
  current.renderer.copyTextureToTexture(src,dst,null,new T.Vector2(2,3),0,0);
  base.renderer.copyTextureToTexture(src,dst,null,new T.Vector2(2,3),0,0);
  assert.deepEqual(current.calls,base.calls);
  assert.equal(current.calls.filter(c=>c[0]==='texSubImage2D').length,1);
  src.dispose();dst.dispose();
 }
});
test('GBDCpinR T2M capacity retains only tables after its pending source uploads',t=>{
 const h=harness(),target=predictFormat('albedo',{etc2:true});
 const pool=createPool({key:'albedo:512x512',capacity:48,flatSlots:2,w:512,h:512,levels:10,profile:'T2M',target,renderer:h.renderer,releaseCpuAfterUpload:true});t.after(()=>pool.dispose());
 assert.equal(pool.bytes().cpuRetainedBytes,50*8*16);
 const src=sourceFor(target,512,512,10),pending=src.mipmaps.reduce((n,m)=>n+m.data.byteLength,0);
 pool.enqueue(pool.acquire('resident',47),src);
 assert.equal(pool.bytes().cpuRetainedBytes,pool.bytes().tableBytes+pending);
 pool.tick();assert.equal(pool.bytes().cpuPendingBytes,0);assert.equal(pool.bytes().cpuBytes,0);
 assert.equal(pool.bytes().cpuRetainedBytes,pool.bytes().tableBytes);
});
async function libraryFixture(t,{mirrored=false}={}){
 const h=harness(mirrored?oldCopySource:copySource),base=catalog.materials.find(r=>r.id==='wall_plaster_white_a');
 const rows=['active','cached','unused','token'].map((id,i)=>({...base,id,uid:'qa/'+id,variant:null,srcW:i===3?8:4,srcH:4}));
 const small={...catalog,render:{...catalog.render,uploadSlice:{...catalog.render.uploadSlice,T2M:1}},materials:rows,decals:[]};
 const manifestRows=rows.slice(0,3).map(row=>({...row,maps:{albedo:{lite:row.uid+'.a'},nrao:{lite:row.uid+'.n'}}}));
 const manifest={rows:manifestRows,files:manifestRows.flatMap(r=>Object.values(r.maps).map(m=>({path:m.lite})))};
 const loads=[],sources=[];let wait;
 const textures={ready:Promise.resolve(),info:()=>({caps:{etc2:true}}),async load(row,map){
  loads.push(row.uid+'/'+map);if(wait)await wait;
  const source=sourceFor(predictFormat(map==='nrao'?'nrao':'albedo',{etc2:true}));sources.push(source);return source;
 }};
 const lib=createMaterialLibrary({renderer:h.renderer,profile:'T2M',catalog:small,capacities:4,texManifest:manifest,textures});t.after(()=>lib.dispose());
 await lib.ready;const cached=await lib.acquire(['qa/cached']);while(lib.tick());lib.release(cached);
 await lib.acquire(['qa/active','qa/token']);while(lib.tick());
 return {h,lib,loads,sources,delay:p=>{wait=p;}};
}
test('GBDCpinR canvas restoration reloads exactly cached published residents and preserves slots and tables',async t=>{
 const {h,lib,loads}=await libraryFixture(t),before=lib.stats(),placements=['qa/active','qa/cached','qa/token'].map(id=>lib.place(id));
 const table=lib.material(placements[0].poolKey).userData.gfx.uniforms.gfxTable.value,params=table.image.data.slice();
 const tables=h.inits.filter(p=>p.isCompressedArrayTexture).map(p=>p);
 loads.length=0;h.calls.length=0;h.inits.length=0;
 h.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
 const restore=lib.restore();assert.equal(lib.restore(),restore);await restore;await lib.restore();
 assert.deepEqual(loads.sort(),['qa/active/albedo','qa/active/nrao','qa/cached/albedo','qa/cached/nrao']);
 assert.equal(h.calls.filter(c=>c[0]==='compressedTexSubImage3D').length,12);
 assert.ok(tables.every(texture=>h.inits.includes(texture)));
 assert.equal(h.inits.filter(texture=>texture.isDataArrayTexture).length,0);
 assert.deepEqual(['qa/active','qa/cached','qa/token'].map(id=>lib.place(id)),placements);
 assert.equal(lib.material(placements[0].poolKey).userData.gfx.uniforms.gfxTable.value,table);assert.deepEqual(table.image.data,params);
 assert.deepEqual(lib.stats().pools.map(p=>[p.key,p.used,p.cached,p.cpuTableBytes]),before.pools.map(p=>[p.key,p.used,p.cached,p.cpuTableBytes]));
 assert.equal(lib.stats().pendingUploads,0);assert.equal(lib.stats().cpuPendingBytes,0);
 lib.dispose();const n=loads.length;h.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));await lib.restore();assert.equal(loads.length,n);
});
test('GBDCpinR CPU-mirrored pools remain under Three context recovery',async t=>{
 const {h,lib,loads}=await libraryFixture(t,{mirrored:true});loads.length=0;h.inits.length=0;
 h.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));await lib.restore();
 assert.deepEqual(loads,[]);assert.deepEqual(h.inits,[]);
});
test('GBDCpinR dispose cancels an in-flight restore and releases its late source',async t=>{
 const {h,lib,loads,sources,delay}=await libraryFixture(t);let resume;
 delay(new Promise(resolve=>{resume=resolve;}));loads.length=0;h.calls.length=0;
 const restoring=lib.restore();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(loads.length,1);lib.dispose();resume();await restoring;
 assert.equal(h.calls.filter(c=>c[0]==='compressedTexSubImage3D').length,0);
 assert.equal(loads.length,1);
 assert.deepEqual(sources.at(-1).mipmaps,[]);
});
test('GBDCpinR kits await the shared restore before checking programs and restoring coverage',async()=>{
 const source=fs.readFileSync(new URL('../js/gfx/kits/runtime.js',import.meta.url),'utf8'),start=source.indexOf('function installContextRecovery(renderer){');
 assert.ok(start>=0);const body=source.slice(start,source.indexOf('\n}',start)+2),handlers=new Map(),scene={};
 let release,calls=0,updated=0;const barrier=new Promise(resolve=>{release=resolve;});
 const state={loaded:new Map(),root:{updateMatrixWorld(){updated++;}},library:{restore(){calls++;return barrier;}}};
 const renderer={domElement:{addEventListener:(name,fn)=>handlers.set(name,fn)},shadowMap:{},initTexture(){}};
 const install=new Function('session','hp','clock','setReplacement','compileKitGroup','fault','drain',body+';return installContextRecovery;')
  (state,()=>({scene}),()=>0,()=>{},async()=>true,error=>{throw error;},()=>{});
 install(renderer);const pending=handlers.get('webglcontextrestored')();await Promise.resolve();
 try{assert.equal(calls,1);assert.equal(updated,0);assert.equal(state.contextRestoring,true);}
 finally{release();await pending;}
 assert.equal(updated,1);assert.equal(state.contextRestoring,false);assert.equal(renderer.shadowMap.needsUpdate,true);
});
