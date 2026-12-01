import fs from 'node:fs';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const phase=process.argv[2]||'before',quality=process.argv[3]||'full';
const out='C:/Users/Admin/hp-world-work/phaseD/fix-ride-ref/after';fs.mkdirSync(out,{recursive:true});
const software=process.env.HPW_RIDE_SOFTWARE==='1';const release=software?()=>{}:await acquireGpu('fixride');const {chromium}=await import(PW_URL);
const br=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--use-angle=d3d11',...gpuChromeArgs()]});
try{const pg=await br.newPage({viewport:{width:800,height:700}});const errors=[];pg.on('pageerror',e=>errors.push(e.message));
await pg.goto('http://127.0.0.1:'+(process.env.HPW_RIDE_PORT||10070)+'/tools/qa/fixride.html?quality='+quality);await pg.waitForFunction(()=>window.ready);
const results={};for(const gender of ['male','female'])for(const state of ['idle','moving','turn','pillion']){const key=gender+'_'+state;results[key]=await pg.evaluate(o=>window.pose(o),{gender,state});for(const view of ['top','side','front','rear']){await pg.evaluate(v=>window.view(v),view);await pg.screenshot({path:`${out}/${phase}_${quality}_${key}_${view}.png`});}}
if(phase==='after'){
 const outfits=await pg.evaluate(async()=> (await import('../../js/shared/roleplay.js')).PAID_OUTFITS.map(o=>({id:o.id,key:o.n2})));
 for(const gender of ['male','female'])for(const outfit of outfits){
  const result=await pg.evaluate(o=>window.pose(o),{gender,state:'moving',outfit:outfit.id});
  if(result.status.error)throw Error(result.status.error);
  for(const view of ['side','front']){await pg.evaluate(v=>window.view(v),view);await pg.screenshot({path:`${out}/outfit_${quality}_${gender}_${outfit.key}_${view}.png`});}
 }
}
fs.writeFileSync(`${out}/${phase}_${quality}.json`,JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));if(errors.length)throw Error(errors.join(';'));
}finally{await br.close();release();}
