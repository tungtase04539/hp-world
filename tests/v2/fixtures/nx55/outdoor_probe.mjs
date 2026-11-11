// Paired GPU proof: keep the real outdoor scene and live inputs fixed while
// switching only the XB3 compiler between the pinned BASE and this checkout.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PW_URL} from '../../../../tools/qa/pw.mjs';
import {gpuChromeArgs} from '../../../../tools/qa/gpulock.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const args=process.argv.slice(2),out=path.resolve(args[args.indexOf('--out')+1]),base=args[args.indexOf('--base')+1];
if(!/^[a-f0-9]{40}$/.test(base)||fs.readFileSync(path.join(out,'BASE_SHA'),'utf8').trim()!==base)throw Error('pinned BASE mismatch');
const dir=path.join(out,'outdoor');fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(path.join(out,'owner'),{recursive:true});
const relative='js/gfx/materials/city_pbr.js',candidate=fs.readFileSync(path.join(root,relative),'utf8'),baseline=fs.readFileSync(path.join(out,'base',relative),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const anchor=' return material;\n}';if(candidate.split(anchor).length!==2)throw Error('ambiguous factory instrumentation anchor');
const instrumented="import {createCityMaterial as pinnedFactory} from '/__nx55_base/city_pbr.js';\n"+candidate.replace(anchor,`
 const pinned=pinnedFactory({kind,profile,msaa,render,pool,nrao,wetUniform,chunks});
 const current=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,...args){
  (globalThis.__nx55OutdoorCompiles??=[]).push({base:!!globalThis.__nx55OutdoorPinned,kind,profile});
  return (globalThis.__nx55OutdoorPinned?pinned.onBeforeCompile:current).call(this,shader,...args);
 };
 (globalThis.__nx55OutdoorReferences??=[]).push(pinned);
 return material;
}`);
const result={base,candidateFactory:hash(candidate),baseFactory:hash(baseline),method:'same real world, geometry, camera and live weather inputs; pinned BASE compiler versus candidate; A/A, A/B, B/A; direct outdoor scene render',rows:[],pass:false};
const save=()=>fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2)+'\n');
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(rel==='/__nx55_base/city_pbr.js'||rel==='/'+relative){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(rel.startsWith('/__nx55_base/')?baseline:instrumented);return;}
  const file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));
  if(!file.startsWith(root))return res.writeHead(403).end();
  fs.stat(file,(e,s)=>{if(e||!s.isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);});
});
let browser;
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {chromium}=await import(PW_URL);
  for(const tier of [1,3])for(const flags of ['materials','1']){
    const row={tier,flags,states:[],errors:[],pass:false};result.rows.push(row);save();console.log(`NX55_OUTDOOR T${tier} gfx2=${flags}`);
    try{
      browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:60000,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
      const device=tier===1?{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:720},deviceScaleFactor:1};
      row.device=device;const context=await browser.newContext({...device,serviceWorkers:'block'}),page=await context.newPage();
      page.on('pageerror',e=>row.errors.push(e.message));
      await page.addInitScript(()=>{
        let seed=19937;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
        window.__nx55Now=Date.UTC(2026,10,1,17)+7175000/2;Date.now=()=>window.__nx55Now;
        localStorage.clear();sessionStorage.clear();localStorage.setItem('hp3d.v2.solo.v1',JSON.stringify({v:1,data:{'v2home:solo:state':{homes:[{houseId:'townhouse',hold:'buy',pricePaid:0,acquiredAt:window.__nx55Now,layout:[],revision:0}],active:'townhouse',revision:0,legacyItems:[],migratedLegacy:false}}}));
        const raf=requestAnimationFrame.bind(window),held=[];let paused=false;
        window.requestAnimationFrame=fn=>raf(ts=>{if(paused)held.push(fn);else fn(ts);});window.__nx55Pause=()=>{paused=true;};
        window.__nx55Step=async n=>{for(let i=0;i<n;i++){await new Promise(resolve=>raf(resolve));for(const fn of held.splice(0))fn(performance.now());}};
      });
      const params=new URLSearchParams({v2:'1',gfx2:flags,qa:'1',quality:tier===1?'lite':'full',qaTier:String(tier),qaProfile:'T'+tier,time:'12',timefreeze:'1',weather:'clear',perfstatic:'1'});
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${params}`,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.home&&typeof window.__hp.teleport==='function',null,{timeout:120000});
      await page.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();});
      await page.waitForFunction(()=>!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:120000});
      row.initial=await page.evaluate(async()=>{const module=await import('/tests/v2/fixtures/nx55/browser.mjs');return module.install();});
      await page.evaluate(()=>{window.__hp.pinQuality(true);window.__nx55Pause();});
      for(const state of [{id:'day',hour:12,weather:'clear'},{id:'night',hour:23,weather:'clear'},{id:'rain',hour:12,weather:'showers'}]){
        await page.evaluate(s=>window.__nx55.outside(s),state);
        const proof=await page.evaluate(async()=>{
          const hp=window.__hp,r=hp.renderer,gl=r.getContext(),materials=new Set(),library=window.__nx55.library;
          hp.scene.traverse(o=>{for(const m of [o.material].flat())if(m?.userData?.gfx?.poolKey)materials.add(m);});
          const nativeMaterials=materials.size;
          // materials-only can leave all outdoor owners on their legacy route.
          // Exercise an ordinary, exposed library metal in that real world too.
          const lease=await library.acquire(['flat:metal']),place=library.place('flat:metal');
          const geometry=new hp.THREE.BoxGeometry(1.5,1.5,1.5),fixture=new hp.THREE.Mesh(geometry,library.material(place.poolKey));
          fixture.userData.gfxMaterialId='flat:metal';library.prepare(fixture);
          for(let i=0;i<geometry.attributes.position.count;i++)library.setInstance(fixture,i,'flat:metal',{paintHex:'#607d8b',shelter:0});
          fixture.position.copy(hp.camera.position).addScaledVector(hp.camera.getWorldDirection(new hp.THREE.Vector3()),6);fixture.updateMatrixWorld(true);fixture.frustumCulled=false;hp.scene.add(fixture);materials.add(fixture.material);
          if(fixture.material.userData.nx54)throw Error('outdoor fixture must use the ordinary page-library source');
          const keys=new Map([...materials].map(m=>[m,m.customProgramCacheKey]));
          for(const [m,key]of keys)m.customProgramCacheKey=function(){return key.call(this)+'|nx55-proof:'+(!!window.__nx55OutdoorPinned);};
          const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);};
          const target=r.getRenderTarget(),read=()=>{const bytes=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return {rgba:b64(bytes),png:r.domElement.toDataURL('image/png').split(',')[1]};};
          const draw=base=>{window.__nx55OutdoorPinned=base;for(const m of materials)m.needsUpdate=true;r.setRenderTarget(null);r.render(hp.scene,hp.camera);r.render(hp.scene,hp.camera);return read();};
          const now=performance.now(),clock=Object.getOwnPropertyDescriptor(performance,'now');
          Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
          try{
            const a=draw(false),aa=draw(false),b=draw(true),back=draw(false);
            return {a,aa,b,back,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,nativeMaterials,fixture:{id:'flat:metal',shelter:0,ordinarySource:true},materials:materials.size,frozenPerformanceNow:now,compiles:[...window.__nx55OutdoorCompiles],camera:{world:hp.camera.matrixWorld.toArray(),projection:hp.camera.projectionMatrix.toArray()}};
          }finally{if(clock)Object.defineProperty(performance,'now',clock);else delete performance.now;window.__nx55OutdoorPinned=false;for(const [m,key]of keys){m.customProgramCacheKey=key;m.needsUpdate=true;}r.setRenderTarget(target);fixture.removeFromParent();geometry.dispose();library.release(lease);}
        });
        const bytes={};for(const key of ['a','aa','b','back']){bytes[key]=Buffer.from(proof[key].rgba,'base64');const stem=`T${tier}-${flags}-${state.id}-${key}`;fs.writeFileSync(path.join(dir,stem+'.rgba'),bytes[key]);fs.writeFileSync(path.join(dir,stem+'.png'),Buffer.from(proof[key].png,'base64'));proof[key]={raw:stem+'.rgba',png:stem+'.png',sha256:hash(bytes[key])};}
        const metrics=(a,b)=>{let sum=0,max=0,changed=0;for(let i=0;i<a.length;i+=4){let d=0;for(let c=0;c<3;c++){const v=Math.abs(a[i+c]-b[i+c]);d+=v;sum+=v;max=Math.max(max,v);}if(d)changed++;}return {meanAbs:sum/(a.length/4*3),max,changed};};
        let varied=0;for(let i=0;i<bytes.a.length;i+=4)if(bytes.a[i]!==bytes.a[0]||bytes.a[i+1]!==bytes.a[1]||bytes.a[i+2]!==bytes.a[2])varied++;
        proof.id=state.id;proof.variedPixels=varied;proof.aaDiff=metrics(bytes.a,bytes.aa);proof.abDiff=metrics(bytes.a,bytes.b);proof.baDiff=metrics(bytes.b,bytes.back);
        proof.pass=varied>500&&proof.aaDiff.max===0&&proof.abDiff.max===0&&proof.baDiff.max===0&&proof.compiles.some(c=>c.base)&&proof.compiles.some(c=>!c.base);
        row.states.push(proof);save();
      }
      const hour=flags==='materials'?10:21,indoor=tier===1?hour===10:hour===21;
      await page.evaluate(async s=>{if(s.indoor)await window.__nx55.phase({hour:s.hour,weather:'clear'});else await window.__nx55.outside({hour:s.hour,weather:'clear'});},{hour,indoor});
      await page.waitForTimeout(400);
      row.owner=`${tier===1?'phone':'pc'}-${hour}00-${indoor?'indoor':'outdoor'}.png`;await page.screenshot({path:path.join(out,'owner',row.owner),timeout:30000});
      await page.evaluate(async()=>{await window.__nx55.close();for(const m of window.__nx55OutdoorReferences??[])m.dispose();});
      row.pass=row.errors.length===0&&row.states.every(s=>s.pass);
    }catch(error){row.error=error.message;}
    finally{await browser?.close();browser=null;save();}
  }
  result.pass=result.rows.length===4&&result.rows.every(r=>r.pass);
}catch(error){result.error=error.message;}
finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));result.finished=new Date().toISOString();result.teardown={browsersClosed:browser===null,serverClosed:!server.listening};save();}
console.log(JSON.stringify({pass:result.pass,rows:result.rows.map(r=>({tier:r.tier,flags:r.flags,pass:r.pass,error:r.error,states:r.states.map(s=>({id:s.id,aa:s.aaDiff,ab:s.abDiff,ba:s.baDiff}))}))}));process.exitCode=result.pass?0:1;
