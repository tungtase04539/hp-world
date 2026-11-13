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
import {analysisModules,payloadCell,remapChunk,fallbackGroup} from '../../gfx/ring_cards.mjs';
import {KIT_RENDER} from '../../../js/gfx/kits/render_consts.js';

const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url))),cmp=(a,b)=>a<b?-1:a>b?1:0;
const sha=b=>createHash('sha256').update(b).digest('hex');
const write=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const readGz=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm'};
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
function contactSheet(images){
  // Six columns, before above after; native images remain separately available.
  const w=640,h=360,width=6*w,height=2*h,data=Buffer.alloc(width*height*4);
  for(let pair=0;pair<6;pair++)for(let mode=0;mode<2;mode++){const image=images[pair]?.[mode];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dst=((mode*h+y)*width+pair*w+x)*4;if(image){const src=((y*2)*image.width+x*2)*4;image.data.copy(data,dst,src,src+4);}else{const cross=Math.abs(x*h-y*w)<w*3||Math.abs((w-1-x)*h-y*w)<w*3;data.set(cross?[190,60,60,255]:[55,60,68,255],dst);}}}
  return png(width,height,data);
}
function verifyInputs(full){
  for(const [q,key,rel,bytes,hash]of full.inputs.used){const dir=full.inputs.ringA[q],paths=[path.join(dir,rel),path.join(dir,'cells',key,rel)],file=paths.find(p=>fs.existsSync(p));if(!file)throw Error('missing payload '+q+'/'+rel);const b=fs.readFileSync(file);if(b.length!==bytes||sha(b)!==hash)throw Error('payload inventory mismatch '+file);}
}
function cameraFor(focus){
  const f=focus.front;if(!f)throw Error('missing focus front');
  // Front midpoint rather than centre of an irregular footprint; distance is exactly 45 m.
  const position=[f.origin[0]+f.u[0]*(focus.frontLength??0)/2+f.out[0]*45,(focus.groundY??0)+1.7,f.origin[2]+f.u[2]*(focus.frontLength??0)/2+f.out[2]*45];
  const target=[position[0]-f.out[0]*100,position[1]+Math.tan(8*Math.PI/180)*100,position[2]-f.out[2]*100];
  return {position,target,eyeM:1.7,outM:45,pitchDeg:8,fov:60,frontNormal:f.out};
}
async function prepare(full,mods){
  verifyInputs(full);const mapping=new Map(full.mapping.map(m=>[m.key,m])),coreAddr=new Map(full.coreAddresses.map(a=>[a.key,a])),prepared=[];
  const residualNames=new Map(full.mapping.filter(m=>!m.to).map(m=>[m.fromGroup,coreAddr.get(m.key)?.set]));
  for(const [i,pair]of full.summary.pairs.entries()){
    const selected=full.ringA.find(c=>c.key===pair.key),focus=selected.focus;
    const camera=cameraFor(focus),keys=new Set(mods.windowCells(315,full.ringA.map(c=>c.key),[camera.position[0],camera.position[2]])),rows=full.ringA.filter(c=>keys.has(c.key)).sort((a,b)=>cmp(a.key,b.key)),cells=[];let overflowChunks=0,beforeCardBytes=Object.keys(mods.fallbackPixels(mods.catalog).sets).length*32768;const afterGroups=new Set();
    for(const row of rows){
      const cell=payloadCell(row,mods.decodeCityxDocument),catalog=readGz(row.catFile),fb=mods.fallbackPixels(catalog),sourceGroups=new Map([...fb.addresses].map(([key,a])=>[a.set,fallbackGroup(a.meta)]));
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
    prepared.push({index:i+1,selection:pair,focus,camera,cells,faceCapViolations,overflowChunks,beforeCardBytes,afterCardBytes:coreGroups.size*32768+afterGroups.size*32768,borrowedExtraBytes:afterGroups.size*32768});
  }
  return prepared;
}
export async function shoot({map,pairs=6,tier=3,out}){
  if(+pairs!==6||+tier!==3)throw Error('RS5 requires --pairs 6 --tier 3');
  const output=path.resolve(out);fs.mkdirSync(output,{recursive:true});const result={schema:'hp.gfx.ring-cards-shots/1',tier:3,viewport:{width:1280,height:720,dpr:1},pairs:[],pairErrors:[],errors:[],lifecycle:{nodePrepStarted:new Date().toISOString()}};
  const save=()=>write(path.join(output,'shots.json'),result);let server,browser,release;const images=[];
  try{
    const fullFile=path.join(map,'ring_cards_full.json.gz'),fullBytes=fs.readFileSync(fullFile),full=JSON.parse(gunzipSync(fullBytes)),mods=await analysisModules(),prepared=await prepare(full,mods);result.mappingSha256Raw=sha(fullBytes);result.lifecycle.nodePrepFinished=new Date().toISOString();save();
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
    for(const rel of ['/tools/qa/gfx/ring_cards_view.html','/lib/three.module.js','/js/gfx/kits/cards_data.js','/__ring_cards/pair/1']){
      const response=await fetch(origin+rel);if(!response.ok)throw Error('HTTP preflight '+response.status+' '+rel);await response.arrayBuffer();
    }
    result.lifecycle.httpPreflightFinished=new Date().toISOString();
    const args=[...gpuChromeArgs(),'--use-angle=metal','--no-sandbox','--disable-dev-shm-usage'];if(args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('refused GPU backend arguments');
    result.chromeArgs=args;result.lifecycle.leaseRequested=new Date().toISOString();save();release=await acquireGpu('RCARD six T3 pairs',1200000);result.lifecycle.leaseAcquired=new Date().toISOString();save();
    const {chromium}=await import(PW_URL);if(!process.env.CHROME_PATH)throw Error('CHROME_PATH required');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});result.lifecycle.browserOpened=new Date().toISOString();
    const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
    page.on('console',m=>{if(m.type()==='error')result.errors.push('console: '+m.text());});page.on('pageerror',e=>result.errors.push('page: '+e.message));page.on('requestfailed',r=>result.errors.push('request: '+r.url()+' '+r.failure()?.errorText));
    await page.goto(origin+'/tools/qa/gfx/ring_cards_view.html',{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.__ringCardsReady===true,null,{timeout:120000});
    for(let i=1;i<=6;i++){
      if(prepared[i-1].faceCapViolations.length){result.pairErrors.push({index:i,...prepared[i-1].selection,code:'FACE_TABLE_LIMIT',limits:{windows:KIT_RENDER.cardFaceMaxWindows,patches:KIT_RENDER.cardFaceMaxPatches,materials:KIT_RENDER.cardFaceMaxMaterials},faces:prepared[i-1].faceCapViolations});save();continue;}
      try{
      console.log('RCARD pair '+i+'/6');const setup=await page.evaluate(i=>window.__ringCards.loadPair(i),i),before=await page.evaluate(()=>window.__ringCards.render('before'));
      const beforePng=await page.screenshot({path:path.join(output,'before_'+i+'.png'),timeout:120000}),after=await page.evaluate(()=>window.__ringCards.render('after')),afterPng=await page.screenshot({path:path.join(output,'after_'+i+'.png'),timeout:120000});
      const beforeRepeat=await page.evaluate(()=>window.__ringCards.render('before')),controlPng=await page.screenshot({timeout:120000}),a=decodePng(beforePng),b=decodePng(afterPng),control=imageDiff(a,decodePng(controlPng),0);
      images[i-1]=[a,b];const row={index:i,...prepared[i-1].selection,focusId:prepared[i-1].focus.id,...setup,before,after,beforeRepeat,beforeSha256:sha(beforePng),afterSha256:sha(afterPng),diff:imageDiff(a,b),control};result.pairs.push(row);save();
      if(control.changedPixels)throw Error('BEFORE rerender diff nonzero, pair '+i);
      for(const image of [before,after,beforeRepeat])if(image.tier!==3||image.dpr!==1||!/Apple/i.test(image.gpu)||!/Metal/i.test(image.gpu)||/swiftshader|d3d11/i.test(image.gpu)||image.lumaStddev<4)throw Error('image gate failed '+i+' '+JSON.stringify(image));
      if(result.errors.length)throw Error('browser errors: '+result.errors.join('\n'));
      }catch(error){result.pairErrors.push({index:i,...prepared[i-1].selection,code:'CAPTURE_FAILED',error:error.stack});save();}
    }
    fs.writeFileSync(path.join(output,'pairs.png'),contactSheet(images));result.pass=result.pairs.length===6&&!result.pairErrors.length&&!result.errors.length;
    if(!result.pass)throw Error('RS5 incomplete: '+result.pairs.length+'/6 pairs; '+JSON.stringify(result.pairErrors));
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
