// Native Apple GPU evidence, e.g. --tier 3 --view stele --out shot.png --json shot.json
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';
const args=process.argv.slice(2),opt=(name,def)=>{const i=args.indexOf('--'+name);return i<0?def:args[i+1];};
const tier=Number(opt('tier',3)),view=opt('view','promenade'),out=opt('out'),json=opt('json');
if(!Number.isInteger(tier)||tier<0||tier>3||!['promenade','beach','stele','night'].includes(view)||!out)throw Error('--tier 0..3 --view promenade|beach|stele|night --out png [--json file]');
if(process.platform!=='darwin')throw Error('M2L5 native evidence requires an Apple renderer on macOS');
const ROOT=fileURLToPath(new URL('../../',import.meta.url)),errors=[];
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.png':'image/png'};
const server=http.createServer((req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(ROOT,'.'+pathname);
    if(!file.startsWith(ROOT)||pathname.split('/').some(p=>p.startsWith('.'))||!types[path.extname(file)]){res.writeHead(403).end();return;}
    const data=fs.readFileSync(file);res.writeHead(200,{'content-type':types[path.extname(file)],'cache-control':'no-store'}).end(data);
  } catch(e) {res.writeHead(404).end();errors.push('http '+req.url+': '+e.message);}
});
let browser,release,metrics={tier,view,errors};
try {
  release=await acquireGpu('M2L5 '+tier+' '+view,180000);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),headless:true,args:[...gpuChromeArgs(),'--use-angle=metal']});
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
  page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
  page.on('pageerror',e=>errors.push('page: '+e.message));
  page.on('requestfailed',r=>errors.push('request: '+r.url()+' '+r.failure()?.errorText));
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/lm/m2l5_view.html?qa=1&qaTier=${tier}&view=${view}`,{waitUntil:'networkidle',timeout:90000});
  await page.waitForFunction(()=>window.__M2L5,{timeout:90000});
  metrics=await page.evaluate(()=>window.__M2L5);
  if(!/Apple/i.test(metrics.gpu)||/SwiftShader|llvmpipe|software/i.test(metrics.gpu))errors.push('non-Apple renderer: '+metrics.gpu);
  if(metrics.tier!==tier)errors.push('wrong TIER '+metrics.tier);
  if(metrics.lumaStddev<4)errors.push('luma stddev < 4: '+metrics.lumaStddev);
  if(!metrics.fontReady)errors.push('Vietnamese font not ready');
  if(metrics.calls>3||metrics.tris>(tier>=2?8000:3000))errors.push('landmark budget exceeded');
  await page.screenshot({path:path.resolve(out)});
} catch(e) {errors.push(e.stack||String(e));}
finally {
  if(browser)await browser.close().catch(e=>errors.push('browser close: '+e.message));
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  release?.();
  metrics.errors=errors;
  if(json)fs.writeFileSync(json,JSON.stringify(metrics,null,2)+'\n');
  console.log(JSON.stringify(metrics));
  if(errors.length)process.exitCode=1;
}
