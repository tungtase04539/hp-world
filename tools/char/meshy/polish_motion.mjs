// One catalog task adds the missing female tenth clip. Resumable, no POST retry.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {makeClient,validateArchive,estimateCredits} from '../../ai/meshy.mjs';
import {merge} from './merge.mjs';

const root='C:/Users/Admin/hp-world-work/meshy';
const client=makeClient();
const endpoint='/openapi/v1/animations';
const tag='polish_female_walkhappy_catalog39';
const dir=path.join(root,'out',tag);
fs.mkdirSync(dir,{recursive:true});
const save=(file,value)=>{
 const tmp=file+'.'+crypto.randomUUID()+'.part';
 fs.writeFileSync(tmp,JSON.stringify(value,null,2),{flag:'wx'});
 fs.renameSync(tmp,file);
};
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const backup=file=>{
 assert(fs.existsSync(file),`Missing pre-polish asset ${file}`);
 const dest=file.replace(/\.(glb|mp4)$/,'_v3.$1');
 if(!fs.existsSync(dest))fs.copyFileSync(file,dest,fs.constants.COPYFILE_EXCL);
};
const disk=fs.statfsSync('C:/');
assert(disk.bavail*disk.bsize>45e9,'C: free space must exceed 45 GB');
for(const tier of ['full','lite'])for(const who of ['Nam','Nu'])
 backup(path.join(root,'web',tier,`N1_${who}.glb`));
for(const who of ['Nam','Nu'])backup(path.join(root,'video',`N1_${who}_dong_tac.mp4`));
const selectionFile=path.join(root,'selection.json');
const selectionBackup=path.join(root,'selection_polish_before.json');
if(!fs.existsSync(selectionBackup))fs.copyFileSync(selectionFile,selectionBackup,fs.constants.COPYFILE_EXCL);
const selection=read(selectionFile);
const params={rig_task_id:selection.female.rig_id,action_id:39};
const catalog=read(path.join(root,'docs','animation-library-live.json'));
assert.equal(catalog.find(c=>c.action_id===39)?.key,'Excited_Walk_F');
assert.equal(estimateCredits(endpoint,params),3);
const budgetFile=path.join(dir,'budget.json');
if(!fs.existsSync(budgetFile)){
 const state=client.state();
 assert.equal(state.uncertain.length,0,'Resolve uncertain tasks before creating');
 assert(state.used+3<=600,'Global run cap exhausted');
 save(budgetFile,{usedBefore:state.used,runCap:state.used+3,maxCredits:3,taskLimit:1});
}
const budget=read(budgetFile);
assert.equal(budget.runCap,budget.usedBefore+3);
assert(budget.runCap<=600&&budget.maxCredits===3&&budget.taskLimit===1);
const handleFile=path.join(dir,'handle.json');
const handle=fs.existsSync(handleFile)?read(handleFile):
 await client.createTask(endpoint,params,{tag,maxCredits:3,runCap:budget.runCap});
client.validateHandle(handle,endpoint,params);
save(handleFile,handle);
const resultFile=path.join(dir,'result.json');
let result=fs.existsSync(resultFile)?read(resultFile):null;
if(!result||result.status!=='SUCCEEDED'||!validateArchive(result.files)){
 console.log(JSON.stringify({id:handle.id,tag,phase:'waiting',runCap:budget.runCap}));
 result=await client.waitTask(handle);
 save(resultFile,result);
}
assert.equal(result.status,'SUCCEEDED');
const credits=result.consumed_credits??client.state().tasks.get(handle.reservation).consumed_credits;
assert(Number.isFinite(credits)&&credits<=3);
const matching=[...client.state().tasks.values()].filter(t=>t.tag===tag);
assert.equal(matching.length,1,'Exactly one task reservation allowed');
const source=path.join(root,'female_gender_v2.glb');
const blob=fs.readFileSync(source);
const json=JSON.parse(blob.subarray(20,20+blob.readUInt32LE(12)));
assert.equal(json.animations.length,9);
const names=Object.fromEntries(json.animations.map(a=>[a.name,a.name]));
assert(!names.WalkHappy);
const animation=result.files.find(f=>/animation_glb_url.*\.glb$/.test(f));
assert(animation,'Missing animation GLB');
const output=path.join(root,'female_polish_motion.glb');
merge([{file:source,names},{file:animation,role:'WalkHappy'}],output,10,['Walk','Run','WalkHappy']);
const latestSelection=read(selectionFile);
assert.equal(latestSelection.female.rig_id,params.rig_task_id,'Female rig changed concurrently');
latestSelection.female.animation_glb=output;
latestSelection.female.walk_v3=true;
save(selectionFile,latestSelection);
const report={id:handle.id,tag,credits,source,animation,output,clips:10,
 usedBefore:budget.usedBefore,runCap:budget.runCap,usedAfter:client.state().used};
save(path.join(root,'polish_motion_report.json'),report);
console.log(JSON.stringify(report));
