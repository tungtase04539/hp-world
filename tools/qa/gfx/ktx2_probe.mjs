// One Chromium, a loopback server and the game's node transcoder. Functional evidence only.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { BUDGET } from '../../../js/gfx/budget.js';
import { decodeKtx2, parseHeader } from '../../gfx/ktx2_verify.mjs';
import { encodeKtx2 } from '../../gfx/ktx2_pack.mjs';
import { readRules } from '../../gfx/texproc.mjs';
import { comparePixels, analyseAlpha, alphaTolerance } from './ktx2_probe_review.mjs';
const args=process.argv.slice(2),get=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f;
const root=path.resolve(get('--root',fileURLToPath(new URL('../../../',import.meta.url)))),out=path.resolve(get('--out','/work/evidence/x0e/out')),evidence=path.resolve(get('--evidence',path.dirname(out))),manifest=JSON.parse(await fs.readFile(path.join(out,'textures_manifest.json'),'utf8')),rules=await readRules(),consoleLines=[],pageErrors=[],requests=[],comparisons=[];
const publicManifest=structuredClone(manifest);for(const file of publicManifest.files)file.path='/__x0e/'+file.path;for(const row of publicManifest.rows)for(const map of Object.values(row.maps))for(const variant of ['full','lite'])map[variant]='/__x0e/'+map[variant];
// Two different, generated layers of one class also detect accidental layer reuse.
// These QA fixtures are evidence only and never enter the publishable manifest.
const arrayRows=[];
for(let layer=0;layer<2;layer++){
  const w=64,h=64,data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([80+layer*70+Math.round(12*Math.sin(x*Math.PI/8)),110+Math.round(10*Math.cos(y*Math.PI/8)),130-layer*40,255],(y*w+x)*4);
  const file=`probe-fixtures/layer_${layer}.albedo.ktx2`,bytes=await encodeKtx2([{data,w,h,hasAlpha:false}],'albedo',rules,{tiling:true});
  await fs.mkdir(path.dirname(path.join(out,file)),{recursive:true});await fs.writeFile(path.join(out,file),bytes);
  arrayRows.push({uid:`probe/layer_${layer}`,kind:'mat',class:'wall.plaster',tiling:true,hero:false,alphaMeaning:'none',maps:{albedo:{full:file,lite:file,w,h,levels:7,layers:1}}});
}
const publicArrayRows=structuredClone(arrayRows);for(const row of publicArrayRows)for(const map of Object.values(row.maps))for(const variant of ['full','lite'])map[variant]='/__x0e/'+map[variant];
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.ktx2':'application/octet-stream','.png':'image/png'};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/__probe/config'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({manifest:publicManifest,arrayRows:publicArrayRows,budget:BUDGET,rules}));return;}
    if(url.pathname==='/__probe/compare'&&req.method==='POST') {
      const uid=url.searchParams.get('uid'),map=url.searchParams.get('map'),variant=url.searchParams.get('variant'),level=Number(url.searchParams.get('level')),profile=url.searchParams.get('profile'),target=url.searchParams.get('target'),row=[...manifest.rows,...arrayRows].find(r=>r.uid===uid),entry=row?.maps?.[map];
      if(!entry||!['full','lite'].includes(variant)||!Number.isInteger(level)||level<0)throw Error('Invalid reference request');
      const parts=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>32*1024*1024)throw Error('Readback too large');parts.push(chunk);}const actual=Buffer.concat(parts),bytes=new Uint8Array(await fs.readFile(path.join(out,entry[variant]))),[ref]=await decodeKtx2(bytes,[level]);
      if(!ref||actual.length!==ref.data.length)throw Error('Readback size mismatch');
      const result=comparePixels(actual,ref.data,ref.w,ref.h);result.scoredPsnr=result.rgbaPsnr;result.pass=result.scoredPsnr>=45&&(!['cutout','coverage'].includes(row.alphaMeaning)||result.coverageMismatch<=.01);
      const stem=`readbacks/${String(comparisons.length).padStart(3,'0')}_${uid.replace(/[^a-z0-9_-]/gi,'_')}_${map}_${variant}_L${level}`,readback={};
      const save=async(key,data)=>{const relative=stem+'.'+key+'.gz';await fs.mkdir(path.dirname(path.join(evidence,relative)),{recursive:true});await fs.writeFile(path.join(evidence,relative),gzipSync(data));readback[key]={path:relative,sha256:hash(data)};};
      await save('gpu',actual);await save('rgba32',ref.data);
      // This is diagnostic evidence, not a replacement for the RGBA32/45 dB gate.
      const descriptor={uid,map,variant,level,profile,target,alphaMeaning:row.alphaMeaning,sourceKtx2Sha256:hash(bytes)};
      // The independent alpha decoder supports ETC1S -> BC7 mode 5 only.
      // Research UASTC inputs still get the identical RGBA32/45 dB comparison.
      if(target==='BC7'&&map==='albedo'&&parseHeader(bytes).colorModel===163){
        const [bc7]=await decodeKtx2(bytes,[level],0,7);await save('bc7',bc7.data);
        result.alphaDiagnostic=analyseAlpha(actual,ref.data,ref.w,ref.h,bc7.data);
        result.alphaTolerance=alphaTolerance(descriptor,result,result.alphaDiagnostic);
      }
      comparisons.push({...descriptor,readback,...result});
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result,(_k,v)=>v===Infinity?'Infinity':v));return;
    }
    if(req.method!=='GET'){res.writeHead(405);res.end();return;}
    if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    const external=url.pathname.startsWith('/__x0e/'),base=external?out:root,relative=decodeURIComponent(external?url.pathname.slice('/__x0e/'.length):url.pathname.slice(1)),file=path.resolve(base,relative||'index.html');
    if(!file.startsWith(base+path.sep))throw Error('Unsafe static path');const data=await fs.readFile(file);res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');res.setHeader('Content-Length',data.length);res.setHeader('Cache-Control','no-store');res.end(data);
  }catch(e){res.writeHead(e.code==='ENOENT'?404:500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:e.message}));}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser,result;
