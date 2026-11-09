// One owned Chromium session; fixed source fixtures, functional pixels only.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {staticServer} from './perf_gate_lib.mjs';
import {environment,synthetic,pinned} from './xb2aart_silhouette.mjs';
const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const root=path.resolve(get('--root','.')),out=path.resolve(get('--out','/work/evidence/xb2aart/final/visual'));
fs.mkdirSync(out,{recursive:true});
const env=await environment(root),catalog=env.catalog,
 residency=JSON.parse(fs.readFileSync(path.join(root,'content/gfx/material_residency.json'))),
 definitions=JSON.parse(fs.readFileSync(get('--fixtures',path.join(root,'tests/fixtures/gfx_xb2aart/visual.json'))));
const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
const server=await staticServer(root),browser=await chromium.launch({executablePath:'/usr/bin/chromium',
 args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],requests=[],consoleErrors=[],result={limitations:['SwiftShader proves composition only; no GPU time or physical colour claim.']};
try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.stack));page.on('requestfailed',r=>requests.push(r.url()));
 page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.port+'/tools/qa/gfx/xb2a_probe.html');
 await page.waitForFunction(()=>window.probeReady,null,{timeout:120000});
 if(args.includes('--night'))result.night=await page.evaluate(data=>window.runProbe({...data,inputs:[],profiles:[]}),{catalog,residency});
 if(args.includes('--sheet')){
  const inputs=env.kitIndex.kits.map(k=>env.fixture(k.family));
  const sheet=await page.evaluate(data=>window.runKitSheet(data),{inputs,catalog,residency});
  fs.writeFileSync(path.join(out,'sheet.png'),Buffer.from(sheet.image.data.split(',')[1],'base64'));
  delete sheet.image;result.sheet=sheet;
 }
 if(args.includes('--placements')){
  result.placements=[];
  for(const definition of definitions){
   const input=pinned(env,synthetic(env,definition.family,501),definition.params),
    scene=await page.evaluate(data=>window.runPlacementScenes(data),{inputs:[input],catalog,residency});
   for(const image of scene.images)fs.writeFileSync(path.join(out,definition.name+'.png'),Buffer.from(image.data.split(',')[1],'base64'));
   delete scene.images;result.placements.push({name:definition.name,params:definition.params,...scene});
   fs.writeFileSync(path.join(out,'visual.json'),JSON.stringify({...result,errors,requests,consoleErrors},null,2)+'\n');
  }
 }
}finally{await browser.close();await server.close();}
Object.assign(result,{errors,requests,consoleErrors});
fs.writeFileSync(path.join(out,'visual.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({night:result.night&&[result.night.nightParity,result.night.familyNightParity],errors,requests,consoleErrors}));
if(errors.length||requests.length||consoleErrors.length)process.exitCode=1;
