import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {acquireGpu} from '../../../mac-kit/mac_gpulock.mjs';
import {PW_URL} from '../../qa/pw.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {ASSET_PARENT, sha256} from './nqtagplain.mjs';
import {auditRenders} from './nqtagbar_render_audit.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const mime = p => ({'.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
  '.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'}[path.extname(p)] ?? 'application/octet-stream');

export async function captureBar({build, out, owner, concept}) {
  build=path.resolve(build);out=path.resolve(out);owner=path.resolve(owner ?? path.join(out,'owner'));
  await fs.mkdir(out+'/native',{recursive:true});await fs.mkdir(out+'/pairs',{recursive:true});
  const manifest=JSON.parse(await fs.readFile(path.join(build, 'manifest.json')));
  const mime=p=>({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream');
  const failures=[],shots=[],served=[];
  const server=http.createServer(async(req,res)=>{const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1)||'index.html';try{
   if(name==='favicon.ico'){res.writeHead(204).end();return;}
   assert(!name.split('/').includes('..'),'traversal');
   let bytes;
   if(name.startsWith('candidate/')||name.startsWith('pixels/'))bytes=await fs.readFile(path.join(build, name));
   else if(name==='concept.jpg')bytes=await fs.readFile(concept);
   else if(name.startsWith('evidence/'))bytes=await fs.readFile(out+'/'+name.slice(9));
   else try{bytes=await fs.readFile(root+'/'+name);}catch(e){if(!/^assets(?:_lite)?\//.test(name))throw e;bytes=execFileSync('git',['show',ASSET_PARENT+':'+name],{cwd:root,timeout:60000,maxBuffer:256*1048576});}
   if(name.endsWith('nq_hs_female.glb'))served.push({path:name,sha256:sha256(bytes)});
   res.writeHead(200,{'content-type':mime(name),'cache-control':'no-store'}).end(bytes);
   }catch(e){failures.push({path:name,error:e.message.slice(0,200)});res.writeHead(404).end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let release,ctx,profile;
  const index={sourceFiles:{},schema:'hp.nqtagbar-main-game/1',method:'actual index.html / js/main.js, __hp.renderer and __hp.scene, production composer at T3; candidate albedo decoded from hash-verified GLB, other bytes proven identical',shots,served,failures};
  for(const file of ['js/main.js','js/n1_character.js','js/actor_material.js','js/daynight.js','js/post.js','tools/char/nqtag/nqtagbar_capture.mjs','tools/char/nqtag/nqtagbar_render_audit.mjs','tools/char/nqtag/nqtagbar.mjs'])index.sourceFiles[file]=sha256(await fs.readFile(path.join(root,file)));
  try{
   release=await acquireGpu('NQTAGPLAINB actual main game before/after',1200000);
   const{chromium}=await import(PW_URL);profile=await fs.mkdtemp(out+'/browser-profile-');ctx=await chromium.launchPersistentContext(profile,{headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
   const page=ctx.pages()[0]??await ctx.newPage();
   await page.addInitScript(()=>{localStorage.setItem('hp3d.appearance.v1',JSON.stringify({gender:'female'}));localStorage.setItem('hp3d.nq.uniform.v1',JSON.stringify({on:false,look:'hs'}));let n=201114;Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};});
   await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(['data:','blob:','about:'].includes(u.protocol)||u.origin===origin)return route.continue();const match=u.pathname.match(/\/gh\/tungtase04539\/hp-world@([0-9a-f]{40})\/(assets(?:_lite)?\/.*)$/);if(match&&match[1]===ASSET_PARENT){try{const bytes=execFileSync('git',['show',match[1]+':'+match[2]],{cwd:root,timeout:60000,maxBuffer:256*1048576});return route.fulfill({status:200,contentType:mime(match[2]),body:bytes});}catch{}}
   failures.push({nonlocal:u.origin+u.pathname});return route.abort();});
   page.on('pageerror',e=>{failures.push({page:e.message});console.log('PAGEERROR',e.message);});
   for(const tier of [3,1]){
    console.log('MAIN_GAME_NAVIGATE T'+tier);
    await page.goto(origin+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier===1?'lite':'full')+'&time=10&timefreeze=1&weather=clear&traffic=off&aq=0',{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});
    await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="female"]')?.click();const solo=document.querySelector('#mpSolo');if(solo&&!solo.disabled)solo.click();else document.querySelector('#startBtn')?.click();});
    await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:90000});
    const expected=manifest.files.find(r=>r.tier===tier);
    const identity=await page.evaluate(async({tier,expected,frame,anchors})=>{
     const hp=window.__hp,T=hp.THREE;hp.pinQuality(true);hp.traffic?.setEnabled?.(false);hp.player.setGender('female');await hp.player.ready;hp.player.setCostumeOverride('nq_hs');await hp.player.ready;
     const root=hp.player.group.getObjectByName('N1_female');if(!root)throw Error('missing actual local actor');
     const url='/candidate/'+(tier===1?'assets_lite':'assets')+'/n2/nq_hs_female.glb',bytes=await(await fetch(url)).arrayBuffer();
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==expected)throw Error('candidate hash');
     const {GLTFLoader}=await import('/lib/jsm/loaders/GLTFLoader.js'),{MeshoptDecoder}=await import('/lib/jsm/libs/meshopt_decoder.module.js');
     const candidate=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'');let candidateMap;candidate.scene.traverse(o=>{if(o.isMesh&&!candidateMap)candidateMap=o.material.map;});
     const mask=await new T.TextureLoader().loadAsync('/pixels/T'+tier+'/core.png');mask.flipY=false;mask.colorSpace=T.SRGBColorSpace;mask.minFilter=T.NearestFilter;mask.magFilter=T.NearestFilter;
     const materials=[];root.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(o.isSkinnedMesh&&m.map&&!materials.some(r=>r.material===m)){
      const replacement=m.map.clone();replacement.source=new T.Source(candidateMap.image);replacement.needsUpdate=true;materials.push({material:m,original:m.map,emissive:m.emissiveMap,replacement});
     }});
     if(materials.length!==1)throw Error('expected the one shipped albedo material');
     for(const row of materials)if(row.original.source===row.replacement.source)throw Error('before/after texture sources alias');
     const update=T.AnimationMixer.prototype.update;
     T.AnimationMixer.prototype.update=function(...args){if(this.getRoot()===root&&window.__nqtagMain)window.__nqtagMain.mixer=this;return update.apply(this,args);};
     const masks={core:mask};for(const key of ['old','ghost','ring','blouse','collar']){const t=await new T.TextureLoader().loadAsync('/pixels/T'+tier+'/'+key+'.png');t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.NearestFilter;t.magFilter=T.NearestFilter;masks[key]=t;}
     window.__nqtagMain={root,materials,candidateHash:hash,candidateUrl:url,mask,masks,frame,anchors};
     hp.renderer.setPixelRatio(1);hp.renderer.setSize(1280,720);hp.post.composer?.setPixelRatio(1);hp.post.composer?.setSize(1280,720);
     const gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),canvasId:hp.renderer.domElement.id,composer:!!hp.post.composer,status:hp.player.n1Status(),candidateHash:hash,modifiedMaterialNames:materials.map(r=>r.material.name),independentTextureSources:true};
    },{tier,expected:expected.afterSha256,frame:expected.frame,anchors:expected.anchors});
    assert.equal(identity.tier,tier);assert(/Metal/.test(identity.renderer)&&!/SwiftShader|software|llvmpipe/i.test(identity.renderer));assert.equal(identity.canvasId,'scene');
    await page.waitForFunction(()=>!!window.__nqtagMain?.mixer,null,{timeout:10000});
    for(const distanceM of [1,2])for(const angle of [0,45])for(const clip of ['Idle']){
     const result=await page.evaluate(({distanceM,angle,clip})=>{
      const hp=window.__hp,T=hp.THREE,q=window.__nqtagMain,rig=hp.player,root=q.root,mixer=q.mixer,renderer=hp.renderer,scene=hp.scene,camera=hp.camera;
      const speed=clip==='Walk'?1.5:0;rig.animate(1/120,speed/4,0,speed);rig.tickN1(1/120);
      const action=mixer._actions.find(a=>a.getClip().name===clip);if(!action)throw Error('missing production action '+clip);
      mixer.stopAllAction();action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();mixer.setTime(.5);root.updateMatrixWorld(true);
      const initialHip=root.getObjectByName('Hips').getWorldPosition(new T.Vector3());
      // Compare tiers at the same world Hips anchor. The shipped lite sole
      // geometry causes production alignSoles to translate its whole actor.
      const anchor=new T.Vector3(15,2.9,80),alignment=anchor.clone().sub(initialHip);rig.group.position.add(alignment);rig.group.updateMatrixWorld(true);
      const hip=root.getObjectByName('Hips').getWorldPosition(new T.Vector3()),height=new T.Box3().setFromObject(root).getSize(new T.Vector3()).y,target=hip.clone().add(new T.Vector3(0,height*.10,0));
      const yaw=rig.group.rotation.y+angle*Math.PI/180;camera.fov=60;camera.aspect=1280/720;camera.updateProjectionMatrix();camera.position.copy(target).add(new T.Vector3(Math.sin(yaw)*distanceM,0,Math.cos(yaw)*distanceM));camera.lookAt(target);camera.updateMatrixWorld(true);
      hp.dayNight.update(0,hp.pState.pos,camera);scene.updateMatrixWorld(true);renderer.shadowMap.needsUpdate=true;
      const pictures=[];
      for(const phase of ['before','candidate']){
       for(const row of q.materials){row.material.map=phase==='before'?row.original:row.replacement;if(row.material.emissiveMap)row.material.emissiveMap=phase==='before'?row.emissive:row.replacement;row.material.needsUpdate=true;}
       if(hp.post.composer)hp.post.composer.render();else renderer.render(scene,camera);
       pictures.push({phase,png:renderer.domElement.toDataURL('image/png').split(',')[1]});
      }
      for(const row of q.materials){row.material.map=row.original;row.material.emissiveMap=row.emissive;}
      const restore=[],temporary=[],parent=rig.group.parent,diagnostic=new T.Scene(),autoClear=renderer.autoClear;
      diagnostic.background=new T.Color(0);diagnostic.attach(rig.group);renderer.autoClear=true;renderer.setRenderTarget(null);
      root.traverse(o=>{if(o.isMesh){restore.push([o,o.material]);const m=new T.MeshBasicMaterial({map:q.mask,side:o.material.side,toneMapped:false,fog:false});o.material=m;temporary.push(m);}});
      const masks={};for(const[key,texture]of Object.entries(q.masks)){for(const m of temporary){m.map=texture;m.needsUpdate=true;}renderer.clear(true,true,true);renderer.render(diagnostic,camera);masks[key]=renderer.domElement.toDataURL('image/png').split(',')[1];}const maskPng=masks.core;
      for(const[o,m]of restore)o.material=m;for(const m of temporary)m.dispose();parent.attach(rig.group);renderer.autoClear=autoClear;
      const anatomyImage=Object.fromEntries(['LeftArm','RightArm','Spine01'].map(name=>{const p=root.getObjectByName(name).getWorldPosition(new T.Vector3()).project(camera);return[name,[(p.x*.5+.5)*1280,(-p.y*.5+.5)*720]];}));
      const gl=renderer.getContext(),error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL '+error);
      const anatomyWorld=Object.fromEntries(['LeftArm','RightArm','Spine01'].map(name=>[name,root.getObjectByName(name).getWorldPosition(new T.Vector3()).toArray()]));
      const anchorWorld=Object.fromEntries(Object.entries(q.anchors).map(([k,v])=>[k,root.localToWorld(new T.Vector3(...v)).toArray()]));
      const anchorImage=Object.fromEntries(Object.entries(anchorWorld).map(([k,v])=>{const p=new T.Vector3(...v).project(camera);return[k,[(p.x*.5+.5)*1280,(-p.y*.5+.5)*720]];}));
      return{pictures,maskPng,masks,meta:{tier:hp.tier,gpu:hp.gpu,status:rig.n1Status(),clip,actionTime:action.time,dayHours:hp.dayNight.hours,rendererCanvas:renderer.domElement.id,composer:!!hp.post.composer,
        drawingBuffer:[renderer.domElement.width,renderer.domElement.height],anatomyImage,anatomyWorld,anchorWorld,anchorImage,hipsAnchor:anchor.toArray(),actorAlignment:alignment.toArray(),camera:{distanceM,angle,fov:60,eye:camera.position.toArray(),target:target.toArray(),yaw},candidateHash:q.candidateHash,candidateUrl:q.candidateUrl}};
     },{distanceM,angle,clip});
     assert.equal(result.meta.status.clip,clip);assert.equal(result.meta.status.lod,tier===1?'lite':'full');
     const stem=`P2_T${tier}_${distanceM}m_${angle}_${clip}`,mask=Buffer.from(result.maskPng,'base64');await fs.writeFile(out+'/native/'+stem+'_mask.png',mask);
     for(const[key,png]of Object.entries(result.masks))await fs.writeFile(out+'/native/'+stem+'_'+key+'_mask.png',Buffer.from(png,'base64'));
     for(const p of result.pictures){const file='native/'+stem+'_'+p.phase+'.png',bytes=Buffer.from(p.png,'base64');await fs.writeFile(out+'/'+file,bytes);shots.push({...identity,...result.meta,phase:p.phase,file,sha256:sha256(bytes),maskFile:'native/'+stem+'_mask.png'});}
     const {data,info}=await getSharp()(mask).ensureAlpha().raw().toBuffer({resolveWithObject:true});
     let pixels=0,sx=0,sy=0,x0=info.width,y0=info.height,x1=-1,y1=-1;
     for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const i=(y*info.width+x)*4;if(Math.min(data[i],data[i+1],data[i+2])<128)continue;pixels++;sx+=x+.5;sy+=y+.5;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
     assert(pixels>0,'patch must be visible');
     for(const row of shots.slice(-2))row.patchImage={pixels,centroid:[sx/pixels,sy/pixels],bounds:[x0,y0,x1,y1]};
     const images=result.pictures.map(p=>Buffer.from(p.png,'base64'));await getSharp()({create:{width:2560,height:720,channels:3,background:'#fff'}}).composite(images.map((input,i)=>({input,left:i*1280,top:0}))).png().toFile(out+'/pairs/'+stem+'.png');
     console.log('MAIN_GAME_CAPTURE T'+tier+' '+distanceM+'m '+angle+' '+clip);
    }
   }
   await fs.writeFile(out+'/index.json',JSON.stringify(index,null,2)+'\n');
   const audit=await auditRenders({game:out,out:path.join(out,'audit')});
   const chosen=(tier,distanceM,angle,phase)=>shots.find(r=>r.tier===tier&&r.camera.distanceM===distanceM&&r.camera.angle===angle&&r.phase===phase);
   const cells=[{url:'/concept.jpg',caption:'Mẫu đã duyệt · cận ngực',concept:true},
    ...[[3,1,0,'candidate','SAU · T3 · 1 m · chính diện'],[3,1,45,'candidate','SAU · T3 · 1 m · 3/4 trái'],
     [3,1,0,'before','ĐÃ PHÁT HÀNH · còn chữ'],[3,2,0,'candidate','SAU · T3 · 2 m · chính diện'],[1,1,0,'candidate','SAU · T1 (lite) · 1 m']].map(([tier,d,angle,phase,caption])=>({url:'/evidence/'+chosen(tier,d,angle,phase).file,caption,distanceM:d,after:phase==='candidate',measure:audit.rows.find(r=>r.tier===tier).measurement}))];
   const sheet=await page.evaluate(async cells=>{
    for(const subset of ['latin','latin-ext','vietnamese']){const f=new FontFace('Be Vietnam Pro','url(/assets/fonts/be-vietnam-pro-'+subset+'-700-normal.woff2)',{weight:'700'});await f.load();document.fonts.add(f);}await document.fonts.ready;
    const c=document.createElement('canvas');c.width=1600;c.height=1000;const x=c.getContext('2d');x.fillStyle='#10192d';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.font='700 28px "Be Vietnam Pro"';x.fillText('P2 — một vạch bảng tên nhỏ ở ngực trái',24,42);x.font='700 18px "Be Vietnam Pro"';x.fillText('Ảnh trong game thật · Ban ngày 10:00 · GPU Metal · Không đổi hình học',24,74);
    for(const[i,row]of cells.entries()){
     const left=20+(i%3)*526,top=104+Math.floor(i/3)*442,image=new Image();image.src=row.url;await image.decode();
     x.fillStyle='#d5d9df';x.fillRect(left,top,512,330);
     if(row.concept){const scale=Math.min(512/image.width,330/image.height),w=image.width*scale,h=image.height*scale;x.drawImage(image,left+(512-w)/2,top+(330-h)/2,w,h);}
     else{const scale=row.distanceM===2?.5:1;const sw=440*scale,sh=sw*330/512;x.drawImage(image,640-sw/2,290-sh/2,sw,sh,left,top,512,330);}
     x.fillStyle='#fff';x.font='700 18px "Be Vietnam Pro"';x.fillText(row.caption,left,top+360);
     if(row.after){const f=n=>n.toFixed(2).replace('.',','),m=row.measure;x.font='700 16px "Be Vietnam Pro"';x.fillText('Đo chính diện 1 m: '+f(m.widthCm)+' × '+f(m.heightCm)+' cm',left,top+390);x.fillText('Tâm trái '+f(m.centreLeftCm)+' cm · dưới ve '+f(m.topBelowLapelCm)+' cm',left,top+416);}
    }return c.toDataURL('image/jpeg',.92).split(',')[1];
   },cells);
   await fs.mkdir(owner,{recursive:true});const sheetBytes=Buffer.from(sheet,'base64');
   await fs.writeFile(path.join(owner,'P2_vach_nguc.jpg'),sheetBytes);
   index.ownerSheet={path:'owner/P2_vach_nguc.jpg',width:1600,height:1000,sha256:sha256(sheetBytes),cells,captions:'HTML/canvas, original Vietnamese tool labels; no SVG text'};
   for(const row of manifest.files)assert(served.some(s=>s.path===row.path&&s.sha256===row.beforeSha256),'shipped runtime GLB hash missing');
   assert.equal(failures.length,0,'main game errors '+JSON.stringify(failures));
  }finally{await ctx?.close();release?.();await new Promise(r=>server.close(r));if(profile)await fs.rm(profile,{recursive:true,force:true});index.cleanup={browserClosed:true,leaseReleased:true,serverClosed:true,ownedProfileRemoved:true};await fs.writeFile(out+'/index.json',JSON.stringify(index,null,2)+'\n');}

  return index;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = {};
  for (let i=2;i<process.argv.length;i+=2) options[process.argv[i].slice(2)] = process.argv[i+1];
  await captureBar(options);
  await auditRenders({game:options.out,out:path.join(options.out,'audit')});
}
