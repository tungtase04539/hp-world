#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { acquireGpu } from '../../qa/gpulock.mjs';
import { PW_URL } from '../../qa/pw.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { verify, sha256, jsonBytes } from './bundle.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const SAMPLES=[['Idle',0],['Walk',.25],['Walk',.75],['Run',.25],['Run',.75],['Wave',.5],['Phone',.5],['SitDown',.5],['Sit',.5],['Stand',.5]];
export async function preview({out,tar=path.join(out,'nqoc_assets.tar'),waitMs=20*60*1000,tags}){
  const bundle=verify(await fs.readFile(tar)),assets=new Map(bundle.files.map(f=>[f.path,f.bytes])),dir=path.join(out,'preview'),shotsDir=path.join(dir,'shots'),served=[],ancillaryServed=[],errors=[],shots=[],crops=[];await fs.mkdir(shotsDir,{recursive:true});
  const main=await fs.readFile(path.join(root,'js/main.js'),'utf8'),fov=Number(main.match(/const camera = new THREE\.PerspectiveCamera\((\d+)/)?.[1]);if(!fov)throw Error('NQOC game FOV not found');
  const index={schema:'hp.nqoc-preview/1',tarSha256:sha256(await fs.readFile(tar)),fov,dayHours:10,viewport:[1280,720],angleBackend:'metal',browserCount:1,served,ancillaryServed,shots,crops,errors};
  const server=http.createServer(async(req,res)=>{try{
    const url=new URL(req.url,'http://127.0.0.1'),name=decodeURIComponent(url.pathname.slice(1));
    if(assets.has(name)){const bytes=assets.get(name);served.push({path:name,sha256:sha256(bytes),bytes:bytes.length});res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store'}).end(bytes);return;}
    if(name==='favicon.ico'){res.writeHead(204).end();return;}
    const ancillary=name.match(/(?:^|\/)(assets(?:_lite)?)\/lechan\.glb$/);if(ancillary){const asset=ancillary[1]+'/lechan.glb',bytes=execFileSync('git',['show',bundle.manifest.inputs.sourcePin+':'+asset],{cwd:root,timeout:30000,maxBuffer:64*1048576});ancillaryServed.push({path:asset,sha256:sha256(bytes),bytes:bytes.length,rendered:false});res.writeHead(200,{'content-type':'model/gltf-binary'}).end(bytes);return;}
    if(!['lib','js','content','assets'].includes(name.split('/')[0])&&name!=='tools/char/nqo/preview.html'){res.writeHead(404).end();return;}
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('NQOC static path');const bytes=await fs.readFile(file),ext=path.extname(file),mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.html':'text/html','.wasm':'application/wasm','.png':'image/png','.woff2':'font/woff2'}[ext]??'application/octet-stream';res.writeHead(200,{'content-type':mime,'cache-control':'no-store'}).end(bytes);
  }catch(error){errors.push('server '+error.message);res.writeHead(500).end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin=`http://127.0.0.1:${server.address().port}`;let context,release=()=>{};
  const sharp=getSharp();
  try{
    release=await acquireGpu('NQOC A6 previews',waitMs);const{chromium}=await import(PW_URL);context=await chromium.launchPersistentContext(path.join(dir,'browser-profile'),{headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    const page=context.pages()[0]??await context.newPage();page.on('pageerror',e=>errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push('console '+m.text());});page.on('requestfailed',r=>errors.push('requestfailed '+r.url()+' '+r.failure()?.errorText));page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url());});
    for(const tier of [1,3]){
      await page.goto(origin+`/tools/char/nqo/preview.html?qa=1&qaTier=${tier}&quality=${tier===1?'lite':'full'}&time=10&timefreeze=1`,{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.nqoc?.ready,null,{timeout:120000});const probe=await page.evaluate(()=>({tier:window.nqoc.tier,renderer:window.nqoc.renderer}));
      if(probe.tier!==tier||!/Metal/i.test(probe.renderer)||/SwiftShader|llvmpipe|software/i.test(probe.renderer))throw Error('NQOC real Metal tier gate '+JSON.stringify(probe));index.renderer=probe.renderer;
      for(const entry of bundle.manifest.files.filter(f=>f.path.startsWith(tier===1?'assets_lite/':'assets/'))){
        const tag=entry.path.includes('nq_hs_')?(entry.path.includes('female')?'P2':'P1'):entry.path.includes('nq_cn_')?(entry.path.includes('female')?'P4':'P3'):(entry.path.includes('female')?'P6':'P5'),tiles=[];
        if(tags&&!tags.includes(tag))continue;
        for(let row=0;row<SAMPLES.length;row++)for(const[col,angle]of[0,45].entries()){
          const[clip,fraction]=SAMPLES[row],args={url:'/'+entry.path,clip,fraction,angle,fov},meta=await page.evaluate(a=>window.nqoc.shot(a),args);if(meta.sha256!==entry.sha256)throw Error('NQOC served SHA mismatch');const png=Buffer.from(await page.evaluate(()=>window.nqoc.png()),'base64'),name=`${tag}_T${tier}_${clip}_${Math.round(fraction*100)}_${angle}.png`;await fs.writeFile(path.join(shotsDir,name),png);shots.push({file:'shots/'+name,...meta});tiles.push({input:await sharp(png).resize(640,360).png().toBuffer(),left:col*640,top:row*360});
        }
        const contact=`${tag}_T${tier}.png`;await sharp({create:{width:1280,height:SAMPLES.length*360,channels:3,background:'#d9e0e5'}}).composite(tiles).png().toFile(path.join(dir,contact));
        const detailCrops=['P1','P2'].includes(tag)?[['sleeve',2],...(tag==='P2'?[['name',2],['name',1]]:[])]:['P3','P4'].includes(tag)?[['face',1]]:tag==='P6'?[['hem',1]]:[];
        for(const[crop,distanceM]of detailCrops){const meta=await page.evaluate(a=>window.nqoc.shot(a),{url:'/'+entry.path,clip:crop==='hem'?'Run':'Idle',fraction:crop==='hem'?.25:0,angle:['face','hem'].includes(crop)?45:0,fov,crop,distanceM}),png=Buffer.from(await page.evaluate(()=>window.nqoc.png()),'base64'),name=`${tag}_T${tier}_${crop}_${distanceM}m.png`;if(meta.sha256!==entry.sha256)throw Error('NQOCFU crop served SHA mismatch');await fs.writeFile(path.join(dir,name),png);const zoom=`${tag}_T${tier}_${crop}_${distanceM}m_crop.png`;await sharp(png).extract({left:540,top:260,width:200,height:200}).resize(600,600,{kernel:'nearest'}).png().toFile(path.join(dir,zoom));crops.push({file:name,zoom,sourceRect:[540,260,200,200],...meta});}
        console.log('NQOC_PREVIEW '+tag+' T'+tier+' frames=20 '+contact);
      }
    }
    if(errors.length)throw Error('NQOC preview errors '+errors.join('; '));
  }catch(error){errors.push('runner '+(error.stack??String(error)));throw error;}finally{await context?.close();release();await new Promise(resolve=>server.close(resolve));await fs.writeFile(path.join(dir,'index.json'),jsonBytes(index));}
  return index;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const out=process.argv[process.argv.indexOf('--out')+1];if(!out)throw Error('--out required');try{await preview({out:path.resolve(out)});}catch(error){console.error(error.stack);process.exitCode=1;}}
