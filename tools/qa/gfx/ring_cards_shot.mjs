// Six real Apple Metal pairs; the server and browser are owned by this process.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gunzipSync,deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {decodePng} from './png.mjs';
import {analysisModules,payloadCell,remapChunk,fallbackGroup,decodeAttribute} from '../../gfx/ring_cards.mjs';
import {KIT_RENDER} from '../../../js/gfx/kits/render_consts.js';

const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url))),cmp=(a,b)=>a<b?-1:a>b?1:0;
const sha=b=>createHash('sha256').update(b).digest('hex');
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const readGz=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm'};
export {decodePng as decodeShotPng};

// Selection is independent of the browser so overflow and occlusion have CPU regressions.
export function rankShotCandidates(candidates){
  const visible=candidates.filter(c=>c.visibleChangedAreaM2>0).sort((a,b)=>b.projectedChangedPixels-a.projectedChangedPixels||cmp(a.key,b.key));
  const asc=[...visible].reverse(),median=Math.floor((asc.length-1)/2);
  return [1,2,3].map(i=>({reason:'largest-visible-changed-area-'+i,candidates:visible})).concat([
    {reason:'median-nonzero-visible-area',candidates:[...asc.slice(median),...asc.slice(0,median)]},
    {reason:'lowest-nonzero-visible-area',candidates:asc},
    {reason:'most-lod1-buildings',candidates:[...candidates].filter(c=>c.lod1Buildings>0).sort((a,b)=>b.lod1Buildings-a.lod1Buildings||b.projectedChangedPixels-a.projectedChangedPixels||cmp(a.key,b.key))}
  ]);
}
export async function selectShotPairs(classes,capture,onProgress=()=>{}){
  const pairs=[],skippedCandidates=[],missingClasses=[],seen=new Set();
  for(const selection of classes){
    let accepted=false;
    for(const candidate of selection.candidates){
      if(seen.has(candidate.key))continue;
      seen.add(candidate.key);
      const skip=(reason,details={})=>{skippedCandidates.push({cell:candidate.key,selection:selection.reason,reason,...details});onProgress({pairs,skippedCandidates,missingClasses});};
      if(candidate.faceCapViolations?.length){
        skip('FACE_TABLE_LIMIT',{rects:Math.max(...candidate.faceCapViolations.map(f=>f.materials)),limits:{windows:KIT_RENDER.cardFaceMaxWindows,patches:KIT_RENDER.cardFaceMaxPatches,materials:KIT_RENDER.cardFaceMaxMaterials},faces:candidate.faceCapViolations});continue;
      }
      if(!(candidate.projectedChangedPixels>0)){skip('ZERO_PROJECTED_CHANGE',{projectedChangedPixels:candidate.projectedChangedPixels});continue;}
      const image=await capture(candidate,selection.reason,pairs.length+1);
      if(!(image.diff?.changedShare>0)||!(image.diff?.changedPixels>0)){skip('ZERO_CHANGE',{diff:image.diff});continue;}
      pairs.push({index:pairs.length+1,key:candidate.key,reason:selection.reason,lod1Buildings:candidate.lod1Buildings,projectedChangedPixels:candidate.projectedChangedPixels,...image});accepted=true;onProgress({pairs,skippedCandidates,missingClasses});break;
    }
    if(!accepted)missingClasses.push(selection.reason);
  }
  return {pairs,skippedCandidates,missingClasses};
}
function imageDiff(a,b,threshold=2){
  if(a.width!==b.width||a.height!==b.height)throw Error('image size mismatch');let changed=0,sum=0,maxDelta=0;
  for(let i=0;i<a.data.length;i+=4){let pixel=false;for(let c=0;c<4;c++){const d=Math.abs(a.data[i+c]-b.data[i+c]);pixel||=d>threshold;maxDelta=Math.max(maxDelta,d);if(c<3)sum+=d;}changed+=+pixel;}
  return {threshold,changedPixels:changed,changedShare:changed/(a.width*a.height),meanAbsDiff:sum/(a.width*a.height*3),maxDelta};
}
function png(width,height,data){
  const chunk=(name,bytes)=>{const tag=Buffer.from(name),b=Buffer.alloc(bytes.length+12);b.writeUInt32BE(bytes.length);tag.copy(b,4);bytes.copy(b,8);let crc=0xffffffff;for(const byte of Buffer.concat([tag,bytes])){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}b.writeUInt32BE((crc^0xffffffff)>>>0,bytes.length+8);return b;};
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const raw=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)data.copy(raw,y*(width*4+1)+1,y*width*4,(y+1)*width*4);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export function contactSheet(images){
  // One real pair per row: BEFORE | AFTER | amplified diff. Never draw placeholders.
  if(!images.length||images.some(p=>!p[0]||!p[1]))throw Error('contact sheet needs complete real pairs');
  const w=Math.floor(images[0][0].width/2),h=Math.floor(images[0][0].height/2),width=3*w,height=images.length*h,data=Buffer.alloc(width*height*4);
  for(let pair=0;pair<images.length;pair++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const [before,after]=images[pair],src=((y*2)*before.width+x*2)*4;
    for(let mode=0;mode<2;mode++){const dst=((pair*h+y)*width+mode*w+x)*4;images[pair][mode].data.copy(data,dst,src,src+4);}
    // Max pool before amplification so a one-pixel difference survives reduction.
    let delta=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)for(let c=0;c<3;c++){
      const at=src+(dy*before.width+dx)*4+c;delta=Math.max(delta,Math.abs(before.data[at]-after.data[at]));
    }
    const dst=((pair*h+y)*width+2*w+x)*4,v=Math.min(255,delta*16);
    data.set(delta>2?[Math.max(96,v),Math.max(0,Math.round((v-64)*1.33)),0,255]:[16,20,28,255],dst);
  }
  return png(width,height,data);
}
function verifyInputs(full){
  for(const [q,key,rel,bytes,hash]of full.inputs.used){const dir=full.inputs.ringA[q],paths=[path.join(dir,rel),path.join(dir,'cells',key,rel)],file=paths.find(p=>fs.existsSync(p));if(!file)throw Error('missing payload '+q+'/'+rel);const b=fs.readFileSync(file);if(b.length!==bytes||sha(b)!==hash)throw Error('payload inventory mismatch '+file);}
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const unit=a=>{const length=Math.hypot(...a);return a.map(v=>v/length);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function clip(polygon,distance){
  const output=[];for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(a),db=distance(b);
    if(da>=0)output.push(a);
    if((da>=0)!==(db>=0)){const t=da/(da-db);output.push(a.map((v,j)=>v+(b[j]-v)*t));}
  }return output;
}
function projectedArea(points,normal,camera){
  if(dot(normal,sub(camera.position,points[0]))<=0)return 0;
  const forward=unit(sub(camera.target,camera.position)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward),tan=Math.tan(camera.fov*Math.PI/360);
  let polygon=clip(points.map(p=>{const v=sub(p,camera.position);return [dot(v,right),dot(v,up),dot(v,forward)];}),p=>p[2]-.1);
  polygon=polygon.map(([x,y,z])=>[640+x/z/tan*360,360-y/z/tan*360]);
  for(const distance of [p=>p[0],p=>1280-p[0],p=>p[1],p=>720-p[1]])polygon=clip(polygon,distance);
  return Math.abs(polygon.reduce((n,p,i)=>{const q=polygon[(i+1)%polygon.length];return n+p[0]*q[1]-p[1]*q[0];},0))/2;
}
export function changedFaceView(row,cell,mapping){
  const faces=[];
  for(const [ci,chunk]of cell.kit.lod1.entries.flatMap(e=>e.chunks).entries()){
    if(chunk.kind!=='card')continue;
    const positions=decodeAttribute(chunk.positions),uv=decodeAttribute(chunk.cardUV),metrics=decodeAttribute(chunk.cardMetric),normals=decodeAttribute(chunk.normals),ids=decodeAttribute(chunk.kitBld),vertices=new Map();
    for(let i=0;i<positions.length/3;i++){
      if(metrics[i*4]>=-.5)continue;const face=Math.round(-metrics[i*4]-1);
      if(!vertices.has(face))vertices.set(face,[]);vertices.get(face).push(i);
    }
    for(const [fi,face]of chunk.cardFaces.entries()){
      const patches=face.patches.filter((p,pi)=>mapping.get(row.patchKeys[ci][fi][pi])?.groupChanged);if(!patches.length)continue;
      const list=vertices.get(fi)??[],at=(u,v)=>list.find(i=>Math.abs(uv[i*2]-u)<1e-5&&Math.abs(uv[i*2+1]-v)<1e-5),v0=at(0,0),vu=at(1,0),vv=at(0,1);
      if([v0,vu,vv].some(v=>v===undefined))throw Error('non-quad face '+row.key+'/'+ci+'/'+fi);
      const origin=Array.from(positions.slice(v0*3,v0*3+3)),u=sub(Array.from(positions.slice(vu*3,vu*3+3)),origin),v=sub(Array.from(positions.slice(vv*3,vv*3+3)),origin),normal=unit(Array.from(normals.slice(v0*3,v0*3+3)));
      const point=(x,y)=>origin.map((n,i)=>n+u[i]*x+v[i]*y),quads=patches.map(p=>{const [x,y,w,h]=p.rect;return [point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)];});
      const plan=cell.kit.plan.find(p=>p.fadeIndex===Math.floor(ids[v0]/4)),focus=row.buildings.find(b=>b.id===plan?.id)??row.focus;
      faces.push({cell:row.key,chunk:ci,face:fi,normal,origin,quads,focus,changedPatches:patches.length});
    }
  }
  let best=null;
  for(const face of faces){
    // Centre horizontally on remapped patches, rather than an unrelated footprint front.
    const points=face.quads.flat(),mid=points.reduce((n,p)=>n.map((v,i)=>v+p[i]/points.length),[0,0,0]);
    const position=[mid[0]+face.normal[0]*45,(face.focus.groundY??0)+1.7,mid[2]+face.normal[2]*45];
    const target=[position[0]-face.normal[0]*100,position[1]+Math.tan(8*Math.PI/180)*100,position[2]-face.normal[2]*100];
    const camera={position,target,eyeM:1.7,outM:45,pitchDeg:8,fov:60,faceNormal:face.normal};
    if(!face.quads.some(q=>projectedArea(q,face.normal,camera)>0))continue;
    const projectedChangedPixels=faces.reduce((n,f)=>n+f.quads.reduce((s,q)=>s+projectedArea(q,f.normal,camera),0),0);
    if(!best||projectedChangedPixels>best.projectedChangedPixels){
      const {quads,focus,...focusFace}=face;best={camera,focus,focusFace,projectedChangedPixels};
    }
  }
  return best;
}
export async function prepareShotCandidates(full,mods){
  verifyInputs(full);const mapping=new Map(full.mapping.map(m=>[m.key,m])),coreAddr=new Map(full.coreAddresses.map(a=>[a.key,a])),prepared=[];
  const residualNames=new Map(full.mapping.filter(m=>!m.to).map(m=>[m.fromGroup,coreAddr.get(m.key)?.set]));
  const decoded=new Map(),getCell=row=>{if(!decoded.has(row.key))decoded.set(row.key,payloadCell(row,mods.decodeCityxDocument));return decoded.get(row.key);};
  for(const [i,selected]of full.ringA.entries()){
    const candidate={id:i+1,key:selected.key,lod1Buildings:selected.lod1Buildings,visibleChangedAreaM2:selected.visibleChangedAreaM2,projectedChangedPixels:0};
    const view=selected.visibleChangedAreaM2>0?changedFaceView(selected,getCell(selected),mapping):null;
    if(!view){prepared.push(candidate);continue;}
    const {focus,camera}=view,keys=new Set(mods.windowCells(315,full.ringA.map(c=>c.key),[camera.position[0],camera.position[2]])),rows=full.ringA.filter(c=>keys.has(c.key)).sort((a,b)=>cmp(a.key,b.key)),cells=[];let overflowChunks=0,beforeCardBytes=Object.keys(mods.fallbackPixels(mods.catalog).sets).length*32768;const afterGroups=new Set();
    for(const row of rows){
      const cell=getCell(row),catalog=readGz(row.catFile),fb=mods.fallbackPixels(catalog),sourceGroups=new Map([...fb.addresses].map(([key,a])=>[a.set,fallbackGroup(a.meta)]));
      const aliases=[...sourceGroups].filter(([,group])=>residualNames.get(group)?.startsWith('residual:')).map(([set,group])=>[residualNames.get(group),'ring:'+row.key+':'+set]);
      const chunks=cell.kit.lod1.entries.flatMap(e=>e.chunks).map((chunk,ci)=>{
        if(chunk.kind!=='card')return {before:chunk,after:chunk,overflow:false};
        const before={...chunk,cardSets:chunk.cardSets.map(id=>'ring:'+row.key+':'+id),cardFaces:chunk.cardFaces.map((f,fi)=>({...f,patches:f.patches.map((p,pi)=>({...p,key:row.patchKeys[ci][fi][pi]}))}))},result=remapChunk(before,mapping,coreAddr);
        if(result.overflow){overflowChunks++;for(const s of before.cardSets)afterGroups.add(s);}
        else for(const s of result.chunk.cardSets)if(!s.startsWith('core:'))afterGroups.add(s);
        return {before,after:result.overflow?before:result.chunk,overflow:result.overflow};
      });
      beforeCardBytes+=Object.keys(fb.sets).length*32768;
      cells.push({key:row.key,aliases,plan:cell.kit.plan.map(p=>({fadeIndex:p.fadeIndex,retainedLod:p.retainedLod})),catalog:{schema:catalog.schema,published:catalog.published,packing:catalog.packing,profiles:catalog.profiles,sets:catalog.sets},chunks});
    }
    const coreGroups=new Set(mods.fallbackPixels(mods.catalog).addresses.values().map(a=>fallbackGroup(a.meta)));
    const faceCapViolations=cells.flatMap(cell=>cell.chunks.flatMap((part,chunk)=>part.before.kind==='card'?part.before.cardFaces.flatMap((f,face)=>{
      const counts={windows:f.cells?.length??0,patches:f.patches?.length??0,materials:f.materials?.length??0,displays:f.displays?.length??0};
      return counts.windows>KIT_RENDER.cardFaceMaxWindows||counts.patches>KIT_RENDER.cardFaceMaxPatches||counts.materials>KIT_RENDER.cardFaceMaxMaterials||counts.displays>KIT_RENDER.cardFaceMaxWindows?[{cell:cell.key,chunk,face,...counts}]:[];
    }):[]));
    prepared.push({...candidate,...view,cells,faceCapViolations,overflowChunks,beforeCardBytes,afterCardBytes:coreGroups.size*32768+afterGroups.size*32768,borrowedExtraBytes:afterGroups.size*32768});
  }
  return prepared;
}
export async function shoot({map,pairs=6,tier=3,out}){
  if(+pairs!==6||+tier!==3)throw Error('RS5 requires --pairs 6 --tier 3');
  const output=path.resolve(out);fs.mkdirSync(output,{recursive:true});const result={schema:'hp.gfx.ring-cards-shots/1',tier:3,viewport:{width:1280,height:720,dpr:1},pairs:[],skippedCandidates:[],missingClasses:[],errors:[],sheet:{columns:['before','after','amplified-diff'],rows:'accepted pairs only',diff:{threshold:2,gain:16,reduction:'2x2 max of absolute RGB channel deltas',unchanged:'#10141c'}},lifecycle:{nodePrepStarted:new Date().toISOString()}};
  const save=()=>write(path.join(output,'shots.json'),result);let server,browser,release;const images=[];
  try{
    const fullFile=path.join(map,'ring_cards_full.json.gz'),fullBytes=fs.readFileSync(fullFile),full=JSON.parse(gunzipSync(fullBytes)),mods=await analysisModules(),prepared=await prepareShotCandidates(full,mods),classes=rankShotCandidates(prepared);result.mappingSha256Raw=sha(fullBytes);
    result.ranking={method:'viewport-clipped projected area of patches whose fallback group changes; final pixel gate rejects occlusion/zero change',occlusion:'not estimated by projection; measured by final capture',candidates:prepared.filter(c=>c.visibleChangedAreaM2>0).map(({id,key,lod1Buildings,visibleChangedAreaM2,projectedChangedPixels,focusFace,faceCapViolations})=>({id,key,lod1Buildings,visibleChangedAreaM2,projectedChangedPixels,focusFace,faceCapViolations}))};
    result.lifecycle.nodePrepFinished=new Date().toISOString();save();
    server=http.createServer((req,res)=>{
      let url;try{url=new URL(req.url,'http://127.0.0.1');}catch{res.writeHead(400).end();return;}
      if(url.pathname.startsWith('/__ring_cards/pair/')){const pair=prepared[+url.pathname.split('/').at(-1)-1];if(!pair){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(pair));return;}
      let rel;try{rel=decodeURIComponent(url.pathname);}catch{res.writeHead(400).end();return;}
      if(rel.includes('\0')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
      const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));result.lifecycle.serverStarted=new Date().toISOString();result.port=server.address().port;
    const origin='http://127.0.0.1:'+server.address().port;
    for(const rel of ['/tools/qa/gfx/ring_cards_view.html','/lib/three.module.js','/js/gfx/kits/cards_data.js','/__ring_cards/pair/'+classes[0].candidates[0]?.id]){
      const response=await fetch(origin+rel);if(!response.ok)throw Error('HTTP preflight '+response.status+' '+rel);await response.arrayBuffer();
    }
    result.lifecycle.httpPreflightFinished=new Date().toISOString();
    const args=[...gpuChromeArgs(),'--use-angle=metal','--no-sandbox','--disable-dev-shm-usage'];if(args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('refused GPU backend arguments');
    result.chromeArgs=args;result.lifecycle.leaseRequested=new Date().toISOString();save();release=await acquireGpu('RCARDF six T3 pairs',1200000);result.lifecycle.leaseAcquired=new Date().toISOString();save();
    const {chromium}=await import(PW_URL);if(!process.env.CHROME_PATH)throw Error('CHROME_PATH required');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});result.lifecycle.browserOpened=new Date().toISOString();
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
    page.on('console',m=>{if(m.type()==='error')result.errors.push('console: '+m.text());});page.on('pageerror',e=>result.errors.push('page: '+e.message));page.on('requestfailed',r=>result.errors.push('request: '+r.url()+' '+r.failure()?.errorText));
    await page.goto(origin+'/tools/qa/gfx/ring_cards_view.html',{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.__ringCardsReady===true,null,{timeout:120000});
    const selection=await selectShotPairs(classes,async(candidate,reason,i)=>{
      console.log('RCARDF pair '+i+'/6 '+candidate.key+' '+reason);const setup=await page.evaluate(id=>window.__ringCards.loadPair(id),candidate.id),before=await page.evaluate(()=>window.__ringCards.render('before'));
      const beforePng=await page.screenshot({timeout:120000}),after=await page.evaluate(()=>window.__ringCards.render('after')),afterPng=await page.screenshot({timeout:120000});
      const beforeRepeat=await page.evaluate(()=>window.__ringCards.render('before')),controlPng=await page.screenshot({timeout:120000}),a=decodePng(beforePng),b=decodePng(afterPng),control=imageDiff(a,decodePng(controlPng),0);
      if(control.changedPixels)throw Error('BEFORE rerender diff nonzero, pair '+i);
      for(const image of [before,after,beforeRepeat])if(image.tier!==3||image.dpr!==1||!/^ANGLE \(Apple, ANGLE Metal Renderer: .+\)$/.test(image.gpu)||/swiftshader|d3d11|software|llvmpipe/i.test(image.gpu)||image.lumaStddev<4)throw Error('image gate failed '+i+' '+JSON.stringify(image));
      if(result.errors.length)throw Error('browser errors: '+result.errors.join('\n'));
      const diff=imageDiff(a,b);
      if(diff.changedShare>0){
        images.push([a,b]);fs.writeFileSync(path.join(output,'before_'+i+'.png'),beforePng);fs.writeFileSync(path.join(output,'after_'+i+'.png'),afterPng);
      }
      return {focusId:candidate.focus.id,focusFace:candidate.focusFace,...setup,before,after,beforeRepeat,beforeSha256:sha(beforePng),afterSha256:sha(afterPng),diff,control};
    },progress=>{Object.assign(result,progress);save();});
    Object.assign(result,selection);
    // Release the sole GPU lease before CPU compression/contact-sheet work.
    await browser.close();browser=null;result.lifecycle.browserClosed=new Date().toISOString();
    await release();release=null;result.lifecycle.leaseReleased=new Date().toISOString();
    if(images.length)fs.writeFileSync(path.join(output,'pairs.png'),contactSheet(images));result.pass=result.pairs.length===6&&!result.missingClasses.length&&!result.errors.length;
    if(!result.pass)throw Error('RS5 incomplete: '+result.pairs.length+'/6 pairs; missing '+JSON.stringify(result.missingClasses));
  }catch(error){result.pass=false;result.error=error.stack;throw error;}
  finally{
    try{if(browser){await browser.close();result.lifecycle.browserClosed=new Date().toISOString();}}finally{
      if(release){await release();result.lifecycle.leaseReleased=new Date().toISOString();}
      if(server){await new Promise(resolve=>server.close(resolve));result.lifecycle.serverClosed=new Date().toISOString();}save();
    }
  }
  console.log(JSON.stringify({pairs:result.pairs.length,pass:result.pass,gpu:result.pairs[0]?.before.gpu,errors:result.errors.length}));return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const a={};for(let i=2;i<process.argv.length;i+=2)a[process.argv[i].replace(/^--/,'')]=process.argv[i+1];
  await shoot(a).catch(e=>{console.error(e.stack);process.exitCode=1;});
}
