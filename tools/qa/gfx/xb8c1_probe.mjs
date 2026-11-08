// XB8c1 functional probe.  The browser is deliberately owned by this
// orchestrator: card bakes borrow its page and the same page then measures the
// live XB4/XB6/HLOD scene.  SwiftShader numbers are evidence for composition
// and allocation only; they are not a GPU performance certificate.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {bakeCards} from '../../gfx/bake_kit_cards.mjs';
import {decodeCityxDocument} from '../../gfx/cityx_schema.mjs';
import {processCell} from '../../gfx/ring_lib/cell.mjs';
import {sourceFingerprints} from '../../gfx/ring_budget.mjs';
import {atomicJson,compare} from '../../gfx/ring_lib/stream.mjs';

const root=path.resolve(new URL('../../../',import.meta.url).pathname);
const sha=b=>createHash('sha256').update(b).digest('hex');
const c8=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/gfx/golden_scenes.json'))).scenes.find(s=>s.id==='C8').cameras.high;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};

function serve(rootDir,{out,streamRows=[],substitutions=[]}={}){
  const server=http.createServer((req,res)=>{
    let rel,url;try{url=new URL(req.url,'http://localhost');rel=decodeURIComponent(url.pathname);}catch{res.writeHead(400).end();return;}
    if(rel.includes('\0')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    if(rel.startsWith('/__xb8c1_decode/')){
      const row=streamRows.find(r=>r.id===rel.slice('/__xb8c1_decode/'.length));
      if(!row){res.writeHead(404).end();return;}
      try{
        const begin=performance.now(),doc=JSON.parse(gunzipSync(fs.readFileSync(row.file))),cell=decodeCityxDocument(doc),profile=url.searchParams.get('profile');
        if(row.fullFile&&['T3','T2'].includes(profile)){const full=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(row.fullFile))),doc);cell.kit={...cell.kit,lod1:full.lod1};}
        const bytes=JSON.stringify(cell),decodeMs=performance.now()-begin;
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','X-Decode-Ms':String(decodeMs)}).end(bytes);
      }catch(e){res.writeHead(500,{'Content-Type':'text/plain'}).end(e.message);}return;
    }
    if(rel==='/__xb8c1_empty.html'){
      res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');return;
    }
    const evidencePrefix='/__xb8c1_evidence/';
    let file=rel.startsWith(evidencePrefix)?path.join(out,rel.slice(evidencePrefix.length)):path.join(rootDir,rel==='/'?'index.html':rel.slice(1));
    if(/^\/assets\//.test(rel)&&!fs.existsSync(file)){
      const lite=path.join(rootDir,rel.replace(/^\/assets\//,'assets_lite/'));
      if(fs.existsSync(lite)){substitutions.push({requested:rel,served:rel.replace(/^\/assets\//,'/assets_lite/')});file=lite;}
    }
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  });
  return server;
}

export function representativeRows(rows,count=10){
  const sorted=rows.filter(r=>r.records>0).sort((a,b)=>a.records-b.records||compare(a.key,b.key));
  const n=Math.min(count,sorted.length);return Array.from({length:n},(_,i)=>sorted[Math.round(i*(sorted.length-1)/Math.max(1,n-1))]);
}
async function prepareStreams({ringCells,partition,ringData,out,save}){
  const directory=path.join(out,'temporary-stream-payloads'),rows=[];fs.mkdirSync(directory,{recursive:true});
  const selected=representativeRows(ringCells),legacyManifest=JSON.parse(fs.readFileSync(path.join(root,'content/cityx/manifest.json')));
  const legacy=representativeRows(legacyManifest.tiles.map(t=>({...t,records:t.buildings}))).map(row=>({...row,sha256:sha(fs.readFileSync(path.join(root,'content/cityx',row.file)))}));
  for(const [i,row]of selected.entries()){
    const dir=path.join(directory,'ring_'+i),measured=await processCell({key:row.key,rowsDir:partition.rowsDir,contextDir:partition.contextDir,ringData,workDir:dir,retain:true});
    const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))),tile=manifest.tiles.find(t=>t.key===row.key);
    if(measured.payloadSha256!==row.payloadSha256)throw Error('probe payload is not the checkpoint geometry: '+row.key);
    rows.push({id:'ring_'+i,kind:'ring',key:row.key,records:measured.records,file:path.join(dir,tile.file),sha256:tile.sha256,bytes:tile.downloadBytes,fullFile:tile.fullFile?path.join(dir,tile.fullFile):null,fullBytes:tile.fullBytes??0,fullSha256:tile.fullSha256??null});
    save({stage:'stream-inputs',prepared:rows.length});
  }
  for(const [i,row]of legacy.entries())rows.push({id:'legacy_'+i,kind:'legacy',key:row.key,records:row.records,file:path.join(root,'content/cityx',row.file),sha256:row.sha256,bytes:row.downloadBytes});
  atomicJson(path.join(out,'stream-inputs.json'),{method:'ten equidistant ranks of positive building count, including minimum and maximum; ties by key',rows});
  return {directory,rows};
}
export function verifiedStreamResume(file,{ringCells=[]}={}){
  const value=JSON.parse(fs.readFileSync(file)),rows=value.rows,byKey=new Map(ringCells.map(r=>[r.key,r]));
  if(!Array.isArray(rows)||rows.length!==20)throw Error('stream resume needs 20 payloads');
  for(const kind of ['ring','legacy']){
    const wanted=representativeRows(kind==='ring'?ringCells:JSON.parse(fs.readFileSync(path.join(root,'content/cityx/manifest.json'))).tiles.map(t=>({...t,records:t.buildings})));
    for(let i=0;i<10;i++){
      const row=rows.find(r=>r.id===kind+'_'+i),expected=wanted[i];
      if(!row||row.kind!==kind||row.key!==expected?.key||row.records!==expected.records)throw Error('stream resume selection mismatch');
      if(sha(fs.readFileSync(row.file))!==row.sha256)throw Error('stream resume payload hash mismatch');
      const pinned=kind==='ring'?byKey.get(row.key)?.payloadSha256:expected.sha256;
      if(pinned!==row.sha256)throw Error('stream resume checkpoint hash mismatch');
      if(row.fullFile&&sha(fs.readFileSync(row.fullFile))!==row.fullSha256)throw Error('stream resume FULL hash mismatch');
    }
  }
  return {rows,directory:null,reusedFrom:file};
}
async function pairedStream(page,{rows,profile,save}){
  // Decode uses the unchanged b1 schema on the local server. The browser then
  // allocates the real typed buffers, BufferGeometry and Mesh and publishes to
  // a Three Scene. This includes local transport, but excludes GPU upload and
  // material compilation; it must not be presented as phone/GPU performance.
  await page.evaluate(async()=>{const T=await import('/lib/three.module.js');window.__xb8Stream={T,scene:new T.Scene(),material:new T.MeshBasicMaterial()};});
  const result={profile,ringMs:[],legacyMs:[],pairs:[],complete:false,method:'local HTTP gzip/JSON/b1 decode + browser typed-buffer/BufferGeometry/Mesh allocation + Scene.add; excludes GPU/material compile',provisional:true};
  for(let i=0;i<10;i++){
    const pair={index:i};
    for(const kind of i%2?['legacy','ring']:['ring','legacy']){
      const input=rows.find(r=>r.id===kind+'_'+i);if(!input)continue;
      const measured=await page.evaluate(async({id,profile})=>{
        const {T,scene,material}=window.__xb8Stream,begin=performance.now(),response=await fetch('/__xb8c1_decode/'+id+'?profile='+profile);
        if(!response.ok)throw Error('stream HTTP '+response.status);const cell=await response.json(),decodedAt=performance.now(),group=new T.Group(),geometries=[];
        const chunks=cell.kit?cell.kit[profile==='T0'?'lod2':'lod1'].entries.flatMap(e=>e.chunks):Object.values(cell.meshes);
        const rename={positions:'position',normals:'normal',uvs:'uv',colors:'color'};let allocatedBytes=0,triangles=0;
        try{
          for(const chunk of chunks){const g=new T.BufferGeometry();geometries.push(g);
            for(const [key,attr]of Object.entries(chunk)){if(!attr?.type||typeof attr.data!=='string')continue;
              const text=atob(attr.data),bytes=Uint8Array.from(text,c=>c.charCodeAt(0)),array=new window[attr.type](bytes.buffer),name=rename[key]??key;
              const attribute=new T.BufferAttribute(array,attr.size,name==='color'||name==='normal'&&array instanceof Int8Array);
              allocatedBytes+=array.byteLength;name==='index'?g.setIndex(attribute):g.setAttribute(name,attribute);
            }
            if(!g.attributes.position||!g.index)throw Error('stream missing actual position/index');g.computeBoundingBox();g.computeBoundingSphere();triangles+=g.index.count/3;group.add(new T.Mesh(g,material));
          }
          group.updateMatrixWorld(true);const builtAt=performance.now();scene.add(group);const publishedAt=performance.now();
          return {ms:publishedAt-begin,transportDecodeMs:decodedAt-begin,serverDecodeMs:Number(response.headers.get('X-Decode-Ms')),buildMs:builtAt-decodedAt,publishMs:publishedAt-builtAt,geometries:geometries.length,allocatedBytes,triangles,published:scene.children.includes(group)};
        }finally{scene.remove(group);geometries.forEach(g=>g.dispose());}
      },{id:input.id,profile});
      pair[kind]={...measured,key:input.key,sha256:input.sha256};result[kind+'Ms'].push(measured.ms);
    }
    result.pairs.push(pair);save({stage:'stream',profile,pair:i+1,partial:result});
  }
  result.complete=result.ringMs.length===10&&result.legacyMs.length===10&&result.pairs.every(p=>p.ring?.published&&p.legacy?.published);
  await page.evaluate(()=>{window.__xb8Stream.material.dispose();delete window.__xb8Stream;});return result;
}

async function installPageProbe(page){
  await page.evaluate(async(c8)=>{
    const h=window.__hp,r=h.renderer;h.pinQuality?.(true);h.traffic?.setEnabled?.(false);h.camOcclusion?.(false);if(h.dayNight)h.dayNight.frozen=true;
    const [{beginSplit,tagRoots,subsystemOf},{groundHeightNoDeck},{LM},{geometryBytes,textureBytes}]=await Promise.all([
      import('/js/gfx/subsys.js'),import('/js/terrain.js'),import('/js/mapdata.js'),import('/js/gfx/stats.js')]);
    const tag=()=>{h.scene.traverse(o=>{if(o.name==='horizon_hlod'||o.name==='horizon_ground')o.userData.gfxSys='hlod';});tagRoots(h.scene,h);};
    const hide=()=>{tag();h.player?.group&&(h.player.group.visible=false);h.player?.blob&&(h.player.blob.visible=false);h.scene.traverse(o=>{const s=subsystemOf(o);if(s==='actors'||s==='traffic'||s==='npc'||o.name==='npc4_local')o.visible=false;});};
    const camera=()=>h._aerialCam||h.camera;
    const look=(x,y,z,tx,ty,tz,fov=62)=>{const c=h.camera;c.fov=fov;c.position.set(x,y,z);c.lookAt(tx,ty,tz);c.updateProjectionMatrix();c.updateMatrixWorld(true);h._aerialCam=c;};
    const place=view=>{h.aerialOff();if(view.kind==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);}else if(view.kind==='c8'){const a=LM[c8.lm],x=a[0]+c8.dx,z=a[1]+c8.dz,y=groundHeightNoDeck(x,z)+c8.eyeAboveGround;h.teleport(x,z,c8.yaw,c8.pitch,.1);look(x,y,z,x+Math.sin(c8.yaw)*100,y-Math.tan(c8.pitch)*100,z+Math.cos(c8.yaw)*100,c8.fov);}else{const a=view.angle,x=1700*Math.sin(a),z=1700*Math.cos(a),y=groundHeightNoDeck(x,z)+24;h.teleport(x,z,a+Math.PI,.08,.1);look(x,y,z,0,y-24,0);}hide();return {id:view.id,camera:camera().matrixWorld.toArray(),position:camera().position.toArray()};};
    const allocation=()=>{
      const gs=new Set(),buffers=new Set(),ts=new Set(),seen=new Set();let geo=0,tex=0,waterMaterials=0;
      const scan=(value,depth=0)=>{if(!value||typeof value!=='object'||seen.has(value)||depth>6)return;seen.add(value);
        if(value.isTexture){if(!ts.has(value)){ts.add(value);tex+=textureBytes(value);}return;}
        if(ArrayBuffer.isView(value)||value instanceof ArrayBuffer||value.isObject3D)return;
        for(const [key,v]of Object.entries(value))if(!['parent','renderer','scene','camera','geometry'].includes(key))scan(v,depth+1);
      };
      h.scene.traverse(o=>{if(!['water','sky','hlod'].includes(subsystemOf(o)))return;
        if(o.geometry&&!gs.has(o.geometry)){gs.add(o.geometry);geo+=geometryBytes(o.geometry,buffers);}
        for(const m of [o.material].flat().filter(Boolean)){if(m.userData?.xb6Water)waterMaterials++;scan(m);}
      });
      scan(h.scene.environment);scan(h.dayNight?.skyDome?.material);
      return {geometryBytes:geo,textureBytes:tex,allocatedBytes:geo+tex,complete:false,geometryObjects:gs.size,textureObjects:ts.size,waterMaterials,rendererMemory:{...r.info.memory},scope:'water/sky/HLOD geometry and reachable textures, including scene environment; excludes inaccessible private render-target depth attachments'};
    };
    const renderFrame=pose=>{
      const c=camera();c.matrix.fromArray(pose.camera);c.matrix.decompose(c.position,c.quaternion,c.scale);c.updateMatrixWorld(true);
      h.world?.updateDynMatrices?.();h.horizonCity?.update(c,h.dayNight?.night??0,.5);h.cityx?.update?.(h.pState.pos,c,h.dayNight?.night??0,.5,[]);tag();
      const reset=r.info.autoReset;r.info.autoReset=false;r.info.reset();const split=beginSplit(h.scene,r);let parts;
      const gate=window.__xb8c1RenderGate;gate.allow=true;
      try{if(h.post?.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);}
      finally{gate.allow=false;parts=split.finish();r.info.autoReset=reset;}
      const sums={water:{calls:0,tris:0},sky:{calls:0,tris:0},hlod:{calls:0,tris:0}};
      for(const name of Object.keys(sums)){const row=parts[name];sums[name].calls=row.callsMain+row.callsShadow;sums[name].tris=row.trisMain+row.trisShadow;}
      return {pose,parts,sums,allocation:allocation(),systems:{profile:h.gfx?.profile?.id,tier:h.tier,gpu:h.gpu,xb4:h.gfx?.xb4?.info?.()??null,water:h.gfx?.water?.state?.()??null,hlod:h.horizonCity?.stats?.()??null,cityx:h.cityx?.stats?.()??null}};
    };
    const settle=async()=>{const start=performance.now();let stable=0,last='',queues;
      do{const c=camera();h.horizonCity?.update(c,h.dayNight?.night??0,.5);h.cityx?.update?.(h.pState.pos,c,h.dayNight?.night??0,.5,[]);
        const hlod=h.horizonCity?.stats(),cityx=h.cityx?.stats();queues={hlodState:hlod?.state,hlodPending:hlod?.pending,hlodGroups:hlod?.groups,hlodResident:hlod?.resident,hlodErrors:hlod?.errors,cityxPending:cityx?.pending??0,cityxTransitions:cityx?.handoff?.transitioning??0,cityxRetiring:cityx?.retiring??0,cityxError:h.cityxError??cityx?.error??null};
        const signature=JSON.stringify(queues),quiet=queues.hlodState==='ready'&&!queues.hlodPending&&!queues.cityxPending&&!queues.cityxTransitions&&!queues.cityxRetiring&&!queues.cityxError;
        stable=quiet&&signature===last?stable+1:0;last=signature;
        if(performance.now()-start>=3000&&stable>=3)return {pass:true,wallMs:performance.now()-start,queues};
        await new Promise(resolve=>setTimeout(resolve,50));
      }while(performance.now()-start<90000);return {pass:false,wallMs:performance.now()-start,queues};};
    window.__xb8c1Probe={place,async capture(view){const pose=place(view),settled=await settle(),frames=[];for(let i=0;i<4;i++){await new Promise(requestAnimationFrame);frames.push(await renderFrame(pose));}return {view:view.id,settled,frames};}};
  },c8);
}

