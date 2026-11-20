import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../../server/package.json',import.meta.url)),sharp=require('sharp');
const [photos,run,dest,views='gate,centre,night']=process.argv.slice(2);
fs.mkdirSync(dest,{recursive:true});
const read=arm=>{
  const dir=path.join(photos,arm,'desktop',run);
  const receipt=JSON.parse(fs.readFileSync(path.join(dir,'run.json')));
  assert.ok(receipt.complete&&receipt.boot.tier===3&&/Metal/.test(receipt.boot.gpu)&&!receipt.pageErrors.length&&!receipt.httpErrors.length);
  return {dir,receipt};
};
const a=read('base'),b=read('default'),result={base:a.receipt.build,candidate:b.receipt.build,gpu:b.receipt.boot.gpu,views:{}};
for(const view of views.split(',')){
  const p=a.receipt.cameras[view],q=b.receipt.cameras[view];
  for(const k of ['eye','look','matrix','projection','size','hour','tier'])assert.deepEqual(q[k],p[k],view+' '+k);
  const decode=arm=>sharp(path.join(arm.dir,view+'.png')).removeAlpha().raw().toBuffer();
  const x=await decode(a),y=await decode(b),diff=Buffer.alloc(x.length);
  assert.equal(x.length,y.length);let changed=0,max=0,total=0;
  for(let i=0;i<x.length;i+=3){
    let delta=0;
    for(let j=i;j<i+3;j++){const d=Math.abs(x[j]-y[j]);delta=Math.max(delta,d);total+=d;diff[j]=Math.min(255,d*8);}
    if(delta)changed++;max=Math.max(max,delta);
  }
  const [width,height]=p.size,hash=v=>createHash('sha256').update(v).digest('hex');
  result.views[view]={width,height,pixels:width*height,changed,maxChannel:max,meanChannel:total/x.length,
    baseRgb:hash(x),candidateRgb:hash(y),eye:p.eye,look:p.look};
  await sharp(diff,{raw:{width,height,channels:3}}).png().toFile(path.join(dest,view+'-diff-x8.png'));
}
fs.writeFileSync(path.join(dest,'pixels.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.views));
