#!/usr/bin/env node
// M2L4: disposable registration only; production sources are always read-only.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),NAME='ds_chua_hang_doson';
const args=process.argv.slice(2),option=(n,d)=>{const i=args.indexOf('--'+n);return i<0?d:args[i+1];};
const out=path.resolve(option('out',path.join(ROOT,'out/M2L4')));
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const write=(p,o)=>fs.writeFileSync(p,JSON.stringify(o,null,2)+'\n');
function replaceOnce(source,anchor,value) {assert.equal(source.split(anchor).length,2,`one overlay anchor: ${anchor}`);return source.replace(anchor,value);}
async function metadata() {await import('../../tests/net/register.mjs');return import('../../js/lm/ds_chua_hang_doson.js');}
function indexOverlay(TARGET) {
  let source=replaceOnce(read('js/lm/index.js'),'export const TARGETS = {',`export const TARGETS = {\n  ${NAME}: ${JSON.stringify(TARGET)},`);
  source=replaceOnce(source,'center: LM_CENTROID[target.key] || LM[target.key] || LM[name] };','center: LM_CENTROID[target.key] || LM[target.key] || LM[name] || target.center };');
  return source;
}
async function lmcheck() {
  const {TARGET,BUDGET}=await metadata(),root=path.join(out,'root');
  fs.mkdirSync(root,{recursive:true});
  for(const dir of ['js','lib','tests/net'])fs.cpSync(path.join(ROOT,dir),path.join(root,dir),{recursive:true});
  fs.mkdirSync(path.join(root,'content/talent/group'),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'content/talent/group/catalog.js'),path.join(root,'content/talent/group/catalog.js'));
  fs.writeFileSync(path.join(root,'js/lm/index.js'),indexOverlay(TARGET));
  const json=path.join(out,'lm_check.json');
  const r=spawnSync(process.execPath,['tools/lm_check.mjs',NAME,'--both','--root',root,'--json',json],{cwd:ROOT,encoding:'utf8',timeout:540000,maxBuffer:16<<20});
  fs.writeFileSync(path.join(out,'lm_check.log'),r.stdout+r.stderr);process.stdout.write(r.stdout);process.stderr.write(r.stderr);
  assert.equal(r.error,undefined);assert.equal(r.status,0,'lm_check must pass');
  const result=JSON.parse(fs.readFileSync(json,'utf8'));assert.equal(result.ok,true);assert.deepEqual(result.tiers.map(t=>t.tier),[3,1]);
  for(const t of result.tiers){const m=t.modules[NAME];assert.equal(m.ok,true);assert.ok(m.geometryTris<=BUDGET[t.tier]);assert.ok(m.calls<=BUDGET.calls);}
  write(path.join(out,'budget.json'),{ok:true,budget:BUDGET,tiers:result.tiers.map(t=>({tier:t.tier,...t.modules[NAME]}))});
}
// Chromium PNG decoder: no external image package or platform-specific binary.
function pngPixels(file) {
  const bytes=fs.readFileSync(file);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const idat=[];let width,height,channels;
  for(let pos=8;pos<bytes.length;){const n=bytes.readUInt32BE(pos),kind=bytes.toString('ascii',pos+4,pos+8),data=bytes.subarray(pos+8,pos+8+n);pos+=n+12;
    if(kind==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);assert.equal(data[8],8);channels=data[9]===6?4:data[9]===2?3:0;assert.ok(channels);assert.equal(data[12],0);}
    if(kind==='IDAT')idat.push(data);
  }
  const raw=inflateSync(Buffer.concat(idat)),stride=width*channels,pixels=Buffer.alloc(height*stride);
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  for(let y=0;y<height;y++)for(let x=0;x<stride;x++) {
    const filter=raw[y*(stride+1)],v=raw[y*(stride+1)+1+x],a=x>=channels?pixels[y*stride+x-channels]:0,b=y?pixels[(y-1)*stride+x]:0,c=y&&x>=channels?pixels[(y-1)*stride+x-channels]:0;
    assert.ok(filter<=4);pixels[y*stride+x]=(v+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;
  }
  return {width,height,channels,pixels};
}
function luma(image,window=null) {
  const {width,height,channels,pixels}=image;
  const r=window??{x:0,y:0,w:width,h:height};
  const x0=Math.max(0,Math.floor(r.x)),x1=Math.min(width,Math.ceil(r.x+r.w)),y0=Math.max(0,Math.floor(r.y)),y1=Math.min(height,Math.ceil(r.y+r.h));
  assert.ok(x1>x0&&y1>y0,'projected luma window must be visible');let sum=0,squares=0,n=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const p=(y*width+x)*channels,v=.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2];sum+=v;squares+=v*v;n++;}
  const mean=sum/n;return {mean,stddev:Math.sqrt(Math.max(0,squares/n-mean*mean)),pixels:n,window:{x:x0,y:y0,w:x1-x0,h:y1-y0}};
}
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp','.ogg':'audio/ogg'};
async function browserCheck(flagoff=false) {
  const tier=flagoff?3:Number(option('tier',3)),night=args.includes('--night');assert.ok([0,1,2,3].includes(tier));
  const dir=path.join(out,flagoff?'flagoff':`T${tier}${night?'n':''}`);fs.mkdirSync(dir,{recursive:true});
  const {TARGET,BUDGET}=await metadata();
  const overlays=flagoff?new Map():new Map([
    ['/js/lm/index.js',indexOverlay(TARGET)],
    ['/js/lm/registry.js',replaceOnce(read('js/lm/registry.js'),'export const LM_MODULES = {',`export const LM_MODULES = {\n  ${NAME}: '${NAME}.js',`)]
  ]);
  const requests=[],errors=[],responses=[],shots=[],binaries=new Map();
  const assetSha=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(read('js/assets.js'))?.[1];assert.ok(assetSha);
  const release=await acquireGpu('M2L4 landmark');let browser,server,temp;
  const previousTmp=process.env.TMPDIR;
  const result={tier,night,flagoff,errors,shots};
  try {
    temp=fs.mkdtempSync(path.join(dir,'browser-'));process.env.TMPDIR=temp;
    server=http.createServer((req,res)=>{
      try {
        const url=new URL(req.url,'http://127.0.0.1'),name=decodeURIComponent(url.pathname),rel=name==='/'?'index.html':name.slice(1),file=path.resolve(ROOT,rel);
        if(name==='/favicon.ico'){res.writeHead(204).end();return;}
        if(!file.startsWith(ROOT+path.sep)||rel.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
        let data;
        if(overlays.has(name))data=overlays.get(name);
        else if(!fs.existsSync(file)&&/^(?:assets|assets_lite)\/[\w./-]+\.(?:glb|png|webp|jpg|jpeg|ogg|bin\.gz|bin|ktx2)$/.test(rel)) {
          if(!binaries.has(rel))binaries.set(rel,execFileSync('git',['show',`${assetSha}:${rel}`],{cwd:ROOT,timeout:30000,maxBuffer:128<<20,stdio:['ignore','pipe','pipe']}));
          data=binaries.get(rel);
        } else data=fs.readFileSync(file);
        res.writeHead(200,{'content-type':MIME[path.extname(file)]??'application/octet-stream','cache-control':'no-store'}).end(data);
      }catch(e){res.writeHead(e.code==='ENOENT'?404:500).end();}
    });
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const origin=`http://127.0.0.1:${server.address().port}`;
    const {chromium}=await import(PW_URL.startsWith('file:')?PW_URL:pathToFileURL(PW_URL).href);
    assert.ok(process.env.CHROME_PATH,'CHROME_PATH required');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:120000,args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
    page.on('pageerror',e=>errors.push({kind:'pageerror',message:e.message}));
    page.on('console',m=>{if(m.type()==='error')errors.push({kind:'console',message:m.text()});});
    page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)responses.push({status:r.status(),url:r.url()});});
    if(!flagoff)await page.addInitScript(async()=>{const T=await import('/lib/three.module.js'),remove=T.Object3D.prototype.remove;window.__m2l4Culled=[];T.Object3D.prototype.remove=function(...objects){for(const o of objects)if(o.name?.startsWith('lmp_ds_chua_hang_doson_'))window.__m2l4Culled.push(o);return remove.apply(this,objects);};});
    const url=`${origin}/index.html?qa=1&qaTier=${tier}${flagoff?'':`&lmproc=only:${NAME}`}${night?'&time=21&timefreeze=1':'&time=10&timefreeze=1'}`;
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(({name,flagoff})=>!!(window.__hp?.teleport&&window.__hp.world?.lmProc&&(flagoff||Object.prototype.propertyIsEnumerable.call(window.__hp.world.lmProc.built,name))),{name:NAME,flagoff},{timeout:300000});
    await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog.demo-dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality?.(true);window.__hp.camOcclusion?.(false);});
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:100000});
    await page.evaluate(async()=>{const s=window.__hp.world.lmProc;s.releaseIdle?.();await s.done;});
    await page.evaluate(()=>{const hp=window.__hp;hp.renderer.domElement.dataset.m2l4Scene='1';const originalUpdate=hp.dayNight.update;hp.dayNight.update=function(dt,_pos,camera){return originalUpdate.call(this,dt,hp.camera.position,camera);};for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn']){const el=document.getElementById(id);if(el)el.style.display='none';}document.querySelectorAll('.toast,.gpu-toast,.notice').forEach(el=>el.style.display='none');if(window.__hp.player.group)window.__hp.player.group.visible=false;});
    await page.addStyleTag({content:'body * { visibility:hidden !important; } canvas[data-m2l4-scene] { visibility:visible !important; } dialog::backdrop { background:transparent !important; }'});
    Object.assign(result,await page.evaluate(name=>{
      const hp=window.__hp,s=hp.world.lmProc,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const built=Object.fromEntries(Object.entries(s.built));return {tier:hp.tier,gpu:hp.gpu,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),built,planned:Object.keys(s.planned),calls:built[name]?.calls?.length??0,tris:built[name]?.tris??0,fallback:s.fallback??false};
    },NAME));
    assert.equal(result.tier,tier);if(process.platform==='darwin')assert.match(result.renderer,/Apple/);assert.doesNotMatch(result.renderer,/SwiftShader|D3D11/i);
    if(flagoff) {
      assert.ok(!result.planned.includes(NAME));assert.equal(Object.hasOwn(result.built,NAME),false);
      result.matchingRequests=requests.filter(s=>/ds_chua_hang_doson|ds_lm/.test(s));assert.deepEqual(result.matchingRequests,[]);
    } else {
      assert.ok(result.tris<=BUDGET[tier>=2?3:1]);assert.ok(result.calls<=BUDGET.calls);
      result.restored=await page.evaluate(()=>{const hp=window.__hp,removed=window.__m2l4Culled??[];for(const m of removed){hp.scene.add(m);m.updateMatrixWorld(true);}const meshes=[];hp.scene.traverse(m=>{if(m.name?.startsWith('lmp_ds_chua_hang_doson_'))meshes.push({name:m.name,vertices:m.geometry.attributes.position.count,attributes:Object.keys(m.geometry.attributes),nightMaterial:!!m.material.userData?.lmNight,visible:m.visible});});return {removed:removed.length,meshes};});assert.equal(result.restored.meshes.length,4,'four actual landmark meshes must remain in scene');
      const views=[{id:'V1',x:0,z:9,yaw:.4615,pitch:.12,dist:.1},{id:'V2',x:0,z:-7,yaw:.4615+Math.atan2(18,21),pitch:.45,dist:30},{id:'V3',x:0,z:-2.5,yaw:.4615,pitch:-.28,dist:.1},{id:night?'V4n':'V4',x:6,z:-18,yaw:.4615,pitch:0,dist:.1}];
      for(const view of views) {
        await page.evaluate(v=>{const c=Math.cos(.4615),s=Math.sin(.4615),hp=window.__hp;hp.aerialOff?.();const wx=11526+v.x*c+v.z*s,wz=16579-v.x*s+v.z*c,focusY=hp.world.lmProc.built.ds_chua_hang_doson.y0+2.2;hp.teleport(wx,wz,v.yaw,v.pitch,v.dist);hp.camera.position.y=focusY+Math.sin(v.pitch)*v.dist;hp.camera.lookAt(wx,focusY,wz);hp.camera.updateMatrixWorld(true);hp.cine.free();hp.__m2l4Camera=hp.camera.position.toArray();},view);
        await page.waitForTimeout(1800);
        const pose=await page.evaluate(()=>{const hp=window.__hp;return {camera:hp.camera.position.toArray(),declared:hp.__m2l4Camera,player:hp.pState.pos.toArray(),director:hp.cine.active};});
        assert.equal(pose.director,true);assert.ok(Math.hypot(...pose.camera.map((n,i)=>n-pose.declared[i]))<.05,'camera left declared view');
        const [vx,vz]=TARGET.center,c=Math.cos(.4615),s=Math.sin(.4615),wx=vx+view.x*c+view.z*s+Math.sin(view.yaw)*Math.cos(view.pitch)*view.dist,wz=vz-view.x*s+view.z*c+Math.cos(view.yaw)*Math.cos(view.pitch)*view.dist;
        assert.ok(Math.hypot(pose.camera[0]-wx,pose.camera[2]-wz)<.05,'teleport target was clamped');
        const file=path.join(dir,view.id+'.png');await page.screenshot({path:file,timeout:60000});
        const shot={...view,file,pose,luma:luma(pngPixels(file))};shots.push(shot);
        if(view.id==='V4n') {
          shot.windows=await page.evaluate(async name=>{
            const T=await import('/lib/three.module.js'),hp=window.__hp,camera=hp.camera,y0=hp.world.lmProc.built[name].y0;
            const project=(x,y,z)=>{const c=Math.cos(.4615),s=Math.sin(.4615);return new T.Vector3(11526+x*c+z*s,y0+y,16579-x*s+z*c).project(camera);};
            const windowFor=(x0,y0,z0,x1,y1,z1)=>{const ps=[];for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])ps.push(project(x,y,z));const xx=ps.map(p=>(p.x+1)*640),yy=ps.map(p=>(1-p.y)*360);return {x:Math.min(...xx),y:Math.min(...yy),w:Math.max(...xx)-Math.min(...xx),h:Math.max(...yy)-Math.min(...yy)};};
            return {altar:windowFor(5.6,1.7,-21.9,6.4,2.45,-22.15),rock:windowFor(7.25,1.75,-22.49,7.75,2.45,-22.48)};
          },NAME);
          const pixels=pngPixels(file);shot.altar=luma(pixels,shot.windows.altar);shot.rock=luma(pixels,shot.windows.rock);shot.ratio=shot.altar.mean/Math.max(.001,shot.rock.mean);
        }
        console.log(`M2L4_SHOT ${JSON.stringify(shot)}`);assert.ok(shot.luma.stddev>=4,`blank ${file}`);if(view.id==='V4n')assert.ok(shot.ratio>=1.5,`altar/rock ratio ${shot.ratio}`);
      }
    }
    await page.waitForTimeout(1000);assert.deepEqual(errors,[],'no browser console errors');assert.deepEqual(responses,[],'no HTTP errors');
  } catch(e) {result.failure=e.stack??String(e);throw e;}
  finally {
    try{await browser?.close();}finally{if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});if(temp)fs.rmSync(temp,{recursive:true,force:true});if(previousTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=previousTmp;release();result.requests=requests;result.responses=responses;result.ok=!result.failure&&errors.length===0&&responses.length===0;write(path.join(dir,'result.json'),result);if(!result.ok)process.exitCode=1;}
  }
  console.log(`M2L4_BROWSER ${JSON.stringify({tier:result.tier,gpu:result.gpu,renderer:result.renderer,calls:result.calls,tris:result.tris,errors:result.errors,ok:result.ok})}`);
}
fs.mkdirSync(out,{recursive:true});
assert.equal(args.filter(s=>['--lmcheck','--shots','--flagoff'].includes(s)).length,1,'choose --lmcheck, --shots, or --flagoff');
if(args.includes('--lmcheck'))await lmcheck();else await browserCheck(args.includes('--flagoff'));
