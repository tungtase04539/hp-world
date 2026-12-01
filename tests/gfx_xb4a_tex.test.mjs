import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { sharp } from '../tools/gfx/texproc.mjs';
import { convertTextures, selectSources } from '../tools/gfx/xd6_tex.mjs';
import { parseHeader } from '../tools/gfx/ktx2_verify.mjs';
import { readRules } from '../tools/gfx/texproc.mjs';
const fixture=new URL('./fixtures/gfx_xb4a/',import.meta.url);
test('XB4a XD6 texture selection rejects non-tile cloud and puddle sources',async()=>{
  const index=JSON.parse(await fs.readFile(new URL('index.json',fixture),'utf8')),design=JSON.parse(await fs.readFile(new URL('xd6.json',fixture),'utf8'));
  const rows=selectSources(index,design);assert.equal(rows.length,16);assert.equal(rows.filter(r=>r.tiling).length,12);assert.ok(rows.filter(r=>r.id.startsWith('cloud_')).every(r=>r.source.endsWith('_tile.png')));
  const bad=structuredClone(index);delete bad.items[0].tileFile;assert.throws(()=>selectSources(bad,design),/tileFile/);
});
test('XB4aFUFU rejected masks try remaining X0e options and keep their entire row quarantined',{timeout:45000},async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb4a-qc-'));
  try{
    const design=path.join(tmp,'design'),img=path.join(tmp,'img'),out=path.join(tmp,'out');await fs.mkdir(path.join(design,'data'),{recursive:true});await fs.mkdir(img);
    await fs.copyFile(new URL('xd6.json',fixture),path.join(design,'data/xd6_look.json'));await fs.copyFile(new URL('index.json',fixture),path.join(design,'index.json'));
    let seed=19;const data=new Uint8Array(64*64*3);for(let i=0;i<64*64;i++){seed=Math.imul(seed,1664525)+1013904223;data.fill(seed>>>24,i*3,i*3+3);}
    await sharp(data,{raw:{width:64,height:64,channels:3}}).png().toFile(path.join(img,'cloud_cloudy_tile.png'));
    assert.equal((await readRules()).quality.mask.lumaPsnr,34);
    await assert.rejects(convertTextures({design,img,out,only:['cloud_cloudy'],fullSize:64,liteSize:32,jobs:1}),/MASK_QUALITY/);
    const manifest=JSON.parse(await fs.readFile(path.join(out,'xd6_rows.json'))),result=JSON.parse(await fs.readFile(path.join(out,'encode_results.json'))).results[0];
    assert.deepEqual(manifest.rows,[]);assert.deepEqual(manifest.files,[]);assert.equal(result.verified,false);
    const rejected=result.variants.find(v=>!v.verification.pass);assert.ok(rejected.attempts.some(a=>a.encoding.effort===0));
    assert.ok(rejected.attempts.some(a=>a.encoding.mipFilter==='catmullrom'));assert.ok(rejected.attempts.some(a=>a.encoding.mipFilter==='lanczos6'));
    for(const v of result.variants){await fs.access(path.join(out,v.quarantine));await assert.rejects(fs.access(path.join(out,v.path)));}
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
test('XB4a synthetic 64-square texture encodes deterministically and verifies both single-layer variants',{timeout:45000},async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb4a-'));try{const designDir=path.join(tmp,'design'),img=path.join(tmp,'img');await fs.mkdir(path.join(designDir,'data'),{recursive:true});await fs.mkdir(img);
    await fs.copyFile(new URL('xd6.json',fixture),path.join(designDir,'data/xd6_look.json'));await fs.copyFile(new URL('index.json',fixture),path.join(designDir,'index.json'));
    const data=new Uint8Array(64*64*3);for(let y=0;y<64;y++)for(let x=0;x<64;x++)for(let c=0;c<3;c++)data[(y*64+x)*3+c]=Math.round(128+20*Math.sin(x*Math.PI/32)*Math.cos(y*Math.PI/32));await sharp(data,{raw:{width:64,height:64,channels:3}}).png().toFile(path.join(img,'cloud_cloudy_tile.png'));
    const a=await convertTextures({design:designDir,img,out:path.join(tmp,'a'),only:['cloud_cloudy'],fullSize:64,liteSize:32,jobs:1}),b=await convertTextures({design:designDir,img,out:path.join(tmp,'b'),only:['cloud_cloudy'],fullSize:64,liteSize:32,jobs:1});assert.deepEqual(a.manifest,b.manifest);
    for(const f of a.manifest.files){const aa=await fs.readFile(path.join(tmp,'a',f.path)),bb=await fs.readFile(path.join(tmp,'b',f.path));assert.deepEqual(aa,bb);assert.equal(Math.max(1,parseHeader(aa).layerCount),1);}assert.equal(a.results.every(r=>r.variants.every(v=>v.verification.pass)),true);assert.equal(a.manifest.rows[0].uid,'XD6/cloud_cloudy');assert.equal(a.manifest.rows[0].tileM,6000);
    assert.equal(a.manifest.encodingChoices.length,2);for(const choice of a.manifest.encodingChoices){assert.equal(choice.id,'cloud_cloudy');assert.equal(choice.verified,true);assert.deepEqual(choice.encoding,{effort:2,quality:255,mipFilter:'lanczos3',bitDepth:8});}
    for(const variant of a.results[0].variants){assert.equal(variant.attempts.length,1);assert.deepEqual(variant.encoding,variant.attempts[0].encoding);assert.equal(variant.attempts[0].verification.pass,true);}
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
