// Private local evidence only. No asset downloads, deployment or fixed ports.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { acquireGpu, gpuChromeArgs } from '../gpulock.mjs';
import { PW_URL } from '../pw.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf('--' + name); return i < 0 ? fallback : argv[i + 1]; };
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};

// Measure production vertices in the frozen V1 camera, including perspective.
// A large enough source texture does not establish a readable in-frame panel.
export function checkGateSignRatio({pend,info},camera) {
  const B=pend.builders[0],span=id=>{
    const part=info.exterior.parts.find(p=>p.id===id),xs=[];
    if(!part)throw Error('missing production '+id);
    for(const r of part.ranges){const b=B.bufs.get(r.key);for(let i=r.from;i<r.to;i++){
      const p=new camera.position.constructor(...b.p.slice(b.i[i]*3,b.i[i]*3+3)).project(camera);xs.push(p.x);
    }}return Math.max(...xs)-Math.min(...xs);
  };
  const arch=span('gate.arch'),sign=span('gate.name'),ratio=sign/arch;
  if(!Number.isFinite(ratio)||ratio<.4)throw Error('V1 sign panel / arch span must be >= 0.4: '+ratio);
  return {ratio,minimum:.4,pass:true};
}

export async function serve(root = REPO) {
  root = path.resolve(root);
  const missing = new Set();
  const server = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html'; }
    catch { res.writeHead(400).end(); return; }
    if (rel.split('/').includes('..') || rel.includes('\0')) { res.writeHead(403).end(); return; }
    // The QA modules are served from this job; production sources always come
    // from the requested tree, including the pinned BASE snapshot.
    if(rel==='tools/qa/ltstadext/blank'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/css/ui3/fonts.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body></body>');return;}
    const file = rel.startsWith('tools/qa/ltstadext/') ? path.join(REPO, rel) : path.join(root, rel);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.add(rel); res.writeHead(404).end(); return; }
    res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store'});
    const stream = fs.createReadStream(file);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { server, missing, port:server.address().port, origin:`http://127.0.0.1:${server.address().port}`, close:() => new Promise(resolve => server.close(resolve)) };
}

