// Male everyday walk comparison; assets and receipts remain outside Git.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {makeClient,validateArchive} from '../../ai/meshy.mjs';
import {merge} from './merge.mjs';
const root='C:/Users/Admin/hp-world-work/meshy';
const chosen=process.argv[2];
assert(!chosen||['casual','prime'].includes(chosen),'Expected optional casual|prime after visual review');
const client=makeClient();
const save=(f,v)=>{const tmp=f+'.'+crypto.randomUUID()+'.part';fs.writeFileSync(tmp,JSON.stringify(v,null,2),{flag:'wx'});fs.renameSync(tmp,f);};
const selection=JSON.parse(fs.readFileSync(path.join(root,'selection.json')));
const rig_task_id=selection.male.rig_id;
const catalog=JSON.parse(fs.readFileSync(path.join(root,'docs/animation-library-live.json')));
assert.equal(catalog.find(c=>c.action_id===30).key,'Casual_Walk');
async function task(tag,endpoint,params){
 const dir=path.join(root,'out',tag);fs.mkdirSync(dir,{recursive:true});
 const hf=path.join(dir,'handle.json'),rf=path.join(dir,'result.json');
 const h=fs.existsSync(hf)?JSON.parse(fs.readFileSync(hf)):await client.createTask('/openapi/v1/'+endpoint,params,{tag,maxCredits:10,runCap:442});
 client.validateHandle(h,'/openapi/v1/'+endpoint,params);save(hf,h);
 let result=fs.existsSync(rf)?JSON.parse(fs.readFileSync(rf)):null;
 if(!result||result.status!=='SUCCEEDED'||!validateArchive(result.files)){
  console.log(JSON.stringify({tag,id:h.id,phase:'waiting'}));
  result=await client.waitTask(h);save(rf,result);
 }
 const credits=result.consumed_credits??client.state().tasks.get(h.reservation).consumed_credits;
 console.log(JSON.stringify({tag,status:result.status,credits}));
 return {id:h.id,tag,credits,result};
}
const rig=await client.get('/openapi/v1/rigging/'+rig_task_id);assert.equal(rig.status,'SUCCEEDED');
const casual=await task('walk_v3_male_casual','animations',{rig_task_id,action_id:30});
const prime=await task('walk_v3_male_prime','text-to-motion',{mode:'prime',duration:4,prompt:'young man walking relaxed at a steady pace, shoulders loose, arms swinging naturally and close to the body, slight easy bounce'});
const retarget=await task('walk_v3_male_retarget','animations',{rig_task_id,motion_task_id:prime.id});
const glb=t=>t.result.files.find(f=>/animation_glb_url.*\.glb$/.test(f));
const source=path.join(root,'male_gender_v2.glb');
const b=fs.readFileSync(source),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
const names=Object.fromEntries(g.animations.map(a=>[a.name,a.name==='Walk'?'WalkHappy':a.name]));
const candidates={};
for(const [name,t]of Object.entries({casual,prime:retarget})){
 const file=path.join(root,`male_walk_${name}.glb`);
 merge([{file:source,names},{file:glb(t),role:'Walk'}],file,10);candidates[name]=file;
}
const report={rig_task_id,prompt: 'young man walking relaxed at a steady pace, shoulders loose, arms swinging naturally and close to the body, slight easy bounce',candidates,tasks:[casual,prime,retarget].map(({result,...t})=>t),credits:casual.credits+prime.credits+retarget.credits,balance:await client.balance()};
if(selection.male.walk_v3)report.selected=Object.keys(candidates).find(n=>candidates[n]===selection.male.animation_glb);
assert(report.credits<=40);save(path.join(root,'walk_v3_report.json'),report);
if(chosen){
 for(const tier of ['full','lite']){
  const file=path.join(root,'web',tier,'N1_Nam.glb'),backup=file.replace('.glb','_v2.glb');
  if(!fs.existsSync(backup))fs.copyFileSync(file,backup,fs.constants.COPYFILE_EXCL);
 }
 const video=path.join(root,'video/N1_Nam_dong_tac.mp4'),backup=video.replace('.mp4','_v2.mp4');
 if(!fs.existsSync(backup))fs.copyFileSync(video,backup,fs.constants.COPYFILE_EXCL);
 const sf=path.join(root,'selection.json'),sb=path.join(root,'selection_v2.json');
 if(!fs.existsSync(sb))fs.copyFileSync(sf,sb,fs.constants.COPYFILE_EXCL);
 selection.male.animation_glb=candidates[chosen];selection.male.walk_v3=true;
 save(sf,selection);report.selected=chosen;save(path.join(root,'walk_v3_report.json'),report);
}
console.log(JSON.stringify(report));