try {
  const pw=process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs';
  const {chromium}=await import(pw.startsWith('file:')?pw:pathToFileURL(path.resolve(pw)).href);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  page.on('console',m=>consoleLines.push(m.type()+': '+m.text()));page.on('pageerror',e=>pageErrors.push(e.message));page.on('requestfailed',r=>requests.push({url:r.url(),failure:r.failure()}));page.on('response',r=>{if(r.status()>=400)requests.push({url:r.url(),status:r.status()});});
  await page.addInitScript(()=>{
    window.__ktxProbe={wasmMain:0,workers:0,transcodes:0};
    // FileLoader fetches Request objects, then wraps the response reader in a
    // second stream. Drain the network body first so its lifetime is independent
    // of that wrapper/GC and profile disposal. Keep real failures/aborts visible.
    const fetch=window.fetch.bind(window),transport={started:0,completed:0,failed:0};
    window.__ktxProbe.fileLoaderTransport=transport;
    window.fetch=async function(input,...args){
      if(!(input instanceof Request))return fetch(input,...args);
      transport.started++;
      try{
        const response=await fetch(input,...args),body=await response.arrayBuffer();
        transport.completed++;
        return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
      }catch(error){transport.failed++;throw error;}
    };
    for(const key of ['instantiate','instantiateStreaming','compile','compileStreaming'])if(WebAssembly[key]){const fn=WebAssembly[key];WebAssembly[key]=function(...args){window.__ktxProbe.wasmMain++;return fn.apply(WebAssembly,args);};}
    const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(...args){super(...args);window.__ktxProbe.workers++;this.addEventListener('message',e=>{if(e.data?.type==='transcode')window.__ktxProbe.transcodes++;});}};
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/ktx2_probe.html`);await page.waitForFunction(()=>window.__ktxResult?.done,{},{timeout:Number(get('--timeout-ms','1200000'))});
  await page.waitForLoadState('networkidle',{timeout:30000});result=await page.evaluate(()=>window.__ktxResult);
  const transport=result.workerEvidence?.fileLoaderTransport;
  if(!transport?.started||transport.failed||transport.started!==transport.completed)throw Error('FileLoader requests did not complete');
  // Infinity is represented explicitly in persisted JSON.
  result={...result,pageErrors,requests,nodeComparisons:comparisons,pass:!!result.pass&&!pageErrors.length&&!requests.length};
  await fs.mkdir(evidence,{recursive:true});await page.screenshot({path:path.join(evidence,'probe.png')});
}catch(e){result={pass:false,error:e.stack??e.message,pageErrors,requests,nodeComparisons:comparisons};}
finally {
  if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));await fs.mkdir(evidence,{recursive:true});await fs.writeFile(path.join(evidence,'probe.json'),JSON.stringify(result,(_k,v)=>v===Infinity?'Infinity':v,2));await fs.writeFile(path.join(evidence,'probe_console.txt'),consoleLines.join('\n')+'\n');
}
console.log(JSON.stringify({pass:result.pass,cases:result.cases?.length,arrays:result.arrays?.length,failedCases:result.cases?.filter(c=>!c.pass).length,pageErrors:pageErrors.length,requests:requests.length,error:result.error,minimumPsnr:Math.min(...comparisons.map(c=>c.scoredPsnr))}));if(!result.pass)process.exitCode=1;
