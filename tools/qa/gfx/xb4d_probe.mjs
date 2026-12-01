// Local synthetic scene, one Chromium, no game assets or external packages.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { register } from 'node:module';
register('../../../tests/net/loader.mjs',import.meta.url);
const {createLightning}=await import('../../../js/gfx/weather/lightning.js');

const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url))),args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const smoke=args.includes('--smoke'),mode=smoke?'smoke':'probe',out=path.resolve(value('--out','/work/evidence/xb4d'));
await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,mode+'_live.jsonl'),'');
const sourceSha256={};for(const file of [...['wetness','puddles','ssr_lite','fog2','lightning','weather_data','index'].map(n=>'js/gfx/weather/'+n+'.js'),'tools/qa/gfx/xb4d_probe.html','tools/qa/gfx/xb4d_probe.mjs','content/gfx/materials.json'])sourceSha256[file]=createHash('sha256').update(await fs.readFile(path.join(root,file))).digest('hex');
const catalog=JSON.parse(await fs.readFile(path.join(root,'content/gfx/materials.json'),'utf8'));
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'})[path.extname(file)]??'application/octet-stream');res.end(await fs.readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser,result;const logs=[],pageErrors=[],requestErrors=[];
try{
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();
 page.on('console',m=>{const entry={type:m.type(),text:m.text()};logs.push(entry);fs.appendFile(path.join(out,mode+'_live.jsonl'),JSON.stringify(entry)+'\n').catch(()=>{});});page.on('pageerror',e=>pageErrors.push(e.stack));page.on('requestfailed',r=>requestErrors.push({url:r.url(),error:r.failure()?.errorText}));page.on('response',r=>{if(r.status()>=400)requestErrors.push({url:r.url(),status:r.status()});});
 await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4d_probe.html${args.includes('--ssr-on')?'?ssr=on':''}`,{waitUntil:'load',timeout:120000});await page.waitForFunction(()=>window.xb4dReady,null,{timeout:120000});
 result=await page.evaluate(async({catalog,mode})=>window.xb4dRun(catalog,mode),{catalog,mode});
 for(const row of result.profiles??[]){
  if(row.checks?.lightning){const fx=createLightning({profile:row.profile,seed:19,reducedFlash:false}),weather={state:'thunderstorm',precipitation:1,revision:37,transitionStart:0};let error=0,match=true;for(const sample of row.checks.lightning.trace){const expected=fx.update({nowMs:sample.nowMs,weather,night:1});for(const key of ['flash','skyAdd','azimuth','hemiMul'])error=Math.max(error,Math.abs(expected[key]-sample[key]));match&&=expected.boltVisible===sample.boltVisible&&expected.pulseId===sample.pulseId;}fx.dispose();row.checks.lightning.maxNodeEnvelopeError=error;row.checks.lightning.envelopeMatchesNode=match&&error<1e-10;row.checks.lightning.pass&&=row.checks.lightning.envelopeMatchesNode;row.pass&&=row.checks.lightning.pass;}
  if(row.image){await fs.writeFile(path.join(out,row.profile+'_contact.png'),Buffer.from(row.image.split(',')[1],'base64'));delete row.image;row.contact=row.profile+'_contact.png';}
 }
 result.sourceSha256=sourceSha256;result.pageErrors=pageErrors;result.requestErrors=requestErrors;result.pass&&=pageErrors.length===0&&requestErrors.length===0&&(result.profiles??[]).every(r=>r.pass);
 await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,profiles:result.profiles?.map(r=>({profile:r.profile,pass:r.pass,warmPrograms:r.warmPrograms,newPrograms:r.newPrograms,error:r.error,checks:r.checks}))}));process.exitCode=result.pass?0:1;
}finally{await fs.writeFile(path.join(out,mode+'_console.json'),JSON.stringify(logs,null,2)+'\n');await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
