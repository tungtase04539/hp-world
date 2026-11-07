// Standalone before/after placement views. Market is an explicitly labelled roof cutaway.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {staticServer} from './perf_gate_lib.mjs';
import {fixture} from '../../../tests/fixtures/gfx_xb2a/inputs.mjs';
import {layout} from '../../../js/gfx/kits/grammar.js';

const root=path.resolve(new URL('../../../',import.meta.url).pathname);
const outArg=process.argv.indexOf('--out');
const out=outArg<0?'/work/evidence/xb2afufu/final/placements':process.argv[outArg+1];
const baselineRef=execFileSync('git',['rev-list','--max-parents=0','HEAD'],
 {cwd:root,encoding:'utf8'}).trim();
const inputs=['fr_villa','port_warehouse','civic','market'].map(f=>fixture(f));
inputs[0].rec.parcelFootprint=[[-6,-6],[18,-6],[18,16],[-6,16]];
inputs[1].rec.yardFootprint=[[-20,-20],[40,-20],[40,40],[-20,40]];
Object.assign(inputs[2].params,{style:'fr',winKind:'fr_arch',pavilion:true,
 'pavilion.bays':3,'pavilion.proj':1,'pavilion.extraH':1.2,'pavilion.top':'pediment'});
inputs[2].lay=layout(inputs[2].rec,inputs[2].kitRaw,inputs[2].params);
const read=name=>JSON.parse(fs.readFileSync(path.join(root,'content/gfx/'+name+'.json')));
const catalog=read('materials'),residency=read('material_residency');
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const server=await staticServer(root),browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,
 args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
});
fs.mkdirSync(out,{recursive:true});
const rows=[];
try{
 for(const baseline of [true,false]){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}});
  const page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('requestfailed',r=>requests.push(r.url()));
  page.on('response',r=>{if(r.status()>=400)requests.push(r.url()+':'+r.status());});
  if(baseline)await page.route('**/js/gfx/**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   if(!file.startsWith('js/gfx/kits/')&&file!=='js/gfx/materials/kit_emit.js')return route.continue();
   return route.fulfill({body:execFileSync('git',['show',baselineRef+':'+file],{cwd:root}),
    contentType:'text/javascript'});
  });
  await page.goto('http://127.0.0.1:'+server.port+'/tools/qa/gfx/xb2a_probe.html');
  await page.waitForFunction(()=>window.probeReady);
  const result=await page.evaluate(data=>window.runPlacementScenes(data),{inputs,catalog,residency});
  const prefix=baseline?'before':'after';
  for(const img of result.images)fs.writeFileSync(path.join(out,prefix+'_'+img.name+'.png'),
   Buffer.from(img.data.split(',')[1],'base64'));
  rows.push({...result,images:result.images.map(i=>prefix+'_'+i.name+'.png'),
   baseline,baselineRef:baseline?baselineRef:null,pageErrors:errors,requestFailures:requests});
  await context.close();
 }
}finally{await browser.close();await server.close();}
const ok=rows.length===2&&rows.every(r=>!r.pageErrors.length&&!r.requestFailures.length&&!r.shaderErrors.length);
fs.writeFileSync(path.join(out,'placements.json'),JSON.stringify({ok,rows},null,2)+'\n');
console.log(JSON.stringify({ok,scenes:rows.map(r=>({baseline:r.baseline,scenes:r.scenes}))}));
process.exitCode=ok?0:1;
