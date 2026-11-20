// CAMKEYS1: packaged native-GPU walks; only the starting pose is placed.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {setup} from '../nqcampus/cam_audit.mjs';
import {movementPoses} from './poses.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];};
const serveRoot=path.resolve(arg('--dist','E/dist')),out=path.resolve(arg('--out')),tier=+arg('--tier','3'),phone=tier===1;
const inputNames=arg('--inputs',arg('--input','W')).split(',');
if(inputNames.some(name=>!/^(W|A|S|D|WA|WD|SA|SD)$/.test(name)))throw Error('Use WASD directions for --inputs');
const result={dist:serveRoot,sha:JSON.parse(fs.readFileSync(path.join(serveRoot,'version.json'))).sha,runtimeHashes:Object.fromEntries(['js/main.js','js/footprints.js','js/lm/thptnq_campus.js','js/lm/thptnq_r1.js','js/cam_stairs.js'].filter(f=>fs.existsSync(path.join(serveRoot,f))).map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(serveRoot,f))).digest('hex')])),tier,routes:[],pageErrors:[],httpErrors:[],externalBlocked:[]};
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(result,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(serveRoot,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(serveRoot+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  if(name==='/favicon.ico'){res.writeHead(204).end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isFile()){fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  res.writeHead(404).end();
});
let browser;
const tmp=fs.mkdtempSync('/Users/macstudio/hp-world-work/tmp/CAMKEYS2/browser-');
const prior=process.env.TMPDIR;
try {
  const ctx=await setup(arg('--runtime-root'));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  process.env.TMPDIR=tmp;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const context=await browser.newContext({viewport:phone?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  await context.addInitScript(()=>localStorage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at:Date.now()})));
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1')return route.continue();result.externalBlocked.push(u.origin+u.pathname);return route.abort();});
  const page=await context.newPage();page.on('pageerror',e=>{result.pageErrors.push(e.message);save();});
  page.on('response',r=>{if(r.status()>=400)result.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&server=off&qaTier=${tier}&nq2011=1&nq2011sync=0&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:180000});
  await page.evaluate(()=>window.__hp.nq.ready);
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
  await page.waitForTimeout(1500);
  if(await page.locator('#rotateDismiss').isVisible().catch(()=>false))await page.locator('#rotateDismiss').click();
  await page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');window.__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.3,14);});
  await page.waitForFunction(()=>window.__hp.world.lmProc?.built?.thptnq,null,{timeout:120000});
  await page.waitForTimeout(6000);
  Object.assign(result,await page.evaluate(()=>{const h=window.__hp,g=h.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {tier:h.tier,gpu:h.gpu,renderer:g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER),playerSolidPlans:h.world.decks.terraces.filter(t=>t.playerSolids).map(t=>({id:t.id,volumes:t.playerSolids.length}))};}));
  if(!/Metal|Apple/.test(result.renderer)||/SwiftShader|llvmpipe|software/i.test(result.renderer))throw Error('native Metal renderer required');

  await page.evaluate(()=>{
    const h=__hp,render=h.renderer.render;
    h.hooks.on('frame',(_dt,_time,game)=>{window.__keyCamera=game.cam;});
    window.__keyFrames=[];window.__keyShots=[];window.__keyShotFrames=[];window.__keyRecording=false;
    let prior=null,requested=null,lastShot=-1;
    const collision=h.world.landmarkCollision,canStep=collision.canStep;
    collision.canStep=function(p,x,z,...rest){
      if(p===h.pState.pos&&!requested)requested={dx:x-p.x,dz:z-p.z};
      return canStep.call(this,p,x,z,...rest);
    };
    h.renderer.render=function(scene,camera,...rest){
      if(scene===h.scene&&camera===h.camera){
        camera.updateMatrixWorld(true);
        const p=h.pState.pos,m=camera.matrixWorld.elements;
        const row={t:performance.now(),p:p.toArray(),eye:camera.position.toArray(),matrix:m.slice(),near:camera.near,fov:camera.fov,aspect:camera.aspect,stair:window.__keyCamera?.stair,move:{...window.__keyCamera?.stairInput},displayYaw:Math.atan2(m[8],m[10]),inputYaw:h.camYaw(),f:h.input.forward,r:h.input.right,visible:h.player.group.visible};
        if(window.__keyRecording&&prior&&(row.f||row.r)){
          const dx=row.p[0]-prior.p[0],dz=row.p[2]-prior.p[2],length=Math.hypot(dx,dz),yaw=prior.displayYaw;
          const ex=-Math.sin(yaw)*row.f+Math.cos(yaw)*row.r,ez=-Math.cos(yaw)*row.f-Math.sin(yaw)*row.r;
          row.distance=length;row.angle=length>1e-5?Math.acos(Math.max(-1,Math.min(1,(dx*ex+dz*ez)/length/Math.hypot(ex,ez))))*180/Math.PI:null;
          const commandLength=requested?Math.hypot(requested.dx,requested.dz):0;
          row.requested=requested;row.commandAngle=commandLength>1e-5?Math.acos(Math.max(-1,Math.min(1,(requested.dx*ex+requested.dz*ez)/commandLength/Math.hypot(ex,ez))))*180/Math.PI:null;
          row.deflected=!!requested&&Math.hypot(dx-requested.dx,dz-requested.dz)>1e-4;
          const start=p.clone().fromArray(prior.p).applyMatrix4(prior.view).applyMatrix4(prior.projection),end=p.clone().applyMatrix4(prior.view).applyMatrix4(prior.projection);
          const sx=(end.x-start.x)*camera.aspect,sy=end.y-start.y,screenLength=Math.hypot(sx,sy);
          row.screenAngle=screenLength>1e-7?Math.acos(Math.max(-1,Math.min(1,(sx*row.r+sy*row.f)/screenLength/Math.hypot(row.f,row.r))))*180/Math.PI:null;
          window.__keyFrames.push(row);
        }
        prior={...row,view:camera.matrixWorldInverse.clone(),projection:camera.projectionMatrix.clone()};requested=null;
      }
      return render.call(this,scene,camera,...rest);
    };
    h.hooks.on('rendered',()=>{
      const n=window.__keyFrames.length;
      if(window.__keyRecording&&n>0&&n!==lastShot&&(h.input.forward||h.input.right)&&n%2===0&&window.__keyShots.length<12){
        window.__keyShots.push(h.renderer.domElement.toDataURL('image/jpeg',.65).split(',')[1]);
        window.__keyShotFrames.push(n);lastShot=n;
      }
    });
  });
  const cdp=phone?await context.newCDPSession(page):null,viewport=page.viewportSize(),joy={x:viewport.width*.23,y:viewport.height*.55};
  const poses=arg('--poses')?JSON.parse(fs.readFileSync(path.resolve(arg('--poses')),'utf8')):movementPoses(ctx);
  for(const inputName of inputNames)for(const pose of poses.filter(p=>!arg('--only')||p.id===arg('--only')))for(const orbit of pose.orbit===undefined?arg('--orbits','0,90,180,270').split(',').map(Number):[pose.orbit]){
    const keys=[...inputName].map(k=>'Key'+k),forward=(inputName.includes('W')?1:0)-(inputName.includes('S')?1:0),right=(inputName.includes('D')?1:0)-(inputName.includes('A')?1:0),inputLength=Math.hypot(forward,right);
    await page.evaluate(({pose,orbit})=>{
      __hp.teleport(pose.x,pose.z,orbit*Math.PI/180,.34,4);__hp.pState.pos.y=pose.y;__hp.pState.vy=0;
      window.__keyFrames=[];window.__keyShots=[];window.__keyShotFrames=[];window.__keyRecording=false;
    },{pose,orbit});
    await page.waitForTimeout(120);
    if(arg('--look')){
      const delta=+arg('--look')*Math.PI/180,look={x:viewport.width*.78,y:viewport.height*.4};
      if(phone){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...look,id:2}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:look.x-delta/.0052,y:look.y,id:2}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{await page.mouse.move(look.x,look.y);await page.mouse.down();await page.mouse.move(look.x-delta/.0052,look.y);await page.mouse.up();}
      await page.waitForTimeout(120);
    }
    await page.evaluate(()=>{window.__keyFrames=[];window.__keyShots=[];window.__keyShotFrames=[];window.__keyRecording=true;});
    if(phone){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...joy,id:1}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:joy.x+35*right/inputLength,y:joy.y-35*forward/inputLength,id:1}]});
    }else for(const key of keys)await page.keyboard.down(key);
    try{await page.waitForFunction(goal=>window.__keyFrames.length>=goal,Math.max(26,+arg('--frames','26')),{timeout:15000});}
    finally{if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else for(const key of keys)await page.keyboard.up(key);}
    const capture=await page.evaluate(()=>{window.__keyRecording=false;return {frames:window.__keyFrames,shots:window.__keyShots,shotFrames:window.__keyShotFrames};});
    // CAMKEYS2: audit the rendered eye and near plane against emitted triangles.
    for(const frame of capture.frames){
      const [x,y,z]=frame.eye,[px,py,pz]=frame.p,m=frame.matrix,n=frame.near,half=n*Math.tan(frame.fov*Math.PI/360),wide=half*frame.aspect;
      frame.occluded=ctx.tri.seg(x,y,z,px,py+1.2,pz,.05,.15,true,true)>=0&&ctx.tri.seg(x,y,z,px,py+1.7,pz,.05,.15,true,true)>=0;
      frame.clip=false;
      for(const right of [-wide,wide])for(const up of [-half,half])if(ctx.tri.seg(x,y,z,x+m[0]*right+m[4]*up-m[8]*n,y+m[1]*right+m[5]*up-m[9]*n,z+m[2]*right+m[6]*up-m[10]*n,.001,0,true,true)>=0)frame.clip=true;
    }
    if(capture.shots.length!==12||new Set(capture.shotFrames).size!==12)throw Error('Twelve distinct held-input render frames are required');
    const angles=capture.frames.filter(r=>r.angle!==null).map(r=>r.angle),commands=capture.frames.filter(r=>r.commandAngle!==null).map(r=>r.commandAngle),row={id:pose.id,volume:pose.volume,orbit,frames:capture.frames,measured:angles.length,over30:angles.filter(a=>a>30).length,over45:angles.filter(a=>a>45).length,over90:angles.filter(a=>a>90).length,max:Math.max(0,...angles),commandOver30:commands.filter(a=>a>30).length,commandMax:Math.max(0,...commands),deflected:capture.frames.filter(r=>r.deflected).length,hidden:capture.frames.filter(r=>!r.visible).length};
    row.input=inputName;row.strip=inputName+'_'+pose.id+'_'+orbit+'.jpg';row.stripFrames=capture.shotFrames;
    row.occluded=capture.frames.filter(r=>r.occluded).length;row.clip=capture.frames.filter(r=>r.clip).length;
    let episode=null;row.flips=0;
    for(const frame of capture.frames){
      const angle=Math.atan2(frame.r,frame.f),yaw=frame.move?.yaw;
      if(!Number.isFinite(yaw))continue;
      const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
      if(!episode||Math.abs(wrap(angle-episode.angle))>Math.PI/15)episode={angle,yaw};
      if(Math.abs(wrap(yaw-episode.yaw))>Math.PI/2)row.flips++;
    }
    const screen=capture.frames.filter(r=>r.screenAngle!==null).map(r=>r.screenAngle);
    Object.assign(row,{screenMeasured:screen.length,screenOver30:screen.filter(a=>a>30).length,screenOver45:screen.filter(a=>a>45).length,screenOver90:screen.filter(a=>a>90).length,screenMax:Math.max(0,...screen)});
    const jpg=await page.evaluate(async frames=>{
      const images=await Promise.all(frames.map(src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src='data:image/jpeg;base64,'+src;}))),canvas=document.createElement('canvas'),w=400,h=Math.round(w*images[0].height/images[0].width);canvas.width=w*4;canvas.height=h*3;
      const g=canvas.getContext('2d');images.forEach((im,i)=>g.drawImage(im,i%4*w,Math.floor(i/4)*h,w,h));return canvas.toDataURL('image/jpeg',.8).split(',')[1];
    },capture.shots);
    fs.writeFileSync(path.join(out,row.strip),Buffer.from(jpg,'base64'));
    result.routes.push(row);save();console.log('CAMKEYS2_SAMPLE '+JSON.stringify({...row,frames:row.frames.length}));
  }
  await cdp?.detach();
  result.complete=true;save();
} finally {await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));if(prior===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=prior;fs.rmSync(tmp,{recursive:true,force:true});result.cleanedUp=true;save();}
// Audit fixtures can retain timers after all owned browser/server cleanup.
await new Promise(resolve=>process.stdout.write('',resolve));
process.exit(0);
