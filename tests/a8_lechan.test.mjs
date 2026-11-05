import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readGLB, writeGLB, bounds } from '../tools/lib/glb_io_a8.mjs';
import { simplify } from '../tools/lib/simplify.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const assetRoot = process.env.A8_ASSET_ROOT || '/work/evidence/out-assets';
const sourcePath = process.env.A8_SOURCE || '/work/attach/A8-in/src/assets/lechan.glb';
const available = fs.existsSync(path.join(assetRoot, 'MANIFEST.json')) && fs.existsSync(sourcePath);
const skipAssets = available ? false : 'Generate A8 assets first; set A8_ASSET_ROOT and A8_SOURCE for host validation';

function topology(mesh) {
  const vertices=new Map(),edges=new Map(),used=new Set(),ids=[];
  for(let i=0;i<mesh.position.length;i+=3){const key=Array.from(mesh.position.subarray(i,i+3)).join(',');if(!vertices.has(key))vertices.set(key,vertices.size);ids.push(vertices.get(key));}
  let faces=0;
  for(let i=0;i<mesh.indices.length;i+=3){const tri=[ids[mesh.indices[i]],ids[mesh.indices[i+1]],ids[mesh.indices[i+2]]];if(new Set(tri).size<3)continue;faces++;
    for(let c=0;c<3;c++){const a=tri[c],b=tri[(c+1)%3],key=Math.min(a,b)*vertices.size+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);used.add(a);}
  }
  return {euler:used.size-edges.size+faces,boundary:[...edges.values()].filter(n=>n===1).length,nonManifold:[...edges.values()].filter(n=>n>2).length};
}

// Two UV charts on one curved surface, with a deliberate u=1/u=0 seam.
function fixture() {
  const position=[],normal=[],uv=[],indices=[],n=8;
  for(let chart=0;chart<2;chart++){
    const base=position.length/3;
    for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
      const px=chart-1+x/n,py=y/n,pz=.07*Math.sin(py*Math.PI)*Math.cos(px*Math.PI);
      position.push(px,py,pz);normal.push(0,0,1);uv.push(x/n,py);
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=base+y*(n+1)+x,b=a+1,c=b+n+1,d=a+n+1;indices.push(a,b,c,a,c,d);}
  }
  return {position:Float64Array.from(position),normal:Float64Array.from(normal),uv:Float64Array.from(uv),indices:Uint32Array.from(indices)};
}

test('QEM is deterministic and retains distinct UV wedges and open borders', () => {
  const src=fixture(),a=simplify(src,140),b=simplify(src,140);
  assert.ok(a.stats.reached, JSON.stringify(a.stats)); assert.deepEqual(a,b);
  assert.deepEqual(bounds(a.position),bounds(Float32Array.from(src.position)));
  const seam=new Map();
  for(let i=0;i<a.position.length/3;i++)if(a.position[i*3]===0){const key=Array.from(a.position.subarray(i*3,i*3+3)).join(',');if(!seam.has(key))seam.set(key,new Set());seam.get(key).add(a.uv[i*2]);}
  assert.ok([...seam.values()].some(s=>s.has(0)&&s.has(1)), 'UV seam must not be averaged across charts');
  const geometricEdges=new Map(),key=i=>Array.from(a.position.subarray(i*3,i*3+3)).join(',');
  for(let i=0;i<a.indices.length;i+=3)for(let c=0;c<3;c++){
    const u=key(a.indices[i+c]),v=key(a.indices[i+(c+1)%3]),k=[u,v].sort().join('|');geometricEdges.set(k,(geometricEdges.get(k)||0)+1);
  }
  assert.ok([...geometricEdges.values()].every(n=>n===1||n===2), 'no non-manifold edge');
  for(const [edge,n] of geometricEdges)if(n===1){const [a,b]=edge.split('|').map(p=>p.split(',').map(Number));assert.ok((a[0]===b[0]&&Math.abs(a[0])===1)||(a[1]===b[1]&&(a[1]===0||a[1]===1)), 'no new open edge inside the surface');}
});

test('GLB reader rejects a truncated file', async () => {
  await assert.rejects(readGLB(Buffer.alloc(32)), /Invalid GLB/);
});

