#!/usr/bin/env node
// Acceptance reads the exact files that produced the hash-bound metric receipt.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileFacts, PATHS, jsonBytes } from './bundle.mjs';
export async function audit(out){
  const metrics=JSON.parse(await fs.readFile(path.join(out,'metrics.json'))),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'))),results=[];
  for(const name of PATHS){const row=metrics.files.find(f=>f.path===name),failures=[],need=(condition,message)=>{if(!condition)failures.push(message);};if(!row)throw Error('NQOC missing acceptance metrics '+name);
    const bytes=await fs.readFile(path.join(out,'post',name)),facts=fileFacts(bytes,name,{pinJoints:stage.inputs.pinJoints}),entry=stage.entries.find(e=>e.tag===row.tag),lite=name.startsWith('assets_lite/');
    need(facts.sha256===row.sha256&&facts.bytes===row.bytes,'metric receipt SHA/bytes');need(facts.tris>=(lite?12000:25000)&&facts.tris<=(lite?14900:29900),'triangle budget');need(Math.abs(facts.heightM/entry.rigHeightM-1)<=.02,'height ±2%');need(!lite||facts.bytes<=8*1048576,'lite size ≤8 MiB');need(JSON.stringify(row.actionIds)===JSON.stringify(entry.actionIds),'action IDs');
    for(const colour of row.colour){if(colour.count<2000)need(!!colour.skipped,colour.region+': skip reason');else need(!colour.skipped&&colour.encodedMedian?.every((v,k)=>Math.abs(v-colour.target[k])<=6),colour.region+': median RGB deviation >6');}
    need(row.clipTiming?.pass===true,'source clip durations preserved');need(Object.keys(row.motion).length===8,'eight measured clips');for(const[name,m]of Object.entries(row.motion)){need(m.finite,name+': finite');need(Math.min(m.minFeetJointM,m.minFeetSurfaceM)>=-.02,name+': feet ≥ -2 cm');if(['Idle','Walk','Run','Sit','Phone'].includes(name))need(m.loopSeamDeg<=3,name+': loop seam ≤3°');if(['Walk','Run'].includes(name)){need(m.footSlideMm<30,name+': footSlide <30 mm');need(m.hipsHorizontalDriftM<=.02,name+': Hips drift ≤2 cm');}}
    if(entry.id==='P1'){need(row.patches.chest.encodedRemaining===0,'plain chest navy=0');need(row.decals.length===1&&row.decals[0].kind==='logo','P1 has logo only; no name tag');need(row.patches.chest.edgeRatio>0,'pocket edge energy recorded');}
    if(entry.id==='P2'){need(row.patches.shouldersBack.encodedRemaining===0,'shoulders/back navy=0');const tag=row.decals.find(d=>d.kind==='name-tag'),logo=row.decals.find(d=>d.kind==='logo');need(!!tag&&Object.values(tag.fontChecks).every(Boolean)&&Object.values(tag.diacriticBands).every(b=>b.ink>20&&b.different>20),'Vietnamese name-tag glyphs');need(logo.minimumBandGapM===null||logo.minimumBandGapM>=.005-1e-6,'logo ≥0.5 cm above cuff band');}
    for(const decal of row.decals.filter(d=>d.kind==='logo'))need(decal.joint==='RightArm','logo RIGHT upper sleeve');
    results.push({path:name,pass:failures.length===0,failures,drapeAllowedFailure:row.drape.kind!=='none'&&!row.drape.pass,drape:row.drape.kind==='none'?null:{p99:row.drape.p99,max:row.drape.max,invertedPct:row.drape.invertedPct,sets:row.drape.selection?.attempted,chosen:row.drape.selection?.chosen}});
  }
  const result={schema:'hp.nqoc-acceptance/1',pass:results.every(r=>r.pass),files:results,failures:results.reduce((s,r)=>s+r.failures.length,0),drapeFailures:results.filter(r=>r.drapeAllowedFailure).length};await fs.writeFile(path.join(out,'gates.json'),jsonBytes(result));console.log('NQOC_A3 files=12 failures='+result.failures+' drapeFailures='+result.drapeFailures+' status='+(result.pass?'PASS':'FAIL'));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const at=process.argv.indexOf('--out');if(at<0||!process.argv[at+1])throw Error('--out required');try{process.exitCode=(await audit(path.resolve(process.argv[at+1]))).pass?0:1;}catch(error){console.error(error.stack);process.exitCode=1;}}
