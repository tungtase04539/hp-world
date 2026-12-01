// Byte oracle for the complete planner. One real worldSource per process.
// Usage: --mode sync|async --profile T3,T2,T2M,T1,T0 --out <prefix> [--gz] [--facts <json>]
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {setImmediate} from 'node:timers/promises';
import {Worker} from 'node:worker_threads';
import {worldSource} from './street_budget.mjs';
import {placeStreet,placeStreetAsync} from '../../js/gfx/street/place.js';
const args=process.argv.slice(2),value=flag=>{const i=args.indexOf(flag);return i<0?undefined:args[i+1];};
const mode=value('--mode'),profiles=value('--profile')?.split(','),out=value('--out');
if(!['sync','async'].includes(mode)||!profiles?.length||!out)throw Error('Usage: --mode sync|async --profile <P[,P...]> --out <prefix> [--gz] [--facts <json>]');
const facts=value('--facts')?JSON.parse(value('--facts')):null;
if(facts!==null&&(!facts||typeof facts!=='object'||Array.isArray(facts)))throw Error('--facts requires a JSON object');
// Explicit fact jobs use the same complete world boundary as the QA baker.
// Keep the original reduced topology oracle for existing no-facts consumers.
if(facts){
 for(const profile of profiles){
  const worker=new Worker(new URL('./street_bake.mjs',import.meta.url),{workerData:{streetOracle:true,profile,facts,mode,out,gz:args.includes('--gz')},resourceLimits:{maxOldGenerationSizeMb:4096}});
  try{const result=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.once('exit',code=>{if(code)reject(Error('Oracle worker exit '+code));});});console.log(JSON.stringify(result));}
  catch(error){fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify({mode,profile,facts,error:String(error.stack||error)},null,2)+'\n');console.error(profile+': '+String(error));process.exitCode=1;}
  finally{await worker.terminate();}
 }
}else{
const source=await worldSource(),input={preparedStreetInput:source.input,legacyInput:source.legacyInput};
for(const profile of profiles){
 const start=performance.now();let busyMs=0,maxSliceMs=0,sliceCount=0,phase='prepare/pass1',pendingPhase=null;const phaseMax={},passes=[];
 const legacyState=placeStreet({preparedStreetInput:source.input,legacyInput:source.legacyInput},{profile,legacyOnly:true});
 const options={profile,legacyState,onPass:row=>{passes.push(row);pendingPhase=row.id===8?'finalize':'pass'+(row.id+1);},onSlice:({ms})=>{
  busyMs+=ms;maxSliceMs=Math.max(maxSliceMs,ms);sliceCount++;phaseMax[phase]=Math.max(phaseMax[phase]??0,ms);
  if(pendingPhase){phase=pendingPhase;pendingPhase=null;}
 },yieldTask:()=>setImmediate()};
 try{
  const plan=mode==='sync'?placeStreet(input,options):await placeStreetAsync(input,options),ms=performance.now()-start;
  const json=JSON.stringify(plan),bytes=Buffer.byteLength(json),sha256=createHash('sha256').update(json).digest('hex');
  const result={mode,profile,bytes,sha256,passCounts:plan.passCounts,facts:facts??source.facts,ms,passes,phaseMax:mode==='async'?phaseMax:null,maxSliceMs:mode==='async'?maxSliceMs:null,busyMs:mode==='async'?busyMs:ms,sliceCount};
  fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify(result,null,2)+'\n');
  if(args.includes('--gz'))fs.writeFileSync(out+'-'+profile+'.plan.json.gz',gzipSync(json));
  console.log(JSON.stringify(result));
 }catch(error){
  fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify({mode,profile,facts:source.facts,ms:performance.now()-start,maxSliceMs,busyMs,sliceCount,passes,phaseMax,error:String(error)},null,2)+'\n');
  console.error(profile+': '+String(error));process.exitCode=1;
 }
}
}
