import fs from 'node:fs';
import {makeClient,imageData,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4',work=root+'/expand';
const c=makeClient({root:work,lockPort:19579});
const save=(f,v)=>{fs.mkdirSync(f.slice(0,f.lastIndexOf('/')),{recursive:true});fs.writeFileSync(f,JSON.stringify(v,null,2));};
const plans={P7:{height:1.54,ids:[0,626,28,38]},P8:{height:1.58,ids:[0,30,28,50]}};
async function task(tag,e,p){
 const d=work+'/receipts/'+tag,hf=d+'/handle.json',rf=d+'/result.json';
 let h=fs.existsSync(hf)?JSON.parse(fs.readFileSync(hf)):await c.createTask('/openapi/v1/'+e,p,{tag,maxCredits:40,runCap:300});
 c.validateHandle(h,'/openapi/v1/'+e,p);save(hf,h);
 let r=fs.existsSync(rf)?JSON.parse(fs.readFileSync(rf)):null;
 if(!r||r.status!=='SUCCEEDED'||!validateArchive(r.files)){r=await c.waitTask(h);save(rf,r);}
 if(r.status!=='SUCCEEDED')throw Error(tag+' failed');
 console.log(JSON.stringify({tag,credits:r.consumed_credits,used:c.state().used}));return {h,r};
}
async function character(id){
 const p=plans[id],views=['front','side','back','q34'].map(v=>work+'/concept/npc4_expand_'+id+'_'+v+'.png');
 while(!views.every(f=>fs.existsSync(f)))await new Promise(r=>setTimeout(r,5000));
 const gen=await task(id+'_generate','multi-image-to-3d',{ai_model:'meshy-7.1',geometry_resolution:'standard',texture_resolution:'2k',should_texture:true,enable_pbr:true,should_remesh:false,pose_mode:'a-pose',image_enhancement:false,image_urls:views.map(imageData)});
 const rem=await task(id+'_remesh','remesh',{input_task_id:gen.h.id,topology:'triangle',target_polycount:6500,target_formats:['glb']});
 const rig=await task(id+'_rig','rigging',{input_task_id:rem.h.id,height_meters:p.height});
 const cat=await task(id+'_catalog','animations',{rig_task_id:rig.h.id,action_ids:p.ids});
 const sources={gen,rem,rig,cat};
 for(let i=1;i<=2;i++)sources['variant'+i]=await task(id+'_variant'+i,'retexture',{input_task_id:rem.h.id,ai_model:'meshy-7',enable_original_uv:true,enable_pbr:true,texture_resolution:'2k',text_style_prompt:`Keep this fictional Vietnamese ${id==='P7'?'elderly woman with silver hair':'teenage girl with black hair'}, age and natural skin tone unchanged. Plain ${i===1?'muted blue':'muted warm ochre'} shirt, charcoal trousers, natural fabric. No text, logo or jewelry.`});
 save(root+'/characters/'+id+'.json',sources);console.log(JSON.stringify({id,event:'complete'}));
}
const plan=JSON.parse(fs.readFileSync(root+'/plan.json'));Object.assign(plan,plans);save(root+'/plan.json',plan);
console.log(JSON.stringify({balance:await c.balance(),limit:300}));
await Promise.all(Object.keys(plans).map(character));
