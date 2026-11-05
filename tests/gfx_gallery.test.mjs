import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { buildGallery,readManifest,shortGpu } from '../tools/qa/gfx/gallery.mjs';
function fixture(dir){
  const chunk=(t,d)=>{const b=Buffer.alloc(d.length+12);b.writeUInt32BE(d.length);b.write(t,4);d.copy(b,8);let crc=0xffffffff;for(const c of b.subarray(4,-4)){crc^=c;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}b.writeUInt32BE((crc^0xffffffff)>>>0,b.length-4);return b;};
  const head=Buffer.alloc(13);head.writeUInt32BE(1);head.writeUInt32BE(1,4);head[8]=8;head[9]=2;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(Buffer.from([0,40,80,120]))),chunk('IEND',Buffer.alloc(0))]);
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'C1_main_walk.png'),png);
  const m={schema:'hp-golden-run/1',env:'box',tier:1,gpu:'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',profile:null,images:[{scene:'C1',cond:'main',cam:'walk',file:'C1_main_walk.png',sha256:createHash('sha256').update(png).digest('hex'),settle:{settled:true}}]};
  const file=path.join(dir,'manifest.json');fs.writeFileSync(file,JSON.stringify(m));return file;
}
test('golden gallery: eight cards, three columns, missing slots and portable verdict UI',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'golden-gallery-'));
  try{const input=fixture(path.join(root,'run')),out=path.join(root,'gallery'),result=await buildGallery({before:input,pc:input,phone:input,round:2,out,jpeg:85});
    const html=fs.readFileSync(path.join(out,'index.html'),'utf8');assert.equal((html.match(/class="scene"/g)||[]).length,8);assert.equal((html.match(/<style>/g)||[]).length,1);assert.equal((html.match(/<script>/g)||[]).length,1);
    for(const t of ['lang="vi"','Trước','Mới · PC','Mới · Điện thoại','Chưa chụp','Duyệt','Cần sửa','Chép kết quả','prefers-color-scheme:dark','max-width:699px','Ảnh hộp'])assert.ok(html.includes(t),t);
    assert.match(html,/Tier 1 · phần mềm \(SwiftShader\)/);assert.doesNotMatch(html,/Google|ANGLE \(/);
    assert.doesNotMatch(html,/https?:\/\/|<text\b|\p{Extended_Pictographic}/u);assert.match(html,/try\{saved=JSON.parse\(localStorage/);assert.match(html,/try\{localStorage.setItem/);
    const t=JSON.parse(fs.readFileSync(path.join(out,'verdict.template.json')));assert.deepEqual(Object.keys(t),['round','scenes','ts']);assert.equal(t.scenes.length,8);assert.deepEqual(t.scenes[0],{id:'C1',verdict:null,note:''});assert.ok(result.bytes>0);assert.ok(result.files>=5);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('golden gallery: refuses prohibited paths, invalid schema and digest tampering',()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'golden-gallery-'));try{
    for(const name of ['audit','pano','StreetView','satellite','GOOGLE'])assert.throws(()=>readManifest(path.join(root,name,'manifest.json')),/Forbidden/);
    const file=fixture(path.join(root,'run')),m=JSON.parse(fs.readFileSync(file));m.schema='other';fs.writeFileSync(file,JSON.stringify(m));assert.throws(()=>readManifest(file),/schema|manifest/);
    m.schema='hp-golden-run/1';m.images[0].sha256='bad';fs.writeFileSync(file,JSON.stringify(m));assert.throws(()=>readManifest(file),/digest/);
    m.images[0].file='audit.png';fs.writeFileSync(file,JSON.stringify(m));assert.throws(()=>readManifest(file),/Forbidden/);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('golden gallery: flags changed camera poses and failed captures without hiding evidence',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'golden-gallery-pose-'));
  try {
    const before=fixture(path.join(root,'before')),pc=fixture(path.join(root,'pc')),phone=fixture(path.join(root,'phone'));
    for(const [file,x,pass]of [[before,0,true],[pc,3,false],[phone,0,true]]){
      const m=JSON.parse(fs.readFileSync(file));Object.assign(m.images[0],{pass,state:{applied:{camera:{eye:[x,1.6,0],target:[x,1.6,100],fov:62}}}});fs.writeFileSync(file,JSON.stringify(m));
    }
    const out=path.join(root,'gallery');await buildGallery({before,pc,phone,round:1,out});const html=fs.readFileSync(path.join(out,'index.html'),'utf8');
    assert.equal((html.match(/Góc chụp khác ảnh Trước/g)||[]).length,1);
    assert.equal((html.match(/Ảnh chưa qua kiểm tra chụp cảnh/g)||[]).length,1);
    assert.equal((html.match(/class="image-link"/g)||[]).length,3);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});


test('golden gallery: renderer metadata keeps a concise GPU name',()=>{
  assert.equal(shortGpu('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'),'phần mềm (SwiftShader)');
  assert.equal(shortGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 (0x00002882) Direct3D11 vs_5_0 ps_5_0, D3D11)'),'NVIDIA GeForce RTX 4060');
  assert.equal(shortGpu('AMD Radeon 890M'),'AMD Radeon 890M');assert.equal(shortGpu(null),'?');
});