async function bootProfile(page,origin,profile,{out,save}){
  const tier={T3:3,T2:2,T2M:1,T1:1,T0:0}[profile];
  const url=origin+'/index.html?quality=lite&qa=1&qaTier='+tier+'&qaProfile='+profile+'&gfx2=sky,light,weather,water,lod&cityx=1&timefreeze=1&time=15&weather=clear&traffic=off&aq=0&dynres=off';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>window.__hp?.renderer,null,{timeout:600000});
  // Keep the live game/stream queues updating, but submit GPU work only in
  // the explicit synchronized capture. This is a functional/count probe;
  // it deliberately measures no background frame or GPU performance.
  await page.evaluate(()=>{const r=window.__hp.renderer,render=r.render,gate=window.__xb8c1RenderGate={allow:false,suppressed:0,submitted:0};r.render=function(...args){if(!gate.allow){gate.suppressed++;return;}gate.submitted++;return render.apply(this,args);};});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||document.getElementById('bootLoopDialog')?.open,null,{timeout:600000});
  const bootError=await page.evaluate(()=>document.getElementById('bootLoopDialog')?.open?document.getElementById('bootLoopDialog').innerText:null);if(bootError)throw Error('boot failed: '+bootError);
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await sleep(2500);await installPageProbe(page);
  const views=[{id:'C8',kind:'c8'},...Array.from({length:4},(_,i)=>({id:'compass_'+i,kind:'compass',angle:i*Math.PI/2})),{id:'aerial',kind:'aerial'}];
  const captures=[];for(const view of views){const capture=await page.evaluate(v=>window.__xb8c1Probe.capture(v),view);captures.push(capture);atomicJson(path.join(out,profile+'_'+view.id+'.json'),capture);save({stage:'environment',profile,views:captures.length});}
  const frames=captures.flatMap(c=>c.frames),systems=captures.at(-1)?.frames.at(-1)?.systems??null;
  const diagnostic=await page.evaluate(()=>({issues:window.__hp.diag(),tier:window.__hp.tier,gpu:window.__hp.gpu,boot:window.__hp.bootProfile,assets:window.__hp.assetFetchLog}));atomicJson(path.join(out,profile+'_diag.json'),diagnostic);
  await page.screenshot({path:path.join(out,profile+'_aerial.png'),timeout:120000});
  const renderGate=await page.evaluate(()=>({...window.__xb8c1RenderGate}));
  const numeric=frames.length===24&&frames.every(f=>Object.values(f.sums).every(s=>Number.isFinite(s.calls)&&Number.isFinite(s.tris)));
  const observedSystems=Object.fromEntries(['water','sky','hlod'].map(s=>[s,frames.some(f=>f.sums[s].calls>0&&f.sums[s].tris>0)]));
  const installed=systems?.profile===profile&&systems?.tier===tier&&systems?.xb4?.sky&&systems?.water&&systems?.hlod?.state==='ready'&&systems?.hlod?.look;
  return {profile,url,renderGate,views:captures.map(c=>({id:c.view,frames:c.frames.length,settled:c.settled})),frames:frames.map(f=>f.sums),allocations:frames.map(f=>f.allocation),systems,observedSystems,diagnostic:{issues:diagnostic.issues.length,file:profile+'_diag.json'},pass:!!numeric&&!!installed&&captures.every(c=>c.settled.pass)&&Object.values(observedSystems).every(Boolean)};
}

