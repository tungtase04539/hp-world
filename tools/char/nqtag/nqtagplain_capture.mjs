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
const root = fileURLToPath(new URL('../../../', import.meta.url));
const mime = p => ({'.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
  '.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'}[path.extname(p)] ?? 'application/octet-stream');

export async function capture({build, out}) {
  build = path.resolve(build); out = path.resolve(out); const sharp = getSharp();
  await fs.mkdir(path.join(out, 'native'), {recursive:true});
  await fs.mkdir(path.join(out, 'pairs'), {recursive:true});
  const manifest = JSON.parse(await fs.readFile(path.join(build, 'manifest.json'))), errors = [], served = [], shots = [];
  const server = http.createServer(async (req, res) => { try {
    const name = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname.slice(1));
    if (name === 'favicon.ico') {res.writeHead(204).end(); return;}
    assert(!name.split('/').includes('..'), 'path traversal');
    let bytes;
    if (/^(before|candidate|pixels)\//.test(name)) bytes = await fs.readFile(path.join(build, name));
    else if (name.startsWith('evidence/')) bytes = await fs.readFile(path.join(out, name.slice(9)));
    // daynight's historical optional statue preload is page-relative. Serve
    // the real pinned blob locally; it is never added to this actor scene.
    else if (/^tools\/char\/nqtag\/assets(?:_lite)?\/lechan\.glb$/.test(name)) {
      const asset = name.slice('tools/char/nqtag/'.length);
      bytes = execFileSync('git', ['show', ASSET_PARENT + ':' + asset], {cwd:root,timeout:60000,maxBuffer:64*1048576});
    }
    else {
      assert(/^(lib|js|content|assets)\//.test(name) || name === 'tools/char/nqtag/nqtagplain.html', 'static path outside review closure');
      try { bytes = await fs.readFile(path.join(root, name)); }
      catch (error) {
        if (!name.startsWith('assets/')) throw error;
        bytes = execFileSync('git', ['show', ASSET_PARENT + ':' + name], {cwd: root, timeout: 60000, maxBuffer: 64 * 1048576});
      }
    }
    if (name.endsWith('.glb')) served.push({path: name, sha256: sha256(bytes)});
    res.writeHead(200, {'content-type': mime(name), 'cache-control':'no-store'}).end(bytes);
  } catch (error) { errors.push('server: ' + error.message); res.writeHead(500).end(); }});
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const origin = 'http://127.0.0.1:' + server.address().port; let release, browser, profile;
  const index = {schema: 'hp.nqtagplain-review/1', renderer: null, pipeline: 'production makeN1Player/tickN1; actorMaterial; createDayNight; installToneMapping',
    sourceFiles: {}, shots, errors, served, publication: 'candidate only; owner review pending'};
  for (const file of ['js/n1_character.js','js/actor_material.js','js/daynight.js','js/post.js','tools/char/nqtag/nqtagplain.html'])
    index.sourceFiles[file] = sha256(await fs.readFile(path.join(root, file)));
  try {
    release = await acquireGpu('NQTAGPLAIN P2 native before/after', 20 * 60 * 1000);
    const {chromium} = await import(PW_URL);
    profile = await fs.mkdtemp(path.join(out, 'browser-profile-'));
    const context = await chromium.launchPersistentContext(profile, {headless: true, executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      viewport: {width:1280, height:720}, deviceScaleFactor:1, serviceWorkers:'block',
      args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    browser = context;
    await context.route('**/*', async route => {
      const u = new URL(route.request().url());
      if (u.origin === origin || ['data:','blob:','about:'].includes(u.protocol)) return route.continue();
      errors.push('nonlocal request blocked: ' + u.origin + u.pathname); return route.abort();
    });
    const page = context.pages()[0] ?? await context.newPage();
    page.on('pageerror', e => errors.push('page: ' + e.message));
    page.on('console', m => {if (m.type() === 'error') errors.push('console: ' + m.text());});
    page.on('requestfailed', r => errors.push('request: ' + r.url()));
    page.on('response', r => {if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + r.url());});
    for (const tier of [3, 1]) for (const phase of ['before', 'candidate']) {
      await page.goto(origin + '/tools/char/nqtag/nqtagplain.html?qa=1&qaTier=' + tier + '&quality=' + (tier === 1 ? 'lite' : 'full') + '&time=10&timefreeze=1&phase=' + phase,
        {waitUntil:'networkidle', timeout:120000});
      await page.waitForFunction(() => window.nqtag?.ready, null, {timeout:120000});
      for (const distanceM of [1, 2]) for (const angle of [0, 45]) for (const clip of ['Idle','Walk']) {
        const result = await page.evaluate(args => window.nqtag.shot(args), {distanceM, angle, clip});
        assert(/Metal/.test(result.meta.renderer) && !/SwiftShader|llvmpipe|software/i.test(result.meta.renderer), 'native Metal required');
        index.renderer = result.meta.renderer;
        const expected = manifest.files.find(r => r.tier === tier);
        assert.equal(result.meta.sha256, phase === 'before' ? expected.beforeSha256 : expected.afterSha256);
        const stem = `P2_T${tier}_${phase}_${distanceM}m_${angle}_${clip}`, file = 'native/' + stem + '.png', maskFile = 'native/' + stem + '_mask.png';
        const png = Buffer.from(result.png, 'base64'), maskPng = Buffer.from(result.maskPng, 'base64');
        await fs.writeFile(path.join(out, file), png); await fs.writeFile(path.join(out, maskFile), maskPng);
        const {data, info} = await sharp(maskPng).ensureAlpha().raw().toBuffer({resolveWithObject:true});
        let pixels = 0, sx = 0, sy = 0, x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
        for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {const i = (y * info.width + x) * 4;
          if (Math.min(data[i], data[i+1], data[i+2]) < 128) continue;
          pixels++; sx += x + .5; sy += y + .5; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
        assert(pixels > 0, 'patch not visible');
        const row = {...result.meta, file, maskFile, pngSha256:sha256(png), maskSha256:sha256(maskPng),
          patchImage: {pixels, centroid:[sx/pixels, sy/pixels], bounds:[x0,y0,x1,y1]}};
        shots.push(row);
        if (phase === 'candidate') {
          const before = shots.find(s => s.tier === tier && s.phase === 'before' && s.camera.distanceM === distanceM && s.camera.angle === angle && s.clip === clip);
          assert.equal(before.maskSha256, row.maskSha256, 'geometry/placement render changed');
          const paired = 'pairs/' + `P2_T${tier}_${distanceM}m_${angle}_${clip}.png`;
          await sharp({create:{width:2560,height:720,channels:3,background:'#E8EEF5'}})
            .composite([{input:await fs.readFile(path.join(out,before.file)),left:0,top:0},{input:png,left:1280,top:0}]).png().toFile(path.join(out,paired));
          row.pair = paired;
        }
        console.log(`NQTAGPLAIN_CAPTURE T${tier} ${phase} ${distanceM}m ${angle} ${clip} patch=${row.patchImage.centroid.map(v=>v.toFixed(2)).join(',')}`);
      }
    }
    const owner = path.join(out, 'owner'); await fs.mkdir(owner, {recursive:true});
    const sheet = await page.evaluate(async rows => {
      for (const subset of ['latin','latin-ext','vietnamese']) {const font = new FontFace('Be Vietnam Pro', 'url(/assets/fonts/be-vietnam-pro-' + subset + '-700-normal.woff2)', {weight:'700'}); await font.load(); document.fonts.add(font);}
      await document.fonts.load('700 24px "Be Vietnam Pro"', 'Ngực trái — trơn không chữ'); await document.fonts.ready;
      const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 120 + rows.length * 484;
      const c = canvas.getContext('2d'); c.fillStyle = '#10192d'; c.fillRect(0,0,canvas.width,canvas.height);
      c.fillStyle = '#ffffff'; c.font = '700 28px "Be Vietnam Pro"'; c.fillText('P2 — miếng ngực trái xanh đen trơn',24,40);
      c.font = '700 19px "Be Vietnam Pro"'; c.fillText('Ứng viên chờ chủ dự án duyệt • Ban ngày • Renderer trong game',24,72);
      c.fillText('TRƯỚC — bản đã phát hành',24,104); c.fillText('SAU — bỏ toàn bộ chữ',824,104);
      for (const [i, row] of rows.entries()) {
        const y = 120 + i * 484;
        for (const [column, url] of row.images.entries()) {const image = new Image(); image.src = url; await image.decode();
          c.drawImage(image, column * 800, y, 800, 450);
        }
        c.fillStyle = '#ffffff'; c.font = '700 18px "Be Vietnam Pro"'; c.fillText(row.caption,24,y+476);
      }
      return canvas.toDataURL('image/jpeg', .9).split(',')[1];
    }, shots.filter(s => s.phase === 'candidate').map(s => {
      const b = shots.find(b => b.phase === 'before' && b.tier === s.tier && b.camera.distanceM === s.camera.distanceM && b.camera.angle === s.camera.angle && b.clip === s.clip);
      return {images: ['/evidence/'+b.file,'/evidence/'+s.file],caption:`TIER ${s.tier}${s.tier===1?' (lite)':''} • ${s.camera.distanceM} m • ${s.camera.angle===0?'Chính diện':'3/4 bên trái người mặc'} • ${s.clip==='Idle'?'Đứng':'Đi bộ'}`};
    }));
    await fs.writeFile(path.join(owner, 'P2_ngực_trơn.jpg'), Buffer.from(sheet, 'base64'));
    index.ownerSheet = {file:'owner/P2_ngực_trơn.jpg', width:1600, captions:'HTML canvas + Be Vietnam Pro; original tool-authored captions'};
    assert.equal(errors.length,0,'capture errors: '+errors.join('; '));
  } finally {
    await browser?.close(); release?.(); await new Promise(resolve => server.close(resolve));
    if (profile) await fs.rm(profile, {recursive:true, force:true});
    index.cleanup = {browserClosed:true, leaseReleased:!!release, serverClosed:true, ownedProfileRemoved:!!profile};
    await fs.writeFile(path.join(out,'index.json'), JSON.stringify(index,null,2)+'\n');
  }
  return index;
}
// Review through the running main game, with its real scene/composer. Only
// the albedo is exchanged between synchronous frames of the same live actor.
export async function captureGame({build, out, owner}) {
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
   else if(name.startsWith('evidence/'))bytes=await fs.readFile(out+'/'+name.slice(9));
   else try{bytes=await fs.readFile(root+'/'+name);}catch(e){if(!/^assets(?:_lite)?\//.test(name))throw e;bytes=execFileSync('git',['show',ASSET_PARENT+':'+name],{cwd:root,timeout:60000,maxBuffer:256*1048576});}
   if(name.endsWith('nq_hs_female.glb'))served.push({path:name,sha256:sha256(bytes)});
   res.writeHead(200,{'content-type':mime(name),'cache-control':'no-store'}).end(bytes);
   }catch(e){failures.push({path:name,error:e.message.slice(0,200)});res.writeHead(404).end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let release,ctx,profile;
  const index={sourceFiles:{},schema:'hp.nqtagplain-main-game/1',method:'actual index.html / js/main.js, __hp.renderer and __hp.scene, production composer at T3; candidate albedo decoded from hash-verified GLB, other bytes proven identical',shots,served,failures};
  for(const file of ['js/main.js','js/n1_character.js','js/actor_material.js','js/daynight.js','js/post.js','tools/char/nqtag/nqtagplain_capture.mjs'])index.sourceFiles[file]=sha256(await fs.readFile(path.join(root,file)));
  try{
   release=await acquireGpu('NQTAGPLAIN actual main game before/after',1200000);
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
    const identity=await page.evaluate(async({tier,expected})=>{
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
     T.AnimationMixer.prototype.update=function(...args){if(this.getRoot()===root)window.__nqtagMain.mixer=this;return update.apply(this,args);};
     window.__nqtagMain={root,materials,candidateHash:hash,candidateUrl:url,mask};
     hp.renderer.setPixelRatio(1);hp.renderer.setSize(1280,720);hp.post.composer?.setPixelRatio(1);hp.post.composer?.setSize(1280,720);
     const gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),canvasId:hp.renderer.domElement.id,composer:!!hp.post.composer,status:hp.player.n1Status(),candidateHash:hash,modifiedMaterialNames:materials.map(r=>r.material.name),independentTextureSources:true};
    },{tier,expected:expected.afterSha256});
    assert.equal(identity.tier,tier);assert(/Metal/.test(identity.renderer)&&!/SwiftShader|software|llvmpipe/i.test(identity.renderer));assert.equal(identity.canvasId,'scene');
    await page.waitForFunction(()=>!!window.__nqtagMain?.mixer,null,{timeout:10000});
    for(const distanceM of [1,2])for(const angle of [0,45])for(const clip of ['Idle','Walk']){
     const result=await page.evaluate(({distanceM,angle,clip})=>{
      const hp=window.__hp,T=hp.THREE,q=window.__nqtagMain,rig=hp.player,root=q.root,mixer=q.mixer,renderer=hp.renderer,scene=hp.scene,camera=hp.camera;
      const speed=clip==='Walk'?1.5:0;rig.animate(1/120,speed/4,0,speed);rig.tickN1(1/120);
      const action=mixer._actions.find(a=>a.getClip().name===clip);if(!action)throw Error('missing production action '+clip);
      mixer.stopAllAction();action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();mixer.setTime(.5);root.updateMatrixWorld(true);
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
      const children=scene.children.map(o=>[o,o.visible]),background=scene.background,fog=scene.fog,restore=[],temporary=[];
      for(const[o]of children)if(o!==rig.group)o.visible=false;scene.background=new T.Color(0);scene.fog=null;
      root.traverse(o=>{if(o.isMesh){restore.push([o,o.material]);const m=new T.MeshBasicMaterial({map:q.mask,side:o.material.side,toneMapped:false,fog:false});o.material=m;temporary.push(m);}});
      renderer.render(scene,camera);const maskPng=renderer.domElement.toDataURL('image/png').split(',')[1];
      for(const[o,m]of restore)o.material=m;for(const m of temporary)m.dispose();for(const[o,v]of children)o.visible=v;scene.background=background;scene.fog=fog;
      const anatomyImage=Object.fromEntries(['LeftArm','RightArm','Spine01'].map(name=>{const p=root.getObjectByName(name).getWorldPosition(new T.Vector3()).project(camera);return[name,[(p.x*.5+.5)*1280,(-p.y*.5+.5)*720]];}));
      const gl=renderer.getContext(),error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL '+error);
      return{pictures,maskPng,meta:{tier:hp.tier,gpu:hp.gpu,status:rig.n1Status(),clip,actionTime:action.time,dayHours:hp.dayNight.hours,rendererCanvas:renderer.domElement.id,composer:!!hp.post.composer,
        drawingBuffer:[renderer.domElement.width,renderer.domElement.height],anatomyImage,camera:{distanceM,angle,fov:60,eye:camera.position.toArray(),target:target.toArray(),yaw},candidateHash:q.candidateHash,candidateUrl:q.candidateUrl}};
     },{distanceM,angle,clip});
     assert.equal(result.meta.status.clip,clip);assert.equal(result.meta.status.lod,tier===1?'lite':'full');
     const stem=`P2_T${tier}_${distanceM}m_${angle}_${clip}`,mask=Buffer.from(result.maskPng,'base64');await fs.writeFile(out+'/native/'+stem+'_mask.png',mask);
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
   const sheet=await page.evaluate(async rows=>{
    for(const subset of ['latin','latin-ext','vietnamese']){const f=new FontFace('Be Vietnam Pro','url(/assets/fonts/be-vietnam-pro-'+subset+'-700-normal.woff2)',{weight:'700'});await f.load();document.fonts.add(f);}await document.fonts.ready;
    const c=document.createElement('canvas');c.width=1600;c.height=120+rows.length*484;const x=c.getContext('2d');x.fillStyle='#10192d';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.font='700 28px "Be Vietnam Pro"';x.fillText('P2 — miếng ngực trái xanh đen trơn',24,40);x.font='700 19px "Be Vietnam Pro"';x.fillText('Ảnh trong game thật • Ban ngày • Ứng viên chờ chủ dự án duyệt',24,72);x.fillText('TRƯỚC — bản đã phát hành',24,104);x.fillText('SAU — bỏ toàn bộ chữ',824,104);
    for(const[i,row]of rows.entries()){const y=120+i*484;for(const[j,url]of row.images.entries()){const image=new Image();image.src=url;await image.decode();x.drawImage(image,j*800,y,800,450);}x.fillStyle='#fff';x.font='700 18px "Be Vietnam Pro"';x.fillText(row.caption,24,y+476);}return c.toDataURL('image/jpeg',.9).split(',')[1];
   },shots.filter(r=>r.phase==='candidate').map(r=>{const b=shots.find(s=>s.phase==='before'&&s.tier===r.tier&&s.clip===r.clip&&s.camera.distanceM===r.camera.distanceM&&s.camera.angle===r.camera.angle);return{images:['/evidence/'+b.file,'/evidence/'+r.file],caption:`TIER ${r.tier}${r.tier===1?' (lite)':''} • ${r.camera.distanceM} m • ${r.camera.angle===0?'Chính diện':'3/4 bên trái người mặc'} • ${r.clip==='Idle'?'Đứng':'Đi bộ'}`};}));
   await fs.mkdir(owner,{recursive:true});
   await fs.writeFile(path.join(owner, 'P2_ngực_trơn.jpg'),Buffer.from(sheet,'base64'));
   index.ownerSheet={path:'owner/P2_ngực_trơn.jpg',width:1600,sha256:sha256(Buffer.from(sheet,'base64')),captions:'HTML/canvas, original Vietnamese tool labels; no SVG text'};
   for(const row of manifest.files)assert(served.some(s=>s.path===row.path&&s.sha256===row.beforeSha256),'shipped runtime GLB hash missing');
   assert.equal(failures.length,0,'main game errors '+JSON.stringify(failures));
  }finally{await ctx?.close();release?.();await new Promise(r=>server.close(r));if(profile)await fs.rm(profile,{recursive:true,force:true});index.cleanup={browserClosed:true,leaseReleased:true,serverClosed:true,ownedProfileRemoved:true};await fs.writeFile(out+'/index.json',JSON.stringify(index,null,2)+'\n');}

  return index;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const options = {};
  for (let i=2;i<process.argv.length;i+=2) options[process.argv[i].slice(2)] = process.argv[i+1];
  if (options.mode === 'studio') await capture(options);
  else await captureGame(options);
}
