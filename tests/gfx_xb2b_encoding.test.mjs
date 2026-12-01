import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeCardNumeric,encodeCardAlbedo} from '../tools/qa/gfx/xb2b_encode.mjs';
import {verifyKtx2,decodeKtx2} from '../tools/gfx/ktx2_verify.mjs';
import {readRules} from '../tools/gfx/texproc.mjs';
import {verifyCardCodes} from '../tools/qa/gfx/xb2b_probe.mjs';

test('XB2b explicit numeric mip chain passes the original verifier and is byte deterministic',async()=>{
 const w=64,h=32,images=[0,1].map(layer=>{
  const data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([x<20+layer?128:255,128,y<18?0:255,255],(y*w+x)*4);
  return {w,h,data,hasAlpha:true};
 });
 const rules=await readRules(),a=await encodeCardNumeric(images,rules),b=await encodeCardNumeric(images,rules);
 assert.deepEqual(a,b);
 const qc=await verifyKtx2(a,images,'nrao',rules);
 assert.equal(qc.pass,true,JSON.stringify(qc.metrics));
 assert.equal(qc.header.layerCount,2);
 assert.equal(qc.header.levelCount,7);
 for(let layer=0;layer<2;layer++)assert.equal((await decodeKtx2(a,[0,1,2,3,4,5,6],layer)).length,7);
});

test('XB2b categorical albedo retains all flat interior codes at full and lite mips',async()=>{
 const w=64,h=64,images=[0,1].map(layer=>{
  const data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const panel=x>9+layer&&x<48&&y>8&&y<52,trim=x%19<3||y%23<3;
   data.set([panel?123:180,panel?124:160,panel?125:140,panel?192:trim?128:240],(y*w+x)*4);
  }
  return {w,h,data,hasAlpha:true};
 });
 const rules=await readRules(),a=await encodeCardAlbedo(images,rules),b=await encodeCardAlbedo(images,rules);
 assert.deepEqual(a,b);
 const qc=await verifyKtx2(a,images,'albedoA',rules),codes=await verifyCardCodes(a,images);
 assert.equal(qc.pass,true,JSON.stringify(qc.metrics));
 assert.equal(codes.pass,true,JSON.stringify(codes.rows));
 assert.ok(codes.rows.every(row=>row.interior>0&&row.mismatch===0));
 assert.equal(qc.header.supercompressionScheme,1);
 assert.equal(qc.header.transfer,2);
});
