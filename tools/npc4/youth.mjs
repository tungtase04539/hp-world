// An age-specific walk replaces the generic pupil preview after the six pipelines finish.
import fs from 'node:fs';
import {makeClient,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4',c=makeClient({root,lockPort:19579});
const prompt='A teenage boy walks casually in place with two friends beside him. Youthful light short steps, relaxed narrow stance, loose modest arm swing, head glances gently once to his left friend then forward. Shoulders relaxed, no swagger, no exaggerated acting. Continuous forward-facing walk loop with no net root travel.';
while(!['P1','P2','P3','P4','P5','P6'].every(id=>fs.existsSync(root+'/characters/'+id+'.json')))await new Promise(r=>setTimeout(r,10000));
async function task(tag,e,p){const d=root+'/receipts/'+tag;fs.mkdirSync(d,{recursive:true});const h=await c.createTask('/openapi/v1/'+e,p,{tag,maxCredits:13,runCap:600});fs.writeFileSync(d+'/handle.json',JSON.stringify(h));let r;if(fs.existsSync(d+'/result.json'))r=JSON.parse(fs.readFileSync(d+'/result.json'));if(!r||!validateArchive(r.files)){r=await c.waitTask(h);fs.writeFileSync(d+'/result.json',JSON.stringify(r));}if(r.status!=='SUCCEEDED')throw Error(tag+' failed');return {h,r};}
const f=root+'/characters/P5.json',s=JSON.parse(fs.readFileSync(f));
const motion=await task('P5_youth_motion','text-to-motion',{mode:'prime',duration:4,prompt});
s.motion=motion;s.work=await task('P5_youth_work','animations',{rig_task_id:s.rig.h.id,motion_task_id:motion.h.id});fs.writeFileSync(f,JSON.stringify(s,null,2));
const pf=root+'/plan.json',plan=JSON.parse(fs.readFileSync(pf));plan.P5.role='StudentWalk';plan.P5.motion=prompt;fs.writeFileSync(pf,JSON.stringify(plan,null,2));
console.log(JSON.stringify({event:'youth_motion_complete',used:c.state().used}));