async function artReview(page,{origin,out,bake}){
  const catalog=JSON.parse(fs.readFileSync(bake.catalog)),records=catalog.bake.records;
  const choices=catalog.sets.flatMap(set=>set.layers.map(layer=>({set,layer,record:records.find(r=>r.key===layer.key)})))
    .filter(r=>r.record&&r.layer.windowRects?.length&&['tube_old','tube_90s','tube_new','fr_shop','collective_old','highrise_new','f10_suburban','f11_estate'].includes(r.layer.family));
  const chosen=choices.find(r=>r.layer.storey==='upper')??choices[0];
  if(!chosen)return {pass:false,reason:'selected delta sample has no window facade for day/night review'};
  const urls=Object.fromEntries(Object.entries(chosen.record.maps).map(([kind,m])=>[kind,origin+'/__xb8c1_evidence/'+path.relative(out,path.join(path.dirname(bake.catalog),m.file)).split(path.sep).join('/')]));
  await page.goto(origin+'/__xb8c1_empty.html');
  const dimensions=await page.evaluate(async({layer,record,urls})=>{
    const T=await import('/lib/three.module.js'),{createFacadeCardMaterial}=await import('/js/gfx/materials/facade_card.js'),{windowSpec}=await import('/js/gfx/kits/night.js');
    const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(512,384);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;document.body.style.margin='0';document.body.appendChild(renderer.domElement);
    const load=async(url,albedo)=>{const bitmap=await createImageBitmap(await fetch(url).then(r=>r.blob())),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);const image=ctx.getImageData(0,0,canvas.width,canvas.height);bitmap.close();const tex=new T.DataArrayTexture(image.data,canvas.width,canvas.height,1);tex.colorSpace=albedo?T.SRGBColorSpace:'';tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;tex.userData={cardPacking:2,cardLayers:[layer]};return tex;};
    const albedoA=await load(urls.albedoA,true),nrao=await load(urls.nrao,false),hour={value:12},scene=new T.Scene();scene.background=new T.Color('#28343f');
    const width=layer.bakeWidthM??layer.bayWidthM,height=layer.bakeHeightM??layer.storeyHeightM,g=new T.PlaneGeometry(width,height),n=g.attributes.position.count;
    const specs={kitBld:[5],cardLayer:[0],cardRect:[0,0,1,1],cardMetric:[-1,width,0,0],kitWin:[0],kitWinFB:[0,0],kitNight:[0,1,.55,.02],kitGlow:[0,1,1,0],gfxTint:[1,1,1]};
    for(const [name,values]of Object.entries(specs)){const array=new Float32Array(n*values.length);for(let v=0;v<n;v++)array.set(values,v*values.length);g.setAttribute(name,new T.BufferAttribute(array,values.length));}
    g.setAttribute('cardUV',g.attributes.uv.clone());g.setAttribute('color',new T.BufferAttribute(new Uint8Array(n*3).fill(255),3,true));
    const cells=(record.windowRects??[]).map((rect,i)=>{const win=windowSpec('xb8c1-art-card',1,i,{family:layer.family});return {rect,fullRect:rect,hash:win.hash,floor:win.floor,bay:win.bay,night:[win.rule,win.occupancy,win.coolShare,win.tvShare],glow:[0,1,1,0],tint:[1,1,1],fx:[0,0,1,0],depth:0};});
    const wet=layer.wet,faces=[{metric:[width,height,0,0],depth:0,cells,materials:[],displays:[],patches:[{rect:[0,0,1,1],bank:0,layer:0,repeat:[1,1],wet:[wet.albedoWetMul,wet.satWetMul,wet.roughWet,0],surface:[wet.porosity,wet.darkPorosity?1:0,0,layer.rough],lum:[0,1,0,0]}]}];
    const material=createFacadeCardMaterial({profile:'T3',cards:{albedoA,nrao},faces,hourUniform:hour,timeUniform:{value:0}}),mesh=new T.Mesh(g,material);scene.add(mesh);
    const hemi=new T.HemisphereLight(0xd9eaff,0x554f43,2),sun=new T.DirectionalLight(0xffefd2,2);sun.position.set(8,10,12);scene.add(hemi,sun);
    const camera=new T.PerspectiveCamera(45,512/384,.1,5000),near=Math.max(width,height)*1.7;
    window.__xb8Art={render({night=false,far=false}){hour.value=night?21:12;hemi.intensity=night?.22:2;sun.intensity=night?.1:2;scene.background.set(night?'#0b101d':'#28343f');camera.position.set(width*.15,height*.03,near*(far?2.3:1));camera.lookAt(0,0,0);camera.updateMatrixWorld(true);renderer.render(scene,camera);return {hour:hour.value,distance:camera.position.length(),width,height,geometry:'single canonical facade card using measured PNGs and XB2 facade material; art preview, not whole-building acceptance'};}};
    return {width,height,near,windows:cells.length};
  },{layer:chosen.layer,record:chosen.record,urls});
  const images=[];for(const [name,night,far]of [['card_near_day',false,false],['card_far_day',false,true],['card_near_night',true,false]]){
    const view=await page.evaluate(options=>window.__xb8Art.render(options),{night,far}),file=path.join(path.dirname(path.dirname(out)),name+'.png');
    await page.screenshot({path:file,timeout:120000});images.push({file,sha256:sha(fs.readFileSync(file)),view});
  }
  const result={pass:true,key:chosen.layer.key,sourceMaps:chosen.record.maps,dimensions,images};atomicJson(path.join(out,'art-review.json'),result);return result;
}