// CI checks real canvas pixels, draw counts and worker/cache publication without
// requiring a host GPU. Native acceptance remains explicit (--gpu), with no
// software fallback; captureRun/perf continue to require the native GPU.
function auditLaunchOptions(chromium, native) {
  return {executablePath:process.env.CHROME_PATH || (native&&process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':chromium.executablePath()),headless:true,
    args:native ? ['--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--ignore-gpu-blocklist',...gpuChromeArgs()]
      : ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']};
}

function checkAuditRenderer(gpu, native) {
  if(typeof gpu!=='string'||!gpu.trim())throw Error('missing WebGL renderer');
  if(native) {
    if(/swiftshader|llvmpipe|software/i.test(gpu))throw Error('native GPU audit required: '+gpu);
    if(process.platform==='darwin'&&!/Apple|Metal/i.test(gpu))throw Error('native Metal GPU audit required: '+gpu);
  } else if(!/swiftshader/i.test(gpu))throw Error('functional SwiftShader renderer required: '+gpu);
}

export async function rasterAudit(root = REPO, {native=false} = {}) {
  const release = native ? await acquireGpu('LTSTADEXT real canvas raster') : () => {};
  let host, browser;
  try {
    host = await serve(root);
    const { chromium } = await import(PW_URL);
    browser = await chromium.launch(auditLaunchOptions(chromium,native));
    const page = await browser.newPage({viewport:{width:640,height:480}, deviceScaleFactor:1}),pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    await page.goto(host.origin + '/tools/qa/ltstadext/blank', {waitUntil:'load'});
    const result = await page.evaluate(async () => {
      await document.fonts.load('700 118px \"Be Vietnam Pro\"','Sân vận động Lạch Tray');await document.fonts.ready;
      const texts=[],draw=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){texts.push(text);return draw.call(this,text,...args);};
      const { makeLachTrayMaterials, exteriorAtlasRegions } = await import('/js/lm/lachtray_materials.js');
      const THREE = await import('/lib/three.module.js');
      const renderer = new THREE.WebGLRenderer();
      const debug = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
      const gpu = debug ? renderer.getContext().getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
      const rows = [];
      for (const tier of [1,3]) {
        const m = makeLachTrayMaterials({THREE,tier,title:'S\u00e2n v\u1eadn \u0111\u1ed9ng L\u1ea1ch Tray'});
        const cv = m.atlas.map.image, ctx = cv.getContext('2d'), scale = cv.width / 2048;
        const [x,y,w,h] = exteriorAtlasRegions.net.map(v => Math.round(v * scale));
        const bytes = ctx.getImageData(x,y,w,h).data;
        let holes = 0;
        for (let i=3;i<bytes.length;i+=4) if (bytes[i]===0) holes++;
        const roof = exteriorAtlasRegions.dugout.map(v=>Math.round(v*scale));
        const rgba = ctx.getImageData(roof[0]+roof[2]/2,roof[1]+roof[3]/2,1,1).data;
        const sign = exteriorAtlasRegions.sign.map(v=>Math.round(v*scale));
        const signData = ctx.getImageData(...sign).data;
        let ink=0;
        for(let i=0;i<signData.length;i+=4) if(signData[i]>signData[i+1]*1.5&&signData[i]>100&&signData[i+3])ink++;
        const em=m.atlas.emissiveMap.image,eb=em.getContext('2d').getImageData(0,0,em.width,em.height).data;let emissionOutside=0,emissionPixels=0;
        for(let y=0;y<em.height;y++)for(let x=0;x<em.width;x++){const i=(y*em.width+x)*4;if(eb[i]||eb[i+1]||eb[i+2]){emissionPixels++;if(x<64||x>=80||y<48||y>=64)emissionOutside++;}}
        rows.push({tier,width:cv.width,height:cv.height,netHoles:holes/(bytes.length/4),dugoutAlpha:rgba[3]/255,signInk:ink,
          netDepthWrite:m.atlas.depthWrite,emissiveIntensity:m.atlas.emissiveIntensity,emissionPixels,emissionOutside});
      }
      const {default:stadium,terraces}=await import('/js/lm/svd_lachtray.js');
      const {makeCtx,TARGETS}=await import('/js/lm/index.js');
      const {groundHeightNoDeck}=await import('/js/terrain.js');
      const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);
      stadium.build(k);const seat=pend.builders[0].custom.get('stadium_seats').m.map.image,sc=seat.getContext('2d');
      const name='LẠCH TRAY',full=sc.measureText(name).width,sx=Math.min(1,970/full),left=512-full*sx/2;
      const cells=[...name].flatMap((letter,i)=>letter===' '?[]:[{letter,x0:Math.floor(left+sc.measureText(name.slice(0,i)).width*sx),x1:Math.ceil(left+sc.measureText(name.slice(0,i+1)).width*sx)-1}]);
      const glyphs=()=>{
        const pixels=sc.getImageData(0,384,1024,384).data,columns=[];let red=0,blue=0,paint=0;
        for(let x=0;x<1024;x++){let min=Infinity,max=-Infinity,n=0;
          for(let y=0;y<384;y++){const i=(y*1024+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
            if(pixels[i+3]&&r>220&&g>220&&b>220){n++;min=Math.min(min,y);max=Math.max(max,y);}
            else if(pixels[i+3]){paint++;if(r>g*1.15&&r>b*1.1)red++;if(g>r*1.1||b>r*1.1)blue++;}
          }columns.push(n>1?{x,min,max}:null);
        }
        const runs=[];let run=null;for(const c of columns){if(c){if(!run)run={x0:c.x,x1:c.x,y0:c.min,y1:c.max};run.x1=c.x;run.y0=Math.min(run.y0,c.min);run.y1=Math.max(run.y1,c.max);}else if(run){runs.push(run);run=null;}}if(run)runs.push(run);
        const letters=cells.map(cell=>{const cols=columns.slice(cell.x0,cell.x1+1).filter(Boolean);return {...cell,y0:cols.length?Math.min(...cols.map(c=>c.min)):null,y1:cols.length?Math.max(...cols.map(c=>c.max)):null,ink:cols.length};});
        return {runs,letters,redPink:red/paint,greenBlue:blue/paint};
      };
      const palette=glyphs(),E=terraces.find(t=>t.id==='E'),camera=new THREE.PerspectiveCamera(60,4/3,.1,16000);
      camera.position.set(691,groundHeightNoDeck(691,668)+5,668);camera.lookAt(762,groundHeightNoDeck(762,589)+10,589);camera.updateMatrixWorld(true);
      const projected=palette.letters.map(run=>{
        const u=E.u1-(run.x0+run.x1)/2/1024*(E.u1-E.u0);
        const screen=y=>{const height=3.2+(384-y)/384*8.2,row=E.rows.reduce((a,b)=>Math.abs(a.y-height)<Math.abs(b.y-height)?a:b),d=(row.d0+row.d1)/2,c=Math.cos(E.frame.th),s=Math.sin(E.frame.th);return new THREE.Vector3(E.frame.ox+u*c+d*s,height,E.frame.oz-u*s+d*c).project(camera);};
        return Math.abs(screen(run.y0).y-screen(run.y1).y)*600;
      });
      if(palette.letters.length){const r=palette.letters[0];sc.fillStyle='#e65a79';sc.fillRect(r.x0,384,r.x1-r.x0+1,384);}
      const mutationGlyphCount=glyphs().letters.filter(c=>c.ink>0).length;
      CanvasRenderingContext2D.prototype.fillText=draw;renderer.dispose();
      return {gpu,rows,texts,palette,glyphProjectedPixels:projected,mutationGlyphCount};
    });
    checkAuditRenderer(result.gpu,native);result.backend=native?'native':'swiftshader';
    result.scenes=[];
    const v3=JSON.parse(fs.readFileSync(path.join(REPO,'tests/fixtures/ltstadext/survey.json'))).followupCalibration.views.find(v=>v.id==='V3');
    for(const tier of [1,3]){
      await page.goto(host.origin+'/tools/qa/ltstadext/blank?qa=1&qaTier='+tier+'&quality='+(tier===1?'lite':'full'),{waitUntil:'load'});
      result.scenes.push(await page.evaluate(async({tier,pose})=>{
        await document.fonts.load('700 118px \"Be Vietnam Pro\"','Sân vận động Lạch Tray');await document.fonts.ready;
        const T=await import('/lib/three.module.js'),{default:stadium}=await import('/js/lm/svd_lachtray.js'),{makeCtx,TARGETS}=await import('/js/lm/index.js'),{groundHeightNoDeck}=await import('/js/terrain.js');
        const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);stadium.build(k);
        const scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x888888,2));
        const built=pend.builders[0].flush(scene,'lmp_svd_lachtray'),camera=new T.OrthographicCamera(-300,300,300,-300,.1,1000);
        camera.position.set(720,400,680);camera.up.set(0,0,-1);camera.lookAt(720,0,680);camera.updateMatrixWorld(true);
        const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(64,64);renderer.render(scene,camera);
        const counts={...renderer.info.render};
        const drawOrder=[],v3=new T.PerspectiveCamera(pose.fov,4/3,.1,16000);v3.position.fromArray(pose.eye);v3.lookAt(...pose.target);v3.rotateZ(pose.roll||0);v3.updateMatrixWorld(true);
        for(const m of built.meshes)m.onBeforeRender=()=>drawOrder.push(m.name);renderer.render(scene,v3);
        const singlePass=['stadium_rail','stadium_lamps'].map(key=>{const copy=pend.builders[0].custom.get(key).m.clone();copy.map=null;copy.emissiveMap=null;const decoded=new T.MaterialLoader().parse(copy.toJSON());const row={key,source:copy.forceSinglePass,hydrated:decoded.forceSinglePass};copy.dispose();decoded.dispose();return row;});
        for(const m of built.meshes)m.geometry.dispose();renderer.dispose();
        return {tier,actualTier:k.tier,counts,bucketCount:built.calls.length,singlePass,v3DrawOrder:drawOrder};
      },{tier,pose:v3}));
    }
    result.pageErrors=pageErrors;return result;
  } finally { await browser?.close(); await host?.close(); release(); }
}

