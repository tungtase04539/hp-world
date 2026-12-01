#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { acquireGpu } from '../../qa/gpulock.mjs';
import { PW_URL } from '../../qa/pw.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { readGlb } from '../../lib/glb_io.mjs';
import { texelAnatomy } from '../nqo/anatomy.mjs';
import { PATHS, sha256, jsonBytes, verifyQualityBundle } from './bundle.mjs';
import { loadFrozen } from './build.mjs';
import { tierMask, cleanOwnerLogo } from './texture.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const mime=name=>({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary'}[path.extname(name)]??'application/octet-stream');
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));

export function detailShots(id) {
  return [['face','Idle',0],['hands','Idle',0],['hands','Walk',.25],['hands','Walk',.75],['hands','Run',.25],['hands','Run',.75],...(/^P[1278]$/.test(id)?[['sleeve','Idle',0],['name','Idle',0]]:[])];
}
export function detailRect(crop) {
  // The tag sits above the camera target. The old centred 200px square cut
  // through THPT; retain the full three-line tag at the original 1m/FOV/DPR.
  return crop==='name'?[500,180,280,240]:[540,260,200,200];
}

export async function prepareMasks(baseOut,config,out) {
  const receipt=await json(path.join(baseOut,'receipt.json')),sharp=getSharp(),rows=[];await fs.mkdir(out,{recursive:true});
  for(const e of receipt.entries)for(const size of [1024,2048]){
    const frozen=await loadFrozen(path.join(baseOut,'frozen',e.tag)),sourceRoot=/^P[78]$/.test(e.id)?config.winter:config.source6,source=readGlb(await fs.readFile(path.join(sourceRoot,e.tag,'rig.glb'))),a=texelAnatomy(source,size,size),region=tierMask(frozen,size,size),hair=tierMask(frozen,size,size,'hair'),skin=tierMask(frozen,size,size,'skin'),authored=tierMask(frozen,size,size,'authored'),rgba=Buffer.alloc(size*size*4);
    for(let i=0;i<region.length;i++){
      let roi=0;if(region[i]){const y=(a.y[i]-a.floor)/a.heightM;if(y>.53&&y<.90&&a.arm[i]<.25)roi|=1;if(a.arm[i]>.25&&a.skin[i]<.25)roi|=2;if(y>.53&&y<.90&&a.z[i]<0)roi|=4;if(y<.58)roi|=8;}
      rgba.set([region[i]*20,roi*16,hair[i]?255:skin[i]?64:authored[i]?128:0,255],i*4);
    }
    const name=e.id+'_'+(size===1024?'lite':'full')+'.png';await sharp(rgba,{raw:{width:size,height:size,channels:4}}).png().toFile(path.join(out,name));rows.push({id:e.id,tier:size===1024?1:3,size,file:name,sha256:sha256(await fs.readFile(path.join(out,name))),source: frozen.sha256,encoding:{r:'region label *20',g:'ROI bits torso=1,sleeves=2,back=4,legs=8; *16',b:'hair=255,skin=64,authored region edge=128',a:255}});
  }
  await fs.writeFile(path.join(out,'index.json'),jsonBytes(rows));return rows;
}

