#!/usr/bin/env node
// Local receipt/evidence verifier. No publishing, model fallback, network fetch,
// or inferred GPU/visual PASS. Native capture records are required for each mode.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {collectGlbUrls,parseAssetsSha} from '../../asset_urls.mjs';
import {NQ_PATHS,NQ_ALL_PATHS,NQ_CLIPS,pinVerdict,registrationVerdict,glbFacts,perfVerdict,
  slideVerdict,groundGapVerdict,loopSeamVerdict,popVerdict,hipsDriftVerdict,sitGapVerdict,stretchVerdict,scopeVerdict} from './nqoe_lib.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const isSha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&[...a].sort().join('\0')===[...b].sort().join('\0');
const result=(failures,extra={})=>({pass:failures.length===0,failures,...extra});
const git=(root,args,encoding='utf8')=>execFileSync('git',['-C',root,...args],{encoding,timeout:30000,maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']});
const blob=(root,commit,name)=>git(root,['show',commit+':'+name],null);

/** Recompute object/ancestry/hash/diff fields, never trust booleans in pin.json. */
export function verifyLocalPin(root,input) {
  const failures=[],proof={...input,objects:{},ancestors:{},filesAtS:[],filesAtParent:[],diff:[]};
  let manifest;
  try{manifest=JSON.parse(proof.manifestText);if(!manifest||typeof manifest!=='object')manifest={};}catch{manifest={};}
  const manifestRows=Array.isArray(manifest.files)?manifest.files:[];
  const commits=new Set([proof.p0,proof.s,proof.cQ2,proof.b,proof.published?.parent]);
  for(const commit of commits)if(isSha(commit))proof.objects[commit]=spawnSync('git',['-C',root,'cat-file','-e',commit+'^{commit}'],{stdio:'ignore',timeout:30000}).status===0;
  for(const from of new Set([proof.p0,proof.cQ2,proof.b]))if(isSha(from)&&isSha(proof.s))proof.ancestors[from+':'+proof.s]=spawnSync('git',['-C',root,'merge-base','--is-ancestor',from,proof.s],{stdio:'ignore',timeout:30000}).status===0;
  if(proof.objects[proof.cQ2]){
    const parents=git(root,['rev-list','--parents','-1',proof.cQ2]).trim().split(/\s+/).slice(1);
    proof.q2Parent=parents.length===1?parents[0]:null;
  }
  const facts=(commit,name)=>{const bytes=blob(root,commit,name);return{path:name,sha256:digest(bytes),bytes:bytes.length};};
  if(proof.objects[proof.s])for(const name of NQ_ALL_PATHS){try{proof.filesAtS.push(facts(proof.s,name));}catch{failures.push('missing S blob '+name);}}
  if(proof.objects[proof.published?.parent])for(const row of manifestRows)if(row&&NQ_ALL_PATHS.includes(row.path)&&row.previousSha256){
    try{proof.filesAtParent.push(facts(proof.published.parent,row.path));}catch{failures.push('missing Q2 parent blob '+row.path);}
  }
  if(proof.objects[proof.p0]&&proof.objects[proof.s]){
    const diff=git(root,['diff','--no-renames','--name-status',proof.p0,proof.s,'--']).trim();
    for(const line of diff?diff.split('\n'):[]){
      const [status,name]=line.split('\t'),row={status,path:name};
      // Unknown paths are rejected without reading their contents.
      if(NQ_ALL_PATHS.includes(name)||/^assets\/n2\/nq_[a-z0-9_]+\.json$/.test(name)){
        if(status==='A'||status==='M')Object.assign(row,facts(proof.s,name));
        if(status==='M'){const old=facts(proof.p0,name);row.previousSha256=old.sha256;row.previousBytes=old.bytes;}
      }
      proof.diff.push(row);
    }
  }
  const pin=pinVerdict(proof);failures.push(...pin.failures);
  let livePin=null,registration;
  try{
    const read=name=>fs.readFileSync(path.join(root,name),'utf8'),source=read('js/assets.js');livePin=parseAssetsSha(source);
    const declaration=/^export const NQ_FILES = \[([^\]\n]*)\];$/m.exec(source);
    const paths=declaration?[...declaration[1].matchAll(/'(assets\/n2\/nq_[a-z_]+\.glb)'/g)].map(m=>m[1]):[];
    registration=registrationVerdict(paths,collectGlbUrls(read));failures.push(...registration.failures);
    if(!isSha(livePin)||!isSha(proof.s)||spawnSync('git',['-C',root,'merge-base','--is-ancestor',proof.s,livePin],{stdio:'ignore',timeout:30000}).status!==0)failures.push('live client pin is not S or its descendant');
    else for(const row of proof.filesAtS){const live=facts(livePin,row.path);if(live.sha256!==row.sha256||live.bytes!==row.bytes)failures.push('live blob differs from certificate '+row.path);}
  }catch(error){failures.push('client registry/pin: '+error.message);}
  // This job explicitly keeps NPCQBpin3=none. A different route needs its own
  // manifest/receipt verifier; it cannot enter through certifiedExtras alone.
  if(proof.b!==proof.p0)failures.push('NQOE dispatch requires NPCQBpin3=none and B=P0');
  if(proof.certifiedExtras!==undefined&&(!Array.isArray(proof.certifiedExtras)
    ||proof.certifiedExtras.some(r=>!/^assets\/n2\/nq_[a-z0-9_]+\.json$/.test(r?.path))))failures.push('unverified non-Q2 dependency rows');
  return result(failures,{proof,pin,registration,livePin});
}

/** Numeric review of hash-bound native captures; it does not create captures. */
export function measurementVerdict(data,{mode,tier,pairs=5,s}={}){
  const failures=[],checks=[];const check=(id,v)=>{checks.push({id,...v});if(!v.pass)failures.push(...v.failures.map(f=>id+': '+f));};
  if(data?.schema!=='hp.nqoe-measurements/1'||data.mode!==mode||data.tier!==tier||data.s!==s)failures.push('measurement schema/mode/tier/S mismatch');
  if(!/Apple/i.test(data?.gpu??'')||!/Metal/i.test(data?.gpu??'')||/software|SwiftShader/i.test(data?.gpu??'')
    ||data?.browserCount!==1||data?.gpuLease!=='gpulock'||!Number.isFinite(data?.load1)||data.load1<0
    ||!Number.isSafeInteger(data?.ncpu)||data.ncpu<=0||data.load1>1.5*data.ncpu)failures.push('native Apple Metal / one leased browser / host load evidence required');
  if(!Array.isArray(data?.errors)||data.errors.length||data?.httpNqErrors!==0)failures.push('zero NQ/page/console errors required');
  if(tier==='1'&&data?.fullNqRequests!==0)failures.push('iPhone must request zero full NQ GLBs');
  const rows=data?.rows??[];
  if(mode==='perf'){
    if(pairs!==5)failures.push('certification requires five ABBA pairs');
    check('perf',perfVerdict(rows,tier==='1'?'T1':tier==='2m'?'T2M':'T3'));
  }else if(mode==='anim'){
    if(tier==='2m')failures.push('animation certificate needs T3 full or T1 lite');
    if(!same(rows.map(r=>r.path),NQ_PATHS))failures.push('all eight outfit/gender rows required');
    for(const row of rows){
      if(!same(row.clips?.map(c=>c.name),NQ_CLIPS))failures.push(row.path+': eight measured clips required');
      if(!same(row.sitSequence,['SitDown','Sit','Stand','Idle'])||row.sitSequence?.join(',')!=='SitDown,Sit,Stand,Idle')failures.push(row.path+': sit sequence');
      if(row.realInput!==true||row.n1ClipMatch!==true||row.jointNames?.length!==24)failures.push(row.path+': real input / n1Clip / 24 joints');
      const ids=row.path?.includes('_female.')?[0,1,14,290,50,58,32,52]:[0,566,14,28,50,57,33,53];
      if(JSON.stringify(row.actionIds)!==JSON.stringify(ids))failures.push(row.path+': gender action IDs');
      for(const clip of row.clips??[]){
        if(['Walk','Run'].includes(clip.name)){check(row.path+'/'+clip.name+'/slide',slideVerdict(clip.plantContacts,clip.name));check(row.path+'/'+clip.name+'/hips',hipsDriftVerdict(clip.hipsStart,clip.hipsEnd));}
        if(['Idle','Walk','Run','Sit','Phone'].includes(clip.name))check(row.path+'/'+clip.name+'/seam',loopSeamVerdict(clip.firstRotations,clip.lastRotations));
        check(row.path+'/'+clip.name+'/pop',popVerdict(clip.frames));
        if(['Idle','Walk','Run'].includes(clip.name))check(row.path+'/'+clip.name+'/ground',groundGapVerdict(clip.footGaps));
        if(clip.name==='Wave'&&!(clip.peakHandMinusHeadM>=-.1))failures.push(row.path+': wave peak');
        if(clip.name==='Phone'&&!(clip.handNearHeadFraction>=.5&&clip.maxNearHeadM<=.2))failures.push(row.path+': phone hand');
      }
      for(const seat of ['classroom','cityBench'])check(row.path+'/'+seat,sitGapVerdict(row.seats?.[seat]));
    }
  }else if(mode==='drape'){
    const looks=['nq_cn_male','nq_cn_female','nq_le_female'];
    if(!same(rows.map(r=>r.look),looks))failures.push('three draped looks required; hsw has no drape');
    for(const row of rows){
      if(!same(row.clips?.map(c=>c.name),['Walk','Run','Sit']))failures.push(row.look+': Walk/Run/Sit required');
      for(const clip of row.clips??[])check(row.look+'/'+clip.name,stretchVerdict(clip.bindEdges,clip.skinnedEdges));
      if(row.legThroughClothPixels!==0||row.cropScale!==2||row.cameraDistanceM!==3)failures.push(row.look+': penetration/crop evidence');
    }
    // A body-only replacement needs a new receipt and final-byte anatomy review.
    if(data?.bodyOnly===true)failures.push('body-only replacement requires a separately certified published receipt');
  }else if(mode==='wear'){
    if(!same(rows.map(r=>r.path),NQ_PATHS))failures.push('all eight wearable outfits required');
    for(const row of rows){
      check(row.path+'/scope',scopeVerdict(row.scope));
      if(!same(row.local?.map(r=>r.place),['street','yard','room','motorbike','dismount'])
        ||!same(row.remote?.map(r=>r.place),['square','yard','mounted','40m','instanced']))failures.push(row.path+': map-wide coverage');
      if(!(row.local?.find(r=>r.place==='street')?.offsiteM>=300)||row.local?.find(r=>r.place==='room')?.sameLook!==true
        ||row.local?.find(r=>r.place==='room')?.verticalOffsetM!==0||row.remote?.find(r=>r.place==='40m')?.lite!==true
        ||row.remote?.find(r=>r.place==='instanced')?.shirtMatchesLook!==true)failures.push(row.path+': street/indoor/lite/instance gate');
      if([...row.local??[],...row.remote??[]].some(r=>r.lookVerified!==true))failures.push(row.path+': look not verified');
    }
    if(data?.scopeTier!==3||data?.leftRightShots!==true)failures.push('T3 left/right scope shots required');
  }else failures.push('unknown mode');
  return result(failures,{checks});
}

export async function main(argv=process.argv.slice(2)){
  const get=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
  const mode=get('mode'),tier=get('tier'),root=path.resolve(get('root','.')),out=path.resolve(get('out','nqoe-out'));
  if(!['perf','anim','wear','drape'].includes(mode)||!['1','2m','3'].includes(tier))throw Error('usage: --mode perf|anim|wear|drape --root DIR --tier 1|2m|3 --out DIR [--pairs 5] [--pin FILE]');
  fs.mkdirSync(out,{recursive:true});
  const pinFile=path.resolve(get('pin',path.join(process.env.OUT??out,'pin.json')));
  let proof={},inputError;
  try{proof=JSON.parse(fs.readFileSync(pinFile,'utf8'));if(!proof||typeof proof!=='object'||Array.isArray(proof))throw Error('pin object required');}
  catch{proof={};inputError='pin.json unavailable/invalid';}
  const pin=verifyLocalPin(root,proof),cert={schema:'hp.nqoe-cert/1',mode,tier,root,s:proof.s??null,pass:false,status:'BLOCKED',failures:[...(inputError?[inputError]:[]),...pin.failures],checks:{pin},capturesCreated:false};
  if(pin.pass){
    const structural=[];
    for(const name of NQ_ALL_PATHS){
      try{
        const bytes=fs.readFileSync(path.join(root,name)),row=pin.pin.files.find(r=>r.path===name);
        if(bytes.length!==row.bytes||digest(bytes)!==row.sha256)cert.failures.push('served tree differs from S '+name);
        const facts=glbFacts(bytes,{lite:name.startsWith('assets_lite/'),oversize:proof.oversizeNeeded?.includes(name)===true});structural.push({path:name,...facts});
        if(!facts.pass)cert.failures.push(...facts.failures.map(f=>name+': '+f));
      }catch(error){cert.failures.push('served blob unavailable '+name+': '+error.code);}
    }
    cert.checks.structural=structural;
    try{
      const file=path.join(out,mode+'.measurements.json'),data=JSON.parse(fs.readFileSync(file,'utf8'));
      cert.measurementsSha256=digest(fs.readFileSync(file));
      const measured=measurementVerdict(data,{mode,tier,pairs:Number(get('pairs','5')),s:proof.s});cert.checks.measurements=measured;cert.failures.push(...measured.failures);
      if(!Array.isArray(data.artifacts)||!data.artifacts.length)cert.failures.push('native artifact inventory required');
      for(const item of data.artifacts??[]){
        const artifact=path.resolve(out,item.path);
        if(!artifact.startsWith(out+path.sep)||!['.png','.json','.csv'].includes(path.extname(artifact))||!fs.realpathSync(artifact).startsWith(fs.realpathSync(out)+path.sep))throw Error('artifact path outside capture directory');
        if(digest(fs.readFileSync(artifact))!==item.sha256)cert.failures.push('native artifact hash mismatch '+item.path);
      }
    }catch(error){cert.failures.push('native capture evidence unavailable/invalid: '+error.message);}
    // Collection is deliberately not represented by a supplied JSON boolean.
    // This verifier cannot close the native stage until its real-input/GPU
    // collector exists and is exercised against the published S tree.
    cert.failures.push('Native capture/input collector not implemented; evidence lint cannot certify a stage');
    cert.pass=false;cert.status='FAIL';
  }
  fs.writeFileSync(path.join(out,'cert.json'),JSON.stringify(cert,null,2)+'\n');
  console.log(`NQOE_CERT mode=${mode} tier=${tier} status=${cert.status} failures=${cert.failures.length}`);
  return cert.pass?0:2;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{process.exitCode=await main();}catch(error){console.error('NQOE_CERT '+error.message);process.exitCode=2;}
}
