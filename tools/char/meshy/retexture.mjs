// Optional, rerunnable Retexture. --dry-run reads local files only; no API call.
// node tools/char/meshy/retexture.mjs male A [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createTask,waitTask,imageData,makeClient,estimateCredits,validateHandle,validateArchive} from '../../ai/meshy.mjs';
const ROOT='C:/Users/Admin/hp-world-work/meshy';
export function buildPlan(sex,variant,{root=ROOT}={}) {
 if(!['male','female'].includes(sex)||!['A','B'].includes(variant))throw Error('Expected male|female A|B');
 const sourceTag=`${sex}_${variant}`;
 const file=path.join(root,'out',sourceTag,'handle.json');
 const original=JSON.parse(fs.readFileSync(file,'utf8'));
 const refs=[`${sex}_front_detail.png`,...['q34','side','back'].map(v=>`${sex}_${v}.png`)].map(f=>path.join(root,'input',f));
 for(const f of refs)if(!fs.existsSync(f))throw Error(`Missing reference ${f}; run enhanced_reference.py first`);
 const params={input_task_id:original.id,ai_model:'meshy-7',enable_original_uv:true,enable_pbr:true,texture_resolution:'8k',multiview_image_urls:refs.map(imageData)};
 return {tag:`${sourceTag}_retexture`,endpoint:'/openapi/v1/retexture',params,refs,maxCredits:15,runCap:600};
}
export async function runRetexture(plan) {
 const dir=path.join(ROOT,'out',plan.tag);fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'handle.json');
 const recorded=[...makeClient().state().tasks.values()].filter(r=>r.tag===plan.tag&&r.task_id).at(-1);
 const handle=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):recorded?{id:recorded.task_id,endpoint:recorded.endpoint,tag:plan.tag,reservation:recorded.reservation,estimate:recorded.estimate}:await createTask(plan.endpoint,plan.params,{tag:plan.tag,maxCredits:15,runCap:600});
 if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(handle,null,2));
 validateHandle(handle,plan.endpoint,plan.params);
 const resultFile=path.join(dir,'result.json');
 if(fs.existsSync(resultFile)) {
  const cached=JSON.parse(fs.readFileSync(resultFile,'utf8'));
  if(cached.status==='SUCCEEDED'&&cached.files?.length) {
   if(validateArchive(cached.files))return cached;
  }
 }
 console.log(JSON.stringify({tag:plan.tag,id:handle.id,phase:'waiting'}));
 const result=await waitTask(handle);
 fs.writeFileSync(resultFile,JSON.stringify(result,null,2));
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1]).toLowerCase()===fileURLToPath(import.meta.url).toLowerCase()) {
 try {
  const plan=buildPlan(process.argv[2],process.argv[3]);
  if(process.argv.includes('--dry-run'))console.log(JSON.stringify({tag:plan.tag,endpoint:plan.endpoint,refs:plan.refs,params:{...plan.params,multiview_image_urls:plan.refs},credits:estimateCredits(plan.endpoint,plan.params),maxCredits:15,runCap:600},null,2));
  else {const result=await runRetexture(plan);console.log(JSON.stringify({tag:plan.tag,status:result.status,credits:result.consumed_credits,files:result.files}));}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
