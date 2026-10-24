// N2 isolated ledger, at most two running Meshy tasks in this run; all creations capped at 250.
import fs from 'node:fs';
import {makeClient,imageData,validateArchive} from '../../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/char/n2';
const c=makeClient({root,lockPort:19579});
async function task(tag,endpoint,p,maxCredits){
 const disk=fs.statfsSync('C:/');if(disk.bavail*disk.bsize<=45*1024**3)throw Error('C: must retain >45 GiB before creating/downloading assets');
 const dir=`${root}/${tag}`;fs.mkdirSync(dir,{recursive:true});
 const hfile=`${dir}/handle.json`,rfile=`${dir}/result.json`;
 const h=fs.existsSync(hfile)?JSON.parse(fs.readFileSync(hfile)):await c.createTask(endpoint,p,{tag,maxCredits,runCap:250});
 c.validateHandle(h,endpoint,p);fs.writeFileSync(hfile,JSON.stringify(h,null,2));
 let r=fs.existsSync(rfile)?JSON.parse(fs.readFileSync(rfile)):null;
 if(!r||r.status!=='SUCCEEDED'||!validateArchive(r.files)){console.log(JSON.stringify({tag,id:h.id,phase:'wait'}));r=await c.waitTask(h);fs.writeFileSync(rfile,JSON.stringify(r,null,2));}
 console.log(JSON.stringify({tag,status:r.status,credits:r.consumed_credits}));return r;
}
if(process.argv[2]==='retexture'){
 for(const [sex,id] of [['male','Nam'],['female','Nu']]){
 const cached=`${root}/B_${sex}/result.json`;
 if(fs.existsSync(cached)){const r=JSON.parse(fs.readFileSync(cached));if(r.status==='SUCCEEDED'&&validateArchive(r.files)){console.log(JSON.stringify({tag:`B_${sex}`,status:r.status,credits:r.consumed_credits,cached:true}));continue;}}
 const input=`${root}/api_input_${sex}.glb`;if(!fs.existsSync(input))fs.copyFileSync(`${root}/source/N1_${id}.glb`,input,fs.constants.COPYFILE_EXCL);
 const model=fs.readFileSync(input);
 await task(`B_${sex}`,'/openapi/v1/retexture',{model_url:'data:application/octet-stream;base64,'+model.toString('base64'),image_style_url:imageData(`${root}/${sex}_reference.png`),ai_model:'meshy-7',enable_original_uv:true,enable_pbr:true,texture_resolution:'4k'},10);
 }
}else if(process.argv[2]==='female-motion'){
 const s=JSON.parse(fs.readFileSync('C:/Users/Admin/hp-world-work/meshy/selection.json'));
 await task('female_tenth','/openapi/v1/animations',{rig_task_id:s.female.rig_id,action_id:28},3);
}else throw Error('Expected retexture|female-motion');
fs.writeFileSync(`${root}/budget.json`,JSON.stringify({cap:250,image_usd:0,used:c.state().used,uncertain:c.state().uncertain},null,2));
