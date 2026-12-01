// Owner-authorized method B. Resume receipts; never repeat an uncertain POST.
import fs from 'node:fs';
import {makeClient,imageData,validateArchive} from '../../ai/meshy.mjs';
const root='C:/Users/Admin/hp-world-work/char/n2_b2';
const c=makeClient({root,lockPort:19579});
const ids=['hai_dang','long_van','anh_trang_bien','pho_cang','cong_so','tet','trung_thu'];
const queue=ids.flatMap(id=>['male','female'].map(sex=>({id,sex})));
// At most three owned tasks, including polling/downloading. Shared ledger counts reservations.
async function run({id,sex}) {
 if(fs.statfsSync('C:/').bavail*fs.statfsSync('C:/').bsize<=45*1024**3)throw Error('C: <=45 GiB');
 const tag=`${id}_${sex}`,dir=`${root}/tasks/${tag}`;fs.mkdirSync(dir,{recursive:true});
 const resultFile=`${dir}/result.json`;
 if(fs.existsSync(resultFile)) {const r=JSON.parse(fs.readFileSync(resultFile));if(r.status==='SUCCEEDED'&&validateArchive(r.files)){console.log(`${tag}: cached`);return;}}
 const params={model_url:'data:application/octet-stream;base64,'+fs.readFileSync(`C:/Users/Admin/hp-world-work/char/n2/source/N1_${sex==='male'?'Nam':'Nu'}.glb`).toString('base64'),image_style_url:imageData(`${root}/references/${tag}.png`),ai_model:'meshy-7',enable_original_uv:true,enable_pbr:true,texture_resolution:'4k'};
 const hf=`${dir}/handle.json`;
 const h=fs.existsSync(hf)?JSON.parse(fs.readFileSync(hf)):await c.createTask('/openapi/v1/retexture',params,{tag,maxCredits:10,runCap:277}); // 23 pilot + 277 <=300
 c.validateHandle(h,'/openapi/v1/retexture',params);fs.writeFileSync(hf,JSON.stringify(h,null,2));
 console.log(`${tag}: waiting ${h.id}`);
 const r=await c.waitTask(h);fs.writeFileSync(resultFile,JSON.stringify(r,null,2));
 console.log(`${tag}: ${r.status} ${r.consumed_credits} credits`);
 fs.writeFileSync(`${root}/budget.json`,JSON.stringify({cap_including_pilot:300,pilot:23,new:c.state().used,total:23+c.state().used,image_usd:0,uncertain:c.state().uncertain},null,2));
}
const failures=[];
await Promise.all(Array.from({length:3},async()=>{while(queue.length){const item=queue.shift();try{await run(item);}catch(e){failures.push(`${item.id}_${item.sex}: ${e.message}`);queue.length=0;}}}));
if(failures.length)throw Error(failures.join('\n'));
