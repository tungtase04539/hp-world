/** One Chromium. Local repo + fixed XD6 evidence prefix; no game assets needed. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { decodePng } from './png.mjs';

const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d,root=fileURLToPath(new URL('../../../',import.meta.url)),out=path.resolve(value('--out','/work/evidence/xb4a')),ktx=path.resolve(value('--ktx2',out+'/ktx2')),mode=args.includes('--smoke')?'smoke':args.includes('--cost')?'cost':'composition';
const require=createRequire(import.meta.url);let sharp;try{sharp=require('sharp');}catch{sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');}
await fs.mkdir(out,{recursive:true});
async function prepareInputs(){
  let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(ktx,'xd6_rows.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;manifest={version:1,files:[],rows:[]};}
  const quality={approved:true,source:'verified manifest',failures:[]};
  if(args.includes('--include-quarantine')){
    const encoded=JSON.parse(await fs.readFile(path.join(ktx,'encode_results.json'),'utf8')),rows=[],files=[];
    for(const result of encoded.results){const row=structuredClone(result.row);for(const variant of result.variants){const file=variant.quarantine??variant.path;row.maps.mask[variant.variant]=file;files.push({path:file,bytes:variant.bytes,sha256:variant.sha256});if(!variant.verification.pass)quality.failures.push({id:result.id,variant:variant.variant,metrics:variant.verification.metrics});}rows.push(row);}
    manifest={...manifest,rows,files};quality.approved=quality.failures.length===0;quality.source='QA including quarantine; never publish this manifest';
  }
  if(args.includes('--fallback-only')){
    manifest.rows=manifest.rows.filter(row=>!row.uid.startsWith('XD6/cloud_'));const used=new Set(manifest.rows.flatMap(row=>Object.values(row.maps).flatMap(map=>[map.full,map.lite])));manifest.files=manifest.files.filter(file=>used.has(file.path));quality.cloudSource='forced deterministic fallback';
  }
  for(const file of manifest.files)file.path='/__xb4a_ktx2/'+file.path;
  for(const row of manifest.rows)for(const map of Object.values(row.maps))for(const variant of ['full','lite'])map[variant]='/__xb4a_ktx2/'+map[variant];
  const rules=JSON.parse(await fs.readFile(new URL('../../gfx/tex_rules.json',import.meta.url),'utf8'));await fs.writeFile(path.join(out,'probe_inputs.json'),JSON.stringify({manifest,rules,quality},null,2)+'\n');
}
if(mode!=='smoke')await prepareInputs();
// Original CIE Lab / CIEDE2000 implementation. These are paired composition
// differences on the same software renderer, not a display-colour calibration.
function lab(rgb){const c=rgb.map(x=>{const v=x/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}),xyz=[(.4124564*c[0]+.3575761*c[1]+.1804375*c[2])/.95047,.2126729*c[0]+.7151522*c[1]+.0721750*c[2],(.0193339*c[0]+.1191920*c[1]+.9503041*c[2])/1.08883].map(x=>x>216/24389?Math.cbrt(x):x*841/108+4/29);return [116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];}
function deltaE(a,b){
  const [l1,a1,b1]=a,[l2,a2,b2]=b,rad=Math.PI/180,c1=Math.hypot(a1,b1),c2=Math.hypot(a2,b2),c=(c1+c2)/2,g=(1-Math.sqrt(c**7/(c**7+25**7)))/2,ap1=(1+g)*a1,ap2=(1+g)*a2,cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2),h1=(Math.atan2(b1,ap1)/rad+360)%360,h2=(Math.atan2(b2,ap2)/rad+360)%360,dl=l2-l1,dc=cp2-cp1;
  let dh=h2-h1;if(cp1*cp2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
  const dH=2*Math.sqrt(cp1*cp2)*Math.sin(dh*rad/2),lp=(l1+l2)/2,cp=(cp1+cp2)/2,hp=cp1*cp2===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:(h1+h2+(h1+h2<360?360:-360))/2,t=1-.17*Math.cos((hp-30)*rad)+.24*Math.cos(2*hp*rad)+.32*Math.cos((3*hp+6)*rad)-.20*Math.cos((4*hp-63)*rad),sl=1+.015*(lp-50)**2/Math.sqrt(20+(lp-50)**2),sc=1+.045*cp,sh=1+.015*cp*t,rt=-2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(60*Math.exp(-(((hp-275)/25)**2))*rad);
  return Math.sqrt((dl/sl)**2+(dc/sc)**2+(dH/sh)**2+rt*(dc/sc)*(dH/sh));
}
// Published neutral/hue reference pair; fail closed if the metric is mistranscribed.
if(Math.abs(deltaE([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)>.00005)throw Error('CIEDE2000 reference check failed');
function compareSky(a,b){const A=decodePng(a),B=decodePng(b);if(A.width!==B.width||A.height!==B.height)throw Error('Dome size mismatch');const differences=new Float32Array(A.width*A.height);let sum=0,max=0,changed=0;for(let p=0;p<differences.length;p++){const i=p*4;if(A.data[i]===B.data[i]&&A.data[i+1]===B.data[i+1]&&A.data[i+2]===B.data[i+2])continue;const d=deltaE(lab([...A.data.subarray(i,i+3)]),lab([...B.data.subarray(i,i+3)]));differences[p]=d;sum+=d;max=Math.max(max,d);changed++;}differences.sort();const mean=sum/differences.length,p95=differences[Math.floor((differences.length-1)*.95)];return {pixels:differences.length,changed,mean,p95,max,pass:mean<=.5&&p95<=1};}
async function saveImages(result,tag){
  for(const p of result.profiles??[]){const panels=[],legend=[];
    const add=async(c,i)=>{const image=Buffer.from(c.image.split(',')[1],'base64'),file=`${tag}_${p.profile}_${c.id}.png`;await fs.writeFile(path.join(out,file),image);panels.push({input:await sharp(image).resize(256,256).png().toBuffer(),left:i%4*256,top:Math.floor(i/4)*256});legend.push({id:c.id,file,column:i%4,row:Math.floor(i/4)});delete c.image;c.file=file;};
    for(const[i,c]of p.conditions.entries())await add(c,i);
    for(const c of p.shadow?.images??[])await add(c,panels.length);if(p.shadow)delete p.shadow.images;
    for(const c of p.styleFade?.images??[])await add(c,panels.length);if(p.styleFade)delete p.styleFade.images;
    const file=`${tag}_${p.profile}_contact.png`;await sharp({create:{width:1024,height:Math.ceil(panels.length/4)*256,channels:4,background:'#000000'}}).composite(panels).png().toFile(path.join(out,file));p.contact={file,legend};
    for(const pair of [...p.identity??[],...p.designDelta??[]]){const data={},design=pair.label==='intended design delta';for(const type of design?['reference','withFix','withoutFix']:['reference','corrected']){const bytes=Buffer.from(pair[type].split(',')[1],'base64'),file=`${design?'design_delta':'identity'}_${p.profile}_${pair.id}_${type}.png`;await fs.writeFile(path.join(out,file),bytes);data[type]=bytes;pair[type]=file;}if(design){for(const type of ['withFix','withoutFix']){const {pass,...metric}=compareSky(data.reference,data[type]);pair[type+'Metric']=metric;}}else pair.metric=compareSky(data.reference,data.corrected);}
    if(p.arrays?.images?.length){const images=p.arrays.images,panels=[];for(const[i,c]of images.entries()){const image=Buffer.from(c.image.split(',')[1],'base64');panels.push({input:await sharp(image).resize(256,256).png().toBuffer(),left:i%4*256,top:Math.floor(i/4)*256});delete c.image;c.column=i%4;c.row=Math.floor(i/4);}const file=`arrays_${p.profile}_contact.png`;await sharp({create:{width:1024,height:Math.ceil(images.length/4)*256,channels:4,background:'#000000'}}).composite(panels).png().toFile(path.join(out,file));p.arrays.contact={file,legend:images};delete p.arrays.images;}
    p.gates={programs:p.programsAfterWarm===0&&p.skyPrograms<=2&&p.programFamilies.pass,identityDefault:p.identity?.length===5&&p.identity.every(x=>x.lowSunEnabled===1&&x.lowSunWeight===0&&x.metric.pass),designDeltaRecorded:p.designDelta?.length===1&&p.designDelta.every(x=>x.label==='intended design delta'&&Number.isFinite(x.withFixMetric.mean)&&Number.isFinite(x.withoutFixMetric.mean)),mirror:p.mirrors?.every(x=>x.pass)??null,shadow:p.shadow?!!(p.shadow.mirrorPass&&p.shadow.eyeRow.pass&&p.shadow.patches.pass&&p.shadow.motion.pass&&p.shadow.horizonPass):null,crossfade:p.crossfade?.pass??null,styleFade:p.styleFade?.pass??null,arrays:p.arrays?.complete&&p.arrays.groups.every(x=>x.pass)};
  }
}
const server=http.createServer(async(req,res)=>{try{
  if(req.url==='/__xb4a_no_assets.js'){res.setHeader('Content-Type','text/javascript');res.end('export function setGlbLighting() {}\n');return;}
  const url=new URL(req.url,'http://localhost'),prefix='/__xb4a_ktx2/',evidence='/__xb4a_evidence/',base=url.pathname.startsWith(prefix)?ktx:url.pathname.startsWith(evidence)?out:path.resolve(root),rel=decodeURIComponent(url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):url.pathname.startsWith(evidence)?url.pathname.slice(evidence.length):url.pathname.slice(1)),file=path.resolve(base,rel);
  if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403).end();return;}const data=await fs.readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'})[path.extname(file)]??'application/octet-stream');res.end(data);
}catch{res.writeHead(404).end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');let browser,result;const consoleLog=[],pageErrors=[],requests=[];
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:512,height:512},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',error=>pageErrors.push(error.stack??error.message));page.on('console',message=>consoleLog.push({type:message.type(),text:message.text()}));page.on('requestfailed',request=>requests.push({url:request.url(),failure:request.failure()}));page.on('response',response=>{if(response.status()>=400)requests.push({url:response.url(),status:response.status()});});
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4a_probe.html?qa=1&qaTier=0&timefreeze=1&${mode==='smoke'?'smoke=1':mode==='cost'?'cost=1':''}${args.includes('--profile')?'&profile='+encodeURIComponent(value('--profile')):''}${args.includes('--debug-dir')?'&debugdir=1':''}`,{waitUntil:'load',timeout:60000});
  await page.waitForFunction(()=>window.xb4aRun!==undefined,null,{timeout:300000});result=await page.evaluate(()=>window.xb4aRun);await saveImages(result,mode);
  if(mode==='composition'){
    const costPage=await context.newPage();costPage.on('pageerror',error=>pageErrors.push(error.stack??error.message));await costPage.goto(`http://127.0.0.1:${server.address().port}/tools/qa/gfx/xb4a_probe.html?qa=1&qaTier=0&cost=1&profile=T3`,{waitUntil:'load',timeout:60000});await costPage.waitForFunction(()=>window.xb4aRun!==undefined,null,{timeout:60000});const cost=await costPage.evaluate(()=>window.xb4aRun);await fs.writeFile(path.join(out,'cost.json'),JSON.stringify(cost,null,2)+'\n');result.costLoaded=cost.pass;await costPage.close();
  }
}catch(error){result={...(result??{}),pass:false,error:error.stack};}
finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
result={...result,pageErrors,requests,quality:mode==='smoke'?null:JSON.parse(await fs.readFile(path.join(out,'probe_inputs.json'),'utf8')).quality};result.compositionPass=!!result.pass&&pageErrors.length===0&&requests.length===0;result.pass=result.compositionPass&&(mode!=='composition'||result.profiles.every(p=>Object.values(p.gates).every(v=>v===true))&&result.costLoaded&&result.quality.approved);await fs.writeFile(path.join(out,mode==='composition'?'probe.json':mode+'.json'),JSON.stringify(result,null,2)+'\n');await fs.writeFile(path.join(out,mode+'_console.json'),JSON.stringify(consoleLog,null,2)+'\n');console.log(JSON.stringify({mode,pass:result.pass,compositionPass:result.compositionPass,error:result.error,profiles:result.profiles?.map(p=>({profile:p.profile,afterWarm:p.afterWarm,programsAfterWarm:p.programsAfterWarm,gates:p.gates})),shaderErrors:result.shaderErrors?.length,pageErrors:pageErrors.length,requests:requests.length}));if(!result.pass)process.exitCode=1;
