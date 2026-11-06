/** One software browser, local synthetic scene. No GPU timing or colour claim. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2),value=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const root=fileURLToPath(new URL('../../../',import.meta.url)),out=path.resolve(value('--out','/work/evidence/xb4b')),smoke=args.includes('--smoke');
await fs.mkdir(out,{recursive:true});
const sourceFiles=['js/gfx/shadow/csm.js','js/gfx/shadow/cache.js','js/gfx/shadow/contact.js','js/gfx/shadow/index.js','tools/qa/gfx/xb4b_probe.html','tools/qa/gfx/xb4b_probe.mjs','lib/three.module.js','lib/three.core.js'];
async function hashSources(){return Object.fromEntries(await Promise.all(sourceFiles.map(async name=>[name,createHash('sha256').update(await fs.readFile(path.join(root,name))).digest('hex')])));}
const sourceHashes=await hashSources();
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root))throw Error('path');const data=await fs.readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'})[path.extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;const log=[],pageErrors=[],requests=[],httpErrors=[];
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();
 page.on('response',r=>{if(r.status()>=400)httpErrors.push({url:r.url(),status:r.status()});});
 page.on('console',m=>log.push({type:m.type(),text:m.text()}));page.on('pageerror',e=>pageErrors.push(e.stack));page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
 const suffix=args.includes('--profile')?'&profile='+encodeURIComponent(value('--profile')):'';
 await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4b_probe.html?${smoke?'smoke':'probe'}=1${suffix}`,{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.xb4bRun!==undefined,null,{timeout:120000});
 const result=await page.evaluate(()=>window.xb4bRun);Object.assign(result,{pageErrors,requests,httpErrors,environment:{renderer:await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!gl,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),antialias:gl.getContextAttributes().antialias};}),width:512,height:512},sourceHashes});
 result.sourceUnchanged=JSON.stringify(sourceHashes)===JSON.stringify(await hashSources());
 result.pass&&=pageErrors.length===0&&requests.length===0&&httpErrors.length===0&&result.sourceUnchanged;
 for(const p of result.profiles??[])if(p.image){await fs.writeFile(path.join(out,p.profile+'_contact.png'),Buffer.from(p.image.split(',')[1],'base64'));delete p.image;}
 await fs.writeFile(path.join(out,smoke?'smoke.json':'probe.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({pass:result.pass,error:result.error,pageErrors:pageErrors.length,shaderErrors:result.shaderErrors?.length,profiles:result.profiles?.map(p=>({profile:p.profile,programs:p.programsAfterWarm,samplers:p.samplers,pass:p.pass,steps:p.steps}))}));process.exitCode=result.pass?0:1;
}finally{await fs.writeFile(path.join(out,smoke?'smoke_console.json':'console.json'),JSON.stringify(log,null,2)+'\n');await browser?.close();await new Promise(resolve=>server.close(resolve));}
