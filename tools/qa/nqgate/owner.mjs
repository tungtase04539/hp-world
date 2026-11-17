// Offline owner evidence only. Run through tools/qa/gpulock.mjs on native Metal.
// Reference photos are read only for the last panel of the private sheets.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const args=process.argv.slice(2),opt=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const OUT=path.resolve(opt('--out',path.join(ROOT,'E'))),BASE=path.resolve(opt('--base',path.join(ROOT,'E/base')));
const walkOnly=args.includes('--walk-only'),sheetsOnly=args.includes('--sheets-only');
const allowSoftware=args.includes('--allow-software')||process.env.NQGATE_ALLOW_SOFTWARE==='1';
const polish=args.includes('--polish'),baseRef=opt('--base-ref','d5d3464759205afd2d73020cf5d58c1bb8a2a3fa');
const versions=args.includes('--after-only')?['after']:['before','after'],tiers=opt('--tiers','3,1').split(',').map(Number),nightOnly=args.includes('--night-only');
fs.mkdirSync(path.join(OUT,'owner'),{recursive:true});fs.mkdirSync(path.join(OUT,'frames'),{recursive:true});fs.mkdirSync(path.join(OUT,'tmp'),{recursive:true});
process.env.TMPDIR=opt('--tmp-dir',path.join(OUT,'tmp'));
const result=walkOnly||sheetsOnly?JSON.parse(fs.readFileSync(path.join(OUT,'native.json'))):{base:baseRef,at:new Date().toISOString(),runs:[],frames:[],photosReferenceOnly:true};
result.allowSoftware=allowSoftware;
result.ok=false;
const save=()=>fs.writeFileSync(path.join(OUT,'native.json'),JSON.stringify(result,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const servers=[];
async function serve(overlay){
  const server=http.createServer((req,res)=>{
    try{
      const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
      assert.ok(!rel.split('/').some(p=>p.startsWith('.')||p==='E'));
      let file=path.resolve(overlay,rel);assert.ok(file.startsWith(overlay+path.sep));
      if(!fs.existsSync(file))file=path.resolve(ROOT,rel);assert.ok(file.startsWith(ROOT+path.sep));
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});servers.push(server);
  return 'http://127.0.0.1:'+server.address().port;
}
const g=NQ_PLAN.elements.G1,t=g.facing_deg*Math.PI/180,U=[Math.cos(t),Math.sin(t)],V=[-U[1],U[0]];
const world=(u,v,y)=>[g.point[0]+U[0]*u+V[0]*v,2+y,g.point[1]+U[1]*u+V[1]*v];
const views={
  B2_street:{size:[1600,1000],eye:world(0,-10.5,1.65),target:world(0,0,2.35),fov:55},
  B3_big:{size:[900,1200],eye:world(0,-5.8,1.65),target:world(0,0,2.20),fov:67},
  B3_small_n:{size:[900,1200],eye:world(-g.pedestrianOffset,-3.9,1.65),target:world(-g.pedestrianOffset,0,1.67),fov:51},
};
// Camera is 1.50 m normal to the north big leaf, at a 1.65 m eye height.
const c=Math.cos(65*Math.PI/180),s=Math.sin(65*Math.PI/180),leaf=[7.54-9.6+.75*c,.02+.75*s];
views.B3_ornament_1m5={size:[1000,1000],eye:world(leaf[0]+1.5*s,leaf[1]-1.5*c,1.65),target:world(...leaf,1.06),fov:62};
let browser;
try{
  const origins={before:await serve(BASE),after:await serve(ROOT)};
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,timeout:120000,args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  for(const version of (sheetsOnly?[]:walkOnly?['after']:versions))for(const tier of (walkOnly?[3]:tiers)){
    console.log('NQGATE1_NATIVE boot '+version+' T'+tier);
    const context=await browser.newContext({viewport:{width:900,height:1200},deviceScaleFactor:1,serviceWorkers:'block'});
    await context.addInitScript(()=>{let seed=17112026;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
    const origin=origins[version];await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    const sourceRoot=version==='before'?BASE:ROOT;
    const sourceHashes=Object.fromEntries(['thptnq_campus.js','thptnq_campus_materials.js','thptnq_detail.js'].map(name=>[name,createHash('sha256').update(fs.readFileSync(path.join(sourceRoot,'js/lm',name))).digest('hex')]));
    const page=await context.newPage(),run={version,tier,sourceHashes,pageErrors:[],shaderErrors:[],missing:[]};result.runs.push(run);save();
    page.on('pageerror',e=>run.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGL.*error/i.test(m.text()))run.shaderErrors.push(m.text());});
    page.on('response',r=>{if(r.status()>=400)run.missing.push(new URL(r.url()).pathname);});
    await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&time=13.5&timefreeze=1&perfstatic=1&nq2011=1&schools2011=0`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.__hp?.teleport&&__hp.world?.lmProc?.built?.thptnq,null,{timeout:240000});
    await page.evaluate(()=>{
      for(const d of document.querySelectorAll('dialog[open]'))d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
      __hp.pinQuality(true);__hp.setPR(1);__hp.weather.force('clear',true);__hp.setTime(13.5/24);__hp.teleport(-190,274,0,.1,.1);
    });
    await page.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:120000});
    await page.waitForFunction(()=>__hp.world.lmProc.complete,null,{timeout:180000});
    Object.assign(run,await page.evaluate(()=>{
      const hp=__hp;hp.renderer.domElement.dataset.nqgateEvidence='1';const css=document.createElement('style');css.textContent='body *{visibility:hidden!important}canvas[data-nqgate-evidence]{visibility:visible!important}';document.head.append(css);
      hp.player.group.traverse(o=>o.layers.set(31));
      const meshes=[];hp.scene.traverse(o=>{if(o.geometry&&/^lmp_thptnq/.test(o.name))meshes.push({name:o.name,tris:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,material:o.material?.name});});
      return {actualTier:hp.tier,gpu:hp.gpu,meshes};
    }));
    assert.equal(run.actualTier,tier);
    run.nativeGpu=/Apple|Metal/i.test(run.gpu)&&!/SwiftShader|llvmpipe|D3D11/i.test(run.gpu);
    if(!allowSoftware){assert.match(run.gpu,/Apple|Metal/i);assert.doesNotMatch(run.gpu,/SwiftShader|llvmpipe|D3D11/i);}
    save();
    if(walkOnly){
      const {walkRoutes}=await import('../nqcampus/live_evidence.mjs'),{routes}=JSON.parse(fs.readFileSync(path.join(OUT,'gate_routes.json')));
      const rows=await walkRoutes(page,routes);fs.writeFileSync(path.join(OUT,'gate_walk.json'),JSON.stringify({tier:run.actualTier,gpu:run.gpu,method:'production setJoystick / pState physics; no teleport after initial route spawn',rows},null,2)+'\n');
      assert.ok(rows.every(r=>r.error===null),JSON.stringify(rows.map(({id,error,reached,waypoints})=>({id,error,reached,waypoints}))));run.walkOnly=true;
      console.log('NQGATE1_LIVE_ROUTES '+JSON.stringify(rows.map(({id,error,reached,waypoints})=>({id,error,reached,waypoints}))));await context.close();save();continue;
    }
    async function shot(name,view,night=false,phone=false){
      const size=phone?[390,844]:view.size;await page.setViewportSize({width:size[0],height:size[1]});
      await page.evaluate(async({view,size,night})=>{
        const T=await import('/lib/three.module.js'),hp=__hp,cam=new T.PerspectiveCamera(view.fov,size[0]/size[1],.05,16000);
        cam.position.fromArray(view.eye);cam.lookAt(...view.target);cam.updateMatrixWorld(true);hp._aerialCam=cam;hp.setTime((night?22.5:view.hour??13.5)/24);
      },{view,size,night});
      await page.waitForTimeout(700);
      const file=`${name}_${version}_T${tier}${night?'_night':''}${phone?'_phone':''}.jpg`;
      await page.screenshot({path:path.join(OUT,'frames',file),type:'jpeg',quality:94,timeout:30000});
      result.frames.push({file,version,tier,size,view,night,phone,phoneMode:phone?'390px viewport, TIER 1 forced; not a physical phone':null});save();console.log('NQGATE1_NATIVE '+file);
    }
    if(!nightOnly)for(const [name,view]of Object.entries(views))if(tier===3||name==='B3_big'||name==='B3_small_n')await shot(name,view);
    if(polish){
      if(tier===3&&!nightOnly)await shot('B3_big_PC_10h',{...views.B3_big,size:[1280,720],hour:10});
      if(tier===1)for(const name of ['B3_big','B3_small_n'])await shot(name,views[name],true,true);
    }
    if(version==='after'&&tier===3)for(const name of ['B3_big','B3_small_n'])await shot(name,views[name],true);
    if(version==='after'&&tier===1&&!nightOnly)for(const name of ['B3_big','B3_small_n'])await shot(name,views[name],false,true);
    if(version==='after'&&(tier===3||polish)){
      const atlas=await page.evaluate(async W=>{
        const {paintCampusAtlas}=await import('/js/lm/thptnq_campus_materials.js'),cv=document.createElement('canvas');cv.width=W;cv.height=3*W;paintCampusAtlas(cv.getContext('2d'),W);return cv.toDataURL('image/png');
      },tier===3?1024:512);fs.writeFileSync(path.join(OUT,tier===3?'atlas.png':'atlas_T1.png'),Buffer.from(atlas.split(',')[1],'base64'));
    }
    await context.close();save();
  }
  if(!walkOnly&&!nightOnly&&!args.includes('--after-only')){
  const page=await browser.newPage();
  const attach=process.env.MAC_ATTACH_DIR;assert.ok(attach,'MAC_ATTACH_DIR is required for reference panels');
  const data=f=>'data:image/'+(f.endsWith('.png')?'png':'jpeg')+';base64,'+fs.readFileSync(f).toString('base64');
  for(const [name,photo]of [['B2_street','cong_lon.jpg'],['B3_big','cong_lon.jpg'],['B3_small_n','cong_nho.jpg']]){
    const images=[`${name}_before_T3.jpg`,`${name}_after_T3.jpg`].map(f=>data(path.join(OUT,'frames',f)));
    images.push(data(path.join(attach,'refs/ngoquyen/gate_1711',photo)));
    const encoded=await page.evaluate(async({images,name,baseRef})=>{
      const cv=document.createElement('canvas');cv.width=2100;cv.height=1100;const g=cv.getContext('2d');g.fillStyle='#f6f1e6';g.fillRect(0,0,cv.width,cv.height);
      const labels=['TRƯỚC — base ghim '+baseRef.slice(0,9),'SAU — T3 · cánh mở 65°','ẢNH CHỦ NHÀ — chỉ tham chiếu'];
      for(let i=0;i<3;i++){const im=new Image();im.src=images[i];await im.decode();const scale=Math.min(680/im.width,940/im.height);g.drawImage(im,700*i+(700-im.width*scale)/2,80+(940-im.height*scale)/2,im.width*scale,im.height*scale);g.fillStyle='#254d47';g.font='bold 22px sans-serif';g.fillText(labels[i],700*i+16,48);}
      g.font='23px sans-serif';g.fillText(name.includes('small')?'Cổng bé phía bắc · vòm thấp · 10 song / 11 mũi / 5 hoa thị':'Cổng chính · sắt đen / đồng cổ · biển kem, viền kép teal, tên đỏ mận',20,1060);return cv.toDataURL('image/jpeg',.94);
    },{images,name,baseRef});fs.writeFileSync(path.join(OUT,'owner',name+'.jpg'),Buffer.from(encoded.split(',')[1],'base64'));
  }
  for(const name of ['B3_big','B3_small_n','B3_ornament_1m5']){
    const names=name.includes('ornament')?[`${name}_before_T3.jpg`,`${name}_after_T3.jpg`]:[`${name}_after_T1.jpg`,`${name}_after_T1_phone.jpg`,`${name}_after_T3_night.jpg`];
    const images=names.map(f=>data(path.join(OUT,'frames',f)));
    const encoded=await page.evaluate(async({images,names})=>{
      const cv=document.createElement('canvas');cv.width=1800;cv.height=1050;const g=cv.getContext('2d');g.fillStyle='#f6f1e6';g.fillRect(0,0,cv.width,cv.height);
      for(let i=0;i<images.length;i++){const im=new Image();im.src=images[i];await im.decode();const w=1800/images.length,scale=Math.min((w-16)/im.width,950/im.height);g.drawImage(im,i*w+(w-im.width*scale)/2,55,im.width*scale,im.height*scale);g.fillStyle='#254d47';g.font='17px sans-serif';g.fillText(names[i],i*w+12,30);}
      return cv.toDataURL('image/jpeg',.94);
    },{images,names});fs.writeFileSync(path.join(OUT,'owner',name+'_kiem_tra.jpg'),Buffer.from(encoded.split(',')[1],'base64'));
  }
  fs.writeFileSync(path.join(OUT,'owner/tom_tat.txt'),'Cổng to và hai cổng bé: sắt đen, đồng cổ, đỉnh cung, đầu mác hoa bách hợp.\nCả bốn cánh mở 65°, va chạm theo đúng cánh; lối đi bộ còn ≥0,45 m.\nBiển kem, viền kép xanh cổ vịt, tên đỏ mận có chân; không số điện thoại.\nGiữ đỉnh vòm to 3,50 m và biển 4,20–4,93 m; vòm bé hạ độ vồng còn 0,24 m.\nT1 chỉ vẽ trên lá phẳng; T3 có song, mũi, hoa thị, cổ tua và đốt đôi thật.\nẢnh đêm kiểm cánh không tự phát sáng; vải Tri ân 20/11 của game được giữ.\nẢnh chủ nhà chỉ nằm ở ô tham chiếu nội bộ; không dùng điểm ảnh trong game.\nPhone là khung 390 px mô phỏng trên Metal, không phải thiết bị thật.\n');
  }
  assert.ok(result.runs.every(r=>r.pageErrors.length===0&&r.shaderErrors.length===0&&r.missing.length===0),'no page/shader/HTTP errors');result.ok=true;save();
}finally{
  save();await browser?.close();for(const server of servers)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
}
