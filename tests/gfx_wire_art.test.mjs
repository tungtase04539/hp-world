import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {measureWireArt} from '../tools/qa/gfx/wire_art.mjs';

function imageProfile({amplitude=.2,halo=0,bright=false,wings=false}={}){
 const width=96,height=64,off=new Uint8Array(width*height*4),on=new Uint8Array(off.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const d=Math.abs(y-32),core=Math.max(0,1-d/2),tail=wings?(d>=6&&d<=10?.3:0):halo*Math.max(0,1-d/10);
  const value=Math.max(core,tail)*amplitude*(bright?-1:1),i=(y*width+x)*4;
  for(let c=0;c<3;c++){off[i+c]=128;on[i+c]=Math.round(128-value*255);}off[i+3]=on[i+3]=255;
 }
 return measureWireArt({on,off,width,height,lines:[{a:[16,32],b:[80,32]}],skyWindow:[0,0,width,height]});
}

test('CPU art oracle retains disappeared/bright cores and rejects a broad halo',()=>{
 const reference=imageProfile(),dim=imageProfile({amplitude:.02}),missing=imageProfile({amplitude:0}),bright=imageProfile({bright:true}),halo=imageProfile({halo:.45}),wings=imageProfile({wings:true});
 assert.ok(reference.meanCoreContrast>0&&reference.maxHaloRatio<=3);
 assert.ok(dim.meanCoreContrast<reference.meanCoreContrast*.6);
 assert.equal(missing.sampleCount,reference.sampleCount);assert.equal(missing.meanCoreContrast,0);
 assert.ok(bright.meanSignedCoreContrast<0&&bright.maxBrightening>0);
 assert.ok(halo.maxHaloRatio>3,'a large low-contrast region must not pass as a clean core');
 assert.ok(wings.maxHaloRatio>3,'separated wings must count as halo support');
});

test('T3 c2_walk night CPU core contrast and halo match the executing source',()=>{
 const f=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/gfx_xb5b9/art.json.gz',import.meta.url))));
 const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
 for(const [file,sha]of Object.entries(f.sourceHashes))assert.equal(hash(fs.readFileSync(new URL('../'+file,import.meta.url))),sha,'art source pin '+file);
 assert.equal(f.tier,3);assert.equal(f.id,'c2_walk');assert.equal(f.hour,21);assert.equal(f.width,1280);assert.equal(f.height,720);
 for(const arm of ['candidate','legacy'])for(const k of ['world','inverse','projection','projectionInverse']){assert.equal(f[arm].camera[k].length,16,k);assert.ok(f[arm].camera[k].every(Number.isFinite));}
 assert.equal(f.valid,true);assert.deepEqual(f.candidate.camera,f.legacy.camera,'same CPU camera and projection');
 assert.match(f.gpu,/SwiftShader/);assert.equal(f.post,true,'art must use the same compositor as the screenshots');
 const measure=arm=>measureWireArt({on:Buffer.from(arm.on,'base64'),off:Buffer.from(arm.off,'base64'),width:f.width,height:f.height,lines:arm.lines,skyWindow:f.skyWindow});
 const candidate=measure(f.candidate),legacy=measure(f.legacy);
 assert.ok(candidate.sampleCount>=3&&legacy.sampleCount>=3,'nonempty sky cores selected independently of brightness');
 assert.ok(legacy.meanCoreContrast>0,'legacy contrast magnitude is measured and nonzero');
 assert.ok(candidate.meanCoreContrast>=legacy.meanCoreContrast*.6,'night core contrast >= legacy × 0.6');
 assert.ok(candidate.maxHaloRatio<=3,'no halo region wider than 3 × core');
 assert.ok(candidate.maxBrightening<=2/255,'wire must not brighten the night sky');
});
