/** One software Chromium; composition checks only. Evidence never enters the code tree. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {decodeKtx2} from '../../gfx/ktx2_verify.mjs';
import {rowVariant,paintLinear,linearToSrgb} from '../../../js/gfx/materials/tokens.js';
import {chainBytes,formatTarget} from '../../../js/gfx/tex_formats.js';
const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url))),out=path.resolve(value('--out','/work/evidence/xb3')),ktx=path.resolve(value('--ktx2',out+'/ktx2'));
const mode=args.includes('--smoke')?'smoke':args.includes('--cost')?'cost':'composition';
const require=createRequire(import.meta.url);let sharp;try{sharp=require('sharp');}catch{sharp=require(path.join(root,'server/node_modules/sharp'));}
await fs.mkdir(out,{recursive:true});
const SAMPLES=['wall_plaster_white_a','wall_stucco_ochre_a','roof_clay_interlock_a','road_asphalt_a','paver_square_40_pattern_a','metal_rust_light','door_grille_folding_a','trim_civic','dec_streak_dark','mask_puddle_round','xd2_fs_doors','wall_plaster_white_c','wall_brick_red_a','wall_tile_mosaic_white_a','paver_hex_grey_a','roof_tole_rusty_a','glass_curtain_dark'];
async function prepareInputs(){
 const full=JSON.parse(await fs.readFile(path.join(root,'content/gfx/materials.json'))),catalog={...full,materials:full.materials.filter(r=>SAMPLES.includes(r.id)),decals:full.decals.filter(r=>SAMPLES.includes(r.id))};
 let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(ktx,'textures_manifest.json')));}catch(e){if(e.code!=='ENOENT')throw e;manifest={version:1,files:[],rows:[]};}
 const refs={},cache=new Map(),byUid=new Map(manifest.rows.map(r=>[r.uid,r]));
 for(const profile of ['T3','T2','T2M','T1','T0']){
  refs[profile]={};for(const row of [...catalog.materials,...catalog.decals]){
   const entry=byUid.get(row.uid)?.maps?.[row.kind==='mask'?'mask':'albedo'];if(!entry)continue;const variant=rowVariant(row,profile,catalog),file=entry[variant.file],key=file+':'+variant.skipLevels;
   if(!cache.has(key)){
    const bytes=new Uint8Array(await fs.readFile(path.join(ktx,file))),[ref]=await decodeKtx2(bytes,[variant.skipLevels]),a=[0,0,0];
    for(const y of [Math.max(0,ref.h/2-1),Math.floor(ref.h/2)])for(const x of [Math.max(0,ref.w/2-1),Math.floor(ref.w/2)]){
     const i=(Math.floor(y)*ref.w+Math.floor(x))*4,rgb=row.kind==='mask'?[...ref.data.slice(i,i+3)].map(c=>c/255):paintLinear([...ref.data.slice(i,i+3)].map(c=>c/255));for(let c=0;c<3;c++)a[c]+=rgb[c]/4;
    }
    cache.set(key,{center:a.map(c=>Math.round((row.kind==='mask'?c:linearToSrgb(c))*255)),w:ref.w,h:ref.h,level:variant.skipLevels,file});
   }
   refs[profile][row.uid]=cache.get(key);
  }
 }
 for(const f of manifest.files)f.path='/__xb3_ktx2/'+f.path;
 for(const r of manifest.rows)for(const m of Object.values(r.maps))for(const v of ['full','lite'])m[v]='/__xb3_ktx2/'+m[v];
 const config={catalog,manifest,references:refs,missingSamples:SAMPLES.filter(id=>!manifest.rows.some(r=>r.uid.endsWith('/'+id)))};
 await fs.writeFile(path.join(out,'probe_inputs.json'),JSON.stringify(config));
}
if(mode!=='smoke')await prepareInputs();
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),prefix='/__xb3_ktx2/',evidencePrefix='/__xb3_evidence/',base=url.pathname.startsWith(prefix)?ktx:url.pathname.startsWith(evidencePrefix)?out:root,rel=decodeURIComponent(url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):url.pathname.startsWith(evidencePrefix)?url.pathname.slice(evidencePrefix.length):url.pathname.slice(1)),file=path.resolve(base,rel);
 if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}
 const data=await fs.readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'})[path.extname(file)]??'application/octet-stream');res.end(data);
 }catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;const consoleLog=[],pageErrors=[],requests=[];let result;
function bytesCheck(stats){return stats.pools.map(p=>{const format=({BC7:36492,BC1:33777,BC3:33779,ASTC_4x4:37808,ETC2_RGB:37492,ETC2_RGBA:37496,RGBA32:1023})[p.target],expectedTexture=chainBytes(p.w,p.h,p.levels,formatTarget(format),p.capacity),expectedTable=p.tableBytes?(p.capacity+(['albedo','albedoA'].includes(p.mapKind)?2:0))*8*16:0;return {key:p.key,expectedTexture,expectedTable,actualTexture:p.textureBytes,actualTable:p.tableBytes,pass:expectedTexture===p.textureBytes&&expectedTable===p.tableBytes};});}
async function saveImages(result){for(const p of result.profiles??[]){
 const panels=[],legend=[];for(const [i,c]of p.conditions.entries())if(c.image){
  const input=Buffer.from(c.image.split(',')[1],'base64'),file=c.evidenceName;await fs.writeFile(path.join(out,file),input);
  // Keep historical ordinal names for comparisons, with descriptive primary names.
  const reference=p.profile+'-'+i+'.png';await fs.writeFile(path.join(out,reference),input);
  c.file=file;c.referenceFile=reference;panels.push({input,left:i%2*512,top:Math.floor(i/2)*512});legend.push({index:i,row:Math.floor(i/2),column:i%2,label:c.label,file,referenceFile:reference,blackReference:c.blackReference});delete c.image;
 }
 if(panels.length){const name=p.profile+'_contact.png';await sharp({create:{width:1024,height:1024,channels:4,background:'#202833'}}).composite(panels).png().toFile(path.join(out,name));p.contact=name;p.contactLegend=legend;await fs.writeFile(path.join(out,p.profile+'_contact_legend.json'),JSON.stringify({file:name,conditions:legend},null,2)+'\n');}
 if(p.poolSheets?.length){const panels=[];for(const [i,r]of p.poolSheets.entries()){for(const [j,kind]of ['albedo','nrao'].entries())panels.push({input:Buffer.from(r[kind].split(',')[1],'base64'),left:(i%8*2+j)*64,top:Math.floor(i/8)*64});delete r.albedo;delete r.nrao;}const name=p.profile+'_pools.png';await sharp({create:{width:1024,height:Math.ceil(p.poolSheets.length/8)*64,channels:4,background:'#202833'}}).composite(panels).png().toFile(path.join(out,name));p.poolSheet={file:name,order:p.poolSheets.map(r=>r.uid),columns:['albedo','nrao']};delete p.poolSheets;}
 p.nodeBytes=bytesCheck(p.stats);if(p.nodeBytes.some(x=>!x.pass))result.pass=false;
}}
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:512}}),page=await context.newPage();
 page.on('console',m=>{const r={type:m.type(),text:m.text()};consoleLog.push(r);if(r.type==='error'||r.text.startsWith('XB3 probe'))fs.appendFile(path.join(out,'probe_live.txt'),JSON.stringify(r)+'\n');});page.on('pageerror',e=>pageErrors.push(e.stack));page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
 const extra=args.includes('--profile')?'&profile='+encodeURIComponent(value('--profile')):'';
 await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb3_probe.html?${mode}=1${extra}`,{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.xb3Run!==undefined,null,{timeout:120000});
 result=await Promise.race([page.evaluate(()=>window.xb3Run),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(Error('Probe exceeded 20 minutes')),1200000);timer.unref();})]);
 result.pageErrors=pageErrors;result.requestFailures=requests;result.pass&&=pageErrors.length===0;
 await saveImages(result);const filename=mode==='smoke'?'smoke.json':mode==='cost'?'cost.json':'probe.json';await fs.writeFile(path.join(out,filename),JSON.stringify(result,null,2));
 console.log(JSON.stringify({pass:result.pass,error:result.error,profiles:result.profiles?.map(p=>({profile:p.profile,delta:p.delta,afterWarm:p.programsAfterWarm,layer:p.layerPass,batch:p.batch?.pass,tokens:p.tokens?.pass,tangents:p.tangents?.pass})),pageErrors:pageErrors.length,shaderErrors:result.shaderErrors?.length,glErrors:result.glErrors}));process.exitCode=result.pass?0:1;
}finally{await fs.writeFile(path.join(out,mode==='smoke'?'smoke_console.json':mode==='cost'?'cost_console.json':'console.json'),JSON.stringify(consoleLog,null,2));await browser?.close();await new Promise(resolve=>server.close(resolve));}
