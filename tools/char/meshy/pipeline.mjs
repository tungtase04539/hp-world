// Re-runnable phases resume saved IDs; never repeat a recorded create.
import fs from 'node:fs';
import path from 'node:path';
import {createTask,waitTask,imageData,balance,makeClient,validateHandle,validateArchive} from '../../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/meshy';
const phase=process.argv[2]||'generate';
const save=(f,v)=>fs.writeFileSync(f,JSON.stringify(v,null,2));
async function task(tag,endpoint,params,maxCredits=40) {
 const dir=path.join(root,'out',tag);fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'handle.json');
 const recorded=[...makeClient().state().tasks.values()].filter(r=>r.tag===tag&&r.task_id).at(-1);
 const h=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):recorded?{id:recorded.task_id,endpoint:recorded.endpoint,tag,reservation:recorded.reservation,estimate:recorded.estimate}:await createTask('/openapi/v1/'+endpoint,params,{tag,maxCredits,runCap:600});
 if(!fs.existsSync(file))save(file,h);
 validateHandle(h,'/openapi/v1/'+endpoint,params);
 const resultFile=path.join(dir,'result.json');
 if(fs.existsSync(resultFile)) {
  const cached=JSON.parse(fs.readFileSync(resultFile,'utf8'));
  if(cached.status==='SUCCEEDED'&&cached.files?.length) {
   if(validateArchive(cached.files))return {handle:h,result:cached};
  }
 }
 console.log(JSON.stringify({tag,id:h.id,phase:'waiting'}));
 const result=await waitTask(h);save(resultFile,result);
 console.log(JSON.stringify({tag,id:h.id,status:result.status,credits:result.consumed_credits}));
 return {handle:h,result};
}
if(phase==='generate') {
 if(!fs.existsSync(path.join(root,'MESHY_NOTES.md')))throw Error('Read docs and write notes before generation');
 for(const sex of ['male','female'])for(const variant of ['A','B']) {
  const refs=['front','q34','side','back'].map(v=>imageData(path.join(root,'input',`${sex}_${v}.png`)));
  const p={ai_model:'meshy-7.1',geometry_resolution:variant==='A'?'2k':'4k',texture_resolution:'8k',should_texture:true,enable_pbr:true,should_remesh:false,pose_mode:'a-pose',image_enhancement:false};
  if(variant==='A'){p.image_urls=refs;p.texture_image_urls=refs;}else p.image_url=refs[0];
  await task(`${sex}_${variant}`,variant==='A'?'multi-image-to-3d':'image-to-3d',p);
 }
} else if(phase==='animate') {
 const selection=JSON.parse(fs.readFileSync(path.join(root,'selection.json'),'utf8'));
 const sexes=process.argv[3]?[process.argv[3]]:['male','female'];
 if(sexes.some(s=>!['male','female'].includes(s)))throw Error('Unknown gender');
 for(const sex of sexes) {
  const item=selection[sex];
  if(!item?.task_id)throw Error('Visual selection required for '+sex);
  const remesh=await task(`${sex}_remesh`,'remesh',{input_task_id:item.task_id,topology:'triangle',target_polycount:30000,target_formats:['glb']},5);
  const rig=await task(`${sex}_rig`,'rigging',{input_task_id:remesh.handle.id,height_meters:sex==='male'?1.75:1.63},5);
  const animation=await task(`${sex}_animations`,'animations',{rig_task_id:rig.handle.id,action_ids:[0,30,14,28,50,sex==='male'?33:32,sex==='male'?53:52,58]},24);
  item.remesh_id=remesh.handle.id;item.rig_id=rig.handle.id;item.animation_id=animation.handle.id;
  item.animation_glb=animation.result.files.find(f=>/animation_glb_url.*\.glb$/.test(f));
  if(!item.animation_glb)throw Error('Missing downloaded animation GLB');
  const latest=JSON.parse(fs.readFileSync(path.join(root,'selection.json'),'utf8'));
  latest[sex]={...latest[sex],...item};
  save(path.join(root,'selection.json'),latest);
 }
} else throw Error('Expected generate|animate');
console.log(JSON.stringify({balance:await balance()}));