export function verifiedBakeResume(directory,{fingerprints,selectedKeys}={}){
  const previous=JSON.parse(fs.readFileSync(path.join(directory,'probe.json'))),bake=previous.bake;
  if(!bake?.pass||!bake.pngDeterminism||!bake.ktxDeterminism)throw Error('resume requires a verified deterministic bake');
  for(const key of ['geometry','upstream','environment','budget','shares','radii','lod','ring'])if(previous.fingerprints?.[key]!==fingerprints[key])throw Error('stale bake resume fingerprint: '+key);
  if(JSON.stringify(previous.selectedKeys)!==JSON.stringify(selectedKeys.slice(0,40)))throw Error('bake resume selected keys differ');
  const catalogFile=path.join(directory,'bake/catalog.json'),catalog=JSON.parse(fs.readFileSync(catalogFile));
  const sourceFiles={bake:'tools/gfx/bake_kit_cards.mjs',surfaces:'js/gfx/kits/cards.js',cardDetails:'js/gfx/kits/card_details.js',bakePage:'tools/qa/gfx/xb2b_probe.html',bakeRunner:'tools/qa/gfx/xb2b_probe.mjs',cardEncoder:'tools/qa/gfx/xb2b_encode.mjs',renderConstants:'js/gfx/kits/render_consts.js'};
  for(const [key,file]of Object.entries(sourceFiles))if(catalog.sources[key]!==sha(fs.readFileSync(path.join(root,file))))throw Error('stale upstream bake source: '+file);
  const actual=catalog.bake?.records?.map(r=>r.key).sort(compare),expected=[...new Set(selectedKeys.slice(0,40))].sort(compare);
  if(JSON.stringify(actual)!==JSON.stringify(expected)||bake.cards!==expected.length||!catalog.bake.encode.every(e=>e.pass&&e.deterministic))throw Error('bake resume coverage/verification mismatch');
  for(const record of catalog.bake.records)for(const map of Object.values(record.maps))if(sha(fs.readFileSync(path.join(path.dirname(catalogFile),map.file)))!==map.sha256)throw Error('bake resume PNG hash mismatch');
  for(const file of catalog.bake.files)if(sha(fs.readFileSync(path.join(path.dirname(catalogFile),file.path)))!==file.sha256)throw Error('bake resume KTX2 hash mismatch');
  return {...bake,catalog:catalogFile,reusedFrom:directory,reuseValidated:true};
}

