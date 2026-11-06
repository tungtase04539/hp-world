// One Chromium, local files only; no dependencies from npm/node_modules.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';
register('../../../tests/net/loader.mjs',import.meta.url);
const {createLightGrid}=await import('../../../js/gfx/light/lightgrid.js');
const root=fileURLToPath(new URL('../../../',import.meta.url)),args=process.argv.slice(2),get=(key,def)=>args.includes(key)?args[args.indexOf(key)+1]:def;
const out=path.resolve(get('--out','/work/evidence/xb4c')),mode=args.includes('--smoke')?'smoke':'probe';await fs.mkdir(out,{recursive:true});
const catalog=JSON.parse(await fs.readFile(path.join(root,'content/gfx/materials.json'),'utf8'));
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,decodeURIComponent(url.pathname).slice(1));if(!file.startsWith(root)){res.writeHead(403).end();return;}const bytes=await fs.readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'})[path.extname(file)]??'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const logs=[],pageErrors=[],requestErrors=[];let browser,result;
try{
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();page.on('pageerror',e=>pageErrors.push(e.stack));page.on('console',m=>{const entry={type:m.type(),text:m.text()};logs.push(entry);fs.appendFile(path.join(out,mode+'_live.txt'),JSON.stringify(entry)+'\n').catch(()=>{});});page.on('requestfailed',r=>requestErrors.push({url:r.url(),error:r.failure()?.errorText}));page.on('response',r=>{if(r.status()>=400)requestErrors.push({url:r.url(),status:r.status()});});
 await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4c_probe.html`,{waitUntil:'load',timeout:120000});await page.waitForFunction(()=>window.xb4cReady,null,{timeout:120000});
 result=await page.evaluate(({catalog,mode})=>mode==='smoke'?window.xb4cSmoke(catalog):window.xb4cProbe(catalog),{catalog,mode});
 for(const row of result.profiles??[]) {
 if(row.targets){for(const format of ['RGBA16F','RGBA8']){const grid=createLightGrid({profile:row.profile,caps:{cpuOnly:true,forceRGBA8:format==='RGBA8'}});for(const t of row.targets.filter(t=>t.format===format)){grid.setSources({lamps:t.source.type.startsWith('S_')?[]:[t.source],spill:t.source.type.startsWith('S_')?[t.source]:[]});grid.invalidate();grid.update({playerPos:{x:0,y:0,z:0},night:1,realDt:1});t.node=grid.sample(...t.point)[1];t.nodeGpuErrorPct=(t.gpu-t.node)/Math.max(t.node,1e-6)*100;t.pass&&=Math.abs(t.nodeGpuErrorPct)<=5;}grid.dispose();}row.pass&&=row.targets.every(t=>t.pass);result.pass&&=row.pass;}
 if(row.image){await fs.writeFile(path.join(out,row.profile+'_contact.png'),Buffer.from(row.image.split(',')[1],'base64'));delete row.image;row.contact=row.profile+'_contact.png';}
 }
 result.pageErrors=pageErrors;result.requestErrors=requestErrors;result.pass&&=pageErrors.length===0&&requestErrors.length===0;
 await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({pass:result.pass,error:result.error,profiles:result.profiles?.map(r=>({profile:r.profile,pass:r.pass,warm:r.warmCount,format:r.info?.format??r.format,targetFailures:r.targets?.filter(t=>!t.pass).map(t=>({type:t.type,point:t.name,format:t.format,errorPct:t.errorPct,mirrorPct:t.mirrorPct})),refresh:r.refresh?Object.fromEntries(Object.entries(r.refresh).map(([k,v])=>[k,{...v,timeline:undefined}])):undefined})),pageErrors:pageErrors.length,requestErrors:requestErrors.length,shaderErrors:result.shaderErrors,glErrors:result.glErrors}));process.exitCode=result.pass?0:1;
}finally{await fs.writeFile(path.join(out,mode+'_console.json'),JSON.stringify(logs,null,2)+'\n');await browser?.close();await new Promise(resolve=>server.close(resolve));}
