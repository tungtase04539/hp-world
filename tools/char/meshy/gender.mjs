// Distinct N1 performances. Receipts and binaries stay outside Git.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {merge} from './merge.mjs';
import {makeClient,validateArchive} from '../../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/meshy';
const client=makeClient();
const save=(f,v)=>{const tmp=f+'.part';fs.writeFileSync(tmp,JSON.stringify(v,null,2));fs.renameSync(tmp,f);};
const catalog=JSON.parse(fs.readFileSync(path.join(root,'docs/animation-library-live.json')));
export const plan={
 male:{catalog:{Walk:40,Wave:28,SitDown:57,Sit:33,Stand:53},motion:{
 Idle:'A young adult man waits in place with relaxed confidence. Feet shoulder width apart, chest open, shoulders level, weight shifts slowly from one leg to the other. Arms hang loosely, one brief small hand adjustment at the waist. Calm breathing. No walking or turning.',
 Run:'A young adult man runs in place energetically. Athletic medium-wide foot placement, long springy strides, slight forward chest lean, elbows bent ninety degrees with strong alternating arm drive, shoulders rotate rhythmically. Continuous steady running loop, facing forward.',
 Phone:'A young adult man casually talks on an imaginary phone held by his right hand at his right ear. Feet planted shoulder width, chest open, left hand gestures outward twice at waist height with confident relaxed timing. A small nod and a weight shift. Remain standing in place.',
 Pocket:'A young adult man standing relaxed puts his right hand into his right trouser pocket, leaves his left arm loose, shifts weight onto the right leg and gives a small confident head nod. Feet stay planted, shoulders relaxed, no dance or walking.'}},
 female:{catalog:{Walk:1,Wave:290,Sit:32,Stand:52},motion:{
 Idle:'A cheerful young adult woman waits gently in place. Feet close together, one knee relaxed, weight shifts softly between hips. Shoulders stay low, elbows close to the body, hands lightly meet in front of the lower waist then relax. Subtle head tilt and calm breathing, no walking.',
 Run:'A young adult woman jogs lightly in place. Short quick narrow steps with soft landings, upright torso, gentle hip motion, elbows tucked near the waist and small relaxed alternating forearm swings. Shoulders remain low. Continuous light jogging loop, facing forward.',
 Phone:'A young adult woman gently talks on an imaginary phone with her left hand at her left ear. Feet close together, right forearm rests across the waist under the left elbow. Soft head tilt, two small nods and a gentle shift onto one hip. Quiet compact gestures, stay in place.',
 SitDown:'A young adult woman sits down gently onto an imaginary chair behind her. Start upright with feet close together, bring both hands toward the front of the thighs, bend knees smoothly, lower hips slowly and finish upright seated with knees together and hands resting on the lap. No floor sitting.',
 HairTuck:'A young adult woman standing gently raises her right hand to the right temple, brushes a loose strand of hair back behind her ear, lowers her hand softly to her side and tilts her head slightly. Left hand rests near the waist. Feet stay close together, no walking.'}}
};
for(const p of Object.values(plan))for(const id of Object.values(p.catalog))assert(catalog.some(c=>c.action_id===id&&c.key),`Missing catalog action ${id}`);
async function task(tag,endpoint,params){
 const dir=path.join(root,'out',tag);fs.mkdirSync(dir,{recursive:true});
 const hfile=path.join(dir,'handle.json'),rfile=path.join(dir,'result.json');
 const h=fs.existsSync(hfile)?JSON.parse(fs.readFileSync(hfile)):await client.createTask('/openapi/v1/'+endpoint,params,{tag,maxCredits:24,runCap:408});
 client.validateHandle(h,'/openapi/v1/'+endpoint,params);save(hfile,h);
 if(fs.existsSync(rfile)){const r=JSON.parse(fs.readFileSync(rfile));if(r.status==='SUCCEEDED'&&validateArchive(r.files))return {handle:h,result:r};}
 console.log(JSON.stringify({tag,id:h.id,phase:'waiting'}));
 const result=await client.waitTask(h);save(rfile,result);
 if(result.status!=='SUCCEEDED')throw Error(JSON.stringify(result.task_error));
 console.log(JSON.stringify({tag,status:result.status,credits:result.consumed_credits}));return {handle:h,result};
}
// Preserve the first version once; reruns never replace the backups.
for(const tier of ['full','lite'])for(const name of ['N1_Nam','N1_Nu']){
 const file=path.join(root,'web',tier,name+'.glb'),backup=path.join(root,'web',tier,name+'_v1.glb');
 if(fs.existsSync(file)&&!fs.existsSync(backup))fs.copyFileSync(file,backup);
}
for(const who of ['Nam','Nu']){
 const file=path.join(root,'video',`N1_${who}_dong_tac.mp4`),backup=file.replace('.mp4','_v1.mp4');
 if(fs.existsSync(file)&&!fs.existsSync(backup))fs.copyFileSync(file,backup);
}
const selectionFile=path.join(root,'selection.json');
const selection=JSON.parse(fs.readFileSync(selectionFile));
if(!fs.existsSync(path.join(root,'selection_v1.json')))fs.copyFileSync(selectionFile,path.join(root,'selection_v1.json'));
const report={plan,characters:{}};
for(const sex of ['male','female']){
 const p=plan[sex],rig_task_id=selection[sex].rig_id;
 const rig=await client.get('/openapi/v1/rigging/'+rig_task_id);assert.equal(rig.status,'SUCCEEDED');
 const cat=await task(`gender_v2_${sex}_catalog`,'animations',{rig_task_id,action_ids:Object.values(p.catalog)});
 const glb=r=>r.files.find(f=>/animation_glb_url.*\.glb$/.test(f));
 const names=Object.fromEntries(Object.entries(p.catalog).map(([role,id])=>[catalog.find(c=>c.action_id===id).key,role]));
 const parts=[{file:glb(cat.result),names}],receipts=[cat];
 for(const [role,prompt]of Object.entries(p.motion)){
  const motion=await task(`gender_v2_${sex}_${role}_motion`,'text-to-motion',{mode:'prime',duration:role==='Run'?3:4,prompt});
  const retarget=await task(`gender_v2_${sex}_${role}_retarget`,'animations',{rig_task_id,motion_task_id:motion.handle.id});
  parts.push({file:glb(retarget.result),role});receipts.push(motion,retarget);
 }
 const file=path.join(root,`${sex}_gender_v2.glb`);merge(parts,file);
 selection[sex].animation_glb=file;selection[sex].gender_v2=true;
 report.characters[sex]={parts,tasks:receipts.map(t=>({id:t.handle.id,tag:t.handle.tag,credits:t.result.consumed_credits??client.state().tasks.get(t.handle.reservation).consumed_credits})),credits:receipts.reduce((n,t)=>n+(t.result.consumed_credits??client.state().tasks.get(t.handle.reservation).consumed_credits),0)};save(path.join(root,'gender_v2_report.json'),report);
}
save(selectionFile,selection);
report.credits=Object.values(report.characters).reduce((n,c)=>n+c.credits,0);assert(report.credits<=150);report.balance=await client.balance();save(path.join(root,'gender_v2_report.json'),report);console.log(JSON.stringify({credits:report.credits,balance:report.balance}));
