import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readGlb, extractRest, extractClip, clipFixture, writeGlb, writeJson, JOINTS } from './glb.mjs';
import { qangle, vangle, sub } from './math.mjs';
import { primaryChild, retargetCompensated, retargetNaive, footSlide, boneDirError } from './retarget.mjs';

function args(argv){const o={};for(let i=0;i<argv.length;i+=2)o[argv[i].replace(/^--/,'')]=argv[i+1];return o;}
export function restPair(a,b) {
  const joints={},boneDirections={};let maxDeg=0,over5=0,directionMaxDeg=0,directionOver5=0;
  for(const n of JOINTS){const deg=qangle(a.joints[n].worldQuaternion,b.joints[n].worldQuaternion);joints[n]=deg;maxDeg=Math.max(maxDeg,deg);over5+=deg>5?1:0;
    const child=primaryChild(a,n);if(child){const d=vangle(sub(a.joints[child].worldPosition,a.joints[n].worldPosition),sub(b.joints[child].worldPosition,b.joints[n].worldPosition));
      boneDirections[n]=d;directionMaxDeg=Math.max(directionMaxDeg,d);directionOver5+=d>5?1:0;}else boneDirections[n]=null;}
  return {maxDeg,over5,joints,boneDirections,directionMaxDeg,directionOver5};
}
export function run({input,out}) {
  if(!input||!out)throw Error('--input and --out required');
  fs.mkdirSync(out,{recursive:true});const fixtures=path.resolve('tests/npcm/fixtures');fs.mkdirSync(fixtures,{recursive:true});
  const manifest=JSON.parse(fs.readFileSync(path.join(input,'MANIFEST.json'),'utf8'));
  const paths={N1_Nam:'n1_nam.glb',N1_Nu:'n1_nu.glb',npcM:'npcM_rigged.glb',npcF:'npcF_rigged.glb'};
  const short={N1_Nam:'n1nam',N1_Nu:'n1nu',npcM:'npcm',npcF:'npcf'},glbs={},rests={},provenance={schema:'npcm-fixtures/1',snapshot:manifest.snapshot,fixtures:{}};
  const hashOf=n=>manifest.files['glb/'+n].sha256;
  for(const [name,file]of Object.entries(paths)) {
    glbs[name]=readGlb(path.join(input,'glb',file));rests[name]=extractRest(glbs[name]);
    const target='rest_'+short[name]+'.json';writeJson(path.join(fixtures,target),rests[name]);
    provenance.fixtures[target]={input:file,inputSha256:hashOf(file),transform:'24 named joints; original local TRS and world rest transforms in metres; external parent retained in rootTransform',tool:'Node '+process.versions.node+'; glb.mjs'};
  }
  const rest={pairs:{}};for(const [a,b]of [['npcM','N1_Nam'],['npcF','N1_Nu'],['npcM','npcF'],['N1_Nam','N1_Nu']])rest.pairs[a+'~'+b]=restPair(rests[a],rests[b]);
  writeJson(path.join(out,'rest.json'),rest);
  const sources={};
  for(const name of ['N1_Nam','N1_Nu'])sources[name]=Object.fromEntries(['Walk','Run','Idle','Wave'].map(clip=>[clip,{rest:rests[name],clip:extractClip(glbs[name],clip)}]));
  for(const name of ['npcM','npcF']){sources[name]={};for(const clip of ['Walk','Run']) {
    const glb=readGlb(path.join(input,'glb',name+'_'+clip.toLowerCase()+'_arm.glb'));
    sources[name][clip]={rest:extractRest(glb),clip:{...extractClip(glb,glb.json.animations[0].name),name:clip}};
  }}
  for(const name of Object.keys(paths)) {
    const trial=name.startsWith('npc'),file=trial?name+'_walk_arm.glb':paths[name],glb=trial?readGlb(path.join(input,'glb',file)):glbs[name];
    const fixture=clipFixture(glb,trial?glb.json.animations[0].name:'Walk','Walk'),target='clip_'+short[name]+'_walk.glb';
    writeGlb(path.join(fixtures,target),fixture.json,fixture.bin);
    provenance.fixtures[target]={input:file,inputSha256:hashOf(file),transform:'retain original joint ancestor hierarchy and Walk samplers, rename Walk; drop all meshes, materials and image bytes',tool:'Node '+process.versions.node+'; glb.mjs::clipFixture'};
  }
  const pairs=[],poses=[];
  for(const source of Object.keys(sources))for(const target of source.startsWith('N1')?['npcM','npcF']:['N1_Nam','N1_Nu'])for(const [clipName,{rest:sourceRest,clip}]of Object.entries(sources[source])) {
    for(const [method,fn]of [['naive',retargetNaive],['compensated',retargetCompensated]]) {
      const result=fn(sourceRest,rests[target],clip,{fps:30}),error=boneDirError(result.sourceFrames,result.frames,sourceRest,rests[target]);
      const slide=footSlide(result.frames,{details:true}),baseline=footSlide(result.sourceFrames,{details:true});
      pairs.push({source,target,clip:clipName,method,frames:result.frames.length,duration:result.duration,fps:30,hipScale:result.hipScale,
        ...error,footSlideMm:slide.maxMm,stanceWindows:slide.windows,sourceFootSlideMm:baseline.maxMm,sourceStanceWindows:baseline.windows});
      poses.push({source,target,clip:clipName,method,duration:result.duration,samples:[0,.25,.5,.75].map(fraction=>{
        const i=Math.round((result.frames.length-1)*fraction);return {fraction,source:result.sourceFrames[i],target:result.frames[i]};})});
    }
  }
  const c=pairs.filter(p=>p.method==='compensated'),n=pairs.filter(p=>p.method==='naive');
  const clipShare={ok:c.every(p=>p.maxDeg<=3&&p.footSlideMm<30),method:'world-rest-compensated',maxDeg:Math.max(...c.map(p=>p.maxDeg)),footSlideMm:Math.max(...c.map(p=>p.footSlideMm)),
    hipScale:{npcM:rests.npcM.joints.Hips.worldPosition[1]/rests.N1_Nam.joints.Hips.worldPosition[1],npcF:rests.npcF.joints.Hips.worldPosition[1]/rests.N1_Nu.joints.Hips.worldPosition[1]},
    naive:{method:'absolute-local-quaternion-copy',maxDeg:Math.max(...n.map(p=>p.maxDeg)),footSlideMm:Math.max(...n.map(p=>p.footSlideMm)),
      requiredControlMaxDeg:n.find(p=>p.source==='N1_Nu'&&p.target==='npcF'&&p.clip==='Walk').maxDeg,
      requiredControlPassed:n.find(p=>p.source==='N1_Nu'&&p.target==='npcF'&&p.clip==='Walk').maxDeg>3},pairs};
  writeJson(path.join(out,'clips.json'),clipShare);writeJson(path.join(out,'poses.json'),poses);writeJson(path.join(out,'rests.json'),rests);
  writeJson(path.join(out,'provenance-rest-clips.json'),provenance);
  writeJson(path.join(out,'inputs.json'),Object.fromEntries(Object.entries(manifest.files).map(([p,h])=>[p,h.sha256??h])));
  const facts=JSON.parse(fs.readFileSync(path.join(input,'facts.json'),'utf8'));
  for(const item of facts.files){const actual=createHash('sha256').update(fs.readFileSync(item.path)).digest('hex');if(actual!==item.sha256)throw Error('dispatch fact mismatch '+item.path);}
  writeJson(path.join(out,'facts-rechecked.json'),{ok:true,files:facts.files.map(f=>({path:f.path,sha256:f.sha256}))});
  console.log(JSON.stringify({rest:Object.fromEntries(Object.entries(rest.pairs).map(([k,v])=>[k,{maxDeg:v.maxDeg,over5:v.over5,directionMaxDeg:v.directionMaxDeg,directionOver5:v.directionOver5}])),clipShare:{ok:clipShare.ok,maxDeg:clipShare.maxDeg,footSlideMm:clipShare.footSlideMm,pairs:pairs.length}}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))run(args(process.argv.slice(2)));