export async function workerAudit(root = REPO, {native=false} = {}) {
  const release=native?await acquireGpu('LTSTADEXT real worker/cache publication'):()=>{};
  let host,browser;
  try{
    host=await serve(root);const {chromium}=await import(PW_URL);
    browser=await chromium.launch(auditLaunchOptions(chromium,native));
    const context=await browser.newContext({viewport:{width:640,height:480},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage(),rows=[],pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    for(const tier of [1,3])for(const cache of ['cold','warm']){
      await page.goto(host.origin+'/tools/qa/ltstadext/blank?qa=1&qaTier='+tier+'&quality='+(tier===1?'lite':'full')+'&lmproc=only:svd_lachtray',{waitUntil:'load'});
      rows.push(await page.evaluate(async({tier,cache})=>{
        const T=await import('/lib/three.module.js'),{buildProcLandmarks}=await import('/js/lm/index.js'),{makeDeckIndex}=await import('/js/bridges.js'),{groundHeightNoDeck}=await import('/js/terrain.js');
        const scene=new T.Scene(),colliders=[],solids=[];
        const LT=(t,o)=>[478+.7586*t+.6518*o,624+.6518*t-.7586*o],th=Math.atan2(-.6518,.7586);
        for(const t of [150,240]){const[x,z]=LT(t+27,26);for(const d of [-18,0,18])colliders.push({x:x+d*Math.cos(th),z:z-d*Math.sin(th),r:10});}
        const[x,z]=LT(188,9);for(const d of [-13,13,-19,19])colliders.push({x:x+d*Math.cos(th),z:z-d*Math.sin(th),r:Math.abs(d)===13?1.6:1.1});
        for(const name of ['dl_svd_khandai150','dl_svd_khandai240','dl_svd_cong','stadium_fence','neighbor']){const g=new T.Group();g.name=name;scene.add(g);}
        const world={decks:makeDeckIndex([]),lmMasses:[],facadeMats:[],farHideList:[]};
        const state=await buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck,colliders,lmSolids:solids,
          addCollider:(x,z,r)=>colliders.push({x,z,r}),lmSolid:(ring,key)=>solids.push({ring,key})});
        state.releaseIdle?.();await state.done;
        const meshes=[];scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
        const atlases=[];
        for(const m of meshes)if(m.material.map){const im=m.material.map.image,c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
          const digest=await crypto.subtle.digest('SHA-256',g.getImageData(0,0,c.width,c.height).data);atlases.push({name:m.name,width:c.width,height:c.height,sha:[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')});}
        const camera=new T.OrthographicCamera(-300,300,300,-300,.1,1000);camera.position.set(720,400,680);camera.up.set(0,0,-1);camera.lookAt(720,0,680);
        const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(64,64);renderer.render(scene,camera);const counts={...renderer.info.render};
        const debug=renderer.getContext().getExtension('WEBGL_debug_renderer_info'),gpu=renderer.getContext().getParameter(debug.UNMASKED_RENDERER_WEBGL);
        const rail=meshes.find(m=>m.name==='lmp_svd_lachtray_stadium_rail').material;
        for(const m of world.facadeMats)m.emissiveIntensity=.95;
        const railState={depthWrite:rail.depthWrite,forceSinglePass:rail.forceSinglePass,emissiveIntensity:rail.emissiveIntensity};
        renderer.dispose();return {tier,cache,gpu,fallback:state.fallback,error:state.error||null,built:state.built.svd_lachtray,atlases,counts,railState,
          retained:['stadium_fence','neighbor'].every(name=>!!scene.getObjectByName(name)),terraces:world.decks.terraces.length,seats:state.seats.svd_lachtray.length,
          solids:solids.length,camSlabs:world.camSlabs};
      },{tier,cache}));
    }
    for(const row of rows){checkAuditRenderer(row.gpu,native);row.backend=native?'native':'swiftshader';row.pageErrors=pageErrors;}return rows;
  }finally{await browser?.close();await host?.close();release();}
}

// Unlike the isolated atlas check, this includes retained trees, cars and
// fabric. BASE uses its own frozen camera, never the candidate calibration.
export async function gateVisibilityAudit(root=REPO,{native=false,out=null}={}) {
  const survey=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/ltstadext/survey.json')));
  const calibration=survey.g2Calibration||survey.followupCalibration;
  const pose=calibration.views.find(v=>v.id==='V1'),rows=[];
  let host,game;
  try {
    host=await serve(root);
    const {openGame}=await import('../launch.mjs');
    for(const tier of [1,3]) {
      game=await openGame({port:host.port,quality:tier===1?'lite':'full',viewport:{width:1600,height:1200},deviceScaleFactor:1,
        software:!native,chromeArgs:native&&process.platform==='darwin'?['--use-angle=metal']:[],seed:calibration.seed,blockServiceWorkers:true,
        extra:`&qaTier=${tier}&perfstatic=1&timefreeze=1&time=13:00&weather=clear&traffic=off&aq=0&server=off&assetsrc=local`,
        beforeNavigate:async page=>{await page.route('**/*',route=>route.request().url().startsWith(host.origin)||/^(blob|data):/.test(route.request().url())?route.continue():route.abort());}});
      checkAuditRenderer(game.gpu,native);
      if(!game.hpReadyMs||game.tier!==tier)throw Error('V1 world boot/tier gate failed');
      await game.cleanUI();
      await game.pg.evaluate(async v=>{
        const hp=window.__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality();
        hp.teleport(v.eye[0],v.eye[2],0,0,.1);hp.camOcclusion(false);hp.player.group.visible=false;
        const freeze=()=>{hp.camera.position.fromArray(v.eye);hp.camera.up.set(0,1,0);hp.camera.fov=v.fov;hp.camera.aspect=4/3;hp.camera.lookAt(...v.target);hp.camera.rotateZ(v.roll||0);hp.camera.updateProjectionMatrix();hp.camera.updateMatrixWorld(true);};
        hp.hooks.on('camera',freeze);freeze();
      },pose);
      await game.pg.waitForTimeout(1500);
      const row=await game.pg.evaluate(async pose=>{
        const hp=window.__hp,T=await import('/lib/three.module.js');
        const {default:stadium}=await import('/js/lm/svd_lachtray.js'),{makeCtx,TARGETS}=await import('/js/lm/index.js'),{groundHeightNoDeck}=await import('/js/terrain.js');
        const {projectedVisibility,renderedWorldFrame}=await import('/tools/qa/ltstadext/visibility.mjs');
        const subject=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);
        subject.info=stadium.build(subject.k);
        const atlasDigest=async()=>{
          const maps=new Set();hp.scene.traverse(o=>{if(o.name.startsWith('lmp_svd_lachtray')&&/stadium_rail/.test(o.name)&&o.material?.map)maps.add(o.material.map);});
          return Promise.all([...maps].map(async map=>{const c=document.createElement('canvas');c.width=map.image.width;c.height=map.image.height;const g=c.getContext('2d');g.drawImage(map.image,0,0);const hash=await crypto.subtle.digest('SHA-256',g.getImageData(0,0,c.width,c.height).data);return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');}));
        };
        const before=await atlasDigest();
        const measure=()=>projectedVisibility({THREE:T,renderer:hp.renderer,scene:hp.scene,camera:hp.camera,subject,ties:pose.ties,frame:(w,h)=>renderedWorldFrame(hp,w,h)});
        const visible=await measure();
        const blocker=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:1,depthWrite:false}));
        const direction=new T.Vector3();hp.camera.getWorldDirection(direction);
        blocker.position.copy(hp.camera.position).addScaledVector(direction,1);blocker.quaternion.copy(hp.camera.quaternion);blocker.updateMatrixWorld(true);hp.scene.add(blocker);
        const blocked=await measure();hp.scene.remove(blocker);blocker.geometry.dispose();blocker.material.dispose();
        const map=subject.pend.builders[0].custom.get('stadium_rail').m.map;
        const blank=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);blank.needsUpdate=true;
        subject.pend.builders[0].custom.get('stadium_rail').m.map=blank;
        let erased;try{erased=await measure();}finally{subject.pend.builders[0].custom.get('stadium_rail').m.map=map;blank.dispose();}
        const restored=await measure();
        const after=await atlasDigest();
        return {visible,blocked,erased,restored,atlasUnchanged:JSON.stringify(before)===JSON.stringify(after),actualTier:hp.tier,gpu:hp.gpu,position:hp.camera.position.toArray(),cameraMatrix:hp.camera.matrixWorld.toArray()};
      },pose);
      if(out){fs.mkdirSync(out,{recursive:true});await game.pg.waitForTimeout(100);await game.pg.screenshot({path:path.join(out,'gate-T'+tier+'.png')});}
      rows.push({tier,backend:native?'native':'swiftshader',...row,errors:[...game.errors]});
      await game.close();game=null;
    }
    return rows;
  }finally{await game?.close();await host?.close();}
}

export async function captureRun(options={}) {
  const root = path.resolve(options.root||arg('root', REPO)), out = path.resolve(arg('out', '/Users/macstudio/hp-world-work/jobs-out/LTSTADEXT'));
  const label = options.label||arg('label','final'), tier = +(options.tier??arg('tier','3'));
  const cameras = JSON.parse(fs.readFileSync(arg('cameras', path.join(out,'cameras.json'))));
  const target = path.join(out, label + '-T' + tier); fs.mkdirSync(target,{recursive:true});
  const report = {root,label,tier,views:[],errors:[],httpErrors:[],started:new Date().toISOString()};
  const sourceHashes=()=>Object.fromEntries(['svd_lachtray.js','lachtray_exterior.js','lachtray_materials.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,'js/lm',file))).digest('hex')]));
  report.sourceHashes=sourceHashes();
  const save = () => fs.writeFileSync(path.join(target,'capture.json'), JSON.stringify(report,null,2)+'\n');
  let host, game;
  try {
    host = await serve(root); report.port = host.port; save();
    const { openGame } = await import('../launch.mjs');
    game = await openGame({port:host.port,quality:tier===1?'lite':'full',viewport:{width:cameras.width,height:cameras.height},deviceScaleFactor:1,chromeArgs:['--use-angle=metal'],
      seed:cameras.seed, blockServiceWorkers:true, extra:`&qaTier=${tier}&perfstatic=1&timefreeze=1&time=${options.time||arg('time',cameras.time)}&weather=clear&traffic=off&aq=0&server=off&assetsrc=local`,
      beforeNavigate:async page => {
        await page.route('**/*',route=>route.request().url().startsWith(host.origin)||/^(blob|data):/.test(route.request().url())?route.continue():route.abort());
        page.on('response',r=>{if(r.status()>=400)report.httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
      }});
    report.gpu = game.gpu; report.actualTier = game.tier; report.readyMs = game.hpReadyMs; save();
    if (!game.hpReadyMs || game.tier!==tier) throw Error('world boot/tier gate failed');
    if (/swiftshader|llvmpipe|software/i.test(game.gpu) || !/Apple|Metal/i.test(game.gpu)) throw Error('native Metal GPU required');
    await game.cleanUI();
    await game.pg.addStyleTag({content:'body > :not(canvas) { visibility:hidden !important; } canvas { visibility:visible !important; }'});
    await game.pg.evaluate(async () => { const hp=window.__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.player.group.visible=false;hp.pinQuality(); });
    await game.pg.evaluate(()=>window.__hp.gfx.stats.start({capacity:8192}));
    await game.pg.waitForTimeout(1000);
    const ids=options.views||(arg('view')?arg('view').split(','):null);
    const views=ids?cameras.views.filter(v=>ids.includes(v.id)):cameras.views;
    for (const view of views) {
      await game.pg.evaluate(v => {
        const hp=window.__hp;hp.teleport(v.eye[0],v.eye[2],0,0,.1);hp.camOcclusion(false);hp.player.group.visible=false;
        window.__ltstadPose=v;
        const pose=()=>{const v=window.__ltstadPose;hp.camera.position.fromArray(v.eye);hp.camera.fov=v.fov;hp.camera.aspect=4/3;hp.camera.up.set(0,1,0);hp.camera.lookAt(...v.target);hp.camera.rotateZ(v.roll||0);hp.camera.updateProjectionMatrix();hp.camera.updateMatrixWorld(true);};
        window.__ltstadOff?.();
        if(hp.hooks?.on)window.__ltstadOff=hp.hooks.on('camera',pose);
        else {
          const r=hp.renderer,original=r.render.bind(r);
          if(!window.__ltstadRender){window.__ltstadRender=original;r.render=function(s,c){if(c===hp.camera)pose();return original(s,c);};}
        }
        pose();
      },view);
      await game.pg.waitForTimeout(2000);
      const metadata = await game.pg.evaluate(async view => {
        const hp=window.__hp,meshes=[],materialStates=[];
        hp.scene.traverse(o=>{if(o.name?.startsWith('lmp_svd_lachtray')||o.name?.startsWith('dl_svd_')){meshes.push({name:o.name,type:o.type});if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])materialStates.push({mesh:o.name,depthWrite:m.depthWrite,transparent:m.transparent,emissive:m.emissive?.getHex(),emissiveIntensity:m.emissiveIntensity});}});
        const T=hp.camera.position.constructor,photoTies=(view.ties||[]).map(t=>{const p=new T(...t.world).project(hp.camera);return {id:t.id,errorDiagonal:Math.hypot(((p.x+1)/2-t.photo[0])*4,((1-p.y)/2-t.photo[1])*3)/5};});
        const THREE=await import('/lib/three.module.js'),{default:stadium}=await import('/js/lm/svd_lachtray.js'),{makeCtx,TARGETS}=await import('/js/lm/index.js'),{groundHeightNoDeck}=await import('/js/terrain.js');
        const {projectedVisibility,renderedWorldFrame}=await import('/tools/qa/ltstadext/visibility.mjs');
        const subject=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:{lmMasses:[],facadeMats:[]},LAND_H:2,groundHeightNoDeck},null);subject.info=stadium.build(subject.k);
        const visibility=await projectedVisibility({THREE,renderer:hp.renderer,scene:hp.scene,camera:hp.camera,subject,ties:view.ties,frame:(w,h)=>renderedWorldFrame(hp,w,h)});
        return {tier:hp.tier,gpu:hp.gpu,position:hp.camera.position.toArray(),fov:hp.camera.fov,cameraMatrix:hp.camera.matrixWorld.toArray(),photoTies,visibility,publication:hp.world.lmProc.built.svd_lachtray,meshes,materialStates,
          publicationState:{complete:hp.world.lmProc.complete,fallback:hp.world.lmProc.fallback,cache:hp.world.lmProc.cache,pending:hp.world.lmProc.pending,error:hp.world.lmProc.error},nightMaterials:hp.world.facadeMats.filter(m=>[0x585858,0x36414d,0xbec4cc,0xe0efff].includes(m.emissive?.getHex())).map(m=>({emissive:m.emissive.getHex(),intensity:m.emissiveIntensity})),render:hp.gfx.stats.sample(),memory:{...hp.renderer.info.memory},programKeys:hp.renderer.info.programs.map(p=>p.cacheKey)};
      },view);
      await game.pg.waitForTimeout(100);
      await game.pg.screenshot({path:path.join(target,view.id+'.png')});
      if (options.perf||argv.includes('--perf')) metadata.perf = await game.pg.evaluate(async ({warmMs,sampleMs}) => {
        const hp=window.__hp,stats=hp.gfx.stats;
        await new Promise(resolve=>setTimeout(resolve,warmMs));
        const samples=[],start=performance.now();let last=-1;
        const off=hp.hooks.on('rendered',()=>{const s=stats.sample();if(s&&s.id!==last&&s.at>=start){last=s.id;samples.push(s);}});
        try{await new Promise(resolve=>setTimeout(resolve,sampleMs));}finally{off();}
        if(samples.length<30)throw Error('insufficient rendered frames');
        return {warmMs,sampleMs:performance.now()-start,samples,tier:hp.tier,gpu:hp.gpu,
          textures:hp.renderer.info.memory.textures,programKeys:hp.renderer.info.programs.map(p=>p.cacheKey)};
      },{warmMs:10000,sampleMs:options.sampleMs??30000});
      report.views.push({id:view.id,...metadata});save();console.log('LTSTADEXT_VIEW '+JSON.stringify({label,tier,id:view.id,frames:metadata.perf?.samples.length}));
    }
    report.errors.push(...game.errors);report.missing=[...host.missing];report.complete=true;report.sourceHashesEnd=sourceHashes();
    if(JSON.stringify(report.sourceHashes)!==JSON.stringify(report.sourceHashesEnd))throw Error('production source changed during capture');save();
    if(report.errors.length||report.httpErrors.length)process.exitCode=1;
  } catch(error) {report.fatal=error.stack;save();process.exitCode=1;}
  finally {await game?.close();await host?.close();if(game)report.errors=[...game.errors];if(host)report.missing=[...host.missing];report.ended=new Date().toISOString();save();}
  if(report.errors.length||report.httpErrors.length||report.fatal)process.exitCode=1;
  console.log('LTSTADEXT_CAPTURE '+JSON.stringify({label,tier,views:report.views.length,errors:report.errors.length,httpErrors:report.httpErrors.length,fatal:report.fatal?.split('\n')[0]}));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if (argv.includes('--raster')) {
    const result=await rasterAudit(path.resolve(arg('root',REPO)),{native:argv.includes('--gpu')});
    if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(result,null,2)+'\n');
    console.log('LTSTADEXT_RASTER '+JSON.stringify(result));
  } else if(argv.includes('--gate')){
    const rows=await gateVisibilityAudit(path.resolve(arg('root',REPO)),{native:argv.includes('--gpu'),out:arg('out',null)});
    if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(rows,null,2)+'\n');
    console.log('LTSTADEXTG2_GATE '+JSON.stringify(rows));
    if(rows.some(r=>!r.visible.pass||r.visible.visibleTieCount<4||r.blocked.pass||r.erased.pass||!r.restored.pass||!r.atlasUnchanged))process.exitCode=1;
  } else if(argv.includes('--worker')){
    const rows=await workerAudit(path.resolve(arg('root',REPO)),{native:argv.includes('--gpu')});
    if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(rows,null,2)+'\n');
    console.log('LTSTADEXT_WORKER '+JSON.stringify(rows.map(r=>({tier:r.tier,cache:r.cache,fallback:r.fallback,cacheHit:r.built.cacheHit,calls:r.counts.calls,tris:r.counts.triangles}))));
  } else if(argv.includes('--perf-matrix')){
    const base=path.resolve(arg('base-root','/Users/macstudio/hp-world-work/jobs-out/LTSTADEXT/base'));
    for(const tier of [1,3]){
      for(let repeat=0;repeat<3;repeat++)await captureRun({root:base,label:'noise-'+repeat,tier,views:['V1','V6','V8'],perf:true,sampleMs:30000});
      for(let pair=0;pair<4;pair++)for(const side of pair%2?['final','base']:['base','final'])await captureRun({root:side==='base'?base:REPO,label:'pair-'+pair+'-'+side,tier,views:['V1','V6','V8'],perf:true,sampleMs:30000});
    }
  } else await captureRun();
}
