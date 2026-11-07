// CPU Chromium validates composition, shader programs and counts only; no performance verdict.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {staticServer} from './perf_gate_lib.mjs';
import {loadCore,loadKits} from '../../gfx/xb1_lib/data.mjs';
import {loadPlanTable,recordFromPlan} from '../../../js/gfx/kits/plan.js';
import packed from '../../../js/gfx/kits/plan_core_data.js';
import {layout} from '../../../js/gfx/kits/grammar.js';
import {variantOf} from '../../../js/gfx/kits/variant.js';
import {kitCost,drawBatchesFor} from '../../gfx/kit_cost.mjs';
import {buildBuildingChunks} from '../../../js/gfx/kits/lod0.js';
import {fixture} from '../../../tests/fixtures/gfx_xb2a/inputs.mjs';
const root=path.resolve(new URL('../../../',import.meta.url).pathname);
export async function probe({smoke=false,kitSheet=false,baseline=false,out='/work/evidence/xb2a/probe'}={}){
 fs.mkdirSync(out,{recursive:true});
 const baselineRef=baseline?execFileSync('git',['rev-list','--max-parents=0','HEAD'],
  {cwd:root,encoding:'utf8'}).trim():null;
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs'),server=await staticServer(root),logs=[],errors=[],requests=[];
 const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/gfx/materials.json'))),residency=JSON.parse(fs.readFileSync(path.join(root,'content/gfx/material_residency.json'))),kits=loadKits(),table=loadPlanTable(packed),{D}=loadCore();
 const core=Array.from({length:table.count},(_,b)=>recordFromPlan(table,D,b)).filter(r=>r.type.kitted).sort((a,b)=>Math.hypot(a.cx-296.5,a.cz-86.5)-Math.hypot(b.cx-296.5,b.cz-86.5)).slice(0,24);
 const inputs=smoke?['tube_old','fr_shop','highrise_new'].map((f,i)=>{const input=fixture(f);input.rec.footprint=input.rec.footprint.map(([x,z])=>[x+i*50,z]);input.rec.cx+=i*50;input.lay=layout(input.rec,input.kitRaw,input.params);return input;}):core.map(rec=>{const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx);return {rec,kitRaw,params,lay:layout(rec,kitRaw,params)};});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let result;
 try{const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>{errors.push(String(e));fs.appendFileSync(path.join(out,'live.log'),String(e)+'\n');});page.on('console',m=>{logs.push({type:m.type(),text:m.text()});fs.appendFileSync(path.join(out,'live.log'),m.type()+': '+m.text()+'\n');});page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()}));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))fs.appendFileSync(path.join(out,'live.log'),r.status()+' '+r.url()+'\n');});if(baseline){
   // Serve production sources from the immutable snapshot while retaining the
   // candidate measurement code. The working tree and running audits are untouched.
   await page.route('**/js/gfx/**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    if(!file.startsWith('js/gfx/kits/')&&file!=='js/gfx/materials/kit_emit.js')return route.continue();
    const body=execFileSync('git',['show',baselineRef+':'+file],{cwd:root});
    return route.fulfill({body,contentType:'text/javascript'});
   });
  }
  await page.goto('http://127.0.0.1:'+server.port+'/tools/qa/gfx/xb2a_probe.html');await page.waitForFunction(()=>window.probeReady);result=baseline?{profiles:[],images:[],shaderErrors:[]}:await page.evaluate(data=>window.runProbe(data),{inputs,catalog,residency,profiles:['T3','T2','T2M','T1','T0'],smoke});
  const close=baseline?{images:[],frames:[]}:await page.evaluate(data=>window.runNightClose(data),{input:fixture('tube_old'),catalog,residency});result.images.push(...close.images);result.nightClose=close.frames;
  if(kitSheet){const sheet=await page.evaluate(data=>window.runKitSheet(data),{inputs:kits.index.kits.map(k=>fixture(k.family)),catalog,residency});result.images.push(sheet.image);result.sheetLegend=sheet.legend;result.sheetProfiles=sheet.profiles;result.shaderErrors=sheet.shaderErrors;}
  for(const img of result.images)fs.writeFileSync(path.join(out,img.name+'.png'),Buffer.from(img.data.split(',')[1],'base64'));result.images=result.images.map(({name})=>name+'.png');result.inputs=inputs.map(i=>({id:i.rec.id,kit:i.kitRaw.family,index:i.rec.index}));
 }catch(e){errors.push(String(e));result??={profiles:[],images:[],shaderErrors:[]};}finally{await browser.close();await server.close();}
 for(const p of result.profiles){const entries=inputs.map(input=>({rec:input.rec,...buildBuildingChunks(input,{profile:p.profile,catalog,budget:{residency,capacities:128}})}));for(const mode of ['batched','merged']){const expected=await kitCost({profile:p.profile,views:p.frames.map(f=>({id:f.mode,...f.camera})),drawBatches:drawBatchesFor(entries,{profile:p.profile,mode,multiDrawSupported:result.multiDrawSupported})});p.frames.forEach((f,i)=>{f['expected'+(mode==='batched'?'Batched':'Merged')]=expected.views[i];f[mode+'CountsMatch']=f[mode].calls===expected.views[i].callsMain&&f[mode].triangles===expected.views[i].trisMain;});}}
 result={...result,pageErrors:errors,requestFailures:requests,smoke,baseline,baselineRef,
  limitations:['SwiftShader: functional pixels/counts only; no GPU performance verdict',
   'Token fallback: authored atlas imagery is unavailable']};
 const parity=p=>p&&p.stateMismatches===0&&p.colourMismatches===0&&
  p.curtainMismatches===0&&p.rgbMismatches===0;
 const sheetOK=!kitSheet||result.sheetProfiles?.every(p=>p.programDeltaAfterWarm===0)&&
  result.sheetLegend?.every(p=>p.luminance.ok&&p.openings.ok&&(!p.signs||p.signs.ok));
 result.ok=!errors.length&&!requests.length&&!result.shaderErrors.length&&sheetOK&&
  (baseline||parity(result.nightParity)&&parity(result.familyNightParity)&&
   result.nightClose?.length===2&&result.nightClose.every(f=>f.visibleLit)&&
   result.profiles.length===5&&result.profiles.every(p=>p.programDeltaAfterWarm===0&&
    p.frames.every(f=>f.maxDiff<=1&&f.batchedCountsMatch&&f.mergedCountsMatch&&
     (p.profile==='T0'||f.foregroundPixels>0))));
 fs.writeFileSync(path.join(out,'probe.json'),JSON.stringify(result,null,2)+'\n');
 fs.writeFileSync(path.join(out,'console.json'),JSON.stringify(logs,null,2)+'\n');
 console.log(JSON.stringify({ok:result.ok,baseline,
  profiles:result.profiles.map(p=>({profile:p.profile,programs:p.programsAfter,
   delta:p.programDeltaAfterWarm,maxDiff:Math.max(...p.frames.map(f=>f.maxDiff))})),
  sheetProfiles:result.sheetProfiles,nightClose:result.nightClose,
  familyNightParity:result.familyNightParity,
  failedElevations:result.sheetLegend?.filter(p=>!p.luminance.ok||!p.openings.ok||p.signs&&!p.signs.ok),
  errors,shaderErrors:result.shaderErrors}));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const a=process.argv.slice(2),result=await probe({smoke:a.includes('--smoke'),baseline:a.includes('--baseline'),kitSheet:a.includes('--sheet')||!a.includes('--smoke'),out:a.includes('--out')?a[a.indexOf('--out')+1]:undefined});process.exitCode=result.ok?0:1;}
