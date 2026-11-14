// Offline sampler inventory. Importing this module never starts a server or GPU.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
const PROBE_SHA256=sha(fs.readFileSync(fileURLToPath(import.meta.url)));
export function kitQueueIdle(kits){
 return !kits?.on||(!kits.error&&!kits.contextLost&&!kits.contextRestoring&&kits.ready===true&&kits.queue===0&&(kits.buildings?.fading??0)===0);
}
export function legacyBuildingFallback(kits){
 return kits?.on===false&&kits.source==='two-bank-legacy'&&kits.kitBanks===2&&kits.legacyBuildings===true&&kits.ready===true&&kits.queue===0;
}
export function compareProgramKeys(base,current){
 const keys=rows=>new Set(rows.map(p=>p.cacheKeySha256??sha(p.cacheKey)));
 const a=keys(base),b=keys(current);
 return {base:[...a].sort(),current:[...b].sort(),added:[...b].filter(k=>!a.has(k)).sort(),removed:[...a].filter(k=>!b.has(k)).sort()};
}
export async function waitForKitQueueIdle(page,{timeoutMs=300000}={}){
 await page.waitForFunction(source=>!!__hp.gfx?.kits?.error||(0,eval)('('+source+')')(__hp.gfx?.kits),kitQueueIdle.toString(),{timeout:timeoutMs});
 const kits=await page.evaluate(()=>__hp.gfx?.kits??null);
 if(!kitQueueIdle(kits))throw Error('Kit queue changed before street capture');
 return kits;
}
/** Three's expanded GLSL still contains light loops and conditional branches. */
export function preprocessGlsl(source){
 const macros=new Map(),stack=[];let active=true;
 const expand=text=>{for(let i=0;i<20;i++){const next=text.replace(/\b[A-Za-z_]\w*\b/g,id=>macros.get(id)??id);if(next===text)return text;text=next;}return text;};
 const expression=text=>{text=text.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g,(_,a,b)=>macros.has(a??b)?'1':'0');text=expand(text).replace(/\b[A-Za-z_]\w*\b/g,'0');if(!/^[\d\s()+\-*/%<>=!&|~^?:.]+$/.test(text))throw Error('Unsupported GLSL condition '+text);return !!Function('return Number('+text+')')();};
 // Match r186's unroll_loop implementation; light numbers are expanded first.
 source=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
 const lines=[];
 for(const line of source.split('\n')){
  const directive=/^\s*#\s*(\w+)\s*(.*)$/.exec(line);
  if(!directive){if(active)lines.push(expand(line));continue;}
  const [,op,arg]=directive;
  if(['if','ifdef','ifndef'].includes(op)){const yes=op==='if'?active&&expression(arg):op==='ifdef'?macros.has(arg.trim()):!macros.has(arg.trim());stack.push({parent:active,taken:!!yes});active=active&&!!yes;}
  else if(op==='elif'){const top=stack.at(-1);if(!top)throw Error('Unmatched #elif');active=top.parent&&!top.taken&&expression(arg);top.taken||=active;}
  else if(op==='else'){const top=stack.at(-1);if(!top)throw Error('Unmatched #else');active=top.parent&&!top.taken;top.taken=true;}
  else if(op==='endif'){const top=stack.pop();if(!top)throw Error('Unmatched #endif');active=top.parent;}
  else if(active&&op==='define'){const m=/^(\w+)(\s+.*)?$/.exec(arg);if(m)macros.set(m[1],m[2]?.trim()||'1');}
  else if(active&&op==='undef')macros.delete(arg.trim());
  else if(active&&op==='pragma')lines.push('#pragma '+arg);
 }
 if(stack.length)throw Error('Unclosed GLSL conditional');
 return lines.join('\n');
}
/** ANGLE's Vulkan translation is a textual SPIR-V word dump, not GLSL. */
function spirvSamplers(source){
 const text=String(source??''),start=text.search(/\b0x07230203\b/i);if(start<0)return null;
 const words=[...text.slice(start).matchAll(/\b0x([\da-f]{8})\b/ig)].map(m=>Number.parseInt(m[1],16)>>>0);
 if(words.length<5||words[4]!==0||words[3]<1)throw Error('Invalid SPIR-V header');
 const types=new Map(),constants=new Map(),variables=[],names=new Map(),decorations=new Map();
 const nameOf=words=>{const bytes=[];for(const word of words)for(let shift=0;shift<32;shift+=8){const byte=(word>>>shift)&255;if(!byte)return new TextDecoder().decode(new Uint8Array(bytes));bytes.push(byte);}throw Error('Unterminated SPIR-V name');};
 for(let at=5;at<words.length;){
  const length=words[at]>>>16,op=words[at]&65535;
  if(length<1||at+length>words.length)throw Error('Invalid SPIR-V instruction at word '+at);
  const a=words.slice(at+1,at+length);
  if([21,25,26,27,28,29,32].includes(op)){
   const minimum={21:3,25:8,26:1,27:2,28:3,29:2,32:3}[op];
   if(a.length<minimum)throw Error('Incomplete SPIR-V type '+op);
   types.set(a[0],{op,args:a.slice(1)});
  }else if(op===43||op===50){
   if(a.length<3)throw Error('Incomplete SPIR-V constant');
   constants.set(a[1],{type:a[0],words:a.slice(2)});
  }else if(op===59){
   if(a.length<3)throw Error('Incomplete SPIR-V variable');
   variables.push({type:a[0],id:a[1],storage:a[2]});
  }else if(op===5){
   if(a.length<2)throw Error('Incomplete SPIR-V name');
   names.set(a[0],nameOf(a.slice(1)));
  }else if(op===71&&(a[1]===33||a[1]===34)){
   if(a.length!==3)throw Error('Incomplete SPIR-V descriptor decoration');
   const row=decorations.get(a[0])??{};row[a[1]===33?'binding':'descriptorSet']=a[2];decorations.set(a[0],row);
  }
  at+=length;
 }
 const arrayLength=id=>{
  const c=constants.get(id),type=c&&types.get(c.type);
  if(!c||type?.op!==21||![32,64].includes(type.args[0]))throw Error('Unknown SPIR-V descriptor array length '+id);
  const value=c.words[0]+(type.args[0]===64?(c.words[1]??0)*4294967296:0);
  if(!Number.isSafeInteger(value)||value<1||type.args[1]===1&&(c.words.at(-1)&0x80000000)!==0)throw Error('Invalid SPIR-V descriptor array length '+id);
  return value;
 };
 const descriptorCount=(id,seen=new Set())=>{
  if(seen.has(id))throw Error('Cyclic SPIR-V descriptor type '+id);
  const t=types.get(id);if(!t)return 0;seen.add(id);
  if(t.op===32)return descriptorCount(t.args[1],seen);
  if(t.op===28){const count=descriptorCount(t.args[0],seen),size=count?count*arrayLength(t.args[1]):0;if(!Number.isSafeInteger(size))throw Error('SPIR-V descriptor array is too large');return size;}
  if(t.op===29){if(descriptorCount(t.args[0],seen))throw Error('Unbounded SPIR-V descriptor array');return 0;}
  if(t.op===27){const image=types.get(t.args[0]);if(image?.op!==25)throw Error('Unknown SPIR-V sampled image type');return 1;}
  if(t.op===25){if(t.args[5]===1)return 1;if(t.args[5]===2)return 0;throw Error('Unknown SPIR-V image sampling mode');}
  return 0; // Separate sampler objects and storage resources are not image bindings.
 };
 const result=[],bindings=new Map();
 for(const v of variables){
  if(v.storage!==0)continue; // UniformConstant is the sampled-resource storage class.
  const size=descriptorCount(v.type);if(!size)continue;
  const d=decorations.get(v.id)??{},name=names.get(v.id)??'spirv:'+v.id;
  const row={name,size,...d,variableId:v.id};
  if(d.binding!==undefined&&d.descriptorSet!==undefined){
   const key=d.descriptorSet+':'+d.binding,prior=bindings.get(key);
   if(prior){if(prior.size!==size)throw Error('Conflicting SPIR-V descriptor binding '+key);continue;}
   bindings.set(key,row);
  }
  result.push(row);
 }
 return result;
}
export function stageSamplers(source){
 const spirv=spirvSamplers(source);if(spirv)return spirv;
 // MSL entry-point texture attributes enumerate the translated active bindings.
 const metal=[...String(source).matchAll(/\b(?:depth|texture)(?:1d|2d|3d|cube)(?:_array)?\s*<[^>]+>[^;{}\n]*?\[\[texture\((\d+)\)\]\]/g)];
 if(metal.length||String(source).includes('#include <metal_stdlib>'))return [...new Set(metal.map(m=>m[1]))].map(name=>({name,size:1}));
 const hlsl=[...String(source).matchAll(/\bTexture(?:1D|2D|3D|Cube)(?:Array)?(?:\s*<[^>]+>)?\s+\w+\s*(?:\[\s*(\d+)\s*\])?\s*:\s*register\(\s*t(\d+)\s*\)/g)];
 if(hlsl.length)return hlsl.map(m=>({name:'t'+m[2],size:Number(m[1]??1)}));
 let text=String(source??'');
 // Preprocess twice: Three unrolls before GLSL #if evaluation. Numeric light
 // defines are read here only to expand the loop bounds before that pass.
 const numbers=new Map([...text.matchAll(/^\s*#define\s+(\w+)\s+(\d+)\s*$/gm)].map(m=>[m[1],m[2]]));
 text=text.replace(/#pragma unroll_loop_start\s+for\s*\(\s*int i\s*=\s*(\w+)\s*;\s*i\s*<\s*(\w+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s*#pragma unroll_loop_end/g,(_,start,end,body)=>{
  const bounds=start+'..'+end;start=Number(numbers.get(start)??start);end=Number(numbers.get(end)??end);if(!Number.isInteger(start)||!Number.isInteger(end)||end>100)throw Error('Unknown unroll bound '+bounds);
  return Array.from({length:Math.max(0,end-start)},(_,n)=>body.replace(/\[\s*i\s*\]/g,'[ '+(start+n)+' ]').replaceAll('UNROLLED_LOOP_INDEX',String(start+n))).join('\n');
 });
 text=preprocessGlsl(text);
 // ANGLE folds numeric ternaries before allocating samplers. Resolve the same
 // constant expressions after light unrolling and macro expansion, including
 // the old sun-shadow expression used by the pinned-base control.
 const condition=/\(\s*(-?\d+)\s*(==|!=|<=|>=|<|>)\s*(-?\d+)\s*\?/g;
 for(let match; (match=condition.exec(text));){
  let depth=1,nested=0,colon=-1,end=match.index+match[0].length;
  for(;end<text.length;end++){const c=text[end];if(c==='(')depth++;else if(c===')'&&--depth===0)break;else if(depth===1&&c==='?')nested++;else if(depth===1&&c===':'){if(nested)nested--;else if(colon<0)colon=end;}}
  if(colon<0||depth!==0)continue;
  const a=Number(match[1]),b=Number(match[3]),yes=({ '==':a===b,'!=':a!==b,'<=':a<=b,'>=':a>=b,'<':a<b,'>':a>b })[match[2]],branch=yes?text.slice(match.index+match[0].length,colon):text.slice(colon+1,end);
  text=text.slice(0,match.index)+'('+branch+')'+text.slice(end+1);condition.lastIndex=0;
 }
 const functions=new Map();
 const pattern=/\b(?:void|bool|float|int|uint|[biu]?vec[234]|mat[234]|[A-Z]\w*)\s+(\w+)\s*\([^;{}]*\)\s*\{/g;
 for(const match of text.matchAll(pattern)){let end=match.index+match[0].length,depth=1;for(;end<text.length&&depth;end++){if(text[end]==='{')depth++;else if(text[end]==='}')depth--;}const body=text.slice(match.index+match[0].length,end-1);functions.set(match[1],(functions.get(match[1])??'')+'\n'+body);}
 if(!functions.has('main'))throw Error('Shader has no main');
 const reached=new Set(),queue=['main'];let body='';
 while(queue.length){const name=queue.pop();if(reached.has(name))continue;reached.add(name);const code=functions.get(name)??'';body+='\n'+code;for(const call of code.matchAll(/\b(\w+)\s*\(/g))if(functions.has(call[1])&&!reached.has(call[1]))queue.push(call[1]);}
 const samplers=[];
 for(const declaration of text.matchAll(/\buniform\s+(?:(?:lowp|mediump|highp)\s+)?[iu]?sampler\w+\s+([^;]+);/g))for(const item of declaration[1].split(',')){
  const m=/^\s*(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*$/.exec(item);if(!m)throw Error('Unsupported sampler declaration '+item);
  if(new RegExp('\\b'+m[1]+'\\b').test(body))samplers.push({name:m[1],size:Number(m[2]??1)});
 }
 return samplers;
}
/** Counts translated stage bindings (Metal and GLSL); accepts a stage pair. */
export function countStages(glsl){
 const count=source=>stageSamplers(source).reduce((n,u)=>n+u.size,0);
 if(typeof glsl==='string')return count(glsl);
 const vertex=count(glsl?.vertex),fragment=count(glsl?.fragment);
 return {vertex,fragment,combined:vertex+fragment};
}
/** ANGLE's HLSL texture registers are not WebGL sampler-unit counts. */
export function samplerBackendPass({gpu='metal',renderer='',programs=[],caps={},kitsError=null}={}){
 if(kitsError!==null||!programs.length||!programs.every(p=>p.linked===true))return false;
 if(gpu==='d3d11'||/D3D11|Direct3D11|ANGLE.*D3D/i.test(renderer))return true;
 return programs.every(p=>!p.translationCountError&&[['vertex','vert'],['fragment','frag'],['combined','combined']].every(([stage,cap])=>Number.isInteger(p.counts?.[stage])&&p.counts[stage]>=0&&Number.isInteger(caps[cap])&&caps[cap]>=0&&p.counts[stage]<=caps[cap]));
}
/** Published cells must contain live replacement buildings, not just legacy art. */
export function kitPublicationReady(kits){
 if(kits?.on!==true||kits.ready!==true||kits.error!==null)return false;
 const positive=field=>['lod0','lod1','lod2'].some(lod=>Number.isInteger(kits[field]?.[lod])&&kits[field][lod]>0);
 return positive('cells')&&positive('buildings');
}

function gpuMatches(gpu,renderer){
 return gpu==='swiftshader'?/SwiftShader/i.test(renderer):gpu==='metal'?/ANGLE.*Metal.*Apple|ANGLE.*Apple.*Metal/i.test(renderer):/NVIDIA|4060/i.test(renderer)&&/D3D11|Direct3D11/i.test(renderer);
}
function requireD3dRenderer(gpu,renderer){
 if(gpu==='d3d11'&&!gpuMatches(gpu,renderer))throw Object.assign(Error('NO-GO: wrong GPU '+renderer),{code:'GSAMP_WRONG_GPU'});
}

export async function runSamplerProbe({out,profiles=['T3','T2','T2M','T1','T0'],gfx2='sky,light,weather,water,lod,kits',base=ROOT,views=['c8','aerial','street'],kitBanks,gpu='metal',lease,sharedBrowser,initScripts=[],urlParams={},onContext,onReady,prepareView,settlementTimeoutMs=600000,kitQueueTimeoutMs=300000}={}){
 if(!out)throw Error('--out required');
 if(!Array.isArray(profiles)||!profiles.length||profiles.some(profile=>!['T3','T2','T2M','T1','T0'].includes(profile)))throw Error('At least one supported profile required');
 if(!['metal','d3d11','swiftshader'].includes(gpu))throw Error('unsupported GPU');
 if(kitBanks!==undefined&&![1,2,4].includes(Number(kitBanks)))throw Error('kitBanks must be 4, 2 or 1');
 settlementTimeoutMs=Number(settlementTimeoutMs);kitQueueTimeoutMs=Number(kitQueueTimeoutMs);
 if(![settlementTimeoutMs,kitQueueTimeoutMs].every(n=>Number.isFinite(n)&&n>0))throw Error('Settlement timeouts must be positive');
 if(gpu==='d3d11'&&process.env.HPW_GPU!=='dgpu')throw Error('d3d11 requires HPW_GPU=dgpu');
 out=path.resolve(out);base=path.resolve(base);fs.mkdirSync(out,{recursive:true});
 const imp=rel=>import(pathToFileURL(path.join(ROOT,rel)).href);
 const [{createRb1Server,markSplitNavigation},{createAssetFallback,waitForRendererOrBootFailure},{parseGlbPartBytes},{acquireGpu,gpuChromeArgs},{PW_URL},{canvasScreenshot},{pixelStats}]=await Promise.all([
  imp('tools/qa/mac/rb1_gpu.mjs'),imp('tools/qa/mac/ring_env_probe.mjs'),imp('tools/asset_urls.mjs'),imp('tools/qa/gpulock.mjs'),imp('tools/qa/pw.mjs'),imp('tools/qa/gfx/clip.mjs'),imp('tools/qa/gfx/png.mjs')]);
 const {chromium}=await import(PW_URL),git=args=>execFileSync('git',args,{cwd:base,timeout:60000,maxBuffer:256*1048576,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'},stdio:['ignore','pipe','ignore']});
 const pin=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(base,'js/assets.js'),'utf8'))[1];
 const partBytes=parseGlbPartBytes(fs.readFileSync(path.join(base,'js/glbparts.js'),'utf8')),blobs=new Map();
 const assets=createAssetFallback({pin,partBytes,exists:r=>fs.existsSync(path.join(base,r)),readBlob(rel){if(!blobs.has(rel))blobs.set(rel,git(['cat-file','blob',pin+':'+rel]));return blobs.get(rel);}});
 let revision=null;try{revision=git(['rev-parse','HEAD']).toString().trim();}catch{}
 const result={schema:'hp.gfx.sampler-probe/1',base:revision,probeSha256:PROBE_SHA256,gpuMode:gpu,calibrationOnly:gpu==='swiftshader',startedAt:new Date().toISOString(),profiles:{},errors:[]};
 const ledger=JSON.parse(fs.readFileSync(path.join(base,'docs/gfx/rb1_gpu.json'))),golden=JSON.parse(fs.readFileSync(path.join(base,'tools/qa/gfx/golden_scenes.json')));
 let release,browser,server,context;const oldTemp=process.env.TMPDIR;
 const save=()=>fs.writeFileSync(path.join(out,'sampler_probe.json'),JSON.stringify(result,null,2)+'\n');
 try{
  console.log('sampler probe: waiting for GPU lease');if(!lease)release=await acquireGpu('GSAMP sampler probe '+gpu,300000);else if(typeof lease!=='function'||!lease.lockDir)throw Error('Invalid caller GPU lease');
  const args=[...gpuChromeArgs(),'--use-angle='+gpu,'--enable-privileged-webgl-extensions','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run','--mute-audio'];
  fs.mkdirSync(path.join(out,'browser-temp'),{recursive:true});process.env.TMPDIR=path.join(out,'browser-temp');
  const executablePath=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined);
  browser=sharedBrowser??await chromium.launch({executablePath,headless:true,args,timeout:120000});
  result.chromeVersion=browser.version();
  const serving=await createRb1Server([],result.errors,[],base);server=serving.server;const {origin}=serving;
  context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:720},deviceScaleFactor:1});
  for(const script of initScripts)await context.addInitScript(script.fn,script.arg);
  await context.addInitScript(()=>{let s=314159;Math.random=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};});
  // Three deletes shader handles on first use. Retain the driver's translated
  // source immediately before that deletion, including failed links.
  await context.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype,remove=proto.deleteShader;
   proto.deleteShader=function(shader){
    this.__gsampShaderSources??=new WeakMap();
    try{const ext=this.getExtension('WEBGL_debug_shaders');this.__gsampShaderSources.set(shader,{source:this.getShaderSource(shader)||'',translated:ext?.getTranslatedShaderSource(shader)||'',compiled:this.getShaderParameter(shader,this.COMPILE_STATUS),log:this.getShaderInfoLog(shader)||''});}catch{}
    return remove.call(this,shader);
   };
  });
  await context.route(/\/assets(?:_lite)?\//,async route=>{const asset=assets.resolve(route.request().url());if(asset)await route.fulfill({status:200,...asset});else await route.fallback();});
  await context.route('**/*',async route=>{const u=route.request().url();if(u.startsWith(origin)||/^(data|blob):/.test(u))await route.fallback();else await route.abort();});
  await onContext?.({context,origin,base});
  const page=await context.newPage();let row;
  page.on('console',m=>{if(m.type()==='error')row?.consoleErrors.push(m.text());});page.on('pageerror',e=>row?.pageErrors.push(e.stack??String(e)));
  for(const profile of profiles){
   row={profile,tier:null,gpu:null,chromeVersion:result.chromeVersion,kitsRequested:false,consoleErrors:[],pageErrors:[],views:[],programs:[],modules:[]};result.profiles[profile]=row;
   row.sourceHashes=Object.fromEntries(['js/gfx/caps.js','js/gfx/kits/runtime.js','js/gfx/kits/lod1.js','js/gfx/materials/facade_card.js','js/gfx/street/render.js','content/gfx/material_residency.json'].filter(file=>fs.existsSync(path.join(base,file))).map(file=>[file,sha(fs.readFileSync(path.join(base,file)))]));
   const requests=new Set(),onRequest=req=>{const u=new URL(req.url());if(/\.(?:m?js)$/.test(u.pathname))requests.add(u.pathname);};page.on('request',onRequest);
   try{
    const url=new URL(ledger.profiles[profile].split.url);url.searchParams.set('gfx2',gfx2==='off'?'0':gfx2);url.searchParams.set('qa','1');
    // Performance callers remove the image-only perfstatic boot option before
    // navigation; a real-clock session cannot undo that option after startup.
    for(const [key,value]of Object.entries(urlParams))if(value===null)url.searchParams.delete(key);else url.searchParams.set(key,String(value));
    const selectedFlags=url.searchParams.get('gfx2')??'';row.kitsRequested=selectedFlags==='1'||selectedFlags.split(',').includes('kits');row.streetRequested=selectedFlags==='1'||selectedFlags.split(',').includes('street');
    if(kitBanks!==undefined)url.searchParams.set('qaKitBanks',String(kitBanks));row.url=origin+url.pathname+url.search;
    await markSplitNavigation(page,origin);await page.goto(row.url,{waitUntil:'domcontentloaded',timeout:180000});await waitForRendererOrBootFailure(page,{timeout:180000});
    Object.assign(row,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));requireD3dRenderer(gpu,row.gpu);
    console.log(profile+': renderer ready');
    await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||document.getElementById('bootLoopDialog')?.isConnected,null,{timeout:180000});
    await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled)s.click();else document.getElementById('startBtn')?.click();});
    await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:180000});
    console.log(profile+': Start complete');
    await page.waitForFunction(()=>!window.__hp?.gfx?.kits?.on||__hp.gfx.kits.ready||__hp.gfx.kits.error,null,{timeout:120000}).catch(e=>{row.settleError=e.message;});
    await page.evaluate(()=>window.__hp?.world?.lmProc?.done);
    await onReady?.({page,row,origin,base});
    for(const view of views){
     const pose=golden.scenes.find(s=>s.id===(view==='street'?'C2':'C8'))?.cameras?.[view==='street'?'walk':'high']??golden.scenes.find(s=>s.id==='C8')?.cameras?.high;
     await page.evaluate(async({view,pose})=>{const h=__hp;await h.world?.lmProc?.done;h.aerialOff();if(view==='aerial'){h.teleport(0,0);h.aerial(0,0,2600,4200);}else{const {LM}=await import('/js/mapdata.js');const p=LM[pose.lm],x=p[0]+pose.dx,z=p[1]+pose.dz,y=h.gh(x,z)+pose.eyeAboveGround;h.teleport(x,z,pose.yaw,pose.pitch,.1);const c=h.camera.clone();c.position.set(x,y,z);c.fov=pose.fov;c.lookAt(x+Math.sin(pose.yaw)*100,y-Math.tan(pose.pitch)*100,z+Math.cos(pose.yaw)*100);c.updateProjectionMatrix();c.updateMatrixWorld();h._aerialCam=c;}}, {view,pose});
     if(view==='street')row.street=await page.evaluate(async timeoutMs=>{const s=__hp.world?.props?.gfxStreet;if(!s)return null;let settled,error;try{settled=await s.whenSettled({timeoutMs,firstReady:true});}catch(e){error=e.message;}return {settled,error,stats:s.frameStats()};},settlementTimeoutMs);
     if(view==='street')row.letteringFixture=await page.evaluate(async()=>{
      const h=__hp,r=h.renderer;
      if(r.info.programs.some(p=>p.cacheKey.includes('street-owned-lettering')))return null;
      const plan=h.world?.props?.gfxStreet?.plan,sign=plan?.signs?.[0];
      if(!sign)return {created:false,reason:'live street plan has no lettering descriptors'};
      // Missing decal art can prevent the live composite from creating signs.
      // Compile the REAL lettering factory with a real descriptor from that
      // same live plan and the unchanged main-scene lighting. No fake GLSL.
      const {buildBatchedStreetSigns}=await import('/js/gfx/street/render.js');
      const owner=buildBatchedStreetSigns({profile:plan.profile,signs:[sign]},{placeholders:true,autoSchedule:false,registerWarm:()=>()=>{},id:'gsamp-lettering-inventory'});
      const scene=new h.THREE.Scene();scene.environment=h.scene.environment;scene.fog=h.scene.fog;
      for(const mesh of owner.meshes){mesh.visible=true;mesh.frustumCulled=false;mesh.material.name='gfx_street_lettering_'+plan.profile;scene.add(mesh);}
      await r.compileAsync(scene,h._aerialCam||h.camera,h.scene);window.__gsampLetteringFixture={owner,scene};
      return {created:true,source:'real buildBatchedStreetSigns; live plan descriptor; main-scene lighting',signId:sign.id,notPublished:true};
     });
     await page.waitForTimeout(3000);
     if(view==='street')await waitForKitQueueIdle(page,{timeoutMs:kitQueueTimeoutMs});
     const preparation=await prepareView?.({page,row,view,pose,base,origin});
     const idleReceipt=view==='street'?{checkedAt:new Date().toISOString(),kits:await waitForKitQueueIdle(page,{timeoutMs:kitQueueTimeoutMs})}:null;
     const snapshot=await page.evaluate(()=>{
      const h=__hp,r=h.renderer,g=r.getContext(),debug=g.getExtension('WEBGL_debug_shaders'),kits=h.gfx?.kits??null;
      const enums=new Set(['SAMPLER_2D','SAMPLER_3D','SAMPLER_CUBE','SAMPLER_2D_SHADOW','SAMPLER_2D_ARRAY','SAMPLER_2D_ARRAY_SHADOW','SAMPLER_CUBE_SHADOW','INT_SAMPLER_2D','INT_SAMPLER_3D','INT_SAMPLER_CUBE','INT_SAMPLER_2D_ARRAY','UNSIGNED_INT_SAMPLER_2D','UNSIGNED_INT_SAMPLER_3D','UNSIGNED_INT_SAMPLER_CUBE','UNSIGNED_INT_SAMPLER_2D_ARRAY'].map(k=>g[k]));
      const programs=r.info.programs.map(p=>{const samplers=[];for(let i=0;i<g.getProgramParameter(p.program,g.ACTIVE_UNIFORMS);i++){const u=g.getActiveUniform(p.program,i);if(u&&enums.has(u.type))samplers.push({name:u.name,type:u.type,size:u.size});}
       const stage=s=>g.__gsampShaderSources?.get(s)??({source:g.getShaderSource(s)||'',translated:debug?.getTranslatedShaderSource(s)||'',compiled:g.getShaderParameter(s,g.COMPILE_STATUS),log:g.getShaderInfoLog(s)||''});
       return {name:p.name,cacheKey:p.cacheKey,linked:g.getProgramParameter(p.program,g.LINK_STATUS),log:g.getProgramInfoLog(p.program)||'',samplers,vertex:stage(p.vertexShader),fragment:stage(p.fragmentShader)};});
      return {tier:h.tier,gpu:h.gpu,profile:h.gfx?.profile?.id,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,rendererDpr:r.getPixelRatio(),drawingWidth:r.domElement.width,drawingHeight:r.domElement.height},caps:{frag:g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS),vert:g.getParameter(g.MAX_VERTEX_TEXTURE_IMAGE_UNITS),combined:g.getParameter(g.MAX_COMBINED_TEXTURE_IMAGE_UNITS)},samplerCaps:h.gfx?.samplerCaps??kits?.samplerCaps??null,kitBanks:kits?.kitBanks??null,kits,render:{...r.info.render},debugShaders:!!debug,programs};
     });
     requireD3dRenderer(gpu,snapshot.gpu);
     for(const p of snapshot.programs){
      p.cacheKeySha256=sha(p.cacheKey);
      const stem=profile+'-'+p.cacheKeySha256;fs.mkdirSync(path.join(out,'shaders'),{recursive:true});
      for(const stage of ['vertex','fragment'])for(const kind of ['source','translated'])fs.writeFileSync(path.join(out,'shaders',stem+'.'+stage+'.'+kind),p[stage][kind]);
      for(const stage of ['vertex','fragment'])p[stage].translatedBytes=p[stage].translated.length;
      try{p.counts=countStages({vertex:p.vertex.source,fragment:p.fragment.source});}catch(e){p.countError=e.message;}
      try{p.translatedCounts=countStages({vertex:p.vertex.translated||p.vertex.source,fragment:p.fragment.translated||p.fragment.source});}catch(e){p.translationCountError=e.message;}
      p.sourceCounts=p.counts;if(p.translatedCounts)p.counts=p.translatedCounts;
      p.sources=stem;delete p.vertex.source;delete p.vertex.translated;delete p.fragment.source;delete p.fragment.translated;
      const prior=row.programs.find(q=>q.cacheKeySha256===p.cacheKeySha256);
      if(!prior)row.programs.push(p);
      else{prior.linkObservations??=[prior.linked];prior.linkObservations.push(p.linked);prior.linked=prior.linked&&p.linked;if(!p.linked)prior.log=p.log;}
     }
     if(view==='street'){
      const kits=await page.evaluate(()=>__hp.gfx?.kits??null);
      if(!kitQueueIdle(kits))throw Error('Kit queue is not idle immediately before street PNG');
      idleReceipt.beforePng=kits;
     }
     const png=path.join(out,profile+'-'+view+'.png');await canvasScreenshot(page,png);
     if(view==='street'){
      const kits=await page.evaluate(()=>__hp.gfx?.kits??null);idleReceipt.afterPng=kits;
      if(!kitQueueIdle(kits)||(kits?.worker?.requests??0)!==(idleReceipt.beforePng?.worker?.requests??0)||(kits?.publicationGeneration??0)!==(idleReceipt.beforePng?.publicationGeneration??0)||(kits?.contextRestores??0)!==(idleReceipt.beforePng?.contextRestores??0))throw Error('Kit work changed during street PNG capture');
     }
     const {programs,...state}=snapshot;row.views.push({view,...state,...(preparation?{preparation}:{}),...(idleReceipt?{idleReceipt}:{}),chromeVersion:result.chromeVersion,png,pixels:pixelStats(png)});Object.assign(row,{tier:state.tier,gpu:state.gpu,caps:state.caps,samplerCaps:state.samplerCaps,kitBanks:state.kitBanks,kits:state.kits});save();
     await page.evaluate(()=>{window.__gsampLetteringFixture?.owner.dispose();delete window.__gsampLetteringFixture;});
    }
    row.modules=[...requests].sort();
    row.programKeys=[...new Set(row.programs.map(p=>p.cacheKeySha256))].sort();
    row.gpuMatches=gpuMatches(gpu,row.gpu);
    row.shaderErrors=row.consoleErrors.filter(s=>/Shader Error|VALIDATE_STATUS|not runnable|exceeds MAX_TEXTURE_IMAGE_UNITS|ERROR:\s*\d+:\d+/i.test(s));
    row.programsPass=samplerBackendPass({gpu,renderer:row.gpu,programs:row.programs,caps:row.caps,kitsError:row.kits?.error??null});
    row.kitsPublishedViews=row.views.filter(v=>kitPublicationReady(v.kits)).map(v=>v.view);row.kitsPublished=row.kitsPublishedViews.length>0;
    row.legacyFallback=row.views.length>0&&row.views.every(v=>legacyBuildingFallback(v.kits));
    row.fidelityMode=row.legacyFallback?'legacy-buildings-two-bank':'kits';
    row.pass=row.gpuMatches&&row.programsPass&&!row.settleError&&(!row.streetRequested||!!row.street&&!row.street.error)&&(!row.kitsRequested||row.kitsPublished||row.legacyFallback)&&row.programs.every(p=>p.vertex.translatedBytes>0&&p.fragment.translatedBytes>0)&&!row.shaderErrors.length&&row.views.every(v=>v.pixels.std>=4);
    console.log(JSON.stringify({profile,tier:row.tier,gpu:row.gpu,chromeVersion:row.chromeVersion,caps:row.caps,samplerCaps:row.samplerCaps,kitBanks:row.kitBanks,pass:row.pass,kitsPublished:row.kitsPublished,kitsError:row.kits?.error,kitPrograms:row.programs.filter(p=>/gfx_kit|street.*letter/.test(p.name)).map(p=>({name:p.name,counts:p.counts,linked:p.linked}))}));
   }catch(e){row.error=e.stack??String(e);row.pass=false;result.errors.push(profile+': '+row.error);console.error(profile+': '+e.message);if(e.code==='GSAMP_WRONG_GPU'){row.wrongGpu=true;break;}}
   finally{page.off('request',onRequest);save();}
  }
 }finally{
  await context?.close().catch(()=>{});if(!sharedBrowser)await browser?.close().catch(()=>{});if(server)await new Promise(r=>server.close(r));release?.();
  if(oldTemp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=oldTemp;
  result.finishedAt=new Date().toISOString();result.pass=!result.errors.length&&profiles.every(p=>result.profiles[p]?.pass);save();
 }
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const options={};for(let i=2;i<process.argv.length;i++){const key=process.argv[i];if(!key.startsWith('--')||!process.argv[i+1])throw Error('expected --option value');options[key.slice(2)]=process.argv[++i];}
 for(const key of ['profiles','views'])if(options[key])options[key]=options[key].split(',');
 // All browser/server/lease cleanup has completed. Imported QA adapters can
 // retain timers; the CLI must return its measured result, not wait on them.
 const result=await runSamplerProbe(options);process.exit(result.pass?0:1);
}
