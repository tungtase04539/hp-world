// Explicit real-GPU acceptance, never launched by the Node test lane.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {PW_URL} from './pw.mjs';
import {acquireGpu} from './gpulock.mjs';
import {decodePng} from './gfx/png.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const BASE = 'aaf1e4182d3a1972cdac279ffc6feb238c4797bf';
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
  '.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const quantile = (values, p) => {const a=values.slice().sort((x,y)=>x-y); return a[Math.floor((a.length-1)*p)];};
const linear = v => (v/=255)<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
export const luminance = rgb => .2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);

// The front-on gate camera gives an affine UV projection onto the captured pixels.
// Text rectangles come from the real drawUiText -> fillText calls, not hand-picked bright pixels.
export function measurePixels(png, projection, operations) {
  const image=decodePng(png), {width,height,data}=image;
  const {origin,dx,dy,textureWidth,textureHeight}=projection;
  const determinant=dx.x*dy.y-dx.y*dy.x;
  assert.ok(Math.abs(determinant)>.01, 'visible, non-degenerate board');
  const ink=operations.map(op=>({...op,values:[]})), background=[], backgroundRgb=[[],[],[]], face=[];
  const corners=[origin,{x:origin.x+dx.x,y:origin.y+dx.y},{x:origin.x+dy.x,y:origin.y+dy.y},
    {x:origin.x+dx.x+dy.x,y:origin.y+dx.y+dy.y}];
  for(let y=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.y))));y<Math.min(height,Math.ceil(Math.max(...corners.map(p=>p.y))));y++) {
    for(let x=Math.max(0,Math.floor(Math.min(...corners.map(p=>p.x))));x<Math.min(width,Math.ceil(Math.max(...corners.map(p=>p.x))));x++) {
      const px=x+.5-origin.x,py=y+.5-origin.y;
      const u=(px*dy.y-py*dy.x)/determinant,v=(dx.x*py-dx.y*px)/determinant;
      if(u<.003||u>.997||v<.003||v>.997)continue;
      const tx=u*textureWidth,ty=v*textureHeight,i=4*(y*width+x),rgb=[data[i],data[i+1],data[i+2]],l=luminance(rgb);
      face.push(l);
      if(v>.80&&v<.95){background.push(l);rgb.forEach((c,i)=>backgroundRgb[i].push(c));}
      for(const op of ink)if(tx>=op.x&&tx<=op.x+op.width&&ty>=op.y&&ty<=op.y+op.height)op.values.push(l);
    }
  }
  assert.ok(background.length>20&&face.length>100, 'board sample coverage');
  const board=quantile(background,.5);
  // P90 inside each measured glyph rectangle reports stroke cores while excluding
  // antialias fringe. Every actual line must supply samples; minima are per line.
  const lines=ink.map(({values,...op})=>({...op,samples:values.length,chalk:quantile(values,.90),
    contrast:values.length?(quantile(values,.90)+.05)/(board+.05):0}));
  const group=kind=>{const rows=lines.filter(op=>op.kind===kind);return {lines:rows.length,
    minContrast:rows.length?Math.min(...rows.map(op=>op.contrast)):0,rows};};
  const rgb=backgroundRgb.map(a=>quantile(a,.5));
  return {board,backgroundRgb:rgb,darkGreen:rgb[1]>=rgb[0]+2&&rgb[1]>=rgb[2]+1&&board<.06,
    peak:face.reduce((a,b)=>Math.max(a,b),0),header:group('header'),messages:group('message'),signatures:group('signature')};
}

