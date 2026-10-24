import fs from 'node:fs';
import {makeClient,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4',work=root+'/expand',c=makeClient({root:work,lockPort:19579});
const save=(f,v)=>{fs.mkdirSync(f.slice(0,f.lastIndexOf('/')),{recursive:true});fs.writeFileSync(f,JSON.stringify(v,null,2));};
async function task(tag,p){const path=work+'/receipts/'+tag,hf=path+'/handle.json',rf=path+'/result.json';let h=fs.existsSync(hf)?JSON.parse(fs.readFileSync(hf)):await c.createTask('/openapi/v1/animations',p,{tag,maxCredits:3,runCap:300});c.validateHandle(h,'/openapi/v1/animations',p);save(hf,h);let r=fs.existsSync(rf)?JSON.parse(fs.readFileSync(rf)):null;if(!r||!validateArchive(r.files)){r=await c.waitTask(h);save(rf,r);}if(r.status!=='SUCCEEDED')throw Error(tag+' failed');console.log(JSON.stringify({tag,credits:r.consumed_credits}));return {h,r};}
await Promise.all([['P3','Walk',null],['P7','Exercise','P4'],['P8','StudentWalk','P5']].map(async([id,clip,donor])=>{
 const f=root+'/characters/'+id+'.json',s=JSON.parse(fs.readFileSync(f));
 const p={rig_task_id:s.rig.h.id,...(donor?{motion_task_id:JSON.parse(fs.readFileSync(root+'/characters/'+donor+'.json')).motion.h.id}:{action_ids:[30]})};
 const v=await task(id+'_expand_'+clip,p);s[donor?'work':'extraWalk']=v;save(f,s);
 const planFile=root+'/plan.json',plan=JSON.parse(fs.readFileSync(planFile));if(donor){plan[id].role=clip;plan[id].motion='Reuse the approved age-specific pilot motion';}else if(!plan[id].ids.includes(30))plan[id].ids.push(30);save(planFile,plan);
}));console.log(JSON.stringify({used:c.state().used}));