export async function runRingProbe({out='/work/evidence/xb8c1ff/scale/probe',profiles=['T3','T2','T2M','T1','T0'],inputs=[],selectedKeys=[],reuseBake,reuseStreams,ringCells=[],checkpoints,ringData,partition,workersJoined=false,browser:callerBrowser,onStreamsPrepared}={}){
  if(!workersJoined)throw Error('join geometry workers before starting the single Chromium');
  fs.mkdirSync(out,{recursive:true});const started=new Date().toISOString(),result={schema:'hp.gfx.xb8c1-probe/1',startedAt:started,fingerprints:sourceFingerprints(),profiles:{},selectedKeys:selectedKeys.slice(0,40),bake:null,stream:{},browserSessions:0,pass:false,notes:['SwiftShader is functional/allocation evidence only; XH3 must repeat timing on real devices.','Missing FULL assets may use explicit logged LITE substitutions; these prevent full-asset visual acceptance.']};
  const save=update=>{Object.assign(result,{progress:update,updatedAt:new Date().toISOString()});atomicJson(path.join(out,'probe.json'),result);};
  let browser,context,page,server,streams;const substitutions=[];
  try{
    streams=reuseStreams?verifiedStreamResume(reuseStreams,{ringCells}):await prepareStreams({ringCells,partition,ringData,out,save});
    if(reuseStreams){atomicJson(path.join(out,'stream-inputs.json'),{method:'verified resume of deterministic payloads; every checkpoint/manifest SHA checked',reusedFrom:reuseStreams,rows:streams.rows});save({stage:'stream-inputs',prepared:20,reused:true});}
    await onStreamsPrepared?.();
    if(callerBrowser)browser=callerBrowser;
    else{const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
      browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--disable-sync','--mute-audio']});}
    result.browserSessions=1;result.browserOwnership=callerBrowser?'caller; probe closes only its context':'probe';
    context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:384}});page=await context.newPage();
    save({stage:'browser-started'});
    try{if(reuseBake){const verified=verifiedBakeResume(reuseBake,{fingerprints:result.fingerprints,selectedKeys});fs.cpSync(path.join(reuseBake,'bake'),path.join(out,'bake'),{recursive:true});result.bake={...verified,catalog:path.join(out,'bake/catalog.json')};}
    else{const bakeStart=performance.now();result.bake=selectedKeys.length?await bakeCards({out:path.join(out,'bake'),inputs,keys:selectedKeys.slice(0,40),catalog:JSON.parse(fs.readFileSync(path.join(root,'content/gfx/materials.json'))),page,maxKeys:40}):{pass:true,cards:0,coverage:0,reason:'no delta keys'};result.bake.wallMs=performance.now()-bakeStart;}}
    catch(e){result.bake={pass:false,cards:0,error:e.stack,coverage:0};}save({stage:'bake-finished'});
    server=serve(root,{out,streamRows:streams.rows,substitutions});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
    const pageErrors=[],consoleErrors=[],httpErrors=[],requestFailures=[];
    page.on('pageerror',e=>pageErrors.push(e.stack||String(e)));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
    page.on('response',response=>{if(response.status()>=400)httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});});
    page.on('requestfailed',request=>requestFailures.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
    const takeErrors=()=>({pageErrors:pageErrors.splice(0),consoleErrors:consoleErrors.splice(0),httpErrors:httpErrors.splice(0),requestFailures:requestFailures.splice(0)});
    if(result.bake.cards){try{result.art=await artReview(page,{origin,out,bake:result.bake});}catch(e){result.art={pass:false,error:e.stack};}Object.assign(result.art,takeErrors());result.art.pass&&=result.art.pageErrors.length===0&&result.art.consoleErrors.length===0&&result.art.httpErrors.length===0;save({stage:'art-finished'});}
    for(const profile of profiles){
      takeErrors();
      try{const p=await bootProfile(page,origin,profile,{out,save});Object.assign(p,takeErrors());p.pass&&=p.pageErrors.length===0&&p.consoleErrors.length===0;result.profiles[profile]=p;}
      catch(e){result.profiles[profile]={profile,frames:[],pass:false,error:e.stack,...takeErrors()};}
      save({stage:'profile-finished',profile});
      try{await page.goto(origin+'/__xb8c1_empty.html');result.stream[profile]=await pairedStream(page,{rows:streams.rows,profile,save});}
      catch(e){result.stream[profile]={complete:false,error:e.stack,ringMs:[],legacyMs:[]};}save({stage:'stream-finished',profile});
    }
  }catch(e){result.error=e.stack;}
  finally{await page?.close().catch(()=>{});await context?.close().catch(()=>{});if(!callerBrowser)await browser?.close().catch(()=>{});if(server)await new Promise(resolve=>server.close(resolve));if(streams?.directory)fs.rmSync(streams.directory,{recursive:true,force:true});result.assetSubstitutions=[...new Map(substitutions.map(row=>[row.requested,row])).values()];}
  result.pass=!!result.bake?.pass&&Object.values(result.profiles).length===profiles.length&&Object.values(result.profiles).every(p=>p.pass)&&profiles.every(p=>result.stream[p]?.complete===true);save({stage:'finished'});return result;
}

if(process.argv[1]&&new URL('file:'+path.resolve(process.argv[1])).href===import.meta.url){throw Error('Import runRingProbe from ring_scale.mjs or a QA driver');}
