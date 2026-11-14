// Local test fixtures only. openGame owns the shared GPU lease; native Metal.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from '../launch.mjs';
import {enterSolo} from '../gfx/perf_gate_lib.mjs';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest,post,connectPlayer} from '../../../server/test/core_util.mjs';
import {withN1Gender} from '../../../js/shared/n1.js';
import {S2C} from '../../../js/shared/protocol.js';
import {SPAWNS} from '../../../js/shared/spawns.js';
import {createIdentity} from '../../../js/nq/role/identity.js';
import {createNqIdSync} from '../../../js/nq/netid/sync.js';
const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const OUT=path.resolve(value('--out','/Users/macstudio/hp-world-work/jobs-out/NQNAMENET/remote'));
const BASE_ROOT=path.resolve(value('--base-root',path.join(OUT,'../base')));
const BASE='de5a85eb23a224faed8e066641942ef1d057d213',PIN='0120be106238e95d8db230ce960061a1defa15ec';
const TIERS=value('--tiers','3,1').split(',').map(Number),origin={...SPAWNS[0]};
const STUDENT={role:'student',name:'Đặng Thị Hồng Nhung',khoa:'2024–2027'},ALUMNI={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const json=(name,data)=>fs.writeFileSync(path.join(OUT,name),JSON.stringify(data,null,2)+'\n');
fs.mkdirSync(OUT,{recursive:true});
const result={base:BASE,assetPin:PIN,method:'Local HTTP/WS fixtures; shipped identity sync and remote atlas; native Metal through openGame/gpulock; identical asset fallback for BASE/HEAD. Fixture names appear only in requested PNGs, never in QA JSON.',rows:[],modes:[],failures:[]};
const cache=path.join(OUT,'asset-cache');fs.mkdirSync(cache,{recursive:true});
let clientRoot=ROOT;
const manifest=new Map();
function pinned(name){
  let source=name;
  if(/^assets(?:_lite)?\/n2\/nq_/.test(name))source=name.replace(/\/nq_(?:hs|hsw|cn|le)_(male|female)\.glb$/,'/cong_so_$1.glb');
  const file=path.join(cache,source);if(!fs.existsSync(file)){
    try{const bytes=execFileSync('git',['show',PIN+':'+source],{cwd:ROOT,timeout:60000,maxBuffer:256*1024*1024,stdio:['ignore','pipe','ignore']});fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);}
    catch{return null;}
  }
  if(!manifest.has(name)){const bytes=fs.readFileSync(file);manifest.set(name,{request:name,source,pin:PIN,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),standin:source!==name});}
  return file;
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const staticHost=http.createServer((req,res)=>{
  let name;try{name=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace(/^\//,'');}catch{res.writeHead(400).end();return;}
  if(!name)name='index.html';let file=path.resolve(clientRoot,name);
  if(name.startsWith('.')||/^(?:server|tests|tools|docs|mac-kit)\//.test(name)){res.writeHead(403).end();return;}
  const asset=/^(assets|assets_lite|data)\//.test(name);if(asset)file=path.resolve(ROOT,name);
  if(!(file.startsWith(clientRoot+path.sep)||asset&&file.startsWith(ROOT+path.sep))||name.includes('\0')||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return;}
  if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(name))file=pinned(name);
  if(asset&&file&&fs.existsSync(file)&&fs.statSync(file).isFile()&&!manifest.has(name)){const bytes=fs.readFileSync(file);manifest.set(name,{request:name,source:name,sharedRoot:true,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
  if(!file||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>staticHost.listen(0,'127.0.0.1',resolve));
const port=staticHost.address().port;
const header=a=>({authorization:'Bearer '+a.accessToken});
async function fixture(mode){
  const over={INVITE_REQUIRED:'false',NQ_ID_ENABLED:mode==='on'?'true':'false',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'};
  if(mode!=='old')return bootTestServer(over);
  const link=path.join(BASE_ROOT,'server/node_modules');if(!fs.existsSync(link))fs.symlinkSync(path.join(ROOT,'server/node_modules'),link,'dir');
  const {bootTestServer:old}=await import(pathToFileURL(path.join(BASE_ROOT,'server/test/helpers/client.mjs')));return old(over);
}
async function account(s,x=origin.x){
  const bytes=withN1Gender(null,'male'),auth=await guest(s,'KhachPho',{appearance:Buffer.from(bytes).toString('hex')});
  await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[x,origin.z,auth.account.id]);
  return auth;
}
async function actor(s,{x=origin.x+3,identity=true}={}){
  const auth=await account(s,x);await s.app.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[auth.account.id]);
  const a=await connectPlayer(s,'KhachPho',{auth});await a.c.op(S2C.SNAPSHOT,5000);
  let sync;const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},events=new EventTarget();
  const local=createIdentity({storage,emit:detail=>events.dispatchEvent(new CustomEvent('hp3d:nq',{detail}))});
  const wire=[];
  const request=async(method='GET',body,path='')=>{
    wire.push({method,path,keys:body?Object.keys(body):[],kind:body?.kind??null});
    const res=await fetch(s.game+'/v1/nq/id'+path,{method,headers:{...header(auth),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const data=await res.json().catch(()=>null);return {ok:res.ok,status:res.status,data};
  };
  if(identity)sync=createNqIdSync({game:{net:{online:true,conn:'live',nqId:request,ra:()=>null}},storage,events,search:'?nq2011=1&nq2011sync=1'});
  return {...a,auth,wire,request,set:v=>{const r=local.set(v);if(!r.ok)throw Error('fixture identity rejected');},clear:()=>local.clear(),async remove(){sync?.dispose();await request('DELETE');},async close(){sync?.dispose();await a.c.close();}};
}
async function boot(s,tier,mode,{nq=true,sync=true,oldClient=false}={}){
  clientRoot=oldClient?BASE_ROOT:ROOT;const b=await account(s);let g;
  try{
    g=await openGame({port,start:false,quality:tier===1?'lite':'full',seed:201114,captureNetwork:true,blockServiceWorkers:true,
      extra:`&qaTier=${tier}${nq?'&nq2011=1':''}${sync?'&nq2011sync=1':''}&assetsrc=pages&time=08:00&timefreeze=1&weather=clear&server=${encodeURIComponent(s.game)}`,
      initialStorage:{'hp3d.appearance.v1':JSON.stringify({gender:'male'}),'hp3d.server':s.game,'hp3d.mp.v1':JSON.stringify({[s.game]:{refreshToken:b.refreshToken,account:b.account}})},chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{
        await page.addInitScript(()=>{const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(value,x,y,...args){if(typeof value==='string'&&/\d{4}–\d{4}/.test(value)&&this.canvas.width===1024)window.__nqIdCell={canvas:this.canvas,x:Math.floor(x/256)*256,y:Math.floor(y/64)*64};return fill.call(this,value,x,y,...args);};});
        await page.route('**/*',route=>{const url=new URL(route.request().url());return /^https?:$/.test(url.protocol)&&!['127.0.0.1','localhost'].includes(url.hostname)?route.abort():route.continue();});
      }});
    await g.pg.addLocatorHandler(g.pg.locator('dialog.demo-dialog[open]'),async dialog=>{await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();});
    await g.pg.waitForFunction(()=>window.__hp&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
    await g.pg.locator('#appearanceChoice [data-gender="male"]').click();await g.pg.locator('#startBtn').click();
    await g.pg.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live',null,{timeout:60000});
    if(nq)await g.pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});
    for(const selector of ['dialog[open]']){const close=g.pg.locator(selector).getByRole('button',{name:/^(Đóng|Close)$/}).first();if(await close.isVisible())await close.click();}
    await g.pg.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.08,7),origin);await g.pg.waitForTimeout(1500);
    g.identity=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
    if(g.identity.tier!==tier||!/Apple/.test(g.identity.gpu+' '+g.identity.renderer)||/swiftshader|llvmpipe|software/i.test(g.identity.renderer))throw Error('native GPU/tier requirement');
    await g.pg.evaluate(()=>{
      const hp=window.__hp,r=hp.renderer,render=r.render,copy=r.copyTextureToTexture,mesh=hp.scene.getObjectByName('mp_nametags'),after=mesh.onAfterRender;
      window.__nqIdTextures=new Set([mesh.material.map.uuid]);window.__nqIdTagDraws=0;
      mesh.onAfterRender=function(...args){window.__nqIdTagDraws++;after?.apply(this,args);};
      r.copyTextureToTexture=function(source,target,...args){if(target===mesh.material.map){window.__nqIdTextures.add(source.uuid);window.__nqIdTextures.add(target.uuid);}return copy.call(this,source,target,...args);};
      r.render=function(scene,camera,...args){if(scene===hp.scene)window.__nqIdTagDraws=0;const out=render.call(this,scene,camera,...args);if(scene===hp.scene)window.__nqIdFrame={draws:r.info.render.calls,programs:r.info.programs.length,textures:r.info.memory.textures};return out;};
    });
    g.auth=b;return g;
  }catch(e){if(g){await g.pg.screenshot({path:path.join(OUT,`boot-${mode}-t${tier}-failure.png`)}).catch(()=>{});result.failures.push({phase:'boot',mode,tier,pageerrors:g.errors.filter(e=>e.startsWith('pageerror')),failedResponses:g.failedResponses});await g.close();}throw e;}
}
async function until(g,id,hasGiven,hasName,exists=true){
  await g.pg.waitForFunction(({id,hasGiven,hasName,exists})=>{const r=window.__hp.net.avatars()?.nqIdOf?.(id);return exists?!!r&&r.hasGiven===hasGiven&&r.hasName===hasName:!r;},{id,hasGiven,hasName,exists},{timeout:exists?30000:15000});
}
async function frameMs(g){return g.pg.evaluate(async()=>{const samples=[];let previous=performance.now();for(let i=0;i<60;i++){await new Promise(r=>requestAnimationFrame(r));const t=performance.now();samples.push(t-previous);previous=t;}samples.sort((a,b)=>a-b);return {p50:samples[30],p95:samples[57]};});}
async function snapshot(g,id,label){
  await g.pg.waitForTimeout(400);
  const row=await g.pg.evaluate(id=>{
    const hp=window.__hp,mesh=hp.scene.getObjectByName('mp_nametags'),programs=hp.renderer.properties.get(mesh.material).programs;
    return {identity:hp.net.avatars()?.nqIdOf?.(id)??null,stats:hp.net.avatars()?.stats(),...window.__nqIdFrame,
      tagResources:{draws:window.__nqIdTagDraws,map:mesh.material.map.uuid,material:mesh.material.uuid,textures:[...window.__nqIdTextures].sort(),programs:programs?[...programs.values()].map(p=>p.id).sort():[]}};
  },id);
  row.png=label+'.png';await g.pg.screenshot({path:path.join(OUT,row.png)});
  const atlas=await g.pg.evaluate(()=>{
    const cell=window.__nqIdCell;if(!cell)return null;
    const cv=document.createElement('canvas');cv.width=1024;cv.height=256;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(cell.canvas,cell.x,cell.y,256,64,0,0,1024,256);return cv.toDataURL('image/png').split(',')[1];
  });
  if(atlas){row.zoom=label+'-tag.png';fs.writeFileSync(path.join(OUT,row.zoom),Buffer.from(atlas,'base64'));}
  row.ms=await frameMs(g);return row;
}
async function enabledTier(tier){
  const s=await fixture('on');let a,c,g;
  const stage=value=>{result.active={tier,stage:value};json('remote.json',result);};
  try{
    a=await actor(s);c=await actor(s,{x:origin.x+1,identity:false});g=await boot(s,tier,'on');
    stage('baseline');await g.pg.evaluate(id=>window.__hp.net.avatars().names([{netId:id,name:'KhachPho#0001',badge:0}]),a.welcome.netId);await g.pg.waitForTimeout(3000);const baseline=await snapshot(g,a.welcome.netId,`t${tier}-none`);
    stage('student');a.set(STUDENT);await until(g,a.welcome.netId,true,false);const student=await snapshot(g,a.welcome.netId,`t${tier}-student`);
    if(a.wire.some(r=>r.kind==='s'&&(r.keys.includes('name')||!r.keys.includes('given'))))throw Error('student wire exposure');
    stage('alumni');a.set(ALUMNI);await until(g,a.welcome.netId,false,true);const alumni=await snapshot(g,a.welcome.netId,`t${tier}-alumni`);
    stage('share-off');a.set({...ALUMNI,share:false});await until(g,a.welcome.netId,false,false);const shareOff=await snapshot(g,a.welcome.netId,`t${tier}-share-off`);
    stage('report');a.set(STUDENT);await until(g,a.welcome.netId,true,false);await g.pg.getByRole('button',{name:'Tên quanh đây',exact:true}).click();
    await g.pg.getByRole('button',{name:'Báo cáo tên',exact:true}).first().click();const reportAt=Date.now();await g.pg.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await until(g,a.welcome.netId,false,false);const reportMs=Date.now()-reportAt;if(reportMs>1000)throw Error('report local hide was not immediate');const hidden=await snapshot(g,a.welcome.netId,`t${tier}-reported`);await g.pg.keyboard.press('Escape');
    const other=await c.request();const shownToOther=other.data?.ids?.find(r=>r.netId===a.welcome.netId)?.given!==undefined;if(!shownToOther)throw Error('report leaked to other viewer');
    stage('delete');await delay(5100);const deleteAt=Date.now();await a.remove();await until(g,a.welcome.netId,false,false,false);const deleteMs=Date.now()-deleteAt;if(deleteMs>15000)throw Error('DELETE exceeded fifteen seconds');const deleted=await snapshot(g,a.welcome.netId,`t${tier}-deleted`);
    stage('disconnect');await a.close();a=await actor(s);a.set(STUDENT);await until(g,a.welcome.netId,true,false);const disconnectedId=a.welcome.netId,disconnectAt=Date.now();await a.close();a=null;await until(g,disconnectedId,false,false,false);const disconnectMs=Date.now()-disconnectAt;if(disconnectMs>15000)throw Error('disconnect exceeded fifteen seconds');
    stage('block');a=await actor(s);a.set(STUDENT);await until(g,a.welcome.netId,true,false);
    await s.app.get('chat').setBlock(g.auth.account.id,a.auth.account.id,true);await until(g,a.welcome.netId,false,false,false);
    const pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(pageerrors.length)throw Error('pageerror');
    const sceneDelta={draws:student.draws-baseline.draws,programs:student.programs-baseline.programs,textures:student.textures-baseline.textures};
    const overhead={draws:student.tagResources.draws-baseline.tagResources.draws,programs:student.tagResources.programs.filter(p=>!baseline.tagResources.programs.includes(p)).length,textures:student.tagResources.textures.filter(p=>!baseline.tagResources.textures.includes(p)).length};
    if(student.tagResources.map!==baseline.tagResources.map||student.tagResources.material!==baseline.tagResources.material)throw Error('identity replaced atlas/material');
    result.active.resources={overhead,sceneDelta,baseline:baseline.tagResources,student:student.tagResources};json('remote.json',result);
    if(overhead.draws!==0||overhead.programs!==0||overhead.textures!==0)throw Error('identity added GPU resources');
    result.rows.push({tier,gpu:g.identity,baseline,student,alumni,shareOff,hidden,deleted,shownToOther,disconnect:true,blocked:true,reportMs,deleteMs,disconnectMs,overhead,sceneDelta,pageerrors,wire:a.wire});json('remote.json',result);
  }catch(e){if(g)result.active.qa=await g.pg.evaluate(id=>({row:window.__hp.net.avatars()?.nqIdOf?.(id)??null,stats:window.__hp.net.avatars()?.stats()}),a?.welcome?.netId??0).catch(()=>null);result.active.wire=a?.wire;throw e;}finally{await a?.close();await c?.close();await g?.close();await s.app.stop();}
}
async function compatibility(mode,options={}){
  const s=await fixture(mode);let g;
  try{g=await boot(s,3,mode,options);await g.pg.waitForTimeout(mode==='old'?16000:3000);const requests=g.networkRequests.filter(u=>new URL(u).pathname.startsWith('/v1/nq/id')).length;
    const expected=!options.oldClient&&options.nq!==false&&options.sync!==false?1:0;if(requests!==expected)throw Error('compatibility request count '+mode);
    const pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(pageerrors.length)throw Error('compatibility pageerror');
    result.modes.push({mode,...options,requests,pageerrors,gpu:g.identity});json('remote.json',result);
  }finally{await g?.close();await s.app.stop();}
}
async function solo(){
  clientRoot=ROOT;let g;
  try{g=await openGame({port,start:false,quality:'full',captureNetwork:true,blockServiceWorkers:true,extra:'&nq2011=1&nq2011sync=1&qaTier=3&assetsrc=pages',chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{await page.route('**/*',route=>{const u=new URL(route.request().url());return /^https?:$/.test(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname)?route.abort():route.continue();});}});await enterSolo(g.pg);await g.pg.waitForTimeout(15000);
    const requests=g.networkRequests.filter(u=>new URL(u).pathname.startsWith('/v1/nq/id')).length,pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(requests||pageerrors.length)throw Error('solo requests/pageerror');result.modes.push({mode:'solo',requests,pageerrors});json('remote.json',result);
  }finally{await g?.close();}
}
try{
  for(const tier of TIERS)await enabledTier(tier);
  await compatibility('off');await compatibility('old');await compatibility('on',{nq:false});await compatibility('on',{sync:false});
  for(const mode of ['old','off','on'])await compatibility(mode,{oldClient:true});await solo();
}catch(e){result.failures.push({message:e.message});process.exitCode=1;}
finally{result.pass=result.failures.length===0;result.assets=[...manifest.values()];json('remote.json',result);await new Promise(r=>staticHost.close(r));}
