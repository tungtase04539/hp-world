import fs from 'node:fs';
import path from 'node:path';
import {makeClient,imageData,validateArchive} from '../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/npc4';
const c=makeClient({root,lockPort:19579});
const save=(f,v)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(v,null,2));};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const plans={
P1:{height:1.59,ids:[0,1,290],motion:'An adult full-bodied woman standing in place serves soup. Left hand holds an imaginary bowl near waist. Right hand slowly dips an imaginary ladle down in front, lifts it over the bowl, tips it, then extends the bowl forward with both hands. Feet planted. Gentle practical motions. No walking.',role:'Serve'},
P2:{height:1.64,ids:[0,1,32,50],motion:'An adult female delivery worker stands with feet planted, bends knees slightly to lift a small imaginary parcel from waist height, holds it with both hands, looks at it briefly and extends both hands forward to give it to a customer. Practical brisk restrained gesture, no dance.',role:'Deliver'},
P3:{height:1.84,ids:[0,611,28]},
P4:{height:1.67,ids:[38,626],motion:'An elderly man practices slow gentle standing exercise. Feet planted shoulder width, knees slightly flexed. Both hands float up to chest height with palms down, lower slowly, then arms open softly to either side and return. Calm breathing and small controlled weight shift. No kicks, no deep squat.',role:'Exercise'},
P5:{height:1.65,ids:[0,30,28]},
P6:{height:1.75,ids:[0,1,32,290],motion:'An adult woman sits upright on an imaginary chair playing an imaginary acoustic guitar across her lap. Hips and feet stay still, knees gently apart. Left forearm reaches left at chest height as if holding the neck, right forearm makes small repeated strums across the front of her abdomen. Relaxed shoulders, subtle head nod.',role:'Guitar'}
};
save(root+'/plan.json',plans);
async function task(tag,e,p){
 const dir=root+'/receipts/'+tag; fs.mkdirSync(dir,{recursive:true});
 const hf=dir+'/handle.json',rf=dir+'/result.json';
 let h=fs.existsSync(hf)?JSON.parse(fs.readFileSync(hf)):await c.createTask('/openapi/v1/'+e,p,{tag,maxCredits:40,runCap:600});
 c.validateHandle(h,'/openapi/v1/'+e,p);save(hf,h);
 if(fs.existsSync(rf)){const r=JSON.parse(fs.readFileSync(rf));if(r.status==='SUCCEEDED'&&validateArchive(r.files))return {h,r};}
 console.log(JSON.stringify({tag,id:h.id,event:'waiting'}));
 const r=await c.waitTask(h);save(rf,r);if(r.status!=='SUCCEEDED')throw Error(tag+': '+JSON.stringify(r.task_error));
 console.log(JSON.stringify({tag,event:'done',credits:r.consumed_credits,used:c.state().used}));return {h,r};
}
async function pilot(id){
 const p=plans[id],views=['front','side','back','q34'].map(v=>root+'/concept/npc4_'+id+'_'+v+'.png');
 while(!views.every(f=>fs.existsSync(f)))await sleep(5000);
 const gen=await task(id+'_generate','multi-image-to-3d',{ai_model:'meshy-7.1',geometry_resolution:'standard',texture_resolution:'2k',should_texture:true,enable_pbr:true,should_remesh:false,pose_mode:'a-pose',image_enhancement:false,image_urls:views.map(imageData)});
 const rem=await task(id+'_remesh','remesh',{input_task_id:gen.h.id,topology:'triangle',target_polycount:6500,target_formats:['glb']});
 const rig=await task(id+'_rig','rigging',{input_task_id:rem.h.id,height_meters:p.height});
 const cat=await task(id+'_catalog','animations',{rig_task_id:rig.h.id,action_ids:p.ids});
 const sources={gen,rem,rig,cat};
 if(p.motion){const motion=await task(id+'_motion','text-to-motion',{mode:'prime',duration:4,prompt:p.motion});sources.motion=motion;sources.work=await task(id+'_work','animations',{rig_task_id:rig.h.id,motion_task_id:motion.h.id});}
 for(let i=1;i<=2;i++)sources['variant'+i]=await task(id+'_variant'+i,'retexture',{input_task_id:rem.h.id,ai_model:'meshy-7',enable_original_uv:true,enable_pbr:true,texture_resolution:'2k',text_style_prompt:i===1?'Keep the same fictional Vietnamese character, age, skin tone and plain professional clothing. Natural clean fabric. Change main shirt to muted deep blue and trousers to warm charcoal, hair dark brown. No text or logos.':'Keep the same fictional Vietnamese character, age, skin tone and plain professional clothing. Natural clean fabric. Change main shirt to muted warm ochre and trousers to slate gray, hair natural dark gray. No text or logos.'});
 save(root+'/characters/'+id+'.json',sources);console.log(JSON.stringify({id,event:'complete'}));
}
const queue=Object.keys(plans);await Promise.all(Array.from({length:3},async()=>{while(queue.length)await pilot(queue.shift());}));
console.log(JSON.stringify({event:'all_complete',credits:c.state().used,balance:await c.balance()}));
