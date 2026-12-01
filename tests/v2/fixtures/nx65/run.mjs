import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../../../../tools/qa/pw.mjs';
import {gpuChromeArgs} from '../../../../tools/qa/gpulock.mjs';

// Standalone repository fixture. The caller holds one outer GPU lease.
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const outArg=process.argv.indexOf('--out');if(outArg<0||!process.argv[outArg+1])throw Error('usage: run.mjs --out <directory>');
const out=path.resolve(process.argv[outArg+1]);fs.mkdirSync(out,{recursive:true});
const sha=data=>createHash('sha256').update(data).digest('hex');
async function deadline(label,ms,operation){
  let timer;try{return await Promise.race([Promise.resolve().then(operation),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' deadline')),ms);})]);}finally{clearTimeout(timer);}
}
const result={baseSha:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',timeout:10000}).trim(),platform:process.platform,arch:process.arch,
  sourceHashes:{},served:{},snapshots:{},screenshots:[],console:[],pageErrors:[],requestErrors:[],cleanup:{},status:'FAIL'};
for(const file of ['js/jobs4/food/presentation.js','js/jobs4/food/camera.js','js/jobs4/food/hud.js','js/ui/v2kit.js','content/v2/jobs_food_look.json','lib/three.core.js','lib/three.module.js','tools/qa/pw.mjs','tools/qa/gpulock.mjs','tests/v2/fixtures/nx65/stage.html','tests/v2/fixtures/nx65/run.mjs'])result.sourceHashes[file]=sha(fs.readFileSync(path.join(root,file)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.png':'image/png'};
const server=http.createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root)||!/^\/(?:js|lib|css|content|assets|tests\/v2\/fixtures\/nx65)\//.test(pathname)||!mime[path.extname(file)]){res.writeHead(403);res.end();return;}
    const data=await fs.promises.readFile(file);result.served[pathname]={sha256:sha(data),bytes:data.length};res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store'});res.end(data);
  }catch(error){result.requestErrors.push({server:String(error)});res.writeHead(404);res.end();}
});
server.requestTimeout=10000;server.headersTimeout=10000;
let browser,child,childClosed,profile,page,childGuard;
const signalChild=signal=>{if(child?.pid)try{process.kill(-child.pid,signal);}catch(error){if(error.code!=='ESRCH')throw error;}};
async function stopChild(){
  if(!child)return;
  signalChild('SIGTERM');
  try{await deadline('renderer exit',10000,()=>childClosed);}catch{signalChild('SIGKILL');await deadline('renderer kill',5000,()=>childClosed);}
  result.cleanup.chromiumExited=child.exitCode!==null||child.signalCode!==null;
}
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(result,null,2)+'\n');
try{
  await deadline('loopback listen',5000,()=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);}));
  const origin='http://127.0.0.1:'+server.address().port;result.origin=origin;
  const {chromium}=await import(PW_URL),executable=process.env.CHROME_PATH||chromium.executablePath();
  profile=await fs.promises.mkdtemp(path.join(out,'nx65-browser-'));
  const args=['--headless=new','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions',...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'about:blank'];
  const stderr=[],endpoint=new Promise((resolve,reject)=>{
    child=spawn(executable,args,{detached:true,stdio:['ignore','ignore','pipe']});result.chromiumPid=child.pid;
    childClosed=new Promise(done=>{child.once('close',(code,signal)=>{result.chromiumExit={code,signal};done();});});
    child.once('error',reject);child.once('exit',code=>reject(Error('renderer exited before connection: '+code)));
    let buffer='';child.stderr.on('data',data=>{buffer+=String(data);const match=/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/[^\s]+)/.exec(buffer);if(match)resolve(match[1]);
      stderr.push(String(data).replace(/DevTools listening on [^\s]+/g,'DevTools listening on loopback (endpoint omitted)'));if(buffer.length>32768)buffer=buffer.slice(-16384);});
  });
  childGuard=setTimeout(()=>signalChild('SIGKILL'),180000);
  const url=await deadline('renderer launch',30000,()=>endpoint);browser=await chromium.connectOverCDP(url,{timeout:30000});result.chromium=browser.version();
  const context=browser.contexts()[0];context.setDefaultTimeout(30000);context.setDefaultNavigationTimeout(30000);
  page=context.pages()[0]||await context.newPage();await page.setViewportSize({width:390,height:844});
  page.on('console',message=>result.console.push({type:message.type(),text:message.text()}));page.on('pageerror',error=>result.pageErrors.push(String(error)));
  page.on('requestfailed',request=>result.requestErrors.push({url:request.url(),error:request.failure()?.errorText}));
  page.on('response',response=>{if(response.status()>=400)result.requestErrors.push({url:response.url(),status:response.status()});});
  await context.route('**/*',route=>route.request().url().startsWith(origin+'/')||route.request().url().startsWith('data:')?route.continue():route.abort());
  await page.emulateMedia({reducedMotion:'no-preference'});await page.goto(origin+'/tests/v2/fixtures/nx65/stage.html',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.nx65?.ready);result.gpu=await page.evaluate(()=>window.nx65.snapshot().gpu);
  assert.match(result.gpu,/ANGLE.*Metal/i,'real ANGLE Metal renderer required');assert.doesNotMatch(result.gpu,/SwiftShader|llvmpipe|software/i,'software renderer forbidden');
  const call=(method,...args)=>page.evaluate(({method,args})=>window.nx65[method](...args),{method,args});
  async function capture(name,snapshot){result.snapshots[name]=snapshot;const file=name+'.png';await page.screenshot({path:path.join(out,file),timeout:15000});result.screenshots.push({file,sha256:sha(fs.readFileSync(path.join(out,file)))});save();}
  result.snapshots.start=await call('begin');await call('advance',150);await capture('ordinary-cooking',await call('advance',300));
  const tray=await call('openTray');assert.notDeepEqual(tray.camera.view,result.snapshots['ordinary-cooking'].camera.view);const whileTray=await call('advance',400);assert.deepEqual(whileTray.camera.view,tray.camera.view);await capture('tray-open',whileTray);
  await call('closeTray');const restored=await call('advance',500);assert.deepEqual(restored.camera.view,result.snapshots['ordinary-cooking'].camera.view);await capture('tray-restored',restored);
  const trayDisposed=await call('dispose');assert.deepEqual(trayDisposed.camera,result.snapshots.start.original);result.snapshots.trayDisposed=trayDisposed;
  await call('begin');await call('advance',300);const takeover=await call('takeover');await call('advance',400);const afterUpdates=await call('advance',800);assert.deepEqual(afterUpdates.camera,takeover.camera);await capture('external-takeover',afterUpdates);
  const disposed=await call('dispose');assert.deepEqual(disposed.camera,takeover.camera);assert.equal(disposed.foodOwners,0);assert.equal(disposed.hudChildren,0);await capture('external-disposed',disposed);
  await page.emulateMedia({reducedMotion:'reduce'});const reduced=await call('begin',true);assert.equal(reduced.accessibility.reducedMotion,true);assert.notDeepEqual(reduced.camera.position,reduced.original.position);await capture('reduced-motion',reduced);
  result.cleanup.stage=await call('cleanup');assert.deepEqual(result.cleanup.stage,{hudChildren:0,foodOwners:0});
  assert.equal(result.pageErrors.length,0);assert.equal(result.requestErrors.length,0);assert.equal(result.console.filter(x=>x.type==='error').length,0);result.status='PASS';
  fs.writeFileSync(path.join(out,'chromium.log'),stderr.join(''));
}catch(error){result.error=String(error.stack||error);process.exitCode=1;}
finally{
  if(browser)try{await deadline('browser close',15000,()=>browser.close());result.cleanup.browserClosed=true;}catch(error){result.cleanup.browserCloseError=String(error);process.exitCode=1;}
  try{await stopChild();}catch(error){result.cleanup.chromiumError=String(error);process.exitCode=1;}
  clearTimeout(childGuard);
  try{server.closeAllConnections();await deadline('server close',5000,()=>new Promise(resolve=>server.close(resolve)));result.cleanup.serverClosed=!server.listening;}catch(error){result.cleanup.serverError=String(error);process.exitCode=1;}
  if(profile)try{await deadline('profile cleanup',10000,()=>fs.promises.rm(profile,{recursive:true,force:true,maxRetries:2,retryDelay:50}));result.cleanup.profileRemoved=true;}catch(error){result.cleanup.profileError=String(error);process.exitCode=1;}
  if(process.exitCode)result.status='FAIL';save();console.log('NX65_BROWSER '+result.status+' snapshots='+Object.keys(result.snapshots).length+' screenshots='+result.screenshots.length);
  if(result.error)console.error(result.error);
}
