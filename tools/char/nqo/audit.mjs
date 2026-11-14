#!/usr/bin/env node
// Re-measure the exact hash-bound files, including the production runtime path.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readGlb } from '../../lib/glb_io.mjs';
import { fileFacts, PATHS, jsonBytes, verify, sha256 } from './bundle.mjs';
import { runtimeMotionMetrics, runtimePolicy } from './runtime_motion.mjs';
import { relativeMotionGate } from './transforms.mjs';
import { conceptColourGate } from './concept.mjs';
import { motionMetrics } from './motion.mjs';

export function assertRuntimePolicy(policy){
  // Unrelated adapter edits can change its whole-file hash after shipping.
  // Every executed function byte and every measurement setting must still match.
  if(!policy||!/^[a-f0-9]{64}$/.test(policy.sha256??''))throw Error('NQOCFUFU missing runtime policy provenance');
  const settings=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=='sha256'));
  if(!jsonBytes(settings(policy)).equals(jsonBytes(settings(runtimePolicy))))throw Error('NQOCFUFU stale production sole/fade policy');
  return{receiptSourceSha256:policy.sha256,currentSourceSha256:runtimePolicy.sha256,functionsSha256:runtimePolicy.functionsSha256};
}

function feetAuthority({feetMetric='signed-y',ownerConfirmation}={}){
  if(!['signed-y','penetration'].includes(feetMetric))throw Error('NQOCFUFU unknown feet metric');
  if(feetMetric==='penetration'&&!(ownerConfirmation?.schema==='hp.nqoc-feet-decision/1'&&ownerConfirmation.confirmedBy==='owner'&&ownerConfirmation.metric==='penetration'&&typeof ownerConfirmation.source==='string'&&ownerConfirmation.source.trim()&&typeof ownerConfirmation.answer==='string'&&ownerConfirmation.answer.trim()))throw Error('NQOCFUFU penetration gate requires an explicit owner confirmation with source and answer');
  return{feetMetric,...(feetMetric==='penetration'?{ownerConfirmation}:{} )};
}
export function auditMotionGate(candidate,reference,name,options={}){
  const authority=feetAuthority(options),signed=relativeMotionGate(candidate,reference,name),minimum=m=>Math.min(m.minFeetJointM,m.minFeetSurfaceM),y=minimum(candidate),n1=minimum(reference),depth=Math.max(0,-y),controlDepth=Math.max(0,-n1);
  const penetration={candidateM:depth,referenceM:controlDepth,deltaM:depth-controlDepth,absoluteLimitM:.02,absolutePass:Number.isFinite(depth)&&depth<=.02+1e-9,toleranceM:signed.toleranceM};
  // O-M retains the N1-relative tolerance; the absolute 20 mm check remains
  // visible, just as absolute signed-Y does, including seated bypass clips.
  penetration.pass=candidate.finite===true&&Number.isFinite(depth)&&penetration.deltaM<=signed.toleranceM+1e-9;
  const feetPass=authority.feetMetric==='signed-y'?signed.feetPass:penetration.pass;
  return{...signed,...authority,feetPass,pass:candidate.finite===true&&feetPass&&signed.seamPass,signedY:{candidateMinM:y,referenceMinM:n1,deltaM:signed.footExcessM,pass:signed.feetPass},penetration};
}
export async function audit(out,options={}){
  const authority=feetAuthority(options),tar=await fs.readFile(options.tar??path.join(out,'nqoc_assets.tar')),bundle=verify(tar),assets=new Map(bundle.files.map(f=>[f.path,f.bytes]));
  const metrics=JSON.parse(await fs.readFile(path.join(out,'metrics.json'))),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'))),references=JSON.parse(await fs.readFile(path.join(out,'motion_reference.json'))),results=[];
  if(references.sourcePin!==stage.inputs.sourcePin)throw Error('NQOCFU stale N1 reference');
  const policyProvenance=assertRuntimePolicy(references.policy);
  for(const name of PATHS){
    const row=metrics.files.find(f=>f.path===name),failures=[],absoluteFailures=[],need=(condition,message)=>{if(!condition)failures.push(message);};
    if(!row)throw Error('NQOC missing acceptance metrics '+name);
    const bytes=assets.get(name),glb=readGlb(bytes),facts=fileFacts(bytes,name,{pinJoints:stage.inputs.pinJoints}),entry=stage.entries.find(e=>e.tag===row.tag),lite=name.startsWith('assets_lite/'),reference=references.files.find(f=>f.gender===entry.gender&&f.tier===(lite?'lite':'full'));
    need(facts.sha256===row.sha256&&facts.bytes===row.bytes,'metric receipt SHA/bytes');
    const shipped=bundle.manifest.files.find(f=>f.path===name);
    for(const key of ['colour','runtime','n1Reference','clipTiming','decals','actionIds'])need(jsonBytes(row[key]).equals(jsonBytes(shipped[key])),key+': receipt matches shipped manifest');
    need(facts.tris>=(lite?12000:25000)&&facts.tris<=(lite?14900:29900),'triangle budget');
    need(Math.abs(facts.heightM/entry.rigHeightM-1)<=.02,'height ±2%');need(!lite||facts.bytes<=8*1048576,'lite size ≤8 MiB');
    need(JSON.stringify(row.actionIds)===JSON.stringify(entry.actionIds),'action IDs');
    need(row.n1Reference?.sha256===reference.sha256&&JSON.stringify(reference.actionDonor.actionIds)===JSON.stringify(entry.actionIds),'same-action shipped N1 rig');
    assertRuntimePolicy(row.n1Reference?.policy);
    for(const colour of row.colour){
      if(colour.count<2000){need(!!colour.skipped,colour.region+': skip reason');continue;}
      const approved=stage.inputs.approvedConcepts.find(c=>c.tag===entry.tag);need(colour.concept?.sha256===approved.sha256,colour.region+': approved crop SHA');
      need(!colour.skipped&&conceptColourGate(colour.encodedMedian,colour.concept).pass,colour.region+': approved concept dE76 >6');
      if(colour.encodedMedian?.some((v,k)=>Math.abs(v-colour.paletteTarget[k])>6))absoluteFailures.push('palette '+colour.region+': RGB deviation >6');
    }
    const measured=(await runtimeMotionMetrics(glb)).motion,raw=await motionMetrics(bytes,glb,{drape:row.drape.kind}),relative={};
    need(row.clipTiming?.pass===true,'source clip durations preserved');need(Object.keys(measured).length===8,'eight measured clips');
    for(const[clip,m]of Object.entries(measured)){
      const original=raw.motion[clip],gate=auditMotionGate(m,reference.motion[clip],clip,authority);relative[clip]={...gate,raw:{minFeetJointM:original.minFeetJointM,minFeetSurfaceM:original.minFeetSurfaceM,penetrationM:Math.max(0,-Math.min(original.minFeetJointM,original.minFeetSurfaceM))}};
      need(m.finite,clip+': finite');need(gate.feetPass,clip+(authority.feetMetric==='signed-y'?': feet worse than N1 by >1 cm':': penetration worse than N1 by >1 cm'));need(gate.seamPass,clip+': a loop bone worse than N1 by >1°');
      need(Math.abs(m.minFeetSurfaceM-row.runtime[clip].minFeetSurfaceM)<1e-6&&Math.abs(m.loopSeamDeg-row.runtime[clip].loopSeamDeg)<1e-5,clip+': runtime receipt independently reproduced');
      if(Math.min(original.minFeetJointM,original.minFeetSurfaceM)<-.02)absoluteFailures.push(clip+': feet < -2 cm');
      if(['Idle','Walk','Run','Sit','Phone'].includes(clip)&&original.loopSeamDeg>3)absoluteFailures.push(clip+': loop seam >3°');
      if(['Walk','Run'].includes(clip)){need(original.footSlideMm<30,clip+': footSlide <30 mm');need(original.hipsHorizontalDriftM<=.02,clip+': Hips drift ≤2 cm');}
    }
    for(const t of row.motionTransforms.filter(t=>t.kind==='constant Hips-Y offset'))need(measured[t.clip].maxLowestFootM<=.02+1e-6,'constant lift creates float >2 cm');
    need(row.patches.skin.changedProtectedRaw===0,'protected source skin texels preserved');
    if(row.patches.hairRepair)need(entry.id==='P4'&&row.patches.hairRepair.changedSkin===0&&row.patches.hairRepair.after.outliers===0&&row.patches.hairRepair.after.maxDeltaL<=12,'authorised P4 hair despeckle only; skin unchanged; dL* ≤12');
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
    for(const failure of failures)console.log('NQOCFUFU_REMAINING '+name+' '+failure);
  }
  const penetrationFailures=results.flatMap(r=>Object.entries(r.relativeMotion).filter(([,g])=>!g.penetration.pass).map(([clip])=>r.path+' '+clip));
  const result={schema:'hp.nqoc-acceptance/1',authority:'NQOCFU O-M/O-C',...authority,tarSha256:sha256(tar),policyProvenance,pass:results.every(r=>r.pass),files:results,failures:results.reduce((s,r)=>s+r.failures.length,0),absoluteFailures:results.reduce((s,r)=>s+r.absoluteFailures.length,0),drapeFailures:results.filter(r=>r.drapeAllowedFailure).length,penetration:{gate:authority.feetMetric==='penetration',pass:!penetrationFailures.length,failures:penetrationFailures}};
  console.log('NQOCFUFU_PENETRATION status='+(result.penetration.pass?'PASS':'FAIL')+' failures='+penetrationFailures.length+' gate='+result.penetration.gate+' absoluteDiagnosticLimitMm=20 relativeToleranceMm=10');
  await fs.writeFile(path.join(out,'gates.json'),jsonBytes(result));console.log('NQOC_A3 files=12 failures='+result.failures+' drapeFailures='+result.drapeFailures+' status='+(result.pass?'PASS':'FAIL'));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const options={};for(let i=2;i<process.argv.length;i+=2){const key=process.argv[i],value=process.argv[i+1];if(!['--out','--tar','--feet-metric','--owner-confirmation'].includes(key)||!value||value.startsWith('--'))throw Error('NQOCFUFU expected --out/--tar/--feet-metric/--owner-confirmation value');options[key.slice(2)]=value;}
    if(!options.out)throw Error('--out required');
    const ownerConfirmation=options['owner-confirmation']?JSON.parse(await fs.readFile(options['owner-confirmation'],'utf8')):undefined;
    process.exitCode=(await audit(path.resolve(options.out),{tar:options.tar,feetMetric:options['feet-metric'],ownerConfirmation})).pass?0:1;
  }catch(error){console.error(error.stack);process.exitCode=1;}
}
