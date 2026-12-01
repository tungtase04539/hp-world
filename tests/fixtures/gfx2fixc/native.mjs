import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {acquireGpu,gpuChromeArgs} from '../../../tools/qa/gpulock.mjs';
import {PW_URL} from '../../../tools/qa/pw.mjs';
// Native captures retain the GPU lease; native:false runs functional CI GLSL on SwiftShader.
export async function nativeProbe({tree=fileURLToPath(new URL('../../../',import.meta.url)),visit,native=true}={}){
 const {chromium}=await import(PW_URL),release=native?await acquireGpu('GFX2FIXc production bloom integration',1200000):()=>{},errors=[],warnings=[],sourceHashes={};
 const server=http.createServer(async(req,res)=>{try{
  const relative=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/,''),file=path.resolve(tree,relative);
  if(relative==='favicon.ico'){res.writeHead(204).end();return;}
  if(!file.startsWith(path.resolve(tree)+path.sep))throw Error('outside tree');
  const data=await fs.readFile(file);if(relative.endsWith('.js'))sourceHashes[relative]=createHash('sha256').update(data).digest('hex');
  res.writeHead(200,{'Content-Type':({'.html':'text/html','.json':'application/json'})[path.extname(file)]??'text/javascript','Cache-Control':'no-store'}).end(data);
 }catch{res.writeHead(404).end();}});
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const rendererArgs=native?gpuChromeArgs():['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium'),headless:true,timeout:120000,args:[...rendererArgs,'--no-sandbox','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync']});
  const context=await browser.newContext({viewport:{width:320,height:180},deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text());});
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/fixtures/gfx2fixc/probe.html?qa=1',{waitUntil:'load',timeout:120000});
  try{await page.waitForFunction(()=>!!globalThis.gfx2fixc,null,{timeout:15000});}
  catch(e){throw Error('Probe initialization failed: '+JSON.stringify({errors,warnings,cause:e.message}));}
  const identity=await page.evaluate(()=>gfx2fixc.identity());
  if(typeof identity.renderer!=='string'||!identity.renderer.trim())throw Error('GFX2FIXc renderer identity required');
  if(native&&/swiftshader|llvmpipe|software/i.test(identity.renderer))throw Error('Native GPU required: '+identity.renderer);
  if(!native&&!/swiftshader/i.test(identity.renderer))throw Error('SwiftShader required for CI bloom probe: '+identity.renderer);
  const result=visit?await visit({page,context,identity}):await page.evaluate(()=>gfx2fixc.run());
  return {backend:native?'native':'swiftshader',browser:browser.version(),identity,result,errors,warnings,sourceHashes};
 }finally{
  try{await browser?.close();}
  finally{server.closeAllConnections();try{await new Promise(resolve=>server.close(resolve));}finally{release();}}
 }
}
