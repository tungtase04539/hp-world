// Native GPU QA, serial. Importing this file starts no browser or server.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {openGame} from '../launch.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const json=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
function nativeGpu(gpu){if(!gpu||/SwiftShader|llvmpipe|software|Basic Render|Mesa OffScreen/i.test(gpu))throw Error('Native GPU required: '+gpu);}
export async function extrasServer(meshy) {
  const first=path.resolve(meshy),winter=first.replace(/nqoc_in$/,'nqocw_in');
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
  const server=http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let url;try{url=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
    if(url==='/favicon.ico'){res.writeHead(204).end();return;}
    let root=ROOT,name=url==='/'?'/index.html':url;
    if(url.startsWith('/__meshy/nqoc_in/')){root=first;name=url.slice('/__meshy/nqoc_in'.length);}
    if(url.startsWith('/__meshy/nqocw_in/')){root=winter;name=url.slice('/__meshy/nqocw_in'.length);}
    let file=path.resolve(root,'.'+name);
    if(!file.startsWith(root+path.sep)||name.includes('\0')){res.writeHead(403).end();return;}
    // The checkout has no pinned adult binaries. For a boot-only base actor,
    // use the verified staged summer body; NQ overrides keep their own URLs.
    if(/^\/(assets|assets_lite)\/N1_(Nam|Nu)\.glb$/.test(name))file=path.join(ROOT,name.includes('assets_lite')?'assets_lite':'assets','n2',`nq_hs_${name.includes('Nu')?'female':'male'}.glb`);
    fs.stat(file,(error,stat)=>{
      if(error||!stat.isFile()){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':stat.size});
      if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
function pngRecord(file,metadata){const data=fs.readFileSync(file);return {...metadata,file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};}

export async function run({out=process.env.OUT,meshy=process.env.NQOD5_MESHY,fixturesOnly=false,bootsOnly=false,tiers=[1,3]}={}) {
  if(!out||!meshy)throw Error('OUT and NQOD5_MESHY are required');
  const shots=path.join(out,'shots');fs.mkdirSync(shots,{recursive:true});
  const indexFile=path.join(shots,'index.json');
  const index=fs.existsSync(indexFile)?JSON.parse(fs.readFileSync(indexFile,'utf8')):{schema:1,liteIsFull:true,fixtures:[],boots:[],off:[]};
  const entries=[];
  for(const dir of new Set([meshy,meshy.replace(/nqoc_in$/,'nqocw_in')])) {
    const file=path.join(dir,'MANIFEST.json');if(!fs.existsSync(file))continue;
    entries.push(...JSON.parse(fs.readFileSync(file,'utf8')).entries.filter(e=>!e.status||['DONE','SUCCEEDED'].includes(e.status)));
  }
  const server=await extrasServer(meshy),origin=`http://127.0.0.1:${server.port}`;
  const save=()=>json(indexFile,index);
  try {
    if(!bootsOnly)for(const tier of tiers){
      const release=await acquireGpu('NQOD5 regalia T'+tier);let browser;
      try {
        const {chromium}=await import(PW_URL);
        browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
          args:['--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs(),'--use-angle=metal']});
        const page=await browser.newPage({viewport:{width:1100,height:1000},deviceScaleFactor:1});
        const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
        await page.goto(`${origin}/tools/qa/nq/extras.html?qa=1&qaTier=${tier}`,{waitUntil:'domcontentloaded',timeout:120000});
        await page.waitForFunction(()=>window.ready,null,{timeout:120000});
        const tierOut=path.join(shots,'T'+tier);fs.mkdirSync(tierOut,{recursive:true});
        for(const {key,gender}of entries){
          const cases=[['head_front','Idle',0,false],['head_side','Idle',0,false],['head_back','Idle',0,false],['idle','Idle',.4,false],['walk','Walk',.5,false],['sit','Sit',.4,false],['ride','Idle',0,true]];
          if(gender==='female'&&['nq_cn','nq_le'].includes(key))cases.push(['passenger','Idle',0,'passenger']);
          for(const [view,clip,frame,ride]of cases){
            const record=await page.evaluate(options=>window.pose(options),{key,gender,clip,frame,ride});nativeGpu(record.gpu);
            await page.evaluate(name=>window.view(name.startsWith('head_')?name:'full'),view);
            const file=path.join(tierOut,`${key}_${gender}_${view}.png`);await page.screenshot({path:file});
            if(record.delta.calls>2||record.delta.triangles>80)throw Error('Regalia budget: '+JSON.stringify(record));
            index.fixtures=index.fixtures.filter(r=>!(r.tier===tier&&r.key===key&&r.gender===gender&&r.view===view));
            index.fixtures.push(pngRecord(file,{...record,view,errors:errors.slice()}));save();
          }
          console.log(`NQOD5_SHOTS T${tier} ${key}/${gender} complete`);
        }
        if(errors.length)throw Error('Fixture console/page errors: '+JSON.stringify(errors));
      }finally{await browser?.close();release();}
    }
    if(!fixturesOnly)for(const tier of tiers){
      let g,earlyBrowser;
      try {
        g=await openGame({port:server.port,quality:'full',extra:`&nq2011=1&qaTier=${tier}&nqSync=0`,captureNetwork:true,seed:20115,viewport:{width:1280,height:900},
          chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{earlyBrowser=page.context().browser();}});
        nativeGpu(g.gpu);
        if(!g.hpReadyMs)throw Error('Real game boot failed: '+JSON.stringify(g.errors));
        await g.cleanUI();
        await g.pg.waitForFunction(async()=>{const m=await import('/js/shared/nq_looks.js');return !!m.getNqExtrasFactory();},null,{timeout:120000});
        const proof=await g.pg.evaluate(async()=>{
          const hp=window.__hp,T=hp.THREE||await import('/lib/three.module.js'),r=hp.player;
          r.setGender('male');await r.ready;r.setCostumeOverride('nq_cn');await r.ready;
          if(!r.n1Status().override.active)throw Error('Boot override inactive');
          r.ride(false);r.sit(false);r.animate(.05,0,0,0);for(let i=0;i<12;i++)r.tickN1(.05);
          const accepted=r.setNqExtras(['cap']);for(let i=0;i<3;i++)r.tickN1(.05);hp.scene.updateMatrixWorld(true);
          const center=r.group.localToWorld(new T.Vector3(0,1.38,0));
          const camera=new T.PerspectiveCamera(38,1280/900,.01,1000);camera.position.copy(center).add(new T.Vector3(.15,.1,1.2));camera.lookAt(center);
          const renderer=hp.renderer,shadow=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;
          // Keep the same posed body and camera for both renders. Ticking the
          // actor between them can change unrelated world visibility batches.
          renderer.render(hp.scene,camera);
          const board=r.group.getObjectByName('nq-mortarboard'),tassel=r.group.getObjectByName('nq-tassel');
          if(!board||!tassel)throw Error('Boot regalia meshes missing');board.visible=false;tassel.visible=false;
          renderer.render(hp.scene,camera);const without={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
          board.visible=true;tassel.visible=true;renderer.render(hp.scene,camera);
          const withExtras={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
          const passes={main:{calls:0,triangles:0},shadow:{calls:0,triangles:0}},direct=renderer.renderBufferDirect;
          renderer.renderBufferDirect=function(cam,sc,geometry,material,object,group){
            const calls=this.info.render.calls,tris=this.info.render.triangles;const result=direct.call(this,cam,sc,geometry,material,object,group);
            if(object===board||object===tassel){const p=cam===camera?passes.main:passes.shadow;p.calls+=this.info.render.calls-calls;p.triangles+=this.info.render.triangles-tris;}
            return result;
          };
          try{renderer.shadowMap.enabled=shadow;renderer.shadowMap.needsUpdate=true;renderer.render(hp.scene,camera);}finally{renderer.renderBufferDirect=direct;}
          const close=renderer.domElement.toDataURL('image/png');
          camera.position.copy(r.group.getWorldPosition(new T.Vector3())).add(new T.Vector3(1.8,1.2,3.0));camera.lookAt(r.group.localToWorld(new T.Vector3(0,.88,0)));renderer.render(hp.scene,camera);
          const full=renderer.domElement.toDataURL('image/png');renderer.shadowMap.enabled=shadow;
          return {accepted,tier:hp.tier,gpu:hp.gpu,status:r.n1Status(),helmet:r.helmetStatus(),without,withExtras,passes,
            delta:{calls:withExtras.calls-without.calls,triangles:withExtras.triangles-without.triangles},close,full};
        });
        if(proof.accepted!==true||proof.delta.calls>2||proof.delta.triangles>80)throw Error('Boot extras contract: '+JSON.stringify({...proof,close:undefined,full:undefined}));
        const tierOut=path.join(shots,'T'+tier);fs.mkdirSync(tierOut,{recursive:true});
        const images=[];for(const view of ['close','full']){const file=path.join(tierOut,`boot_${view}.png`);fs.writeFileSync(file,Buffer.from(proof[view].split(',')[1],'base64'));images.push(pngRecord(file,{view}));delete proof[view];}
        const nqConsole=g.errors.filter(e=>/js\/nq\//.test(e)),nqHttp=g.failedResponses.filter(e=>/^\/js\/nq\//.test(e.path));
        index.boots=index.boots.filter(r=>r.tier!==tier);index.boots.push({...proof,images,errors:g.errors,nqConsole,nqHttp,requests:g.networkRequests.map(u=>new URL(u).pathname)});save();
        if(nqConsole.length||nqHttp.length)throw Error('NQ boot errors');
        // Same native browser, fresh page: prove the OFF import graph.
        const off=await g.ctx.newPage(),requests=[];off.on('request',r=>requests.push(new URL(r.url()).pathname));
        await off.goto(`${origin}/index.html?qa=1&nq2011=0&qaTier=${tier}`,{waitUntil:'domcontentloaded',timeout:120000});
        await off.waitForFunction(()=>!!window.__hp?.player,null,{timeout:120000});
        const regaliaRequests=requests.filter(p=>p.startsWith('/js/nq/extras/'));
        index.off=index.off.filter(r=>r.tier!==tier);index.off.push({tier,regaliaRequests,nqRequests:requests.filter(p=>p.startsWith('/js/nq/'))});save();
        await off.close();if(regaliaRequests.length)throw Error('NQ OFF requested regalia');
        console.log('NQOD5_BOOT '+JSON.stringify({tier:proof.tier,gpu:proof.gpu,delta:proof.delta,nqConsole:nqConsole.length,nqHttp:nqHttp.length,offRegalia:regaliaRequests.length}));
      }finally{if(g)await g.close();else await earlyBrowser?.close();}
    }
  }catch(error){index.error=String(error.stack||error);save();throw error;}
  finally{await server.close();}
  delete index.error;save();return index;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const tier=process.argv.indexOf('--tier');
  await run({fixturesOnly:process.argv.includes('--fixtures-only'),bootsOnly:process.argv.includes('--boots-only'),tiers:tier<0?[1,3]:[+process.argv[tier+1]]});
}
