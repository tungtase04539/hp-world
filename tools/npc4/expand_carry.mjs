import fs from 'node:fs';
import {makeClient,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4',work=root+'/expand',c=makeClient({root:work,lockPort:19579}),f=root+'/characters/P2.json',s=JSON.parse(fs.readFileSync(f));
const tag='P2_expand_Carry',dir=work+'/receipts/'+tag,p={rig_task_id:s.rig.h.id,action_ids:[611]};fs.mkdirSync(dir,{recursive:true});
let h=fs.existsSync(dir+'/handle.json')?JSON.parse(fs.readFileSync(dir+'/handle.json')):await c.createTask('/openapi/v1/animations',p,{tag,maxCredits:3,runCap:300});c.validateHandle(h,'/openapi/v1/animations',p);fs.writeFileSync(dir+'/handle.json',JSON.stringify(h));
let r=fs.existsSync(dir+'/result.json')?JSON.parse(fs.readFileSync(dir+'/result.json')):null;if(!r||!validateArchive(r.files)){r=await c.waitTask(h);fs.writeFileSync(dir+'/result.json',JSON.stringify(r));}if(r.status!=='SUCCEEDED')throw Error('Carry failed');s.extraCarry={h,r};fs.writeFileSync(f,JSON.stringify(s,null,2));
const pf=root+'/plan.json',plan=JSON.parse(fs.readFileSync(pf));if(!plan.P2.ids.includes(611))plan.P2.ids.push(611);fs.writeFileSync(pf,JSON.stringify(plan,null,2));console.log(JSON.stringify({credits:r.consumed_credits,used:c.state().used}));
