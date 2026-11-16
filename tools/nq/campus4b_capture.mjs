// Native, offline game evidence. All servers use ephemeral loopback ports.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {acquireGpu,gpuChromeArgs} from '../qa/gpulock.mjs';
import {PW_URL} from '../qa/pw.mjs';
import {fullWorldRays,frameMeasure,walkRoutes,negativeCrossings,walkStrip} from './campus4af_live.mjs';
import {ownerFrames,composeSheets} from './campus4b_sheets.mjs';
import {NQ_PLAN} from '../../js/lm/thptnq_plan.js';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),opt=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const E=path.resolve(opt('--out','/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B')),root=path.resolve(opt('--root',ROOT));
const phase=opt('--phase','candidate');
const legacyOff=args.includes('--legacy-off');
fs.mkdirSync(E,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const save=(f,d)=>fs.writeFileSync(path.join(E,f),JSON.stringify(d,null,2)+'\n');
let browser,server,release;
try {
  release=await acquireGpu('NQCAMPUS4B '+phase);
  server=http.createServer((req,res)=>{
    try {
      const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
      const f=path.resolve(root,rel);
      if(!f.startsWith(root+path.sep)||rel.split('/').some(p=>p.startsWith('.')))throw Error('path');
      res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');
      res.setHeader('Cache-Control','no-store');
      const data=fs.readFileSync(f);res.end(data);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const tier of [1,3]) {
    const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1,serviceWorkers:'block'});
    await context.addInitScript(()=>{let seed=73041;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const page=await context.newPage(),errors=[],shaderErrors=[],httpMisses=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGL.*error/i.test(m.text()))shaderErrors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)httpMisses.push(new URL(r.url()).pathname);});
    await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&time=13.5&timefreeze=1&perfstatic=1&nq2011=1${legacyOff?'&lmproc=off':''}`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(off=>window.__hp?.teleport&&(off||window.__hp.world?.lmProc?.built?.thptnq),legacyOff,{timeout:240000});
    await page.evaluate(()=>{
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
      __hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);__hp.setTime(13.5/24);__hp.teleport(-211,279,0,.2,.1);
    });
    await page.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:120000});
    if(!legacyOff)await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:180000});
    await page.waitForTimeout(1200);
    await page.evaluate(()=>{
      const counter=window.__nqcDraw={calls:0,byName:{}},r=__hp.renderer,original=r.renderBufferDirect;
      r.renderBufferDirect=function(...args){counter.calls++;const name=args[4]?.name||args[3]?.name||'(unnamed)';counter.byName[name]=(counter.byName[name]||0)+1;return original.apply(this,args);};
      r.domElement.dataset.nqEvidence='1';const css=document.createElement('style');css.textContent='body *{visibility:hidden!important} canvas[data-nq-evidence]{visibility:visible!important}';document.head.append(css);__hp.player.group.traverse(o=>o.layers.set(31));
    });
    const inventory=await page.evaluate(async()=>{
      const hp=__hp,T=await import('/lib/three.module.js'),{LM_POLY}=await import('/js/landmark_polys.js');
      const poly=LM_POLY.thptnq,inside=(x,z)=>{let v=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;};
      const lotBox=new T.Box3().setFromPoints(poly.map(p=>new T.Vector3(p[0],0,p[1])));lotBox.min.y=-100;lotBox.max.y=100;
      const meshes=[],streetTriangles=[];hp.scene.updateMatrixWorld(true);
      const owner=n=>/^lmp_thptnq/.test(n)?'thptnq':/^trees_/.test(n)?'trees.js':/^nq/.test(n)?'NQ props':/fabric|rb_|v[456]_/.test(n)?'fabric':'world/other';
      hp.scene.traverse(o=>{
        if(!o.geometry)return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        const bb=o.geometry.boundingBox.clone(),add=(box,instance)=>{
          if(!box.intersectsBox(lotBox))return;
          meshes.push({name:o.name,owner:owner(o.name),uuid:o.uuid,instance,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,min:box.min.toArray(),max:box.max.toArray(),visible:o.visible,materials:(Array.isArray(o.material)?o.material:[o.material]).map(m=>m?.name)});
        };
        if(o.isInstancedMesh){const M=new T.Matrix4();for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);add(bb.clone().applyMatrix4(M).applyMatrix4(o.matrixWorld),i);}}
        else add(bb.applyMatrix4(o.matrixWorld));
        if(/^(roads|sidewalk)_/.test(o.name)&&!o.isInstancedMesh){
          const pa=o.geometry.attributes.position,ix=o.geometry.index,v=new T.Vector3(),count=ix?.count??pa.count;
          for(let i=0;i<count;i+=3){const P=[0,1,2].map(j=>{v.fromBufferAttribute(pa,ix?ix.getX(i+j):i+j).applyMatrix4(o.matrixWorld);return [v.x,v.z];});
            if(Math.max(...P.map(p=>p[0]))<lotBox.min.x||Math.min(...P.map(p=>p[0]))>lotBox.max.x||Math.max(...P.map(p=>p[1]))<lotBox.min.z||Math.min(...P.map(p=>p[1]))>lotBox.max.z)continue;
            const area=Math.abs((P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0]))/2;
            if(area>1e-8)streetTriangles.push({name:o.name,index:i/3,P});
          }
        }
      });
      const {treeSystem}=await import('/js/trees.js'),treeRecords=treeSystem().recs.filter(t=>inside(t.x,t.z)).map(t=>({x:t.x,z:t.z,h:t.H,r:t.Rr,sp:t.sp,src:t.src}));
      return {tier:hp.tier,gpu:hp.gpu,poly,meshes,treeRecords,streetTriangles,colliders:hp.world.colliders.filter(c=>inside(c.x,c.z)),masses:hp.world.lmMasses.filter(c=>c.ring?.some(p=>inside(...p))),layout:hp.world.lmProc?.layout?.thptnq,planned:hp.world.lmProc?.planned?.thptnq,renderer:hp.renderer.info.render};
    });
    if(inventory.tier!==tier||!/Apple|Metal/i.test(inventory.gpu)||/SwiftShader/i.test(inventory.gpu))throw Error('native tier/GPU mismatch');
    save(phase==='merged'?`inventory_T${tier}.json`:`inventory_${phase}_T${tier}.json`,{...inventory,errors,shaderErrors,httpMisses});
    const measures=[];
    await page.setViewportSize({width:1600,height:1200});
    const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json'))).rows.filter(r=>['N032','N037'].includes(r.id));
    for(const row of cameras) {
      const m=await page.evaluate(async row=>{
        const [x,z]=row.camera,{dir,pitch,roll,hFOV}=row,p=pitch*Math.PI/180,d=dir*Math.PI/180;
        const hp=__hp,T=await import('/lib/three.module.js'),c=new T.PerspectiveCamera(2*Math.atan(Math.tan(hFOV*Math.PI/360)/(4/3))*180/Math.PI,4/3,.1,16000);
        hp.teleport(x,z,0,.1,.1);c.position.set(x,3.6,z);c.lookAt(x+Math.sin(d)*Math.cos(p),3.6+Math.sin(p),z-Math.cos(d)*Math.cos(p));c.rotateZ(roll*Math.PI/180);c.updateMatrixWorld(true);hp._aerialCam=c;
        hp.player.group.visible=false;return {tier:hp.tier,gpu:hp.gpu};
      },row);
      await page.waitForTimeout(300);
      Object.assign(m,await frameMeasure(page));m.camera=row.id;measures.push(m);
      fs.mkdirSync(path.join(E,'frames',phase),{recursive:true});
      await page.screenshot({path:path.join(E,'frames',phase,`${row.id}_T${tier}.jpg`),type:'jpeg',quality:88,timeout:30000});
    }
    save(`scene_${phase}_T${tier}.json`,{measures,errors,shaderErrors});
    const E0=NQ_PLAN.elements,reference={clock:{point:E0.C1.point,centre:E0.C1.centre},gate:{point:E0.G1.point,pedestrian:E0.G1.pedestrian}};
    save(phase==='candidate'?`sightline_T${tier}.json`:`sightline_${phase}_T${tier}.json`,await fullWorldRays(page,reference));
    if(phase==='candidate'){
      if(args.includes('--walk'))save(`live_routes_T${tier}.json`,{tier:inventory.tier,gpu:inventory.gpu,routes:await walkRoutes(page,JSON.parse(fs.readFileSync(path.join(E,'routes.json'))).routes)});
      if(args.includes('--negative'))save(`negative_live_T${tier}.json`,await negativeCrossings(page,E0));
      if(args.includes('--owner'))await ownerFrames(page,E,tier);
      if(tier===3&&args.includes('--clip')){const source=JSON.parse(fs.readFileSync(path.join(E,'walk-source.json')));const route=source.samples.filter((q,i)=>i===0||Math.hypot(q.x-source.samples[i-1].x,q.z-source.samples[i-1].z)>.02).map(q=>[q.x,q.z]);save('walk-summary.json',await walkStrip(page,E,route));fs.renameSync(path.join(E,'owner/B2_di_bo'),path.join(E,'owner/B3_di_bo'));const index=path.join(E,'owner/B3_di_bo/index.html');fs.writeFileSync(index,fs.readFileSync(index,'utf8').replaceAll('B2','B3'));}
    }
    await context.close();
  }
  if(phase==='candidate'&&args.includes('--owner'))await composeSheets(browser,E);
} finally {await browser?.close();if(server)await new Promise(r=>{server.close(r);server.closeAllConnections();});release?.();}