test('exported LODs parse, preserve placement/skin/materials and meet budgets', {skip:skipAssets}, async () => {
  const source=await readGLB(sourcePath),sourceBB=bounds(source.meshes[0][0].position);
  const sourceTopology=topology(source.meshes[0][0]);
  const manifest=JSON.parse(fs.readFileSync(path.join(assetRoot,'MANIFEST.json')));
  assert.equal(manifest.length,2);
  const require=(await import('node:module')).createRequire(new URL('../server/package.json',import.meta.url)),sharp=require('sharp');
  const sourceHash=createHash('sha256').update(source.bytes).digest('hex');
  for(const entry of manifest){
    const bytes=gunzipSync(fs.readFileSync(path.join(assetRoot,entry.path+'.gz'))),glb=await readGLB(bytes),m=glb.meshes[0][0],lite=entry.path.startsWith('assets_lite/');
    assert.equal(bytes.length,entry.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);assert.equal(entry.source_sha256,sourceHash);
    assert.equal(m.indices.length/3,entry.triangles);assert.ok(entry.triangles <= (lite?6000:60000));assert.ok(bytes.length<=8000000);
    assert.equal(glb.json.skins?.length||0,source.json.skins?.length||0);assert.equal(glb.json.animations?.length||0,source.json.animations?.length||0);
    assert.deepEqual(glb.json.nodes,source.json.nodes);assert.deepEqual(glb.json.materials,source.json.materials);assert.deepEqual(glb.json.scenes,source.json.scenes);
    assert.deepEqual(topology(m),sourceTopology,'closed surface/arm opening must survive simplification');
    assert.equal(glb.images.length,source.images.length);
    const bb=bounds(m.position);
    for(let c=0;c<3;c++)for(const side of ['min','max'])assert.ok(Math.abs(bb[side][c]-sourceBB[side][c]) <= (sourceBB.max[c]-sourceBB.min[c])*.01);
    for(const data of [m.position,m.normal,m.uv])assert.ok(data.every(Number.isFinite));
    for(const i of m.indices)assert.ok(i>=0&&i<m.position.length/3);
    for(let i=0;i<m.normal.length;i+=3)assert.ok(Math.abs(Math.hypot(...m.normal.subarray(i,i+3))-1)<.002);
    for(let i=0;i<glb.images.length;i++){const meta=await sharp(glb.images[i].bytes).metadata();assert.ok(meta.width<=(lite?1024:2048)&&meta.height<=(lite?1024:2048));assert.equal(meta.width,entry.textures[i].width);assert.equal(meta.height,entry.textures[i].height);}
    const roundtrip=await readGLB(writeGLB(glb,glb.meshes,glb.images));assert.deepEqual(roundtrip.meshes[0][0],m);
  }
});

function nodeFixture(code,tier=1){
  const result=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',code],{cwd:root,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000});
  assert.equal(result.status,0,result.stderr||result.stdout);return JSON.parse(result.stdout.trim().split('\n').at(-1));
}
const moduleCode=`
const { makeCtx, TARGETS } = await import('./js/lm/index.js');
const terrain = await import('./js/terrain.js');
const mod = (await import('./js/lm/lechan.js')).default;
const { k, pend } = makeCtx('lechan', TARGETS.lechan, { world: { lechanGLB:true,lmMasses:[],facadeMats:[],roadNet:null }, LAND_H:2, groundHeightNoDeck:terrain.groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[] }, {children:[],add(){}});
const site=mod.build(k),byMaterial={};let triangles=0,finite=true;
for(const B of pend.builders)for(const [key,buf] of B.bufs){byMaterial[key]=(byMaterial[key]||0)+buf.i.length/3;triangles+=buf.i.length/3;finite &&= [...buf.p,...buf.n,...buf.u].every(Number.isFinite);}
console.log(JSON.stringify({triangles,byMaterial,finite,site,solids:pend.solids.length}));`;

test('TIER 1 square merges kerbs into stone|core and reserves 3000 statue triangles', () => {
  const built=nodeFixture(moduleCode);
  assert.ok(built.finite);assert.ok(built.solids>=6);assert.ok(built.site.statueGLB);
  assert.equal(+(built.site.statueTop-built.site.statueBase).toFixed(2),7.5);
  assert.deepEqual(Object.keys(built.byMaterial).filter(k=>k.startsWith('stone|')),['stone|core']);
  assert.ok(built.triangles+3000<=7000,JSON.stringify(built));
});

test('TIER 1 actual exported statue plus module stays within 7000 triangles', {skip:skipAssets}, () => {
  const entry=JSON.parse(fs.readFileSync(path.join(assetRoot,'MANIFEST.json'))).find(x=>x.path.startsWith('assets_lite/'));
  assert.ok(nodeFixture(moduleCode).triangles+entry.triangles<=7000);
});