export async function preview({before,after,out,waitMs=20*60*1000}) {
  const E=path.dirname(path.resolve(before)),c=await json(path.join(E,'inputs.json')),receipt=await json(path.join(E,'receipt.json')),baseline=await json(path.join(E,'baseline.json')),detectors=await json(path.join(E,'frozen','detectors.json')),tar=await fs.readFile(path.join(after,'candidate.tar')),verified=verifyQualityBundle(tar,{base:c.BASE,sourcePin:c.P,expectedParent:c.OLD}),manifest=verified.manifest;
  if(sha256(await fs.readFile(path.join(E,'frozen','detectors.json')))!==baseline.detectorSha256)throw Error('NQOCQ2 frozen camera/detectors tampered');
  await fs.mkdir(out,{recursive:true});const masks=await prepareMasks(E,c,path.join(out,'source-masks')),maskMap=new Map(masks.map(m=>['mask/'+m.file,path.join(out,'source-masks',m.file)])),assets=new Map(),sharp=getSharp();
  for(const phase of ['before','after'])for(const name of PATHS){const file=path.join(phase==='before'?before:after,name),bytes=await fs.readFile(file),expected=phase==='before'?baseline.exports.find(r=>r.path===name):manifest.files.find(r=>r.path===name);if(sha256(bytes)!==expected.sha256)throw Error('NQOCQ2 preview GLB SHA');assets.set(phase+'/'+name,{bytes,sha256:expected.sha256});}
  const masterFiles=new Map();for(const size of [256,512]){const logo=await cleanOwnerLogo(await fs.readFile(c.logo),size);masterFiles.set('master/'+size+'.png',logo.png);}
  const source=await fs.readFile(path.join(root,'js/n1_character.js'),'utf8'),{runtimePolicy}=await import('../nqo/runtime_motion.mjs');
  const policy={sole:source.match(/^function soleSamples\(geometry\) \{[\s\S]*?^\}/m)?.[0],align:source.match(/^  function alignSoles\(\) \{[\s\S]*?^  \}/m)?.[0],change:source.match(/^  function change\(next, once = false\) \{[\s\S]*?^  \}/m)?.[0],...runtimePolicy};if(!policy.sole||!policy.align||!policy.change)throw Error('NQOCQ2 production runtime functions unavailable');
  const index={schema:'hp.nqocq2-preview/1',base:c.BASE,sourcePin:c.P,expectedParent:c.OLD,tarSha256:sha256(tar),manifestSha256:sha256(jsonBytes(manifest)),frozenDetectorSha256:baseline.detectorSha256,renderer:null,browserCount:1,angleBackend:'Metal',viewport:[1280,720],dpr:1,fov:60,dayHours:10,shots:[],details:[],sheets:[],diffs:[],served:[],ancillary:[],errors:[],masks};
  index.art=[];for(const file of(await fs.readdir(path.join(after,'art'))).sort()){const bytes=await fs.readFile(path.join(after,'art',file));index.art.push({file,sha256:sha256(bytes),bytes:bytes.length});}
  const server=http.createServer(async(req,res)=>{try{
    const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname.slice(1));let bytes;
    if(name==='favicon.ico'){res.writeHead(204).end();return;}
    if(assets.has(name)){const record=assets.get(name);index.served.push({path:name,sha256:record.sha256,bytes:record.bytes.length});res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store'}).end(record.bytes);return;}
    if(name==='policy.json')bytes=jsonBytes(policy);
    else if(masterFiles.has(name))bytes=masterFiles.get(name);
    else if(maskMap.has(name))bytes=await fs.readFile(maskMap.get(name));
    else if(/(?:^|\/)assets(?:_lite)?\/lechan\.glb$/.test(name)){const asset=name.match(/(assets(?:_lite)?\/lechan\.glb)$/)[1];bytes=execFileSync('git',['show',c.P+':'+asset],{cwd:root,timeout:30000,maxBuffer:64*1048576});index.ancillary.push({path:asset,sha256:sha256(bytes),bytes:bytes.length,sourcePin:c.P,rendered:false,relativeAlias:true});}
    else if(name.startsWith('art/')){const f=path.resolve(after,name);if(!f.startsWith(path.resolve(after)+path.sep))throw Error('NQOCQ2 art path');bytes=await fs.readFile(f);}
    else {if(!/^(?:lib|js|content|assets)\//.test(name)&&name!=='tools/char/nqocq2/preview.html')throw Error('NQOCQ2 static route denied');const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('NQOCQ2 static traversal');try{bytes=await fs.readFile(file);}catch(error){if(!/^assets(?:_lite)?\//.test(name))throw error;bytes=execFileSync('git',['show',c.P+':'+name],{cwd:root,timeout:30000,maxBuffer:64*1048576});index.ancillary.push({path:name,sha256:sha256(bytes),bytes:bytes.length,sourcePin:c.P,rendered:false});}}
    res.writeHead(200,{'content-type':mime(name),'cache-control':'no-store'}).end(bytes);
  }catch(error){index.errors.push('server '+error.message);res.writeHead(500).end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;let context,release=()=>{};
  try{
    release=await acquireGpu('NQOCQ2 all before/after quality evidence',waitMs);const{chromium}=await import(PW_URL);context=await chromium.launchPersistentContext(path.join(out,'browser-profile'),{headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===origin||['data:','blob:','about:'].includes(u.protocol)){await route.continue();return;}const match=u.pathname.match(/(?:^|\/)(assets(?:_lite)?\/[^?]+)$/);if(match&&!match[1].includes('..')){try{const bytes=execFileSync('git',['show',c.P+':'+match[1]],{cwd:root,timeout:30000,maxBuffer:64*1048576});index.ancillary.push({path:match[1],sha256:sha256(bytes),sourcePin:c.P,rendered:false,intercepted:true});await route.fulfill({status:200,contentType:mime(match[1]),body:bytes});return;}catch{}}index.errors.push('nonlocal request denied '+u.origin+u.pathname);await route.abort();});
    const page=context.pages()[0]??await context.newPage();page.on('pageerror',e=>index.errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')index.errors.push('console '+m.text());});page.on('requestfailed',r=>index.errors.push('requestfailed '+r.url()+' '+r.failure()?.errorText));page.on('response',r=>{if(r.status()>=400)index.errors.push('HTTP '+r.status()+' '+r.url());});
    async function capture(args,file,kind){
      const r=await page.evaluate(a=>window.nqocq2.shot(a),args),bytes=Buffer.from(r.png,'base64'),expected=assets.get(args.url.slice(1));if(r.meta.sha256!==expected.sha256)throw Error('NQOCQ2 served hash mismatch');await fs.mkdir(path.dirname(path.join(out,file)),{recursive:true});await fs.writeFile(path.join(out,file),bytes);const row={file,pngSha256:sha256(bytes),...r.meta,...kind},bucket=index[kind.type==='pose'?'shots':'details'];bucket.push(row);
      if(kind.phase==='after'&&['pose','detail'].includes(kind.type)){
        const before=bucket.find(b=>b.phase==='before'&&b.id===kind.id&&b.tier===row.tier&&b.type===kind.type&&b.clip===row.clip&&b.fraction===row.fraction&&b.crop===row.crop&&b.camera.angle===row.camera.angle),afterRaw=await sharp(bytes).ensureAlpha().raw().toBuffer();if(!before)throw Error('NQOCQ2 paired diff source missing');const beforeRaw=await sharp(await fs.readFile(path.join(out,before.file))).ensureAlpha().raw().toBuffer(),diff=Buffer.alloc(afterRaw.length);for(let i=0;i<diff.length;i++)diff[i]=i%4===3?255:Math.min(255,4*Math.abs(afterRaw[i]-beforeRaw[i]));const diffFile=file.replace(/\.png$/,'_diff.png');await sharp(diff,{raw:{width:1280,height:720,channels:4}}).png().toFile(path.join(out,diffFile));index.diffs.push({file:diffFile,pngSha256:sha256(await fs.readFile(path.join(out,diffFile))),id:kind.id,tier:row.tier,clip:row.clip,fraction:row.fraction,angle:row.camera.angle,crop:row.crop,before:{file:before.file,pngSha256:before.pngSha256},after:{file:row.file,pngSha256:row.pngSha256},method:'native 1280x720 absolute RGB difference, display gain 4; alpha=255; no measurement from the amplified image'});
      }
      return{bytes,row};
    }
    for(const tier of [1,3]){
      await page.goto(origin+'/tools/char/nqocq2/preview.html?qa=1&qaTier='+tier+'&quality='+(tier===1?'lite':'full')+'&time=10&timefreeze=1',{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.nqocq2?.ready,null,{timeout:120000});const probe=await page.evaluate(()=>({tier:window.nqocq2.tier,renderer:window.nqocq2.renderer}));if(probe.tier!==tier||!/Metal/.test(probe.renderer)||/SwiftShader|llvmpipe|software/i.test(probe.renderer))throw Error('NQOCQ2 real GPU/tier gate');index.renderer=probe.renderer;
      for(const entry of receipt.entries){
        const name=(tier===1?'assets_lite/':'assets/')+'n2/'+entry.key+'_'+entry.gender+'.glb',tiles=[];
        for(const[phaseNo,phase]of ['before','after'].entries()){
          const common={url:'/'+phase+'/'+name,maskUrl:'/mask/'+entry.id+'_'+(tier===1?'lite':'full')+'.png',logoMasterUrl:'/master/'+(tier===1?256:512)+'.png',...(phase==='after'&&/^P[1278]$/.test(entry.id)?{noLogoUrl:'/art/'+entry.id+'_'+(tier===1?'lite':'full')+'_no_logo.png',logoSupportUrl:'/art/'+entry.id+'_'+(tier===1?'lite':'full')+'_logo_support.png'}:{})};
          for(const[sample,[clip,fraction]]of detectors.clips.entries())for(const[col,angle]of detectors.angles.entries()){
            const file=`native/${entry.id}_T${tier}_${phase}_${clip}_${Math.round(fraction*100)}_${angle}.png`,r=await capture({...common,clip,fraction,angle,distanceM:2},file,{type:'pose',id:entry.id,phase});tiles.push({input:await sharp(r.bytes).resize(320,180).png().toBuffer(),left:(phaseNo*4+col)*320,top:sample*180});
          }
          for(const[crop,angle]of [['torso',0],['sleeves',-90],['back',180],['legs',0]]){
            const baseName=`quality/${entry.id}_T${tier}_${phase}_${crop}`,args={...common,crop,angle,distanceM:2};
            for(const mode of ['shaded','albedo','mask'])await capture({...args,mode},baseName+'_'+mode+'.png',{type:'cloth',id:entry.id,phase,roi:crop});
          }
          for(const[plateName,plate]of [['light','#E8EEF5'],['dark','#20242A']])for(const mode of ['shaded','hair-hidden','mask'])await capture({...common,crop:'hair',distanceM:2,plate,mode},`quality/${entry.id}_T${tier}_${phase}_hair_${plateName}_${mode}.png`,{type:'hair',id:entry.id,phase,plateName});
          // Empty chest crops also prove the absence of forbidden tags.
          const details=detailShots(entry.id);
          for(const[crop,clip,fraction]of details){
            const baseName=`detail/${entry.id}_T${tier}_${phase}_${crop}_${clip}_${Math.round(fraction*100)}`,r=await capture({...common,crop,clip,fraction,distanceM:1,angle:crop==='face'?45:0},baseName+'.png',{type:'detail',id:entry.id,phase});const sourceRect=detailRect(crop),[left,top,width,height]=sourceRect,zoom=baseName+'_nearest.png';await sharp(r.bytes).extract({left,top,width,height}).resize(width*3,height*3,{kernel:'nearest'}).png().toFile(path.join(out,zoom));r.row.zoom=zoom;r.row.sourceRect=sourceRect;r.row.zoomScale=3;r.row.zoomSha256=sha256(await fs.readFile(path.join(out,zoom)));
            if(phase==='after'&&crop==='sleeve')for(const mode of ['disabled','support'])await capture({...common,crop,clip,fraction,distanceM:1,mode},baseName+'_'+mode+'.png',{type:'badge',id:entry.id,phase});
          }
        }
        const sheet=`${entry.id}_T${tier}_paired.png`;await sharp({create:{width:2560,height:detectors.clips.length*180,channels:3,background:'#777777'}}).composite(tiles).png().toFile(path.join(out,sheet));index.sheets.push({id:entry.id,tier,file:sheet,sha256:sha256(await fs.readFile(path.join(out,sheet))),layout:'rows=Idle/Walk25/Walk75/Run25/Run75/Wave/Phone/SitDown/Sit/Stand; columns=before front/45/right/back, after front/45/right/back'});console.log('NQOCQ2_PREVIEW '+entry.id+' T'+tier+' poses=80 paired='+sheet);
      }
    }
    if(index.errors.length)throw Error('NQOCQ2 preview errors '+index.errors.join('; '));
  }catch(error){index.errors.push('runner '+(error.stack??String(error)));throw error;}finally{await context?.close();release();await new Promise(resolve=>server.close(resolve));index.cleanup={browserCreated:!!context,browserCloseCompleted:true,leaseReleased:true,serverClosed:true};await fs.writeFile(path.join(out,'index.json'),jsonBytes(index));}
  return index;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p={};for(let i=2;i<process.argv.length;i+=2)p[process.argv[i].slice(2)]=process.argv[i+1];try{await preview(p);}catch(error){console.error(error.stack??String(error));process.exitCode=1;}}
