import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root=path.resolve(new URL('../../../../',import.meta.url).pathname);
const option=(key,fallback)=>{const at=process.argv.indexOf('--'+key);return at<0?fallback:process.argv[at+1];};
const out=option('out','/work/evidence/nx05/probe'),baseRoot=option('base-root','/work/nx05-base');fs.mkdirSync(out,{recursive:true});
const sha=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const source=fs.readFileSync(path.join(baseRoot,'js/v2/world_meshes.js'));
if(!source.equals(execFileSync('git',['show',sha+':js/v2/world_meshes.js'],{cwd:root})))throw Error('BASE renderer is not the untouched root snapshot');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff2':'font/woff2','.png':'image/png'};
let browser,server;
const summary={base:sha,baseWorldSha256:digest(source),candidateWorldSha256:digest(fs.readFileSync(path.join(root,'js/v2/world_meshes.js'))),candidatePortSha256:digest(fs.readFileSync(path.join(root,'js/v2/world_material_port.js'))),hardwareProof:false,pageErrors:[],consoleErrors:[],requestFailures:[],profiles:[],images:[]};
try {
  server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost'),isBase=url.pathname.startsWith('/__base/'),serveRoot=isBase?baseRoot:root;
    let file=path.resolve(serveRoot,'.'+(isBase?url.pathname.slice('/__base'.length):url.pathname));
    if(!file.startsWith(path.resolve(serveRoot)+path.sep)){res.writeHead(403).end();return;}
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(Number(option('port','8177')),'127.0.0.1',resolve);});
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--mute-audio']});
  summary.chromium=browser.version();
  const ctx=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await ctx.newPage();
  page.on('pageerror',error=>summary.pageErrors.push(error.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))summary.consoleErrors.push(m.text());});
  page.on('requestfailed',r=>summary.requestFailures.push({url:r.url(),error:r.failure()?.errorText}));
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/v2/fixtures/nx05/probe.html',{waitUntil:'networkidle',timeout:60000});
  await page.waitForFunction(()=>!!window.nx05,{timeout:60000});
  for(const tier of [1,3]){
    const setup=await page.evaluate(t=>window.nx05.setup(t),tier);summary.profiles.push({setup});
    for(const model of setup.views)for(const hour of [10,21]){
      await page.evaluate(({model,hour})=>window.nx05.view(model,hour),{model,hour});
      const records=[];
      for(const route of ['base','legacy','portA']){
        const record=await page.evaluate(r=>window.nx05.draw(r),route);records.push(record);
        const name=`T${tier}-${model}-${hour}-${route}.png`;await page.screenshot({path:path.join(out,name),timeout:60000});summary.images.push(name);
      }
      if(records[0].pixelHash!==records[1].pixelHash)throw Error('candidate no-port pixels differ from actual BASE');
      if(records.some(r=>r.calls!==records[0].calls||r.triangles!==records[0].triangles))throw Error('changed draw call/triangle signature');
      console.log(JSON.stringify({tier,model,hour,calls:records[0].calls,triangles:records[0].triangles,baseLegacyPixelsEqual:true}));
      fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
    }
    await page.evaluate(()=>window.nx05.stream());
    const result=await page.evaluate(()=>window.nx05.finish());summary.profiles.at(-1).result=result;
    fs.writeFileSync(path.join(out,`programs-T${tier}.json`),JSON.stringify(result.programs,null,2));
    fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
  }
  summary.buffers=await page.evaluate(()=>window.nx05.close());
  if(summary.pageErrors.length||summary.consoleErrors.length||summary.requestFailures.length)throw Error('browser error ledger is nonzero');
  summary.pass=true;
}catch(error){summary.pass=false;summary.fatal=String(error.stack||error);process.exitCode=1;}
finally{fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify({pass:summary.pass,images:summary.images.length,errors:summary.pageErrors.length+summary.consoleErrors.length+summary.requestFailures.length,out}));
