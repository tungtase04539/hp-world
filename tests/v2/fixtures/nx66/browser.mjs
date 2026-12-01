import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { PW_URL } from '../../../../tools/qa/pw.mjs';

const outIndex=process.argv.indexOf('--out');
if(outIndex<0||!process.argv[outIndex+1])throw Error('usage: browser.mjs --out <directory>');
const out=path.resolve(process.argv[outIndex+1]),root=path.resolve(fileURLToPath(new URL('../../../../',import.meta.url)));
fs.mkdirSync(out,{recursive:true});
const report={startedAt:new Date().toISOString(),cpuOnly:true,browserLifetimes:0,requestedArgs:['--disable-gpu','--use-angle=swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--mute-audio'],pageErrors:[],httpErrors:[],requestErrors:[],cleanup:{}};
const bounded=async(promise,ms,label)=>{
  let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' deadline')),ms);})]);}finally{clearTimeout(timer);}
};
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(root,'.'+name);
    if(!file.startsWith(root+path.sep)||!/^\/(?:js|css|lib|content|assets|tests\/v2\/fixtures\/nx66)\//.test(name)){res.writeHead(403);res.end();return;}
    const data=await fs.promises.readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(data);
  }catch(error){res.writeHead(error.code==='ENOENT'?404:500);res.end();}
});
server.requestTimeout=10000;server.headersTimeout=10000;
let browserServer,browser,child;
try{
  await bounded(new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);}),5000,'fixture server start');
  const {chromium}=await import(PW_URL);
  browserServer=await chromium.launchServer({executablePath:process.env.CHROME_PATH,headless:true,args:report.requestedArgs,timeout:30000});
  report.browserLifetimes++;child=browserServer.process();report.browserPid=child.pid;
  browser=await bounded(chromium.connect(browserServer.wsEndpoint()),30000,'browser connection');report.browserVersion=browser.version();
  const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1});
  const page=await context.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(30000);
  page.on('pageerror',error=>report.pageErrors.push(error.stack||String(error)));
  page.on('requestfailed',request=>report.requestErrors.push({url:request.url(),failure:request.failure()}));
  page.on('response',response=>{if(response.status()>=400)report.httpErrors.push({url:response.url(),status:response.status()});});
  const cdp=await context.newCDPSession(page);report.actualLaunchArgs=(await cdp.send('Browser.getBrowserCommandLine')).arguments;
  if(!report.requestedArgs.slice(0,2).every(arg=>report.actualLaunchArgs.includes(arg)))throw Error('CPU launch arguments were not preserved');
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/v2/fixtures/nx66/index.html',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.nx66&&[...document.querySelectorAll('link[rel="stylesheet"]')].every(link=>link.sheet));
  report.dom=await bounded(page.evaluate(()=>window.nx66.run()),120000,'DOM measurements');
  report.ok=report.dom.ok&&report.pageErrors.length===0&&report.httpErrors.length===0&&report.requestErrors.length===0;
}catch(error){report.ok=false;report.error=error.stack||String(error);}
finally{
  try{if(browser)await bounded(browser.close(),10000,'browser disconnect');report.cleanup.connectionClosed=true;}catch(error){report.cleanup.connectionError=String(error);report.ok=false;}
  try{if(browserServer)await bounded(browserServer.close(),10000,'browser close');report.cleanup.browserClosed=true;}catch(error){report.cleanup.browserError=String(error);report.ok=false;}
  if(child&&child.exitCode===null&&child.signalCode===null){
    child.kill('SIGKILL');await bounded(new Promise(resolve=>child.once('exit',resolve)),5000,'owned browser termination').catch(error=>{report.cleanup.killError=String(error);report.ok=false;});
  }
  report.cleanup.browserExited=!child||child.exitCode!==null||child.signalCode!==null;
  try{server.closeAllConnections();await bounded(new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())),5000,'fixture server close');report.cleanup.serverClosed=!server.listening;}catch(error){report.cleanup.serverError=String(error);report.ok=false;}
  report.finishedAt=new Date().toISOString();
  fs.writeFileSync(path.join(out,'browser-dom.json'),JSON.stringify(report,null,2)+'\n');
  console.log('NX66_BROWSER '+JSON.stringify({ok:report.ok,lifetimes:report.browserLifetimes,measurements:report.dom?.measurements.length,stable:report.dom?.stable.length,errors:report.dom?.errors,pageErrors:report.pageErrors,httpErrors:report.httpErrors,cleanup:report.cleanup}));
  if(!report.ok)process.exitCode=1;
}