export async function capture(argv=process.argv.slice(2)) {
  const get=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
  const phase=get('phase','after'),out=path.resolve(get('out','E/NQTT2G-'+phase));
  const variants=get('variants','pc,phone').split(','),hours=get('hours','10,20').split(',').map(Number);
  const distances=get('distances','6,10,2,9').split(',').map(Number);
  assert.ok(['before','after'].includes(phase));
  fs.mkdirSync(out,{recursive:true});
  process.env.TMPDIR=path.join(out,'tmp');fs.mkdirSync(process.env.TMPDIR,{recursive:true});
  const baseSources=new Map(phase==='before'?['js/nq/yard/decor.js','js/nq/tex/blackboard.js'].map(file=>
    ['/'+file,execFileSync('git',['show',BASE+':'+file],{cwd:ROOT,timeout:30000})]):[]);
  const result={base:BASE,phase,runs:[],errors:[],ok:false};
  const save=()=>fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(result,null,2)+'\n');
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/favicon.ico'){res.writeHead(204).end();return;}
    const file=path.resolve(ROOT,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(ROOT+path.sep)||name.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}
    if(baseSources.has(name)){res.setHeader('Content-Type','text/javascript');res.end(baseSources.get(name));return;}
    fs.stat(file,(error,st)=>{if(error||!st.isFile()){res.writeHead(404).end();return;}
      res.setHeader('Content-Type',MIME[path.extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);});
  });
  let browser,release;
  const deadline=setTimeout(()=>{result.errors.push('capture deadline');void browser?.close();server.closeAllConnections();server.close();},15*60000);
  try {
    release=await acquireGpu('NQTT2G chalk acceptance',180000);
    const {chromium}=await import(PW_URL);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,
      args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    for(const variant of variants) {
      const phone=variant==='phone',tier=phone?1:3,viewport=phone?{width:390,height:844}:{width:1280,height:720};
      const context=await browser.newContext({viewport,deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
      const page=await context.newPage();page.setDefaultTimeout(60000);
      page.on('pageerror',e=>result.errors.push(e.message));
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
      await page.addInitScript(()=>{
        let seed=20112026;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
        const original=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
          if(this.canvas.__nqtt2g){const m=this.measureText(text),size=Number(/([\d.]+)px/.exec(this.font)?.[1]??0);
            this.canvas.__nqtt2g.push({text,x,y,maxWidth,font:this.font,colour:this.fillStyle,
              width:Math.min(m.width,maxWidth??Infinity),height:size*1.28,
              kind:y<40?'header':this.fillStyle==='#f4f4e5'?'message':'signature'});}
          return original.apply(this,arguments);
        };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?qa=1&qaTier=${tier}&nq2011=1&nq2011sync=0&nq2011date=2026-11-20T07:31&nq2011ceremony=flag&time=10:00&timefreeze=1&weather=clear`,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.teleport&&window.__hp?.nq,null,{timeout:120000});
      await page.evaluate(()=>window.__hp.nq.ready);
      await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
      await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('mpSolo')?.click();document.getElementById('startBtn')?.click();window.__hp.pinQuality(true);});
      if(phone&&await page.locator('#rotateDismiss').isVisible())await page.locator('#rotateDismiss').click();
      await page.evaluate(async()=>{
        const hp=window.__hp,{SITE}=await import('/js/nq/site.js'),{yardLayout}=await import('/js/nq/yard/decor.js');
        const display=yardLayout(SITE).display,a=display.yaw*Math.PI/180;
        hp.teleport(display.x+6*Math.sin(a),display.z+6*Math.cos(a),a,0,.1);
      });
      await page.waitForFunction(()=>window.__hp.scene.getObjectByName('nq_yard_messages'),null,{timeout:60000});
      const setup=await page.evaluate(async()=>{
        const hp=window.__hp,{SITE}=await import('/js/nq/site.js'),{yardLayout}=await import('/js/nq/yard/decor.js');
        const {createBlackboard}=await import('/js/nq/tex/blackboard.js'),tables=await import('/js/nq/glue/content.js');
        const {feedBoardLines}=await import('/js/nq/glue/feeds.js');
        const {loadContentTable,contentText,uiFormat}=await import('/js/shared/ui_text.js');
        const vase=await loadContentTable('content/nq/vase.json');
        const chalk=createBlackboard({tier:hp.tier});await chalk.ready;
        chalk.canvas.__nqtt2g=[];
        chalk.update(feedBoardLines({seed:tables.board_seed,templates:tables.board_templates,lang:'vi'}),
          {header:uiFormat(contentText(vase,'yardLine','vi'),{n:18,m:12})});
        const board=hp.scene.getObjectByName('nq_yard_messages');board.material.map.image=chalk.canvas;board.material.map.needsUpdate=true;
        const layout=yardLayout(SITE),gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        window.__nqtt2g={chalk,layout,SITE};
        return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
          operations:chalk.canvas.__nqtt2g,texture:[chalk.canvas.width,chalk.canvas.height],material:{type:board.material.type,
            colour:board.material.color.getHexString(),emissive:board.material.emissive?.getHexString(),intensity:board.material.emissiveIntensity,
            sameMap:board.material.emissiveMap===board.material.map,anisotropy:board.material.map.anisotropy,
            colorSpace:board.material.map.colorSpace,minFilter:board.material.map.minFilter,magFilter:board.material.map.magFilter,
            generateMipmaps:board.material.map.generateMipmaps}};
      });
      assert.equal(setup.tier,tier);assert.match(setup.gpu+' '+setup.renderer,/Apple/);assert.doesNotMatch(setup.renderer,/SwiftShader|llvmpipe|software/i);
      fs.writeFileSync(path.join(out,variant+'-chalk-ops.json'),JSON.stringify(setup.operations,null,2)+'\n');
      for(const hour of hours) {
        const signProjection=await page.evaluate(hour=>{
          const hp=window.__hp,{layout,SITE}=window.__nqtt2g,THREE=hp.THREE,spot=layout.stalls[0],a=spot.yaw*Math.PI/180;
          hp.setTime(hour/24);
          const centre=new THREE.Vector3(spot.x+.946*Math.sin(a),(SITE.groundY??2)+.04+2.39,spot.z+.946*Math.cos(a));
          const cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,3200);
          cam.position.set(centre.x+6*Math.sin(a),centre.y,centre.z+6*Math.cos(a));cam.lookAt(centre);cam.updateMatrixWorld(true);hp._aerialCam=cam;
          const project=(u,v)=>{const p=centre.clone().add(new THREE.Vector3((u-.5)*2.25*Math.cos(a),(.5-v)*.5,-(u-.5)*2.25*Math.sin(a))).project(cam);
            return {x:(p.x+1)/2*innerWidth*devicePixelRatio,y:(1-p.y)/2*innerHeight*devicePixelRatio};};
          const origin=project(0,0),right=project(1,0),bottom=project(0,1);
          return {origin,dx:{x:right.x-origin.x,y:right.y-origin.y},dy:{x:bottom.x-origin.x,y:bottom.y-origin.y},textureWidth:1,textureHeight:1};
        },hour);
        await page.waitForTimeout(1800);
        const signPng=await page.screenshot({path:path.join(out,`${variant}_${hour}h_sign.png`),timeout:30000});
        const signPeak=measurePixels(signPng,signProjection,[]).peak;
        for(const distance of distances) {
        const row={variant,hour,distance,...setup};result.runs.push(row);save();
        const projection=await page.evaluate(({hour,distance})=>{
          const hp=window.__hp,{layout,SITE,chalk}=window.__nqtt2g,{display}=layout,THREE=hp.THREE,a=display.yaw*Math.PI/180;
          hp.setTime(hour/24);
          const cam=new THREE.PerspectiveCamera(distance===2?65:60,innerWidth/innerHeight,.1,3200);
          const centre=new THREE.Vector3(display.x+.065*Math.sin(a),(SITE.groundY??2)+.04+1.7,display.z+.065*Math.cos(a));
          hp.teleport(centre.x+distance*Math.sin(a),centre.z+distance*Math.cos(a),a,0,.1);
          cam.position.set(centre.x+distance*Math.sin(a),centre.y,centre.z+distance*Math.cos(a));cam.lookAt(centre);cam.updateMatrixWorld(true);
          // Reference frame has a 154 x 78 px board centred near (640,298).
          // Close-up moves the board below the unchanged game controls.
          if(distance===9)cam.setViewOffset(innerWidth,innerHeight,0,62,innerWidth,innerHeight);
          if(distance===2)cam.setViewOffset(innerWidth,innerHeight,0,-45,innerWidth,innerHeight);
          hp._aerialCam=cam;hp.camera.position.copy(cam.position);hp.camera.quaternion.copy(cam.quaternion);hp.camera.updateMatrixWorld(true);
          const project=(u,v)=>{const p=centre.clone().add(new THREE.Vector3((u-.5)*2.22*Math.cos(a),(.5-v)*1.13,-(u-.5)*2.22*Math.sin(a))).project(cam);
            return {x:(p.x+1)/2*innerWidth*devicePixelRatio,y:(1-p.y)/2*innerHeight*devicePixelRatio};};
          const origin=project(0,0),right=project(1,0),bottom=project(0,1);
          return {origin,dx:{x:right.x-origin.x,y:right.y-origin.y},dy:{x:bottom.x-origin.x,y:bottom.y-origin.y},
            textureWidth:chalk.canvas.width,textureHeight:chalk.canvas.height,camera:cam.position.toArray(),lookAt:centre.toArray(),fov:cam.fov,view:cam.view};
        },{hour,distance});
        await page.waitForTimeout(1800);
        const file=`${variant}_${hour}h_${distance}m`,png=await page.screenshot({path:path.join(out,file+'.png'),timeout:30000});
        await page.screenshot({path:path.join(out,file+'.jpg'),quality:95,type:'jpeg',timeout:30000});
        row.projection=projection;row.pixels=measurePixels(png,projection,setup.operations);row.signPeak=signPeak;
        row.render=await page.evaluate(()=>({pixelRatio:window.__hp.renderer.getPixelRatio(),exposure:window.__hp.renderer.toneMappingExposure,
          bloom:window.__hp.post.composer?.passes.filter(p=>p.constructor.name==='UnrealBloomPass').map(p=>({enabled:p.enabled,threshold:p.threshold,strength:p.strength}))??[]}));
        row.render.emissiveUpperBound=row.material.intensity*1.18/row.render.exposure;
        row.noBloom=hour!==20||row.render.bloom.every(p=>!p.enabled||row.render.emissiveUpperBound<p.threshold);
        row.gate=distance===6;
        row.pass=row.pixels.header.minContrast>=4.5&&row.pixels.messages.minContrast>=4.5&&row.pixels.darkGreen&&(hour!==20||row.pixels.peak<=signPeak)&&row.noBloom;
        console.log('NQTT2G_PIXELS '+JSON.stringify({phase,variant,hour,distance,header:row.pixels.header.minContrast,messages:row.pixels.messages.minContrast,peak:row.pixels.peak,signPeak,pass:row.pass}));save();
        }
      }
      await context.close();
    }
    const gates=result.runs.filter(r=>r.gate);
    result.ok=result.errors.length===0&&gates.length===variants.length*hours.length&&gates.every(r=>r.pass);save();
  } catch(error) {result.errors.push(error.stack);save();throw error;}
  finally {clearTimeout(deadline);await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));release?.();save();}
  return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)capture().then(result=>{
  console.log('NQTT2G_CAPTURE '+JSON.stringify({phase:result.phase,ok:result.ok,runs:result.runs.length,errors:result.errors}));
  if(result.phase==='after'&&!result.ok)process.exitCode=1;
}).catch(error=>{console.error(error.stack);process.exitCode=1;});
