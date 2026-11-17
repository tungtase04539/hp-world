// Must be invoked through tools/qa/gpulock.mjs run. Ephemeral loopback only.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../pw.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url))),out=path.resolve(process.argv[2]||'E');
const models=JSON.parse(fs.readFileSync(path.join(out,'selected.json'))),owner=path.join(out,'owner');fs.mkdirSync(owner,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'};
const errors=[],httpErrors=[],runs=[];
const perfOnly=process.argv.includes('--perf-only'),resultFile=perfOnly?'native-perf.json':'native.json';
const server=http.createServer((req,res)=>{
  try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())throw Error('path');
    res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
    fs.createReadStream(p).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'],timeout:60000});
  const context=await browser.newContext({viewport:{width:1440,height:780},deviceScaleFactor:1,serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/vetcam2/studio.html?qa=1&qaTier=3`,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.ready===true);
  for(const model of models){
    const tag=model.replace('.glb','');
    for(const tier of [3,1]){
      await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/vetcam2/studio.html?qa=1&qaTier=${tier}`,{waitUntil:'networkidle'});
      await page.waitForFunction(()=>window.ready===true);
      const identity=await page.evaluate(({model,tier})=>loadPair(model,tier),{model,tier});
      if(!/Apple|Metal/i.test(identity.gpu)||/SwiftShader|llvmpipe|software/i.test(identity.gpu))throw Error('Native Apple Metal required: '+identity.gpu);
      const row={model,...identity,animation:await page.evaluate(()=>sampleAnimation()),stills:[],speckle:[],perf:[]};runs.push(row);
      if(perfOnly){
        await page.evaluate(()=>view(8,false));
        for(let pair=0;pair<3;pair++)for(const side of [0,1,1,0])row.perf.push({pair,side,...await page.evaluate(side=>benchmark(side),side)});
        fs.writeFileSync(path.join(out,resultFile),JSON.stringify({runs,errors,httpErrors},null,2)+'\n');continue;
      }
      for(const [distance,night]of [[2,false],[8,false],[6,true],[6,false],[8,true],[20,false],[20,true]]){
        await page.evaluate(({distance,night})=>{pose('Idle',.5);view(distance,night);},{distance,night});
        const filename=`${tag}_T${tier}_${distance}m_${night?'dem':'ngay'}.png`;
        await page.screenshot({path:path.join(owner,filename)});row.stills.push(filename);
        if(distance!==2)for(const side of [0,1])row.speckle.push(await page.evaluate(side=>measureSpeckle(side),side));
      }
      await page.evaluate(()=>view(8,false));
      for(let pair=0;pair<3;pair++)for(const side of [0,1,1,0])row.perf.push({pair,side,...await page.evaluate(side=>benchmark(side),side)});
      if(tier===3){
        await page.evaluate(()=>view(8,false));const video=await page.evaluate(()=>recordWalk());
        const filename=tag+'_di_bo_6s.'+(video.type.startsWith('video/mp4')?'mp4':'webm');fs.writeFileSync(path.join(owner,filename),Buffer.from(video.base64,'base64'));
        row.video={file:filename,type:video.type,renderedFrames:video.frames,requestedSeconds:video.seconds};
      }
      fs.writeFileSync(path.join(out,resultFile),JSON.stringify({runs,errors,httpErrors},null,2)+'\n');
    }
  }
  await context.close();
}finally{
  try{await browser?.close();}finally{await new Promise(r=>server.close(r));}
  fs.writeFileSync(path.join(out,resultFile),JSON.stringify({runs,errors,httpErrors},null,2)+'\n');
}
if(errors.length||httpErrors.length)process.exitCode=1;
