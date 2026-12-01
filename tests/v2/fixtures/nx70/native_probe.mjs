import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {acquireGpu} from '../../../../tools/qa/gpulock.mjs';
import {run} from '../../../../mac-kit/process.mjs';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const index=process.argv.indexOf('--out');if(index<0||!process.argv[index+1])throw Error('--out is required');
const out=path.resolve(process.argv[index+1]);fs.mkdirSync(out,{recursive:true});
const stop=new AbortController(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const abort=()=>stop.abort();process.once('SIGINT',abort);process.once('SIGTERM',abort);
const watchdog=setTimeout(abort,600000);
const save=(name,result)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(result,null,2)+'\n');
async function bounded(promise,ms,label){
 let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' deadline')),ms);})]);}
 finally{clearTimeout(timer);}
}
async function server(){
 const instance=http.createServer((req,res)=>{
  try{
   const rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1);
   if(!rel||rel.split('/').includes('..')||!(/^(?:js\/.*\.js|tests\/v2\/fixtures\/nx70\/[a-z_]+\.(?:html|mjs)|content\/v2\/so16\/layout\.json)$/.test(rel)))throw Error('probe path refused');
   const file=path.resolve(root,rel);if(!file.startsWith(root)||!fs.statSync(file).isFile())throw Error('probe path refused');
   res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.json')?'application/json':'text/javascript');
   res.setHeader('Cache-Control','no-store');const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch{res.statusCode=404;res.end('Not found');}
 });
 instance.requestTimeout=10000;instance.headersTimeout=10000;
 await bounded(new Promise((resolve,reject)=>{instance.once('error',reject);instance.listen(0,'127.0.0.1',resolve);}),10000,'server listen');
 return {port:instance.address().port,close:async()=>{instance.closeAllConnections();await bounded(new Promise(resolve=>instance.close(resolve)),10000,'server close');}};
}
async function safari(url){
 const release=await acquireGpu('NX70 native Safari 2D thumbnail probe',60000);
 const driverStop=new AbortController(),cleanup={};let driver,session,driverResult;
 const reservation=http.createServer();
 try{
  await bounded(new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve)),10000,'driver port reservation');
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const call=async(method,suffix,body,ms=15000)=>{
   const response=await fetch(`http://127.0.0.1:${port}${suffix}`,{method,headers:{'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.any([stop.signal,AbortSignal.timeout(ms)])});
   const json=await response.json();if(!response.ok||json.value?.error)throw Error('Safari WebDriver '+suffix+': '+JSON.stringify(json.value));return json.value;
  };
  driver=run('/usr/bin/safaridriver',['-p',String(port)],{timeoutMs:240000,signal:driverStop.signal}).then(result=>{driverResult=result;return result;},error=>{driverResult={error:String(error)};return driverResult;});
  cleanup.port=port;cleanup.driverStarted=true;
  let ready=false;
  for(let n=0;n<80&&!stop.signal.aborted;n++){
   try{await call('GET','/status',undefined,1000);ready=true;break;}catch{}await pause(250);
  }
  if(!ready)throw Error('Safari driver unavailable; native capability is mandatory');
  const quit=await run('/usr/bin/osascript',['-e','if application "Safari" is running then tell application "Safari" to quit'],{timeoutMs:20000,signal:stop.signal});
  cleanup.safariQuitExit=quit.code;await pause(2000);
  session=await call('POST','/session',{capabilities:{alwaysMatch:{browserName:'safari','safari:automaticInspection':false,'safari:automaticProfiling':false}}},90000);
  if(!session.sessionId)throw Error('Safari returned no sessionId');
  cleanup.sessionCreated=true;
  try{
   await call('POST',`/session/${session.sessionId}/timeouts`,{pageLoad:60000,script:10000,implicit:0});
   await call('POST',`/session/${session.sessionId}/url`,{url},60000);
   let result;const until=Date.now()+120000;
   while(Date.now()<until&&!stop.signal.aborted){
    result=await call('POST',`/session/${session.sessionId}/execute/sync`,{script:'return window.__nx70Result || null;',args:[]});
    if(result)break;await pause(100);
   }
   if(!result)throw Error('Safari native page did not finish');
   return {engine:'Safari',version:session.capabilities?.browserVersion??null,capabilities:session.capabilities,...result};
  }finally{
   try{await call('DELETE',`/session/${session.sessionId}`);cleanup.sessionDeleted=true;}
   catch(error){cleanup.sessionDeleted=false;cleanup.deleteError=String(error);}
  }
 }finally{
  driverStop.abort();if(driver)await driver;
  cleanup.driverStopped=!!driverResult;cleanup.driverExit=driverResult?.code;cleanup.driverTimedOut=driverResult?.timedOut;
  if(driverResult?.stderr?.length)fs.writeFileSync(path.join(out,'safaridriver.log'),driverResult.stderr);
  if(reservation.listening)await new Promise(resolve=>reservation.close(resolve));
  release();cleanup.leaseReleased=true;save('safari-cleanup',cleanup);
 }
}
async function chrome(url){
 const pw=await import(process.env.PW_PATH?pathToFileURL(process.env.PW_PATH).href:new URL('../../../../mac-kit/runtime/node_modules/playwright-core/index.mjs',import.meta.url).href);
 const release=await acquireGpu('NX70 native Chrome 2D thumbnail probe',60000),cleanup={};let browser;
 try{
  browser=await pw.chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,
   args:['--use-angle=metal','--enable-gpu','--disable-background-timer-throttling']});
  cleanup.browserStarted=true;
  const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];
  page.setDefaultTimeout(120000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>!!window.__nx70Result,{},{timeout:120000});
  const result=await page.evaluate(()=>window.__nx70Result);
  return {engine:'Chrome',version:browser.version(),...result,ok:result.ok&&errors.length===0,pageErrors:errors};
 }finally{
  try{if(browser){await bounded(browser.close(),15000,'owned Chrome close');cleanup.browserClosed=true;}}
  finally{release();cleanup.leaseReleased=true;save('chrome-cleanup',cleanup);}
 }
}
let serving;const results=[];
try{
 serving=await server();const url=`http://127.0.0.1:${serving.port}/tests/v2/fixtures/nx70/native_probe.html`;
 save('environment',{platform:process.platform,architecture:process.arch,inheritedGpuLease:!!process.env.HPW_MAC_GPU_LEASE,
  at:new Date().toISOString(),scope:'One sequential native session per engine, 2D only'});
 for(const [name,probe]of [['safari',safari],['chrome',chrome]]){
  let result;try{result=await probe(url);}catch(error){result={ok:false,engine:name,error:String(error),stack:error.stack};}
  results.push(result);save(name,result);console.log(JSON.stringify({engine:name,ok:result.ok,version:result.version,error:result.error,modes:result.modes?.map(mode=>({mode:mode.mode,ok:mode.ok,counters:mode.counters,errors:mode.rows.filter(row=>!row.ok)}))}));
 }
}catch(error){results.push({ok:false,error:String(error)});}
finally{
 const cleanupErrors=[];try{await serving?.close();}catch(error){cleanupErrors.push(String(error));}
 clearTimeout(watchdog);process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);
 const engineCleanup=['safari','chrome'].map(name=>{try{return JSON.parse(fs.readFileSync(path.join(out,name+'-cleanup.json'),'utf8'));}catch{return {};}});
 const cleaned=engineCleanup[0].sessionDeleted&&engineCleanup[0].driverStopped&&engineCleanup[0].leaseReleased&&engineCleanup[1].browserClosed&&engineCleanup[1].leaseReleased;
 const ok=results.length===2&&results.every(result=>result.ok)&&cleaned&&cleanupErrors.length===0&&!stop.signal.aborted;
 save('summary',{ok,engines:results.map(({engine,ok,error,version})=>({engine,ok,error,version})),cleanupErrors,cleaned,serverClosed:true});
 if(!ok)process.exitCode=1;
}
