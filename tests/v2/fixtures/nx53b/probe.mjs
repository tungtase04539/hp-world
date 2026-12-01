// Native Chromium, one browser, inherited gpulock lease, real D3 route.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../../../../tools/qa/pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../../../../tools/qa/gpulock.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url))),args=process.argv.slice(2),i=args.indexOf('--out');
if(i<0||!args[i+1])throw Error('Usage: probe.mjs --out <evidence directory>');
const out=path.resolve(args[i+1]);fs.mkdirSync(out,{recursive:true});
const d3=JSON.parse(fs.readFileSync(new URL('./d3.json',import.meta.url)));
const report={started:new Date().toISOString(),pass:false,browserSessions:0,rows:[],errors:[],warnings:[],httpErrors:[],failedRequests:[]};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.json':'application/json'};
const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname),file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
  fs.stat(file,(error,stat)=>{if(error||!stat.isFile())return response.writeHead(404).end('missing');
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(response);});
});
let browser,release;
try{
  release=await acquireGpu('NX53b native D3 shop probe');
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),
    '--enable-gpu','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update','--mute-audio']});
  report.browserSessions++;report.chromium=browser.version();
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(120000);
  page.on('pageerror',error=>{report.errors.push({type:'pageerror',message:error.message});save();});
  page.on('console',message=>{if(message.type()==='error')report.errors.push({type:'console',message:message.text()});
    if(message.type()==='warning')report.warnings.push(message.text());});
  page.on('response',response=>{if(response.status()>=400)report.httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});});
  page.on('requestfailed',request=>report.failedRequests.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
  await page.goto(`http://127.0.0.1:${server.address().port}/tests/v2/fixtures/nx53b/scene.html`,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.nx53bReady);report.gl=await page.evaluate(()=>nx53b.info);
  assert.ok(/Metal|Apple|AMD|NVIDIA|Intel/i.test(report.gl.renderer)&&!/SwiftShader|llvmpipe|D3D11/i.test(report.gl.renderer),'hardware renderer required');
  // Warm every tier before establishing the renderer-internal texture baseline.
  report.warm=[];
  for(const tier of [0,1,2,3])report.warm.push(await page.evaluate(config=>nx53b.configure(config),{shopType:'banh_da_cua',level:4,tier,hour:12}));
  report.warmBaseline=await page.evaluate(()=>nx53b.clear());save();
  const cases=[];
  for(const row of d3.shops)cases.push({name:'overview-'+row.shopType+'-L4-T1-day-desktop',shopType:row.shopType,level:4,tier:1,hour:12,width:1280,height:720});
  for(const shopType of ['banh_da_cua','sua_xe','chup_anh','tap_hoa'])for(const level of [1,2,3,4])for(const mode of [
    {tier:1,hour:12,width:1280,height:720,label:'T1-day-desktop'},
    {tier:3,hour:21,width:1280,height:720,label:'T3-night-desktop'},
    {tier:1,hour:21,width:390,height:844,label:'T1-night-phone'},
  ])cases.push({name:`levels-${shopType}-L${level}-${mode.label}`,shopType,level,...mode});
  for(const config of cases){
    await page.setViewportSize({width:config.width,height:config.height});
    const result=await page.evaluate(config=>nx53b.configure(config),config);
    const row={name:config.name,...result};report.rows.push(row);save();
    assert.equal(result.requestedTier,config.tier);assert.equal(result.camera.aspect,config.width/config.height);
    assert.deepEqual(result.glErrors,[]);assert.ok(result.draw.calls<=result.budget.calls);assert.ok(result.draw.triangles<=result.budget.triangles);
    await page.screenshot({path:path.join(out,config.name+'.png'),timeout:120000});
    row.afterDispose=await page.evaluate(()=>nx53b.clear());save();
    assert.deepEqual(row.afterDispose.glErrors,[]);assert.deepEqual(row.afterDispose.memory,report.warmBaseline.memory,'back to warm memory baseline '+config.name);
    console.log(JSON.stringify({case:config.name,renderer:result.gl.renderer,tier:result.requestedTier,draw:result.draw,memory:result.memory,afterDispose:row.afterDispose.memory}));
  }
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.httpErrors,[]);assert.deepEqual(report.failedRequests,[]);
  assert.deepEqual(report.warnings,[]);assert.equal(report.browserSessions,1);report.pass=true;
}catch(error){report.fatal={message:error.message,stack:error.stack};process.exitCode=1;}
finally{
  try{await browser?.close();report.browserClosed=true;}finally{server.close();release?.();report.finished=new Date().toISOString();save();}
}
console.log(JSON.stringify({pass:report.pass,rows:report.rows.length,browserSessions:report.browserSessions,browserClosed:report.browserClosed,errors:report.errors.length,fatal:report.fatal?.message,out}));
