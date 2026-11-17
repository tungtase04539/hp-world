#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {acquireGpu} from '../../qa/gpulock.mjs';
import {PW_URL} from '../../qa/pw.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {readGlb} from '../../lib/glb_io.mjs';
import {texelAnatomy} from '../nqo/anatomy.mjs';
import {loadFrozen} from '../nqocq2/build.mjs';
import {tierMask} from '../nqocq2/texture.mjs';
import {runtimePolicy} from '../nqo/runtime_motion.mjs';
import {assertRuntimePolicy} from '../nqo/audit.mjs';
import {ROOT,R1,PATHS,sha256,jsonBytes,json,save,git,need,parse} from './common.mjs';

const mime=name=>({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary'}[path.extname(name)]??'application/octet-stream');
export const POSES=Object.freeze([['Idle',0],['Walk',.25],['Walk',.75],['Run',.25],['Run',.75],['Wave',.5],['Phone',.5],['SitDown',.5],['Sit',.5],['Stand',.5]]);
const segmentDistance=(x,y,z,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/(dx*dx+dy*dy+dz*dz)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy,z-a[2]-t*dz);};

export async function prepareMasks(out,inputs){
  const protectedRegions=await json(path.join(out,'protected_regions.json')),rows=[],sharp=getSharp();
  for(const row of inputs.files){
    const size=row.tier==='lite'?1024:2048,glb=readGlb(await fs.readFile(path.join(out,'preimages',row.path)));
    const frozen=await loadFrozen(path.join(inputs.previous,'frozen',row.tag)),a=texelAnatomy(glb,size,size);
    const region=tierMask(frozen,size,size),hair=tierMask(frozen,size,size,'hair'),skin=tierMask(frozen,size,size,'skin'),authored=tierMask(frozen,size,size,'authored');
    const pr=protectedRegions.rows.find(r=>r.path===row.path),protectedMask=await fs.readFile(path.join(out,pr.file));need(sha256(protectedMask)===pr.maskSha256,'protected mask changed');
    const rgba=Buffer.alloc(size*size*4);
    const armSegments=['Left','Right'].flatMap(side=>[[a.bones[side+'Arm'],a.bones[side+'ForeArm']],[a.bones[side+'ForeArm'],a.bones[side+'Hand']]]);
    for(let i=0;i<region.length;i++){
      const y=(a.y[i]-a.floor)/a.heightM;
      let roi=0;if(region[i]){const sleeve=!skin[i]&&armSegments.some(([p,q])=>segmentDistance(a.x[i],a.y[i],a.z[i],p,q)<.13);if(y>.53&&y<.90&&a.arm[i]<.25)roi|=1;if(sleeve)roi|=2;if(y>.53&&y<.90&&a.z[i]<0)roi|=4;if(y<.58)roi|=8;}
      rgba.set([region[i]*20,roi*16,(hair[i]&&y>.80)?255:skin[i]?64:(authored[i]||protectedMask[i])?128:0,255],i*4);
    }
    const file='source-masks/'+row.id+'_'+row.tier+'.png',png=await sharp(rgba,{raw:{width:size,height:size,channels:4}}).png().toBuffer();
    await fs.mkdir(path.dirname(path.join(out,file)),{recursive:true});await fs.writeFile(path.join(out,file),png);
    rows.push({id:row.id,tier:row.tier,file,size,sha256:sha256(png),frozenSource:frozen.sha256,protectedMaskSha256:pr.maskSha256,selection:'BASE frozen region/skin/hair labels; hair above .80 bind height; sleeves within 0.13m of original shoulder-elbow-wrist segments, independent of candidate weights'});
  }await save(path.join(out,'source-masks/index.json'),rows);return rows;
}

export async function capture(out,{phase='baseline',assetRoot=phase==='baseline'?'preimages':'run1',waitMs=20*60*1000}={}){
  const inputs=await json(path.join(out,'inputs.json'));assertRuntimePolicy(inputs.runtimePolicy);
  need(['baseline','final'].includes(phase),'capture phase');
  const destination=path.join(out,phase==='baseline'?'baseline-preview':'preview');
  need(!await fs.stat(path.join(destination,'index.json')).catch(()=>null),'capture already exists; use fresh directory');
  await fs.mkdir(destination,{recursive:true});
  const masks=phase==='baseline'?await prepareMasks(out,inputs):await json(path.join(out,'source-masks/index.json'));
  const maskMap=new Map(masks.map(r=>['mask/'+r.id+'_'+r.tier+'.png',r]));
  const assets=new Map();for(const row of inputs.files){const bytes=await fs.readFile(path.join(out,assetRoot,row.path));if(phase==='baseline')need(sha256(bytes)===row.sha256,'capture preimage');assets.set('model/'+row.path,{bytes,sha256:sha256(bytes)});}
  const source=await fs.readFile(path.join(ROOT,'js/n1_character.js'),'utf8'),policy={
    sole:source.match(/^function soleSamples\(geometry\) \{[\s\S]*?^\}/m)?.[0],align:source.match(/^  function alignSoles\(\) \{[\s\S]*?^  \}/m)?.[0],change:source.match(/^  function change\(next, once = false\) \{[\s\S]*?^  \}/m)?.[0],...runtimePolicy};
  need(policy.sole&&policy.align&&policy.change,'production pose functions');
  const index={schema:'hp.nqocq4-preview/1',BASE:inputs.BASE,R1:inputs.R1,P2:inputs.P2,phase,files:[...assets].map(([name,r])=>({path:name.slice(6),sha256:r.sha256})),inputsSha256:sha256(await fs.readFile(path.join(out,'inputs.json'))),repeats:phase==='baseline'?3:1,masks,shots:[],details:[],ancillary:[],errors:[],browserCount:1,renderer:null};
  const server=http.createServer(async(req,res)=>{try{
    const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname.slice(1));need(!name.split('/').includes('..'),'static traversal');let bytes;
    if(name==='favicon.ico'){res.writeHead(204).end();return;}
    if(assets.has(name))bytes=assets.get(name).bytes;
    else if(name==='policy.json')bytes=jsonBytes(policy);
    else if(maskMap.has(name)){const r=maskMap.get(name);bytes=await fs.readFile(path.join(out,r.file));need(sha256(bytes)===r.sha256,'source mask tamper');}
    else if(/(?:^|\/)assets(?:_lite)?\/lechan\.glb$/.test(name)){const asset=name.match(/(assets(?:_lite)?\/lechan\.glb)$/)[1];bytes=git(['show',R1+':'+asset]);index.ancillary.push({path:asset,sha256:sha256(bytes),rendered:false});}
    else{need(/^(?:lib|js|content|assets)\//.test(name)||name==='tools/char/nqocq3/preview.html','static route');const file=path.resolve(ROOT,name);need(file.startsWith(path.resolve(ROOT)+path.sep),'static containment');try{bytes=await fs.readFile(file);}catch(e){if(!/^assets(?:_lite)?\//.test(name))throw e;bytes=git(['show',R1+':'+name]);index.ancillary.push({path:name,sha256:sha256(bytes),rendered:false});}}
    res.writeHead(200,{'content-type':mime(name),'cache-control':'no-store'}).end(bytes);
  }catch(e){index.errors.push('server '+e.message);res.writeHead(500).end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
  let context,release=()=>{};
  try{
    release=await acquireGpu('NQOCQ4 '+phase,waitMs);
    const {chromium}=await import(PW_URL);context=await chromium.launchPersistentContext(path.join(destination,'browser-profile'),{headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===origin||['data:','blob:','about:'].includes(u.protocol))return route.continue();const match=u.pathname.match(/(?:^|\/)(assets(?:_lite)?\/[^?]+)$/);if(match&&!match[1].includes('..')){try{const bytes=git(['show',R1+':'+match[1]]);index.ancillary.push({path:match[1],sha256:sha256(bytes),rendered:false,intercepted:true});return route.fulfill({status:200,contentType:mime(match[1]),body:bytes});}catch{}}index.errors.push('external '+u.origin+u.pathname);return route.abort();});
    const page=context.pages()[0]??await context.newPage();page.setDefaultTimeout(30000);
    page.on('pageerror',e=>index.errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')index.errors.push('console '+m.text());});page.on('requestfailed',r=>index.errors.push('request '+r.url()+' '+r.failure()?.errorText));page.on('response',r=>{if(r.status()>=400)index.errors.push('HTTP '+r.status()+' '+r.url());});
    async function shot(args,file,tags){const r=await page.evaluate(a=>window.nqocq3.shot(a),args),png=Buffer.from(r.png,'base64');need(r.meta.sha256===assets.get(args.url.slice(1))?.sha256,'browser GLB hash');need(r.meta.drawingBuffer.join()==='1280,720'&&r.meta.viewport.join()==='1280,720'&&Math.abs(r.meta.day-10)<1e-8,'native camera/day');await fs.mkdir(path.dirname(path.join(destination,file)),{recursive:true});await fs.writeFile(path.join(destination,file),png);const row={...r.meta,...tags,file,pngSha256:sha256(png)};index[tags.type==='pose'?'shots':'details'].push(row);}
    for(const tier of [1,3]){
      await page.goto(origin+'/tools/char/nqocq3/preview.html?qa=1&qaTier='+tier+'&quality='+(tier===1?'lite':'full')+'&time=10&timefreeze=1',{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.nqocq3?.ready,null,{timeout:120000});
      const gpu=await page.evaluate(()=>({renderer:window.nqocq3.renderer,tier:window.nqocq3.tier}));need(gpu.tier===tier&&/Metal/.test(gpu.renderer)&&!/SwiftShader|llvmpipe|software/i.test(gpu.renderer),'native Metal GPU/tier');index.renderer=gpu.renderer;
      for(const row of inputs.files.filter(r=>r.tier===(tier===1?'lite':'full'))){
        const common={url:'/model/'+row.path,maskUrl:'/mask/'+row.id+'_'+row.tier+'.png'},tags={id:row.id,tierName:row.tier,path:row.path};
        for(let repeat=0;repeat<index.repeats;repeat++){
          for(const [crop,angle] of [['torso',0],['sleeves',-90],['back',180],['legs',0]])for(const mode of ['shaded','albedo','mask'])await shot({...common,crop,angle,mode,distanceM:2},`quality/${row.id}_${row.tier}_r${repeat}_${crop}_${mode}.png`,{...tags,repeat,type:'cloth'});
          for(const [plateName,plate] of [['light','#E8EEF5'],['dark','#20242A']])for(const mode of ['shaded','hair-hidden','mask'])await shot({...common,crop:'hair',distanceM:2,plate,mode},`quality/${row.id}_${row.tier}_r${repeat}_hair_${plateName}_${mode}.png`,{...tags,repeat,type:'hair',plateName});
        }
        for(const [clip,fraction] of POSES)for(const angle of [0,45,-90,180])await shot({...common,clip,fraction,angle,distanceM:2},`native/${row.id}_${row.tier}_${clip}_${fraction}_${angle}.png`,{...tags,type:'pose'});
        for(const [crop,clip,fraction] of [['face','Idle',0],['hands','Idle',0],['hands','Walk',.25],['hands','Walk',.75],['hands','Run',.25],['hands','Run',.75],...(row.id==='P2'?[['name','Idle',0]]:[]),...(/^P[78]$/.test(row.id)?[['hem','Idle',0],['hem','Walk',.75],['sleeve','Idle',0]]:[])])await shot({...common,crop,clip,fraction,distanceM:1,angle:crop==='face'?45:0},`detail/${row.id}_${row.tier}_${crop}_${clip}_${fraction}.png`,{...tags,type:'anatomy'});
        await save(path.join(destination,'checkpoint.json'),index);console.log('NQOCQ4_CAPTURE '+phase+' '+row.id+' '+row.tier+' quality_repeats='+index.repeats);
      }
    }need(index.errors.length===0,'capture errors '+index.errors.join('; '));
  }catch(e){index.errors.push('runner '+e.stack);throw e;}
  finally{await context?.close();release();await new Promise(resolve=>server.close(resolve));index.cleanup={browserClosed:true,gpuLeaseReleased:true,serverClosed:true};await save(path.join(destination,'index.json'),index);}
  return index;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{const p=parse(process.argv.slice(2));need(p.out,'--out');await capture(path.resolve(p.out),{phase:p.phase??'baseline',assetRoot:p.assets??(p.phase==='final'?'run1':'preimages')});}catch(e){console.error(e.stack);process.exitCode=1;}}
