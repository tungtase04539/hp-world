/**
 * One CPU Chromium at a time. All rasters and logs stay outside the repository.
 *
 * The public baker API accepts `inputs`, `keys`, `catalog`, `maxKeys` and a
 * caller-owned Playwright `page`. `withPage({reuse: page, bake:true}, run)`
 * navigates that page to the local bake harness; it never imports Playwright,
 * launches a browser, or closes the caller's page/context/browser. Listeners
 * and the temporary server are released on success or failure. Bakes sharing
 * a page must run sequentially; its context should block service workers.
 * Example: withPage({bake:true}, async page => { await bakeCards({page,...a});
 *   await bakeCards({page,...b}); return {pass:true}; });
 * Explicit inputs replace core/street/family selection; keys filter before
 * packing (duplicates count toward maxKeys, then bake once; unknown keys fail).
 * Omitted keys retain the uncapped legacy bake. Catalog is a material object,
 * served to the browser as well as used for planning. Custom bakes stay samples.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {coreInputs,planCards,catalogModule} from '../../gfx/bake_kit_cards.mjs';
import {cardSurfaces,loadCardCatalog} from '../../../js/gfx/kits/cards.js';
import {buildBuildingChunks} from '../../../js/gfx/kits/lod0.js';
import {buildLod1Chunks,packLod1Entries} from '../../../js/gfx/kits/lod1.js';
import {buildLod2Chunks} from '../../../js/gfx/kits/lod2.js';
import {poolPlan} from '../../../js/gfx/materials/tokens.js';
import {drawBatchesFor,kitCost} from '../../gfx/kit_cost.mjs';
import {sharp,readRules,readImage,resizeImage} from '../../gfx/texproc.mjs';
import {encodeKtx2} from '../../gfx/ktx2_pack.mjs';
import {encodeCardNumeric,encodeCardAlbedo} from './xb2b_encode.mjs';
import {verifyKtx2,decodeKtx2} from '../../gfx/ktx2_verify.mjs';
import {createHash} from 'node:crypto';
import {KIT_RENDER} from '../../../js/gfx/kits/render_consts.js';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export const maxKeys=40;
export async function probeSourceShas(){
 const files=['tools/qa/gfx/xb2b_probe.html','tools/qa/gfx/xb2b_probe.mjs','js/gfx/kits/cards.js','js/gfx/kits/card_details.js','js/gfx/kits/lod1.js','js/gfx/kits/lod2.js','js/gfx/materials/facade_card.js'];
 return Object.fromEntries(await Promise.all(files.map(async file=>[file,createHash('sha256').update(await fs.readFile(path.join(root,file))).digest('hex')])));
}
export async function withPage({out='/work/evidence/xb2b/probe',bake=false,ktx2='/work/evidence/xb2b/ktx2',cardRoot='/work/evidence/xb2b/cards',reuse:reusePage,catalog:materialsOverride}={},run){
 await fs.mkdir(out,{recursive:true});const logs=[],errors=[],requests=[],httpErrors=[];
 const catalogBytes=materialsOverride===undefined?null:Buffer.from(JSON.stringify(materialsOverride));
 const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://local');
   if(catalogBytes&&u.pathname==='/content/gfx/materials.json'){res.setHeader('Content-Type','application/json');res.end(catalogBytes);return;}
   const prefix='/__xb2b/',kp='/__xb2b_ktx2/',cp='/__xb2b_cards/',base=u.pathname.startsWith(cp)?cardRoot:u.pathname.startsWith(kp)?ktx2:u.pathname.startsWith(prefix)?out:root,rel=decodeURIComponent(u.pathname.slice(u.pathname.startsWith(cp)?cp.length:u.pathname.startsWith(kp)?kp.length:u.pathname.startsWith(prefix)?prefix.length:1)),file=path.resolve(base,rel);if(!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}const data=await fs.readFile(file);res.setHeader('Content-Type',({'.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.html':'text/html','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'})[path.extname(file)]??'application/octet-stream');res.end(data);
  }catch{res.writeHead(404).end();}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});let browser,page=reusePage;
 const listeners={console:m=>logs.push({type:m.type(),text:m.text()}),pageerror:e=>errors.push(e.stack),response:r=>{if(r.status()>=400)httpErrors.push({url:r.url(),status:r.status()});},requestfailed:r=>requests.push({url:r.url(),error:r.failure()?.errorText})};
 try{if(!page){const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}});page=await context.newPage();}
  for(const [event,listener]of Object.entries(listeners))page.on(event,listener);
  await page.goto('http://127.0.0.1:'+server.address().port+'/tools/qa/gfx/xb2b_'+(bake?'bake':'probe')+'.html');await page.waitForFunction(()=>window.xb2bReady===true,null,{timeout:120000});const result=await run(page);result.pageErrors=errors;result.requestFailures=requests;result.httpErrors=httpErrors;result.consoleErrors=logs.filter(r=>r.type==='error');result.pass&&=errors.length===0&&requests.length===0&&httpErrors.length===0&&result.consoleErrors.length===0;return result;
 }finally{
  if(page)for(const [event,listener]of Object.entries(listeners))page.off(event,listener);
  try{await fs.writeFile(path.join(out,bake?'bake_console.json':'console.json'),JSON.stringify(logs,null,2));}
  finally{try{await browser?.close();}finally{await new Promise(r=>server.close(r));await fs.writeFile(path.join(out,'page_errors.json'),JSON.stringify({errors,requests,httpErrors},null,2));}}
 }
}
export async function streetInputs(families){
 const {inputs}=coreInputs(),selected=families??['tube_old','tube_90s','fr_shop'];
 return inputs.filter(i=>selected.includes(i.kitRaw.family)&&(families||i.rec.floors>=2)&&i.lay.edges.some(e=>e.role==='front'&&e.bays.some(b=>!b.kind.startsWith('filler'))))
  .sort((a,b)=>Math.hypot(a.rec.cx,a.rec.cz-193)-Math.hypot(b.rec.cx,b.rec.cz-193)).slice(0,families?1:16);
}
/** CIEDE2000, Sharma et al. Test reference pair = 2.0425. */
export function deltaE2000(a,b){
 const [L1,a1,b1]=a,[L2,a2,b2]=b,pi=Math.PI,rad=x=>x*pi/180,deg=x=>x*180/pi,C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),Cm=(C1+C2)/2,G=.5*(1-Math.sqrt(Cm**7/(Cm**7+25**7))),A1=(1+G)*a1,A2=(1+G)*a2,c1=Math.hypot(A1,b1),c2=Math.hypot(A2,b2),h=(x,y)=>{const d=deg(Math.atan2(y,x));return d<0?d+360:d;},h1=h(A1,b1),h2=h(A2,b2),dL=L2-L1,dC=c2-c1;
 let dh=h2-h1;if(c1*c2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;const dH=2*Math.sqrt(c1*c2)*Math.sin(rad(dh/2)),Lm=(L1+L2)/2,cm=(c1+c2)/2;let hm=h1+h2;if(c1*c2!==0)hm=Math.abs(h1-h2)<=180?hm/2:hm<360?(hm+360)/2:(hm-360)/2;
 const T=1-.17*Math.cos(rad(hm-30))+.24*Math.cos(rad(2*hm))+.32*Math.cos(rad(3*hm+6))-.20*Math.cos(rad(4*hm-63)),Sl=1+.015*(Lm-50)**2/Math.sqrt(20+(Lm-50)**2),Sc=1+.045*cm,Sh=1+.015*cm*T,Rt=-2*Math.sqrt(cm**7/(cm**7+25**7))*Math.sin(rad(60*Math.exp(-(((hm-275)/25)**2)))),x=dL/Sl,y=dC/Sc,z=dH/Sh;return Math.sqrt(x*x+y*y+z*z+Rt*y*z);
}
const linear=Array.from({length:256},(_,i)=>{const x=i/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
function lab(p,i){const r=linear[p[i]],g=linear[p[i+1]],b=linear[p[i+2]],f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116,x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)];}
export async function comparePng(a,b,out,name){const ia=await sharp(a).ensureAlpha().raw().toBuffer({resolveWithObject:true}),ib=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true}),p=ia.data,q=ib.data,deltas=[],heat=Buffer.alloc(p.length);let sum=0;for(let i=0;i<p.length;i+=4){if(p[i+3]<128&&q[i+3]<128)continue;const d=deltaE2000(lab(p,i),lab(q,i));deltas.push(d);sum+=d;heat[i]=Math.min(255,Math.round(d*12));heat[i+1]=Math.min(255,Math.round(d*2));heat[i+3]=255;}deltas.sort((a,b)=>a-b);const heatFile=name+'_heat.png',contact=name+'_contact.png';await sharp(heat,{raw:{width:ia.info.width,height:ia.info.height,channels:4}}).png().toFile(path.join(out,heatFile));const panels=await Promise.all([a,b,path.join(out,heatFile)].map(p=>sharp(p).resize(320,320).png().toBuffer()));await sharp({create:{width:960,height:320,channels:4,background:'#202833'}}).composite(panels.map((input,i)=>({input,left:i*320,top:0}))).png().toFile(path.join(out,contact));return {pixels:deltas.length,mean:deltas.length?sum/deltas.length:null,p95:deltas.length?deltas[Math.floor((deltas.length-1)*.95)]:null,pass:deltas.length>0&&sum/deltas.length<=3,heat:heatFile,contact};}
async function sampleManifest(ktx2='/work/evidence/xb2b/ktx2'){try{const m=await read(path.join(ktx2,'textures_manifest.json'));for(const f of m.files)f.path='/__xb2b_ktx2/'+f.path;for(const r of m.rows)for(const t of Object.values(r.maps))for(const v of ['full','lite'])t[v]='/__xb2b_ktx2/'+t[v];return m;}catch{return {version:1,files:[],rows:[]};}}
async function compareDrawCounts(result,inputs,cards,manifest,smoke){
 const original=await read(path.join(root,'content/gfx/materials.json')),residency=await read(path.join(root,'content/gfx/material_residency.json')),published=new Set(manifest.rows.map(r=>r.uid)),token=r=>published.has(r.uid)?r:{...r,srcW:4,srcH:4,lite:4,hero:false},materials={...original,materials:original.materials.map(token),decals:original.decals.map(token)},own=smoke?inputs.slice(0,1):inputs;
 for(const row of result.profiles){const profile=row.profile,skip=residency.profiles[profile].desktop.extraMipSkip??0,capacities=Object.fromEntries([...materials.materials,...materials.decals].map(r=>{const p=poolPlan(r,profile,materials,skip);return [p.key,p.w>4||p.h>4?8:128];})),runtime=loadCardCatalog({catalog:{...cards,published:false},profile});await runtime.arrays;const addresses=row.fallback?runtime:{catalog:cards,layerOf(key){for(const s of cards.sets){const l=s.layers.find(l=>l.key===key);if(l)return {set:s.id,layer:l.layer,meta:l};}}};
  const entries=[[],[],[]];for(const i of own){const builds=[buildBuildingChunks(i,{profile,catalog:materials,budget:{residency,capacities}}),buildLod1Chunks({...i,budget:{residency,capacities}},{profile,cards:addresses,catalog:materials}),buildLod2Chunks(i,{profile,catalog:materials})];for(let level=0;level<3;level++){const size=level===0?300:450;entries[level].push({...builds[level],rec:i.rec,cell:[Math.floor(i.rec.cx/size),Math.floor(i.rec.cz/size)]});}}
  entries[1]=packLod1Entries(entries[1]);
  const views=row.frames.map((f,i)=>({id:String(i),position:f.position,quaternion:f.quaternion,fov:f.fov,aspect:f.aspect,near:.1,far:3000})),models=[];for(let level=0;level<3;level++)models.push(await kitCost({profile,views,drawBatches:drawBatchesFor(entries[level],{profile,mode:level===0?'batched':'merged',multiDrawSupported:true})}));
  row.countsPass=true;for(const [i,f]of row.frames.entries())for(const measured of f.levels){const expected=models[measured.level].views[i];measured.expected={calls:expected.callsMain,tris:expected.trisMain};measured.countsPass=measured.calls===expected.callsMain&&measured.tris===expected.trisMain;row.countsPass&&=measured.countsPass;}result.pass&&=row.countsPass;
 }
}
export async function runProbe({out='/work/evidence/xb2b/probe',smoke=false,catalog:override,ktx2='/work/evidence/xb2b/ktx2',qa={},families}={}){
 const manifest=await sampleManifest(ktx2);
 const inputs=await streetInputs(families),cards=override?await read(override):(await import('../../../js/gfx/kits/cards_data.js')).default;
 if(override){cards.published=true;for(const set of cards.sets)for(const m of Object.values(set.files??{}))for(const v of ['full','lite'])m[v]='/__xb2b_cards/'+m[v];}
 const result=await withPage({out,cardRoot:override?path.dirname(override):undefined},page=>page.evaluate(async data=>{try{return await window.runProbe(data);}catch(e){return {...window.xb2bPartial,pass:false,qaError:e.stack};}},{inputs,cards,smoke,manifest,qa}));
 result.sourceShas=await probeSourceShas();result.catalogMode={override:!!override,published:cards.published,sample:!!cards.bake?.sample,bakeVerified:cards.bake?.encode?.every(r=>r.pass)??null,plannerGate:cards.gate};
 if(!qa.ablation)await compareDrawCounts(result,inputs,cards,manifest,smoke);
 else result.countsScope='colour ablation; submission counts retained, no unchanged-model assertion';
 for(const im of result.images??[]){await fs.writeFile(path.join(out,im.name+'.png'),Buffer.from(im.data.split(',')[1],'base64'));delete im.data;}
 if(!smoke){for(const p of result.profiles){p.deltaE=[];for(const f of p.frames){if(p.profile==='T0')continue;const far=f.phase==='far',name=p.profile+'_'+(far?'far_':'')+f.condition+'_'+f.angle,a=path.join(out,name+'_l'+(far?1:0)+'.png'),b=path.join(out,name+'_l'+(far?2:1)+'.png');p.deltaE.push({phase:f.phase,condition:f.condition,angle:f.angle,...await comparePng(a,b,out,name)});}if(override)result.pass&&=p.deltaE.filter(d=>d.phase!=='far').every(d=>d.pass)&&!p.fallback;}}
 await fs.writeFile(path.join(out,smoke?'smoke.json':'probe.json'),JSON.stringify(result,null,2)+'\n');return result;
}
export async function runBake(options={}){
 // Implemented below; import is inert, so planCards never starts Chromium.
 const {bakeSample}=await import('./xb2b_probe.mjs');return bakeSample(options);
}
/** Extra gate for data packed in albedo alpha; X0e's albedo gate scores RGB only. */
export async function verifyCardCodes(bytes,images){
 const rows=[];for(let layer=0;layer<images.length;layer++){const reference=images[layer];for(const decoded of await decodeKtx2(bytes,[0,2],layer)){const ref=decoded.level===0?reference:await resizeImage(reference,decoded.w,decoded.h,false),code=v=>Math.max(0,Math.min(7,Math.round((v-KIT_RENDER.cardAlphaBias)/KIT_RENDER.cardAlphaTint)));let interior=0,mismatch=0,allMismatch=0,maxAlphaError=0;
  for(let y=0;y<ref.h;y++)for(let x=0;x<ref.w;x++){const i=(y*ref.w+x)*4,a=ref.data[i+3],want=code(a),actual=code(decoded.data[i+3]);maxAlphaError=Math.max(maxAlphaError,Math.abs(a-decoded.data[i+3]));allMismatch+=want!==actual;let flat=Math.abs(a-(KIT_RENDER.cardAlphaBias+want*KIT_RENDER.cardAlphaTint))<=1;for(let dy=-1;dy<=1&&flat;dy++)for(let dx=-1;dx<=1;dx++){const xx=Math.max(0,Math.min(ref.w-1,x+dx)),yy=Math.max(0,Math.min(ref.h-1,y+dy));if(Math.abs(ref.data[(yy*ref.w+xx)*4+3]-a)>1)flat=false;}if(flat){interior++;mismatch+=want!==actual;}}
  rows.push({layer,level:decoded.level,interior,mismatch,allMismatch,maxAlphaError,pass:interior>0&&mismatch===0});
 }}return {pass:rows.every(r=>r.pass),rows};
}
export async function bakeSample(options={}){
 const {out='/work/evidence/xb2b/cards',families=['tube_old','tube_90s','fr_shop'],ktx2='/work/evidence/xb2b/ktx2',all=false,inputs:providedInputs,keys:requestedKeys,catalog:catalogOverride,page,maxKeys:limit=maxKeys}=options;
 if(!Number.isInteger(limit)||limit<1)throw Error('maxKeys must be a positive integer');
 if(requestedKeys!==undefined&&!Array.isArray(requestedKeys))throw Error('keys must be an array of surface key strings');
 if(requestedKeys!==undefined&&requestedKeys.some(key=>typeof key!=='string'||!key))throw Error('keys must be an array of surface key strings');
 if(requestedKeys!==undefined&&requestedKeys.length>limit)throw Error(`keys length ${requestedKeys.length} exceeds maxKeys ${limit}`);
 if(providedInputs!==undefined&&!Array.isArray(providedInputs))throw Error('inputs must be an array of kit inputs');
 await fs.mkdir(out,{recursive:true});const materials=catalogOverride===undefined?await read(path.join(root,'content/gfx/materials.json')):catalogOverride;
 if(!materials||typeof materials!=='object')throw Error('catalog must be a material catalog object');
 const inputs=providedInputs!==undefined?providedInputs.slice():(all?coreInputs().inputs:await streetInputs()).filter(i=>all||families.includes(i.kitRaw.family));
 const selected=requestedKeys===undefined?null:new Set(requestedKeys),catalog=await planCards({inputs,materials,keys:requestedKeys});
 if(all&&!catalog.gate.pass)throw Error(catalog.gate.reason);
 const byKey=new Map();for(const input of inputs)for(const surface of cardSurfaces(input,{catalog:materials}))if((!selected||selected.has(surface.key))&&!byKey.has(surface.key))byKey.set(surface.key,{input,surface});
 if(selected)for(const key of selected)if(!byKey.has(key))throw Error('Unknown surface key in keys: '+key);
 if(catalogOverride!==undefined){const bytes=JSON.stringify(materials);catalog.sources.materials=createHash('sha256').update(bytes).digest('hex');await fs.writeFile(path.join(out,'materials.json'),bytes);}
 await fs.writeFile(path.join(out,'source_shas.json'),JSON.stringify(catalog.sources,null,2)+'\n');
 const tasks=catalog.sets.flatMap(set=>set.layers.map(l=>({...byKey.get(l.key),name:set.id+'_'+l.layer,w:set.full.w,h:set.full.h,insetScaleM:l.insetScaleM})));
 let manifest;try{manifest=await read(path.join(ktx2,'textures_manifest.json'));for(const f of manifest.files)f.path='/__xb2b_ktx2/'+f.path;for(const r of manifest.rows)for(const m of Object.values(r.maps))for(const v of ['full','lite'])m[v]='/__xb2b_ktx2/'+m[v];}catch{manifest={version:1,files:[],rows:[]};}
 const records=[],baked=new Map(),rules=await readRules(),hash=b=>createHash('sha256').update(b).digest('hex');
 const result=await withPage({out,bake:true,ktx2,catalog:catalogOverride,reuse:page},async page=>{
  // Persist every card as it finishes; keep only a single card's readbacks in the browser transport.
  const results=[];for(const task of tasks){const r=await page.evaluate(task=>window.runBake({tasks:[task],manifest:task.manifest}),{...task,manifest});if(!r.pass)throw Error('Bake shader errors: '+JSON.stringify(r.shaderErrors));const l=r.layers[0],maps={};
   for(const map of ['albedoA','nrao']){const data=new Uint8Array(l.maps[map]),repeat=new Uint8Array(l.maps['repeat_'+map]),flip=b=>{const d=new Uint8Array(b.length);for(let y=0;y<l.h;y++)d.set(b.subarray(y*l.w*4,(y+1)*l.w*4),(l.h-y-1)*l.w*4);return d;},png=await sharp(flip(data),{raw:{width:l.w,height:l.h,channels:4}}).png().toBuffer(),png2=await sharp(flip(repeat),{raw:{width:l.w,height:l.h,channels:4}}).png().toBuffer();
    if(!png.equals(png2))throw Error('Non-deterministic PNG '+task.name+'/'+map);const file='layers/'+task.name+'.'+map+'.png';await fs.mkdir(path.join(out,'layers'),{recursive:true});await fs.writeFile(path.join(out,file),png);maps[map]={file,sha256:hash(png),deterministic:true};}
   const rec={key:l.key,w:l.w,h:l.h,maps,detailRows:l.detailRows,bakeMs:l.bakeMs,totalMs:l.totalMs,windowRects:l.windowRects,library:l.library,acquired:l.acquired};records.push(rec);baked.set(l.key,rec);await fs.writeFile(path.join(out,'layers',task.name+'.json'),JSON.stringify(rec)+'\n');await fs.writeFile(path.join(out,'bake_progress.json'),JSON.stringify({done:records.length,total:tasks.length,last:task.name})+'\n');results.push({key:l.key});
  }return {pass:true,layers:results};});
 const files=[],encode=[],contacts=[];for(const set of catalog.sets){set.files={};for(const l of set.layers)l.windowRects=baked.get(l.key).windowRects;
  for(const map of ['albedoA','nrao']){set.files[map]={};for(const variant of ['full','lite']){const images=[];for(const l of set.layers){const im=await readImage(path.join(out,baked.get(l.key).maps[map].file));images.push(variant==='full'?im:await resizeImage(im,set.lite.w,set.lite.h,map==='nrao'));}const start=performance.now(),encodeMap=()=>map==='nrao'?encodeCardNumeric(images,rules):encodeCardAlbedo(images,rules),bytes=await encodeMap(),qc=await verifyKtx2(bytes,images,map,rules),firstQc=qc,chosenRules=rules;
    const codes=map==='albedoA'?await verifyCardCodes(bytes,images):null,second=await encodeMap();
    if(!Buffer.from(bytes).equals(Buffer.from(second)))throw Error('Non-deterministic KTX2 '+set.id+'/'+map);
    const file=(variant==='full'?'assets':'assets_lite')+'/gfx/kitcards/'+set.id+'.'+map+'.ktx2';await fs.mkdir(path.dirname(path.join(out,file)),{recursive:true});await fs.writeFile(path.join(out,file),bytes);const row={path:file,bytes:bytes.byteLength,sha256:hash(bytes)},metric={set:set.id,map,variant,encodeVerifyMs:performance.now()-start,deterministic:true,pass:qc.pass&&(codes?.pass??true),codes,qc,firstQc,encoder:map==='nrao'?{...chosenRules.encoder.uastc,level:4,rdo:false,mips:'explicit-X0e-reference'}:chosenRules.encoder.etc1s};files.push(row);encode.push(metric);set.files[map][variant]=file;
    await fs.writeFile(path.join(out,'encode_progress.json'),JSON.stringify(encode,null,2));
   }}
  for(let first=0;first<set.layers.length;first+=32){const layers=set.layers.slice(first,first+32),panels=[];for(const [i,l]of layers.entries())for(const [j,map]of ['albedoA','nrao'].entries()){const original=await readImage(path.join(out,baked.get(l.key).maps[map].file)),rgb=new Uint8Array(original.w*original.h*3);for(let p=0;p<original.w*original.h;p++)rgb.set(original.data.subarray(p*4,p*4+3),p*3);const im=await sharp(rgb,{raw:{width:original.w,height:original.h,channels:3}}).resize(128,128,{fit:'contain'}).png().toBuffer();panels.push({input:im,left:(i%4*2+j)*128,top:Math.floor(i/4)*128});}const contact='contact_'+set.id+(first?'_'+first/32:'')+'.png';await sharp({create:{width:1024,height:Math.ceil(layers.length/4)*128,channels:3,background:'#202833'}}).composite(panels).png().toFile(path.join(out,contact));contacts.push({path:contact,set:set.id,first,count:layers.length});}
 }
 catalog.published=false;catalog.bake={sample:!all||providedInputs!==undefined||requestedKeys!==undefined||catalogOverride!==undefined,files,contacts,records,encode,sourceManifest:hash(JSON.stringify(manifest))};await fs.writeFile(path.join(out,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');const summary={...result,pass:result.pass&&encode.every(e=>e.pass),cards:records.length,pngDeterminism:records.every(r=>Object.values(r.maps).every(m=>m.deterministic)),ktxDeterminism:encode.every(e=>e.deterministic),bakeMs:records.map(r=>r.bakeMs),encodeMs:encode.map(r=>r.encodeVerifyMs),files,catalog:path.join(out,'catalog.json')};await fs.writeFile(path.join(out,'bake.json'),JSON.stringify(summary,null,2)+'\n');return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;const result=await runProbe({out:get('--out','/work/evidence/xb2b/probe'),smoke:args.includes('--smoke'),catalog:get('--catalog'),families:get('--families')?.split(',')});console.log(JSON.stringify({pass:result.pass,profiles:result.profiles,shaderErrors:result.shaderErrors,pageErrors:result.pageErrors}));if(!result.pass)process.exitCode=1;}
