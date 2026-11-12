import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../qa/pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../qa/gpulock.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){
  if(!['--tier','--at','--out','--json'].includes(args[i])||!args[i+1])throw Error('sevc_invalid_arguments');
  options[args[i].slice(2)]=args[i+1];
}
const tier=Number(options.tier),at=options.at;
if(![1,3].includes(tier)||!['N','D'].includes(at)||!options.out||!options.json)throw Error('usage: candle_shot --tier 1|3 --at N|D --out <png> --json <file>');
if(!process.env.CHROME_PATH)throw Error('sevc_CHROME_PATH_required');
const errors=[],requests=[],mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const pending=(async()=>{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),target=path.resolve(root,'.'+pathname);
    if(!target.startsWith(root)||!['/tools/sevc/candle_view.html','/js/','/lib/','/content/','/assets/'].some(prefix=>pathname.startsWith(prefix))){errors.push(`http:${pathname}:403`);res.writeHead(403);res.end();return;}
    try{const bytes=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}
    catch(error){errors.push(`http:${pathname}:${error.code}`);res.writeHead(404);res.end();}
  })().catch(error=>{errors.push(String(error));res.destroy();});
  requests.push(pending);
});
let release,browser,result,failure,tempRoot;
try{
  release=await acquireGpu('SEVc candle view',540000);
  tempRoot=await fs.mkdtemp(path.join(path.dirname(path.resolve(options.json)),'sevc-chrome-'));
  process.env.TMPDIR=tempRoot;process.env.TMP=tempRoot;process.env.TEMP=tempRoot;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,
    args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-webgl','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});page.setDefaultTimeout(60000);
  page.on('console',message=>{if(message.type()==='error')errors.push('console:'+message.text());});
  page.on('pageerror',error=>errors.push('page:'+error.message));
  page.on('requestfailed',request=>errors.push('request:'+request.url()+':'+request.failure()?.errorText));
  const response=await page.goto(`http://127.0.0.1:${server.address().port}/tools/sevc/candle_view.html?tier=${tier}&at=${at}`,{waitUntil:'networkidle',timeout:90000});
  if(!response?.ok())throw Error('sevc_page_unavailable');
  await page.waitForFunction(()=>window.__sevc?.ready||window.__sevc?.error);
  result=await page.evaluate(()=>{const {dispose,...data}=window.__sevc;return data;});
  if(result.error)throw Error(result.error);
  await fs.mkdir(path.dirname(path.resolve(options.out)),{recursive:true});
  await page.screenshot({path:options.out,type:'png'});
  if(/SwiftShader|llvmpipe|software/i.test(result.gpu))throw Error('sevc_hardware_renderer_required');
  if(result.luma.stddev<4)throw Error('sevc_blank_frame');
  const budget=tier===1?{calls:2,triangles:64}:{calls:3,triangles:400};
  if(result.render.calls!==result.candles.calls||result.render.triangles!==result.candles.triangles)throw Error('sevc_render_counter_mismatch');
  if(result.render.calls>budget.calls||result.candles.perSite.some(site=>site.triangles>budget.triangles))throw Error('sevc_budget_exceeded');
  if(result.lights!==0||result.candles.lights!==0)throw Error('sevc_light_added');
  if(result.candles.halo!==(tier===3&&at==='N'))throw Error('sevc_halo_gate');
  if(at==='N'&&(!result.flamePatch||result.flamePatch.mean<.6))throw Error('sevc_flame_patch_dim');
  if(tier===1&&result.candles.textures!==0)throw Error('sevc_low_tier_texture');
  await page.evaluate(()=>window.__sevc.dispose());
}catch(error){failure=String(error.stack??error);}
finally{
  try{await browser?.close();}catch(error){errors.push('close:'+error.message);}
  await Promise.all(requests);
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  if(tempRoot)await fs.rm(tempRoot,{recursive:true,force:true});
  release?.();
  await fs.mkdir(path.dirname(path.resolve(options.json)),{recursive:true});
  await fs.writeFile(options.json,JSON.stringify({...result,errors,failure:failure??null,pass:!failure&&errors.length===0},null,2)+'\n');
}
if(failure||errors.length){console.error(failure??errors.join('\n'));process.exitCode=1;}
else console.log(`SEVc tier=${tier} at=${at} calls=${result.render.calls} triangles=${result.render.triangles} lights=${result.lights} PASS`);
