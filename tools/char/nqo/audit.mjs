#!/usr/bin/env node
// Re-measure the exact hash-bound files, including the production runtime path.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readGlb } from '../../lib/glb_io.mjs';
import { fileFacts, PATHS, jsonBytes } from './bundle.mjs';
import { runtimeMotionMetrics, runtimePolicy } from './runtime_motion.mjs';
import { relativeMotionGate } from './transforms.mjs';
import { conceptColourGate } from './concept.mjs';
import { motionMetrics } from './motion.mjs';

export async function audit(out){
  const metrics=JSON.parse(await fs.readFile(path.join(out,'metrics.json'))),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'))),references=JSON.parse(await fs.readFile(path.join(out,'motion_reference.json'))),results=[];
  if(references.sourcePin!==stage.inputs.sourcePin||references.policy.sha256!==runtimePolicy.sha256)throw Error('NQOCFU stale N1 reference');
  for(const name of PATHS){
    const row=metrics.files.find(f=>f.path===name),failures=[],absoluteFailures=[],need=(condition,message)=>{if(!condition)failures.push(message);};
    if(!row)throw Error('NQOC missing acceptance metrics '+name);
    const bytes=await fs.readFile(path.join(out,'post',name)),glb=readGlb(bytes),facts=fileFacts(bytes,name,{pinJoints:stage.inputs.pinJoints}),entry=stage.entries.find(e=>e.tag===row.tag),lite=name.startsWith('assets_lite/'),reference=references.files.find(f=>f.gender===entry.gender&&f.tier===(lite?'lite':'full'));
    need(facts.sha256===row.sha256&&facts.bytes===row.bytes,'metric receipt SHA/bytes');
    need(facts.tris>=(lite?12000:25000)&&facts.tris<=(lite?14900:29900),'triangle budget');
    need(Math.abs(facts.heightM/entry.rigHeightM-1)<=.02,'height ±2%');need(!lite||facts.bytes<=8*1048576,'lite size ≤8 MiB');
    need(JSON.stringify(row.actionIds)===JSON.stringify(entry.actionIds),'action IDs');
    need(row.n1Reference?.sha256===reference.sha256&&JSON.stringify(reference.actionDonor.actionIds)===JSON.stringify(entry.actionIds),'same-action shipped N1 rig');
    need(row.n1Reference?.policy.sha256===runtimePolicy.sha256,'production sole/fade policy');
    for(const colour of row.colour){
      if(colour.count<2000){need(!!colour.skipped,colour.region+': skip reason');continue;}
      const approved=stage.inputs.approvedConcepts.find(c=>c.tag===entry.tag);need(colour.concept?.sha256===approved.sha256,colour.region+': approved crop SHA');
      need(!colour.skipped&&conceptColourGate(colour.encodedMedian,colour.concept).pass,colour.region+': approved concept dE76 >6');
      if(colour.encodedMedian?.some((v,k)=>Math.abs(v-colour.paletteTarget[k])>6))absoluteFailures.push('palette '+colour.region+': RGB deviation >6');
    }
    const measured=(await runtimeMotionMetrics(glb)).motion,raw=await motionMetrics(bytes,glb,{drape:row.drape.kind}),relative={};
    need(row.clipTiming?.pass===true,'source clip durations preserved');need(Object.keys(measured).length===8,'eight measured clips');
    for(const[clip,m]of Object.entries(measured)){
      const original=raw.motion[clip],gate=relativeMotionGate(m,reference.motion[clip],clip);relative[clip]=gate;
      need(m.finite,clip+': finite');need(gate.feetPass,clip+': feet worse than N1 by >1 cm');need(gate.seamPass,clip+': a loop bone worse than N1 by >1°');
      need(Math.abs(m.minFeetSurfaceM-row.runtime[clip].minFeetSurfaceM)<1e-6&&Math.abs(m.loopSeamDeg-row.runtime[clip].loopSeamDeg)<1e-5,clip+': runtime receipt independently reproduced');
      if(Math.min(original.minFeetJointM,original.minFeetSurfaceM)<-.02)absoluteFailures.push(clip+': feet < -2 cm');
      if(['Idle','Walk','Run','Sit','Phone'].includes(clip)&&original.loopSeamDeg>3)absoluteFailures.push(clip+': loop seam >3°');
      if(['Walk','Run'].includes(clip)){need(original.footSlideMm<30,clip+': footSlide <30 mm');need(original.hipsHorizontalDriftM<=.02,clip+': Hips drift ≤2 cm');}
    }
    for(const t of row.motionTransforms.filter(t=>t.kind==='constant Hips-Y offset'))need(measured[t.clip].maxLowestFootM<=.02+1e-6,'constant lift creates float >2 cm');
    need(row.patches.skin.changedProtectedRaw===0,'source skin/hair texels preserved');
    if(entry.id==='P1'){need(row.patches.chest.encodedRemaining===0,'plain chest navy=0');need(row.decals.length===1&&row.decals[0].kind==='logo','P1 logo only');need(row.patches.chest.edgeRatio>0,'pocket edge energy');}
    if(entry.id==='P2'){
      need(row.patches.shouldersBack.encodedRemaining===0,'shoulders/back navy=0');
      const tag=row.decals.find(d=>d.kind==='name-tag'),logo=row.decals.find(d=>d.kind==='logo');
      need(!!tag&&Object.values(tag.fontChecks).every(Boolean)&&Object.values(tag.diacriticBands).every(b=>b.ink>20&&b.different>20),'Vietnamese name-tag glyphs');
      need(logo.minimumBandGapM===null||logo.minimumBandGapM>=.005-1e-6,'logo ≥0.5 cm above cuff band');
    }
    for(const decal of row.decals.filter(d=>d.kind==='logo')){need(decal.joint==='RightArm','logo RIGHT upper sleeve');need(decal.scaleFromNqoc===1.5&&decal.texture[0]===256,'enlarged dedicated sleeve decal');}
    results.push({path:name,pass:failures.length===0,failures,absoluteFailures,relativeMotion:relative,drapeAllowedFailure:raw.drape.kind!=='none'&&!raw.drape.pass,drape:raw.drape.kind==='none'?null:{p99:raw.drape.p99,max:raw.drape.max,invertedPct:raw.drape.invertedPct,sets:row.drape.selection?.attempted,chosen:row.drape.selection?.chosen}});
    console.log('NQOCFU_A3_FILE '+name+' failures='+failures.length+' absolute='+absoluteFailures.length);
  }
  const result={schema:'hp.nqoc-acceptance/1',authority:'NQOCFU O-M/O-C',pass:results.every(r=>r.pass),files:results,failures:results.reduce((s,r)=>s+r.failures.length,0),absoluteFailures:results.reduce((s,r)=>s+r.absoluteFailures.length,0),drapeFailures:results.filter(r=>r.drapeAllowedFailure).length};
  await fs.writeFile(path.join(out,'gates.json'),jsonBytes(result));console.log('NQOC_A3 files=12 failures='+result.failures+' drapeFailures='+result.drapeFailures+' status='+(result.pass?'PASS':'FAIL'));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const at=process.argv.indexOf('--out');if(at<0||!process.argv[at+1])throw Error('--out required');try{process.exitCode=(await audit(path.resolve(process.argv[at+1]))).pass?0:1;}catch(error){console.error(error.stack);process.exitCode=1;}}
