// Byte oracle for the complete planner. One real worldSource per process.
// Usage: --mode sync|async --profile T3,T2,T2M,T1,T0 --out <prefix> [--gz]
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {setImmediate} from 'node:timers/promises';
import {worldSource} from './street_budget.mjs';
import {placeStreet,placeStreetAsync} from '../../js/gfx/street/place.js';
const args=process.argv.slice(2),value=flag=>{const i=args.indexOf(flag);return i<0?undefined:args[i+1];};
const mode=value('--mode'),profiles=value('--profile')?.split(','),out=value('--out');
if(!['sync','async'].includes(mode)||!profiles?.length||!out)throw Error('Usage: --mode sync|async --profile <P[,P...]> --out <prefix> [--gz]');
const source=await worldSource(),input={preparedStreetInput:source.input,legacyInput:source.legacyInput};
for(const profile of profiles){
 const start=performance.now();let busyMs=0,maxSliceMs=0,sliceCount=0,phase='prepare/pass1',pendingPhase=null;const phaseMax={},passes=[];
 const options={profile,onPass:row=>{passes.push(row);pendingPhase=row.id===8?'finalize':'pass'+(row.id+1);},onSlice:({ms})=>{
  busyMs+=ms;maxSliceMs=Math.max(maxSliceMs,ms);sliceCount++;phaseMax[phase]=Math.max(phaseMax[phase]??0,ms);
  if(pendingPhase){phase=pendingPhase;pendingPhase=null;}
 },yieldTask:()=>setImmediate()};
 try{
  const plan=mode==='sync'?placeStreet(input,options):await placeStreetAsync(input,options),ms=performance.now()-start;
  const json=JSON.stringify(plan),bytes=Buffer.byteLength(json),sha256=createHash('sha256').update(json).digest('hex');
  const result={mode,profile,bytes,sha256,passCounts:plan.passCounts,facts:source.facts,ms,passes,phaseMax:mode==='async'?phaseMax:null,maxSliceMs:mode==='async'?maxSliceMs:null,busyMs:mode==='async'?busyMs:ms,sliceCount};
  fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify(result,null,2)+'\n');
  if(args.includes('--gz')&&profile==='T3')fs.writeFileSync(out+'-'+profile+'.plan.json.gz',gzipSync(json));
  console.log(JSON.stringify(result));
 }catch(error){
  fs.writeFileSync(out+'-'+profile+'.json',JSON.stringify({mode,profile,facts:source.facts,ms:performance.now()-start,maxSliceMs,busyMs,sliceCount,passes,phaseMax,error:String(error)},null,2)+'\n');
  console.error(profile+': '+String(error));process.exitCode=1;
 }
}
