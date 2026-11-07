import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { decodePng } from './png.mjs';
import { comparePixels } from './x0d_compare.mjs';

export function compareImages(a,b){return comparePixels(decodePng(a),decodePng(b));}
export function compareBoots(baseDir,finalDir,{independentAA,expectedViews=30}={}){
 const read=dir=>JSON.parse(fs.readFileSync(path.join(dir,'summary.json'))),a=read(baseDir),b=read(finalDir);
 const programs=x=>x.startPrograms.map(p=>[p.cacheKey,p.vertexSha256,p.fragmentSha256]).sort((x,y)=>x[0].localeCompare(y[0]));
 const aa=independentAA?compareBoots(baseDir,independentAA,{expectedViews}):null;
 const rows=a.identity.map(v=>{const w=b.identity.find(x=>x.id===v.id);if(!w)return {id:v.id,pass:false,reason:'missing final capture'};
  const delta=comparePixels({width:v.width,height:v.height,data:gunzipSync(fs.readFileSync(path.join(baseDir,v.file)))},{width:w.width,height:w.height,data:gunzipSync(fs.readFileSync(path.join(finalDir,w.file)))});
  const measured=aa?.rows.find(x=>x.id===v.id),floor={mean:Math.max(v.floor.mean,w.floor.mean,measured?.mean??0),p95:Math.max(v.floor.p95,w.floor.p95,measured?.p95??0),maxDelta:Math.max(v.floor.maxDelta,w.floor.maxDelta,measured?.maxDelta??0),maxDE:Math.max(v.floor.maxDE,w.floor.maxDE,measured?.maxDE??0)};
  const samePose=JSON.stringify([v.state.camera,v.state.projection])===JSON.stringify([w.state.camera,w.state.projection]),sameWeather=JSON.stringify(v.state.weather)===JSON.stringify(w.state.weather),sameExposure=v.state.exposure===w.state.exposure;
  return {id:v.id,...delta,floor,samePose,sameWeather,sameExposure,stable:v.settled.stable&&w.settled.stable,pass:samePose&&sameWeather&&sameExposure&&v.settled.stable&&w.settled.stable&&delta.mean<=floor.mean&&delta.p95<=floor.p95&&delta.maxDelta<=floor.maxDelta&&delta.maxDE<=floor.maxDE};
 });
 const completeSources=a.startPrograms.every(p=>p.complete)&&b.startPrograms.every(p=>p.complete),programIdentity=JSON.stringify(programs(a))===JSON.stringify(programs(b)),descriptors=JSON.stringify(a.descriptors)===JSON.stringify(b.descriptors);
 const removed=programs(a).filter(row=>!programs(b).some(other=>JSON.stringify(row)===JSON.stringify(other))),added=programs(b).filter(row=>!programs(a).some(other=>JSON.stringify(row)===JSON.stringify(other)));
 return {programDifferences:{removed,added},base:a.name,final:b.name,independentAA:independentAA??null,aaProgramIdentity:aa?.programIdentity??null,completeSources,programIdentity,programs:[a.startPrograms.length,b.startPrograms.length],descriptors,rows,pass:completeSources&&programIdentity&&descriptors&&rows.length===expectedViews&&rows.every(r=>r.pass)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [a,b,dest,independentAA]=process.argv.slice(2);if(!a||!b)throw Error('Usage: xb4h_compare.mjs BASE_BOOT FINAL_BOOT [result.json] [INDEPENDENT_BASE_BOOT]');const result=compareBoots(a,b,{independentAA});if(dest)fs.writeFileSync(dest,JSON.stringify(result,null,2));console.log(JSON.stringify({pass:result.pass,programIdentity:result.programIdentity,descriptors:result.descriptors,views:result.rows.length,failed:result.rows.filter(x=>!x.pass).map(x=>x.id)},null,2));process.exitCode=result.pass?0:1;
}