test('ASSET1 MR JPEG reduces bytes while preserving every channel and the other maps', {skip:skipAssets}, async t => {
  const require=(await import('node:module')).createRequire(new URL('../server/package.json',import.meta.url)),sharp=require('sharp');
  const source=await readGLB(sourcePath),manifest=JSON.parse(fs.readFileSync(path.join(assetRoot,'MANIFEST.json')));
  const material=source.json.materials[0],mr=source.json.textures[material.pbrMetallicRoughness.metallicRoughnessTexture.index].source;
  const albedo=source.json.textures[material.pbrMetallicRoughness.baseColorTexture.index].source,normal=source.json.textures[material.normalTexture.index].source;
  for(const entry of manifest){
    const glb=await readGLB(gunzipSync(fs.readFileSync(path.join(assetRoot,entry.path+'.gz')))),lite=entry.path.startsWith('assets_lite/'),size=lite?1024:2048;
    assert.equal((await sharp(glb.images[mr].bytes).metadata()).format,'jpeg');
    const resized=()=>sharp(source.images[mr].bytes).resize({width:size,height:size,fit:'inside',kernel:'lanczos3'});
    const lossless=await resized().png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();
    const input=await sharp(lossless).removeAlpha().raw().toBuffer(),output=await sharp(glb.images[mr].bytes).removeAlpha().raw().toBuffer(),errors=[0,0,0];
    assert.equal(input.length,output.length);
    for(let i=0;i<input.length;i++)errors[i%3]+=(input[i]-output[i])**2;
    const psnr=errors.map(e=>e?10*Math.log10(255**2/(e/(input.length/3))):Infinity);
    assert.ok(psnr.every(v=>v>=38),JSON.stringify(psnr));
    const textureBytes=glb.images.reduce((n,i)=>n+i.bytes.length,0);
    if(lite){assert.ok(glb.bytes.length<=950000,entry.path+': '+glb.bytes.length);assert.ok(textureBytes<=850000);}
    else assert.ok(glb.images[mr].bytes.length<=lossless.length*.5);
    for(let i=0;i<source.images.length;i++)if(i!==mr){
      const pipeline=sharp(source.images[i].bytes).resize({width:size,height:size,fit:'inside',kernel:'lanczos3'});
      const expected=await (i===albedo||i===normal?pipeline.jpeg({quality:i===normal?98:90,chromaSubsampling:'4:4:4',mozjpeg:false}):pipeline.png({compressionLevel:9,adaptiveFiltering:true})).toBuffer();
      assert.deepEqual(glb.images[i].bytes,expected,'albedo/normal/emissive encoding unchanged');
    }
    t.diagnostic(JSON.stringify({path:entry.path,bytes:glb.bytes.length,textureBytes,mrBytes:glb.images[mr].bytes.length,losslessBytes:lossless.length,psnr}));
  }
});

test('night lighting: one shadowless warm spot, no daytime emission change, late GLB registration', () => {
  for(const tier of [0,1,3]){
    const result=nodeFixture(`
      import * as T from 'three';
      const { MeshoptDecoder } = await import('./lib/jsm/libs/meshopt_decoder.module.js');
      MeshoptDecoder.useWorkers=undefined;
      location.href='http://127.0.0.1/';
      globalThis.fetch=async()=>new Response(new Uint8Array());
      const { createLeChanLights } = await import('./js/lm/lechan_lights.js');
      const { NIGHT_U } = await import('./js/daynight.js');
      const scene=new T.Scene(),system=createLeChanLights(scene,{lechanCenter:[-234,166],lmProc:{built:{lechan:{statueBase:4.88,statueTop:12.38}}}},()=>{});
      const material=new T.MeshStandardMaterial({color:0x534838,emissive:0,emissiveIntensity:0});
      const root=new T.Group();root.add(new T.Mesh(new T.BoxGeometry(),material));system.addStatue(root);system.addStatue(root);
      const shader={uniforms:{},fragmentShader:'#include <emissivemap_fragment>'};material.onBeforeCompile(shader,{});
      const calls=()=>scene.children.filter(x=>x.isMesh&&x.visible).length;
      system.update(0);const day=system.lights.every(x=>x.intensity===0),dayCalls=calls();
      system.update(1);const night=system.lights.every(x=>x.intensity>0&&!x.castShadow&&x.target.position.y>8),nightCalls=calls();
      system.update(1,1);const rainCalls=calls();
      console.log(JSON.stringify({count:system.lights.length,day,night,dayCalls,nightCalls,rainCalls,registered:system.bronze.length,shared:shader.uniforms.uLeChanNight===NIGHT_U,emissive:material.emissive.getHex(),intensity:material.emissiveIntensity,rim:shader.fragmentShader.includes('lcRim')}));
    `,tier);
    assert.equal(result.count,tier===0?0:1);assert.ok(result.day&&result.night&&result.shared&&result.rim);assert.equal(result.registered,1);assert.equal(result.emissive,0);assert.equal(result.intensity,0);
    assert.equal(result.dayCalls,3);assert.equal(result.nightCalls,tier===0?8:4);assert.equal(result.rainCalls,result.nightCalls+1);
  }
});
