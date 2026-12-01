import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng} from '../../tools/qa/gfx/png.mjs';

const out=path.resolve('jobs-out/GBG1'),read=p=>JSON.parse(fs.readFileSync(path.join(out,p),'utf8'));
const files=['identity-t3-r1.json','identity-t3-r2.json','identity-t3-r3.json',
 'base-repeat-t3-r2.json','base-repeat-t3-r3.json','final-repeat-t3-r2.json','final-repeat-t3-r3.json','identity-t1.json'];
const cache=new Map(),load=file=>{if(!cache.has(file))cache.set(file,decodePng(file));return cache.get(file);};
const result={schema:'hp.gbg1.strict-pixels/1',method:'Exact decoded RGBA; unchanged strict comparator supplies verdicts. No tolerance or pixel omission.',comparisons:[]};
for(const file of files){
 const r=read(file),views=[];
 for(const view of r.views){
  const a=load(path.join(r.before,view.id+'.png')),b=load(path.join(r.after,view.id+'.png'));
  if(a.width!==b.width||a.height!==b.height)throw Error('Capture dimensions differ');
  const pixels=[];
  for(let i=0;i<a.data.length;i+=4)if([0,1,2,3].some(k=>a.data[i+k]!==b.data[i+k]))
   pixels.push({x:(i/4)%a.width,y:Math.floor(i/4/a.width),before:[...a.data.subarray(i,i+4)],after:[...b.data.subarray(i,i+4)]});
  if(pixels.length!==view.diffPixels)throw Error('Strict comparator pixel count differs');
  views.push({id:view.id,pass:view.pass,diffPixels:view.diffPixels,pixels});
 }
 result.comparisons.push({file,pass:r.pass,views});
}
result.captures=[];
for(const side of ['base','final'])for(const n of [1,2,3]){
 const dir=`off-${side}-t3-r${n}`,r=read(dir+'/result.json');
 result.captures.push({dir,views:r.views.map(v=>{
  const d=load(path.join(out,dir,v.id+'.png'));
  return {id:v.id,rgbaSha256:createHash('sha256').update(d.data).digest('hex')};
 })});
}
fs.writeFileSync(path.join(out,'strict-pixels.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.comparisons.map(r=>({file:r.file,pass:r.pass,diff:r.views.filter(v=>v.diffPixels).map(v=>({view:v.id,pixels:v.diffPixels}))})),null,2));
