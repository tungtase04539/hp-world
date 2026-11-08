import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

const tool=fileURLToPath(new URL('../tools/qa/gfx/xb2ch_compare.mjs',import.meta.url));
// Small original PNG writer: fixtures exercise the actual CLI and PNG decoder.
function png(pixel=[232,200,128,255],extra=false){
 const width=384,height=216,raw=Buffer.alloc((width*4+1)*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const at=y*(width*4+1)+1+x*4;raw.set([100,100,100,255],at);
 }
 raw.set(pixel,107*(width*4+1)+1+91*4);
 if(extra)raw[107*(width*4+1)+1+92*4]++;
 const chunk=(type,data)=>{
  const name=Buffer.from(type),body=Buffer.concat([name,data]),result=Buffer.alloc(data.length+12);
  result.writeUInt32BE(data.length);body.copy(result,4);
  let crc=0xffffffff;for(const byte of body){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  result.writeUInt32BE((crc^0xffffffff)>>>0,result.length-4);return result;
 };
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb2chfufu-compare-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const a=path.join(dir,'base'),b=path.join(dir,'candidate');fs.mkdirSync(a);fs.mkdirSync(b);
 const row={pass:true,kits:false,tier:3,frames:8,url:'http://localhost/index.html?qa=1',protocol:{seed:314159},renderer:{gpu:'ANGLE SwiftShader'},behavior:{hash:'exact'},views:[]};
 for(let c=1;c<=8;c++)for(const condition of ['day','night']){
  const id='C'+c+'_'+condition;
  row.views.push({id,state:{camera:[1,2,3],dayNight:{t:.8125},weather:'clear',trees:'fixed'},samples:Array.from({length:8},()=>({calls:616,triangles:3079704}))});
  for(const destination of [a,b])fs.writeFileSync(path.join(destination,id+'.png'),png());
 }
 const write=(target,data)=>fs.writeFileSync(path.join(target,'result.json'),JSON.stringify(data));write(a,row);write(b,row);
 const run=(...flags)=>{
  const out=path.join(dir,'comparison.json'),result=spawnSync(process.execPath,[tool,'identity',a,b,out,...flags],{encoding:'utf8'});
  return {code:result.status,result:JSON.parse(fs.readFileSync(out)),stdout:result.stdout};
 };
 return {a,b,row,write,run};
}

test('identity CLI stays strict by default and prints the explicit baseline-calibrated C4 exception',t=>{
 const {b,run}=fixture(t);fs.writeFileSync(path.join(b,'C4_night.png'),png([230,198,124,255]));
 const strict=run();assert.equal(strict.code,1);assert.equal(strict.result.pass,false);
 assert.equal(strict.result.comparisonMode,'strict');
 const allowed=run('--allow-swiftshader-c4-noise');assert.equal(allowed.code,0);assert.equal(allowed.result.pass,true);
 assert.match(allowed.stdout,/--allow-swiftshader-c4-noise/);
 const c4=allowed.result.views.find(v=>v.id==='C4_night');assert.equal(c4.identical,false);assert.equal(c4.rendererNoise.accepted,true);
});

test('C4 renderer-noise option never relaxes counts, camera, other pixels, or its observed channel range',t=>{
 const {b,row,write,run}=fixture(t),flag='--allow-swiftshader-c4-noise';
 for(const cause of ['draw calls','triangles','camera','second pixel','range','alpha','renderer']){
  const changed=structuredClone(row),c4=changed.views.find(v=>v.id==='C4_night');
  if(cause==='draw calls')c4.samples[0].calls++;
  if(cause==='triangles')c4.samples[0].triangles++;
  if(cause==='camera')c4.state.camera[0]++;
  if(cause==='renderer')changed.renderer.gpu='hardware';
  const pixel=cause==='range'?[229,198,124,255]:cause==='alpha'?[230,198,124,254]:[230,198,124,255];
  fs.writeFileSync(path.join(b,'C4_night.png'),png(pixel,cause==='second pixel'));write(b,changed);
  const result=run(flag);assert.equal(result.code,1,cause);assert.equal(result.result.pass,false,cause);
 }
});
