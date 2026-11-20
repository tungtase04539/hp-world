await import('../../../tests/net/register.mjs');
const fs=await import('node:fs'),path=await import('node:path'),http=await import('node:http');
const {createHash}=await import('node:crypto');
const {PW_URL}=await import('../pw.mjs');
const {gpuChromeArgs}=await import('../gpulock.mjs');
const {prepare}=await import('../nqcampus/collision_audit.mjs');
const {ownerPassage,openingInventory}=await import('./audit.mjs');
const {stairInputRoute}=await import('../staircam/input_route.mjs');
const arg=(key,fallback)=>process.argv.includes(key)?process.argv[process.argv.indexOf(key)+1]:fallback;
const root=path.resolve(arg('--dist','E/dist')),out=path.resolve(arg('--out','/Users/macstudio/hp-world-work/jobs-out/PASS_SHARED'));
const phase=arg('--phase','after'),tier=+arg('--tier','3'),phone=tier===1,overlay=arg('--overlay','');
fs.mkdirSync(out,{recursive:true});
const report={phase,tier,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'))),overlay,routes:[],pageErrors:[],consoleErrors:[],httpErrors:[]};
const save=()=>fs.writeFileSync(path.join(out,`${phase}-T${tier}-capture.json`),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
  if(rel==='favicon.ico'){res.writeHead(204).end();return;}
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||rel.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  fs.createReadStream(overlay&&rel==='js/lm/thptnq_campus.js'?path.resolve(overlay):file).on('error',()=>res.writeHead(404).end()).pipe(res);
});
const tmpRoot='/Users/macstudio/hp-world-work/tmp/NQPASS1';fs.mkdirSync(tmpRoot,{recursive:true});
const tmp=fs.mkdtempSync(path.join(tmpRoot,'browser-')),prior=process.env.TMPDIR;let browser;
try{
  const p=await prepare(process.cwd()),owner=ownerPassage(p.ctx);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  process.env.TMPDIR=tmp;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:[...gpuChromeArgs(),'--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const context=await browser.newContext({viewport:phone?{width:932,height:430}:{width:1280,height:800},deviceScaleFactor:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(()=>{localStorage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at:Date.now()}));});
  const page=await context.newPage();page.on('pageerror',e=>{report.pageErrors.push(e.message);save();});page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({status:r.status(),path:new URL(r.url()).pathname});});
  await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&server=off&time=10.5&timefreeze=1&assetsrc=pages&memtour=0&nq2011=1&nq2011sync=0`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:300000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);});
  await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:240000});await page.evaluate(()=>__hp.nq.ready);await page.evaluate(()=>document.getElementById('rotateDismiss')?.click());await page.waitForTimeout(1500);
  Object.assign(report,await page.evaluate(()=>({actualTier:__hp.tier,gpu:__hp.gpu})));
  if(report.actualTier!==tier||!/Metal|Apple/.test(report.gpu)||/SwiftShader|software|llvmpipe/i.test(report.gpu))throw Error('Native GPU and requested tier required');
  const served=await (await page.request.get(origin+'/js/lm/thptnq_campus.js')).body();report.campusSha256=createHash('sha256').update(served).digest('hex');
  await page.evaluate(async points=>{
    const T=await import('/lib/three.module.js'),eye=points[0],target=points[4],c=new T.PerspectiveCamera(75,innerWidth/innerHeight,.06,3000);
    __hp.teleport(eye.x,eye.z,0,.25,4);__hp.pState.pos.y=eye.y;
    c.position.set(eye.x,eye.y+1.65,eye.z);c.lookAt(target.x,3.5,target.z);c.updateMatrixWorld(true);__hp._aerialCam=c;
  },owner.points);await page.waitForTimeout(400);
  await page.screenshot({path:path.join(out,`${phase}-T${tier}-owner.jpg`),type:'jpeg',quality:82});
  await page.evaluate(()=>{
    __hp._aerialCam=null;const h=__hp,render=h.renderer.render;
    window.__passCapture={record:false,frames:[],shots:[]};
    h.renderer.render=function(scene,camera,...rest){const c=__passCapture;if(c.record&&scene===h.scene&&camera===h.camera&&(h.input.forward||h.input.right))c.frames.push({p:h.pState.pos.toArray(),camera:camera.position.toArray(),visible:h.player.group.visible});return render.call(this,scene,camera,...rest);};
    h.hooks.on('rendered',()=>{const c=__passCapture,n=c.frames.length;if(c.record&&n&&n%3===0&&c.shots.at(-1)?.frame!==n)c.shots.push({frame:n,p:h.pState.pos.toArray(),data:h.renderer.domElement.toDataURL('image/jpeg',.75).split(',')[1]});});
  });
  const extra=arg('--routes',''),inspect=arg('--inspect-closures','0')==='1',routes=inspect?[]:extra?JSON.parse(fs.readFileSync(extra)): [owner];
  for(const route of routes)for(const reverse of [false,true]){
    const id=route.id+'_'+(reverse?'reverse':'forward'),points=reverse?route.points.slice().reverse():route.points;
    await page.evaluate(()=>{Object.assign(__passCapture,{record:true,frames:[],shots:[]});});
    const row=await stairInputRoute(page,{id,points},{phone,timeoutMs:45000,tolerance:.13});
    const c=await page.evaluate(()=>{__passCapture.record=false;return __passCapture;});
    row.rendered=c.frames;row.hidden=c.frames.filter(f=>!f.visible).length;row.strip=null;
    if(c.shots.length>=12){
      const shots=Array.from({length:12},(_,i)=>c.shots[Math.round(i*(c.shots.length-1)/11)]);
      const data=await page.evaluate(async frames=>{const images=await Promise.all(frames.map(src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src='data:image/jpeg;base64,'+src;}))),c=document.createElement('canvas'),w=480,h=Math.round(w*images[0].height/images[0].width);c.width=w*4;c.height=h*3;const g=c.getContext('2d');images.forEach((q,i)=>g.drawImage(q,i%4*w,Math.floor(i/4)*h,w,h));return c.toDataURL('image/jpeg',.8).split(',')[1];},shots.map(s=>s.data));
      row.strip=`${phase}-T${tier}-${id}-strip.jpg`;fs.writeFileSync(path.join(out,row.strip),Buffer.from(data,'base64'));row.stripFrames=shots.map(s=>({frame:s.frame,p:s.p}));
    }
    report.routes.push(row);save();console.log('NQPASS1_INPUT '+JSON.stringify({phase,tier,id,pass:row.pass,hidden:row.hidden,frames:row.frames,end:row.end}));
  }
  if(inspect){
    report.inspections=[];
    for(const row of openingInventory(p.ctx).filter(r=>r.closure)){
      const a=row.points[0],b=row.points.at(-1),x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=a.x-b.x,dz=a.z-b.z,L=Math.hypot(dx,dz),nx=dx/L,nz=dz/L;
      const frames=[];
      for(let i=0;i<12;i++){
        const side=i<6?1:-1,u=((i%6)/5-.5),distance=row.id.startsWith('D8')?1.2:2.4;
        const pose={eye:[x+nx*side*distance-nz*u,a.y+1.5,z+nz*side*distance+nx*u],target:[x,a.y+.7,z],fov:row.id.startsWith('D8')?90:65};
        const data=await page.evaluate(async pose=>{
          const T=await import('/lib/three.module.js'),c=new T.PerspectiveCamera(pose.fov,innerWidth/innerHeight,.06,3000);c.position.fromArray(pose.eye);c.lookAt(...pose.target);c.updateMatrixWorld(true);__hp._aerialCam=c;
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return new Promise(r=>{const off=__hp.hooks.on('rendered',()=>{off();r(__hp.renderer.domElement.toDataURL('image/jpeg',.8).split(',')[1]);});});
        },pose);frames.push({pose,data});
      }
      const data=await page.evaluate(async frames=>{const images=await Promise.all(frames.map(src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src='data:image/jpeg;base64,'+src;}))),c=document.createElement('canvas'),w=480,h=Math.round(w*images[0].height/images[0].width);c.width=w*4;c.height=h*3;const g=c.getContext('2d');images.forEach((q,i)=>g.drawImage(q,i%4*w,Math.floor(i/4)*h,w,h));return c.toDataURL('image/jpeg',.82).split(',')[1];},frames.map(f=>f.data));
      const file=`${phase}-T${tier}-${row.id}-inspection.jpg`;fs.writeFileSync(path.join(out,file),Buffer.from(data,'base64'));
      report.inspections.push({id:row.id,file,method:'12 rendered inspection views, six on each side; no traversal claim for a closed area',poses:frames.map(f=>f.pose)});save();
    }
    for(const prefix of ['audit-before','audit-after']){
      const file=path.join(out,`${prefix}-T${tier}.svg`);if(!fs.existsSync(file))continue;
      const data=await page.evaluate(async svg=>{const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0);return c.toDataURL('image/jpeg',.88).split(',')[1];},fs.readFileSync(file,'utf8'));
      fs.writeFileSync(file.replace(/\.svg$/,'.jpg'),Buffer.from(data,'base64'));
    }
  }
  report.complete=true;save();
}catch(e){report.error=e.stack;save();process.exitCode=1;}
finally{await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));if(prior===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=prior;fs.rmSync(tmp,{recursive:true,force:true});save();}
console.log('NQPASS1_GPU '+JSON.stringify({phase,tier,complete:report.complete,gpu:report.gpu,pageErrors:report.pageErrors,consoleErrors:report.consoleErrors,httpErrors:report.httpErrors,error:report.error}));
process.exit(process.exitCode||0);
