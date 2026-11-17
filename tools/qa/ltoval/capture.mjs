// LTOVAL1 private owner package; local-only, native Apple/Metal under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');sharp.concurrency(1);
import {execFileSync} from 'node:child_process';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {serve} from '../ltstadext/run.mjs';
import {FIELD,TRACK_OVAL,toWorld,sdTrack,classifyStadium,TRACK_UNIFORMS} from '../../../js/shared/lachtray_track.js';
import {readPng,rgb,project,compareImages} from './pixels.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url)),A=process.argv.slice(2),opt=(s,d)=>A.includes(s)?A[A.indexOf(s)+1]:d;
const corridorOnly=A.includes('--corridor-only');
const E=path.resolve(opt('--out','/Users/macstudio/hp-world-work/jobs-out/LTOVAL1/owner')),BASE=path.resolve(opt('--base','/Users/macstudio/hp-world-work/jobs-out/LTOVAL1/base'));
const frames=path.join(E,'frames');fs.mkdirSync(frames,{recursive:true});
const record={job:corridorOnly?'LTOVAL2':'LTOVAL1',started:new Date().toISOString(),platform:process.platform,arch:process.arch,jpeg:{quality:85,chromaSubsampling:'4:4:4',encoder:'sharp '+sharp.versions.sharp},errors:[],pageerrors:[],httpErrors:[],blockedExternal:[],runs:[],views:[],perf:[],selfChecks:{},sourceHashes:{}};
const write=()=>fs.writeFileSync(path.join(E,'capture.json'),JSON.stringify(record,null,2)+'\n');
for(const root of [BASE,ROOT])record.sourceHashes[root===BASE?'before':'after']=Object.fromEntries(['js/landuse.js','js/landuse_data.js','js/shared/lachtray_track.js','tools/landuse_stadium.mjs','tools/gen_landuse.mjs','js/lm/lachtray_exterior.js','js/lm/registry.js','js/shared/stand_zones.js'].map(f=>[f,fs.existsSync(path.join(root,f))?createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'):null]));
const poses=corridorOnly?[
  {id:'B1',u:0,d:37,half:145,title:'Toàn cảnh SVĐ Lạch Tray · hành lang W chỉ trong đoạn thẳng'},
  {id:'NW',u:-55,d:42,half:26,title:'Góc W phía NW · đầu đoạn thẳng u = −46,76 m'},
  {id:'SW',u:53,d:42,half:26,title:'Góc W phía SW · đầu đoạn thẳng u = 44,62 m'},
  {id:'W',eye:[0,9.5,60],target:[40,2,0],title:'Từ khán đài W · ca-bin và cửa hầm vẫn trên nền đỏ'}
]:[{id:'B1',u:0,d:37,half:145,title:'Toàn cảnh SVĐ Lạch Tray'},
  {id:'NE',u:60,d:-20,half:30,title:'Cung Đông Bắc · vị trí mũi tên'},
  {id:'SW',u:-60,d:20,half:30,title:'Cung Tây Nam'},
  {id:'W',eye:[0,9.5,60],target:[40,2,0],title:'Từ khán đài W · tầm mắt'},
  {id:'track',eye:[-20,3.6,39.25],target:[60,2,20],title:'Làn 3 · nhìn dọc đường chạy'}];
let release,browser,hosts=[],sheetContext;
const shots=new Map();
// Sparse Mac checkouts omit binary assets; read only their pinned local Git
// objects into QA responses. No asset-tree write and no remote request.
const ASSET_SHA=fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([a-f0-9]+)'/)[1],assetCache=new Map();
record.localAssetObjects={sha:ASSET_SHA,files:{}};
function assertMetal(boot,tier){if(boot.tier!==tier||!/Apple|Metal/i.test(boot.gpu)||/SwiftShader|llvmpipe|software/i.test(boot.gpu))throw Error('Native tier/Metal required: '+JSON.stringify(boot));}
async function boot(side,tier,phone=false){
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:2400,height:1600},deviceScaleFactor:phone?3:1,isMobile:phone,hasTouch:phone,serviceWorkers:'block'});
  const origin=hosts[side==='before'?0:1].origin;
  await context.route('**/*',route=>{const url=route.request().url();if(/^(blob|data):/.test(url))return route.continue();
    if(url.startsWith(origin+'/')){
      const rel=decodeURIComponent(new URL(url).pathname).slice(1),root=side==='before'?BASE:ROOT;
      if(/^(assets|assets_lite)\//.test(rel)&&!rel.split('/').includes('..')&&!fs.existsSync(path.join(root,rel))){
        if(!assetCache.has(rel)){
          try{const bytes=execFileSync('git',['show',ASSET_SHA+':'+rel],{cwd:ROOT,timeout:60000,maxBuffer:128<<20,stdio:['ignore','pipe','ignore']});assetCache.set(rel,bytes);record.localAssetObjects.files[rel]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};}
          catch{assetCache.set(rel,null);}
        }
        const bytes=assetCache.get(rel);if(bytes)return route.fulfill({status:200,contentType:rel.endsWith('.glb')?'model/gltf-binary':rel.endsWith('.ogg')?'audio/ogg':rel.endsWith('.png')?'image/png':'application/octet-stream',body:bytes});
      }
      return route.continue();
    }
    record.blockedExternal.push(new URL(url).origin);return route.abort();});
  await context.addInitScript(()=>{
    let seed=314159;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    window.__ltCompile=[];const gl=WebGL2RenderingContext.prototype,link=gl.linkProgram;
    gl.linkProgram=function(program){const sources=this.getAttachedShaders(program).map(s=>this.getShaderSource(s));const landuse=sources.some(s=>s.includes('vec3 luClass(float c,'));const start=performance.now();const r=link.call(this,program);if(landuse){this.getProgramParameter(program,this.LINK_STATUS);window.__ltCompile.push({ms:performance.now()-start,lite:sources.some(s=>s.includes('#define LU_LITE'))});}return r;};
  });
  const page=await context.newPage();page.setDefaultTimeout(120000);
  page.on('pageerror',e=>record.pageerrors.push({side,tier,message:e.message}));
  page.on('console',m=>{if(m.type()==='error')record.errors.push({side,tier,message:m.text().slice(0,400)});});
  page.on('response',r=>{if(r.status()>=400)record.httpErrors.push({side,tier,status:r.status(),path:new URL(r.url()).pathname});});
  await page.goto(origin+`/index.html?qa=1&qaTier=${tier}&quality=full&server=off&assetsrc=local&traffic=off&perfstatic=1&timefreeze=1&time=13:00&weather=clear&aq=0`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.world?.lmProc,{timeout:240000});
  await page.evaluate(async phone=>{const hp=__hp;hp.world.lmProc.releaseIdle?.();await hp.world.lmProc.done;hp.pinQuality(true);hp.setPR(phone?3:1);
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    const style=document.createElement('style');style.textContent='body > :not(canvas):not(script):not(style) { display:none !important }';document.head.append(style);
    for(const el of document.body.children)if(el!==hp.renderer.domElement)el.style.setProperty('display','none','important');hp.player.group.visible=false;
  },phone);
  await page.waitForFunction(()=>__hp.world.landuse?.stats.ready,{timeout:120000});
  const info=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,perfStatic:__hp.perfStatic,landuse:__hp.world.landuse.stats,compile:window.__ltCompile,diag:__hp.diag()}));assertMetal(info,tier);
  record.runs.push({side,tier,phone,...info});write();console.log('LTOVAL1_BOOT '+JSON.stringify({side,tier,phone,gpu:info.gpu}));
  return {side,tier,phone,page,context};
}
async function pose(run,v,dolly=0){
  await run.page.evaluate(({v,FIELD,dolly})=>{const hp=__hp;window.__ltUnfreeze?.();const c=Math.cos(FIELD.th),s=Math.sin(FIELD.th),world=(u,y,d)=>[FIELD.x+c*u+s*d,y,FIELD.z-s*u+c*d];
    if(v.half){const [x,,z]=world(v.u+dolly,0,v.d);hp.teleport(x,z,0,0,.1);hp.aerial(x,z,v.half,550);const cam=hp._aerialCam;cam.up.set(-s,0,-c);cam.lookAt(x,0,z);
      const shift=(cam.right-cam.left)*265/2400;cam.left+=shift;cam.right+=shift;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    }else{hp.aerialOff();const eye=world(v.eye[0]+dolly,v.eye[1],v.eye[2]),target=world(v.target[0]+dolly,v.target[1],v.target[2]);hp.teleport(eye[0],eye[2],0,0,.1);hp.camOcclusion(false);
      const freeze=()=>{hp.camera.position.fromArray(eye);hp.camera.up.set(0,1,0);hp.camera.fov=60;hp.camera.aspect=innerWidth/innerHeight;hp.camera.lookAt(...target);hp.camera.updateProjectionMatrix();hp.camera.updateMatrixWorld(true);};window.__ltUnfreeze=hp.hooks.on('camera',freeze);freeze();
    }
  },{v,FIELD,dolly});
  await run.page.waitForTimeout(1400);
}
async function snap(run,v,suffix=''){
  await pose(run,v,suffix==='dolly'?.25:0);
  const info=await run.page.evaluate(()=>{const hp=__hp,cam=hp._aerialCam||hp.camera;return {matrix:new hp.THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).toArray(),width:innerWidth,height:innerHeight,dpr:hp.renderer.getPixelRatio(),tier:hp.tier,gpu:hp.gpu,triangles:hp.renderer.info.render.triangles,calls:hp.renderer.info.render.calls};});
  const id=[run.side,'T'+run.tier,run.phone?'phone':'pc',v.id,suffix].filter(Boolean).join('_'),file=path.join(frames,id+'.png'),buffer=await run.page.screenshot({path:file});
  const shot={id,file,buffer,image:readPng(buffer),...info};shot.width=shot.image.width;shot.height=shot.image.height;shots.set(id,shot);record.views.push({id,file,pose:v,dolly:suffix==='dolly'?.25:0,...info});write();console.log('LTOVAL1_FRAME '+id);return shot;
}
async function perf(run,v){
  await pose(run,v);
  const result=await run.page.evaluate(()=>new Promise(resolve=>{const hp=__hp,frames=[],draw=[];let previous=performance.now(),start=0;const pre=hp.hooks.on('frame',()=>{start=performance.now();});const off=hp.hooks.on('rendered',()=>{const now=performance.now();frames.push(now-previous);draw.push(now-start);previous=now;if(frames.length>=330){pre();off();frames.splice(0,30);draw.splice(0,30);frames.sort((a,b)=>a-b);draw.sort((a,b)=>a-b);resolve({n:frames.length,median:frames[150],p95:frames[285],drawMedian:draw[150],tier:hp.tier,gpu:hp.gpu,compile:window.__ltCompile});}});}));
  const row={side:run.side,tier:run.tier,view:v.id,...result};record.perf.push(row);write();console.log('LTOVAL1_PERF '+JSON.stringify(row));
}
async function panel(name,title,entries,{width=1500,height=1000,columns=entries.length,outline=false}={}){
  const page=await sheetContext.newPage();const rows=Math.ceil(entries.length/columns),W=width*columns,H=(height+84)*rows+78;await page.setViewportSize({width:W,height:H});
  await page.setContent('<!doctype html><style>body{margin:0;background:#f1f3ed}canvas{display:block}</style><canvas></canvas>');
  const data=await page.evaluate(async({title,entries,width,height,columns,W,H,outline,FIELD,TRACK_OVAL})=>{
    const cv=document.querySelector('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');g.fillStyle='#f1f3ed';g.fillRect(0,0,W,H);g.fillStyle='#193b38';g.font='700 32px sans-serif';g.fillText(title,32,50);
    for(let i=0;i<entries.length;i++){const e=entries[i],im=new Image();im.src=e.src;await im.decode();const x=i%columns*width,y=78+Math.floor(i/columns)*(height+84),scale=Math.min(width/im.width,height/im.height),dw=im.width*scale,dh=im.height*scale;g.drawImage(im,x+(width-dw)/2,y+(height-dh)/2,dw,dh);
      if(outline){const M=e.matrix,c=Math.cos(FIELD.th),s=Math.sin(FIELD.th),O=TRACK_OVAL;g.save();g.strokeStyle='#ffdd64';g.lineWidth=3;g.setLineDash([12,8]);g.beginPath();
        for(let j=0;j<=500;j++){const a=j/500*2*Math.PI,u=O.u+(Math.cos(a)>=0?42.195:-42.195)+36.5*Math.cos(a),d=O.d+36.5*Math.sin(a),wx=FIELD.x+c*u+s*d,wz=FIELD.z-s*u+c*d,w=M[3]*wx+M[7]*2.02+M[11]*wz+M[15],px=x+(1+(M[0]*wx+M[4]*2.02+M[8]*wz+M[12])/w)*width/2,py=y+(1-(M[1]*wx+M[5]*2.02+M[9]*wz+M[13])/w)*height/2;j?g.lineTo(px,py):g.moveTo(px,py);}g.closePath();g.stroke();g.restore();}
      g.fillStyle='#193b38';g.font='600 25px sans-serif';g.fillText(e.caption,x+25,y+height+48);
    }
    return cv.toDataURL('image/png').split(',')[1];
  },{title,entries:entries.map(e=>({...e,src:'data:image/png;base64,'+e.buffer.toString('base64'),buffer:undefined,image:undefined})),width,height,columns,W,H,outline,FIELD,TRACK_OVAL});
  const png=Buffer.from(data,'base64');fs.writeFileSync(path.join(frames,name.replace('.jpg','_sheet.png')),png);
  await sharp(png).jpeg({quality:85,chromaSubsampling:'4:4:4'}).toFile(path.join(E,name));await page.close();console.log('LTOVAL1_IMAGE '+name);
}
const entry=(shot,caption)=>({...shot,caption});
async function ownerSheets(){
  if(corridorOnly){
    for(const [file,id]of [['truoc_sau_B1.jpg','B1'],['goc_W_NW.jpg','NW'],['goc_W_SW.jpg','SW'],['mat_khan_dai_W.jpg','W']])await panel(file,poses.find(p=>p.id===id).title,[entry(shots.get('before_T3_pc_'+id),'TRƯỚC · hành lang W đầy đủ · BASE aaf1e4182'),entry(shots.get('after_T3_pc_'+id),'SAU · hành lang W chỉ trong đoạn thẳng · Metal T3')]);
    fs.writeFileSync(path.join(E,'tom_tat.txt'),[
      'Đã áp dụng phương án chủ duyệt ngày 17/11: hành lang W đỏ chỉ trong đoạn thẳng.',
      'Hai đầu u = −46,76…44,62 m; giữ d = 43…49,9 m và góc bo 1 m.',
      'Ca-bin và cửa hầm vẫn nằm trong hành lang đỏ; mép hành lang giữ hòa màu chống răng cưa.',
      'Giữ thảm cỏ trơn, bầu dục OSM và 6 làn; mép khán đài đồng tâm để đợt sau.',
      'Bốn ảnh TRƯỚC | SAU: toàn sân B1, hai góc W (NW/SW), tầm mắt từ khán đài W.',
      'Chụp cục bộ bằng GPU Apple/Metal thật; không phát hành.'
    ].join('\n')+'\n');return;
  }
  const pair=(id)=>[entry(shots.get('before_T3_pc_'+id),'TRƯỚC · raster OSM + 4 vạch gãy'),entry(shots.get('after_T3_pc_'+id),'SAU · bầu dục + 6 làn · Metal T3')];
  for(const [file,id]of [['truoc_sau_B1.jpg','B1'],['cung_dong_bac.jpg','NE'],['cung_tay_nam.jpg','SW'],['mat_khan_dai_W.jpg','W'],['mat_duong_chay.jpg','track']])await panel(file,poses.find(p=>p.id===id).title,pair(id));
  await panel('T1_dien_thoai.jpg','T1 · máy tính và điện thoại 390 × 844 / DPR 3',[entry(shots.get('after_T1_pc_B1'),'T1 · mặt bằng'),entry(shots.get('after_T1_pc_track'),'T1 · làn 3'),entry(shots.get('after_T1_phone_B1'),'Điện thoại · LITE · mặt bằng'),entry(shots.get('after_T1_phone_track'),'Điện thoại · LITE · làn 3')],{width:1170,height:780,columns:2});
  await panel('tham_3_phuong_an.jpg','Thảm đệm · ba lựa chọn vật liệu',[entry(shots.get('after_T3_pc_option_turf'),'Cỏ trơn · MẶC ĐỊNH · tint 0,94'),entry(shots.get('after_T3_pc_option_red'),'Đỏ tối · tint 0,78'),entry(shots.get('after_T3_pc_option_concrete'),'Bê tông · PLAZA')],{width:1200,height:800});
  await panel('hanh_lang_2_phuong_an.jpg','Hành lang W · hai lựa chọn',[entry(shots.get('after_T3_pc_B1'),'MẶC ĐỊNH · hành lang đầy đủ'),entry(shots.get('after_T3_pc_corridor_straight'),'Hành lang chỉ trong đoạn thẳng')]);
  await panel('iaaf_so_sanh.jpg','Bầu dục OSM · nét đứt vàng: IAAF R 36,5 m',[entry(shots.get('after_T3_pc_B1'),'OSM: s 45,69 / R 35,75 m · IAAF: s 42,195 / R 36,5 m')],{outline:true});
  fs.writeFileSync(path.join(E,'tom_tat.txt'),[
    'Đường chạy bầu dục sạch: 6 làn × 1,22 m, 7 vạch 5 cm; cỏ sọc theo sân, thảm trơn; không thêm tam giác/lượt vẽ.',
    'Mặc định: bầu dục khớp OSM, thảm cỏ trơn tint 0,94; hành lang W đỏ giữ ca-bin/cửa hầm.',
    '1. Chọn thảm cỏ trơn / đỏ tối / bê tông?',
    '2. Chọn bầu dục OSM R 35,75 m hay IAAF R 36,5 m (nét đứt vàng)?',
    '3. Giữ 6 làn hay làm 8 làn nước rút cạnh W (phải dời ca-bin)?',
    '4. Làm riêng mép trong khán đài cong cho đồng tâm?',
    '5. Giữ hành lang W đầy đủ hay chỉ trong đoạn thẳng?'
  ].join('\n')+'\n');
}
async function main(){
  const scratch=path.join(E,'tmp');fs.mkdirSync(scratch,{recursive:true});process.env.TMPDIR=scratch;
  release=await acquireGpu('LTOVAL1 owner + A/B perf Metal',90*60*1000);const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist',...gpuChromeArgs(),...(A.includes('--compile-compare')?['--disable-gpu-shader-disk-cache']:[]),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  hosts=[await serve(BASE),await serve(ROOT)];sheetContext=await browser.newContext({serviceWorkers:'block'});
  if(A.includes('--sheets-only')){
    Object.assign(record,JSON.parse(fs.readFileSync(path.join(E,'capture.json'))));
    for(const v of record.views){const buffer=fs.readFileSync(v.file);shots.set(v.id,{...v,buffer,image:readPng(buffer)});}
    await ownerSheets();record.jpeg={quality:85,chromaSubsampling:'4:4:4',encoder:'sharp '+sharp.versions.sharp};return;
  }
  if(A.includes('--compile-compare')){
    Object.assign(record,JSON.parse(fs.readFileSync(path.join(E,'capture.json'))));
    const rows=[];
    for(const tier of [3,1])for(const side of ['before','after']){
      const run=await boot(side,tier),info=record.runs.at(-1);info.compileTrial=true;
      rows.push({side,tier,gpu:info.gpu,programs:info.compile,median:info.compile.map(r=>r.ms).sort((a,b)=>a-b)[info.compile.length>>1]});await run.context.close();
    }
    record.selfChecks.compileComparison={method:'fresh Chromium process, --disable-gpu-shader-disk-cache for both sides; linkProgram plus blocking LINK_STATUS, same native Metal GPU; driver cache state not exposed',rows};return;
  }
  if(A.includes('--perf-repeat')){
    const previous=JSON.parse(fs.readFileSync(path.join(E,'capture.json')));Object.assign(record,previous);
    const control=record.control.pose;
    // Repeat the single marginal (0.023 ms over tolerance) T1 control pair.
    // Retain the original batch and all repeats; use the median of three
    // independent 300-frame batches per side to reduce shared-host noise.
    for(let trial=1;trial<=2;trial++)for(const side of trial===1?['after','before']:['before','after']){
      const run=await boot(side,1);await perf(run,control);record.perf.at(-1).trial=trial;await run.context.close();
    }
    const med=a=>a.sort((a,b)=>a-b)[a.length>>1],before=record.perf.filter(r=>r.side==='before'&&r.tier===1&&r.view==='control'),after=record.perf.filter(r=>r.side==='after'&&r.tier===1&&r.view==='control');
    const b=med(before.map(r=>r.median)),a=med(after.map(r=>r.median)),limit=Math.max(b*.03,.3);
    record.selfChecks.performanceInitial??=record.selfChecks.performance;
    record.selfChecks.performance=record.selfChecks.performance.filter(r=>r.tier!==1||r.view!=='control');
    record.selfChecks.performance.push({tier:1,view:'control',method:'median of three retained 300-frame batches per side',beforeBatches:before.map(r=>r.median),afterBatches:after.map(r=>r.median),before:b,after:a,delta:a-b,limit,pass:a-b<=limit});
    return;
  }
  if(A.includes('--smoke')){const run=await boot('after',3);for(const p of [poses[0],poses[1],poses[4]])await snap(run,p);await run.context.close();record.complete=false;return;}
  if(corridorOnly){
    for(const tier of [3,1])for(const side of ['before','after']){
      const run=await boot(side,tier);
      for(const v of tier===3?poses:poses.filter(p=>p.id==='NW'||p.id==='SW'))await snap(run,v);
      if(side==='after')for(const v of poses.filter(p=>p.half&&p.id!=='B1'))await snap(run,v,'dolly');
      await run.context.close();
    }
    await ownerSheets();record.complete=true;return;
  }
  // Largest non-stadium TURF connected component, computed from current raster.
  const {decodeLanduse}=await import('../../landuse_stadium.mjs'),{cls,meta}=decodeLanduse(fs.readFileSync(path.join(ROOT,'js/landuse_data.js'),'utf8'));
  const seen=new Uint8Array(cls.length);let best=[];
  for(let i=0;i<cls.length;i++)if(cls[i]===10&&!seen[i]){const q=[i];seen[i]=1;for(let k=0;k<q.length;k++){const a=q[k];for(const b of [a-1,a+1,a-meta.n,a+meta.n])if(b>=0&&b<cls.length&&cls[b]===10&&!seen[b]){seen[b]=1;q.push(b);}}const x=meta.x0+(i%meta.n+.5)*meta.res,z=meta.z0+(Math.floor(i/meta.n)+.5)*meta.res;if(Math.hypot(x-FIELD.x,z-FIELD.z)>200&&q.length>best.length)best=q;}
  const centre=best.reduce((a,i)=>[a[0]+meta.x0+(i%meta.n+.5)*meta.res,a[1]+meta.z0+(Math.floor(i/meta.n)+.5)*meta.res],[0,0]).map(x=>x/best.length);
  const dx=centre[0]-FIELD.x,dz=centre[1]-FIELD.z,c=Math.cos(FIELD.th),s=Math.sin(FIELD.th),control={id:'control',u:c*dx-s*dz,d:s*dx+c*dz,half:100,title:'Đối chứng cỏ và phố ngoài sân'};record.control={cells:best.length,centre,pose:control};
  for(const tier of [3,1])for(const side of ['before','after']){
    const run=await boot(side,tier);
    for(const v of tier===3?poses:[poses[0],poses[4]])await snap(run,v);
    await snap(run,control);await snap(run,poses[4],'dolly');
    for(const v of [poses[4],control])await perf(run,v);
    if(tier===3&&side==='after'){
      for(const [id,cls,tint]of [['turf',10,.94],['red',12,.78],['concrete',3,1]]){await run.page.evaluate(({cls,tint})=>{__hp.world.landuse.uniforms.uLtApron.value.x=cls;__hp.world.landuse.uniforms.uLtApron.value.y=tint;},{cls,tint});await snap(run,{...poses[0],id:'option_'+id});}
      await run.page.evaluate(o=>{const u=__hp.world.landuse.uniforms;u.uLtApron.value.set(10,.94,14,1);u.uLtCorridor.value.x=o.u-o.s;u.uLtCorridor.value.y=o.u+o.s;},TRACK_OVAL);await snap(run,{...poses[0],id:'corridor_straight'});
    }
    await run.context.close();
  }
  const phone=await boot('after',1,true);for(const v of [poses[0],poses[4]])await snap(phone,v);await phone.context.close();
  await ownerSheets();
  record.selfChecks.control=compareImages(shots.get('before_T3_pc_control').image,shots.get('after_T3_pc_control').image);
  record.selfChecks.performance=record.perf.filter(r=>r.side==='after').map(a=>{const b=record.perf.find(r=>r.side==='before'&&r.tier===a.tier&&r.view===a.view),delta=a.median-b.median,limit=Math.max(b.median*.03,.3);return {tier:a.tier,view:a.view,before:b.median,after:a.median,delta,limit,pass:delta<=limit};});
  // Save matrices and PNGs for the independent pixel/edge acceptance pass.
  record.complete=true;
}
try{await main();}catch(e){record.failure=e.stack;process.exitCode=1;console.error(e.stack);}finally{record.finished=new Date().toISOString();write();try{await browser?.close();}finally{for(const host of hosts)await host.close();release?.();}}
