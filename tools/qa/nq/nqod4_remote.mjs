// Local-only HTTP/WS -> installation poller -> real remote N1 renderer acceptance.
// NQ GLBs are pinned cong_so stand-ins: this certifies wiring, not final artwork.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from '../launch.mjs';
import {enterSolo} from '../gfx/perf_gate_lib.mjs';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest,post,connectPlayer,clk} from '../../../server/test/core_util.mjs';
import {withN1Gender} from '../../../js/shared/n1.js';
import {MODE} from '../../../js/shared/constants.js';
import {S2C} from '../../../js/shared/protocol.js';
import {SPAWNS} from '../../../js/shared/spawns.js';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const args=process.argv.slice(2),value=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const OUT=path.resolve(value('--out',path.join(ROOT,'../../../jobs-out/NQOD4/remote')));
const BASE_ROOT=path.resolve(value('--base-root',path.join(OUT,'../base')));
const TIERS=value('--tiers','3,1').split(',').map(Number);
const PIN='0120be106238e95d8db230ce960061a1defa15ec';
const origin={...SPAWNS[0]};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const json=(name,data)=>fs.writeFileSync(path.join(OUT,name),JSON.stringify(data,null,2)+'\n');
const result={base:'fd2f4cebd71697e63c15c2f1d143f015914359d7',assetPin:PIN,
  method:'Real local guest HTTP + Node WS actor, shipped installation sync and remote renderer. NQ URLs alias same-LOD pinned cong_so actors. Native GPU through openGame/gpulock. Isolated fixtures; no deploy.',
  rows:[],modes:[],assets:[],failures:[]};
fs.mkdirSync(OUT,{recursive:true});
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
  if(!file.startsWith(clientRoot+path.sep)||name.includes('\0')||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return;}
  if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(name))file=pinned(name);
  if(!file||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>staticHost.listen(0,'127.0.0.1',resolve));
const port=staticHost.address().port;
async function fixture(mode){
  const overrides={INVITE_REQUIRED:'false',NQ_LOOK_ENABLED:mode==='on'?'true':'false',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'};
  if(mode!=='old')return bootTestServer(overrides);
  const link=path.join(BASE_ROOT,'server/node_modules');if(!fs.existsSync(link))fs.symlinkSync(path.join(ROOT,'server/node_modules'),link,'dir');
  const {bootTestServer:oldBoot}=await import(pathToFileURL(path.join(BASE_ROOT,'server/test/helpers/client.mjs')).href);
  return oldBoot(overrides);
}
const header=a=>({authorization:'Bearer '+a.accessToken});
async function localRequestsOnly(page){
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    return /^https?:$/.test(url.protocol)&&!['127.0.0.1','localhost'].includes(url.hostname)?route.abort():route.continue();
  });
}
async function account(s,gender,x=origin.x){
  const bytes=withN1Gender(null,gender),appearance=Buffer.from(bytes).toString('hex');
  const a=await guest(s,'KhachPho',{appearance});
  await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0,appearance=$3,n1_gender=$4 WHERE account_id=$5',[x,origin.z,Buffer.from(bytes),gender==='female'?1:0,a.account.id]);return a;
}
async function actor(s,gender,x=origin.x+3){
  const auth=await account(s,gender,x),a=await connectPlayer(s,'KhachPho',{auth});await a.c.op(S2C.SNAPSHOT,5000);
  const session=()=>s.app.get('sessions').byAccount.get(auth.account.id);
  return {...a,auth,session,async look(look){const r=await post(s,'/v1/nq/look',{look},header(auth));if(r.status!==200)throw Error('actor POST '+r.status);},async close(){await a.c.close();}};
}
async function boot(s,tier,mode,{nq=true,oldClient=false}={}){
  clientRoot=oldClient?BASE_ROOT:ROOT;const b=await account(s,'female');let browser;
  const initialStorage={'hp3d.appearance.v1':JSON.stringify({gender:'female'}),'hp3d.server':s.game,'hp3d.mp.v1':JSON.stringify({[s.game]:{refreshToken:b.refreshToken,account:b.account}})};
  let g;
  try{
    g=await openGame({port,start:false,quality:tier===1?'lite':'full',seed:20114,captureNetwork:true,blockServiceWorkers:true,
      extra:`&qaTier=${tier}${nq?'&nq2011=1':''}&assetsrc=pages&time=08:00&timefreeze=1&weather=clear&server=${encodeURIComponent(s.game)}`,
      initialStorage,chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{browser=page.context().browser();await localRequestsOnly(page);}});
    await g.pg.addLocatorHandler(g.pg.locator('dialog.demo-dialog[open]'),async dialog=>{
      await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();
    });
    await g.pg.waitForFunction(()=>window.__hp&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
    await g.pg.locator('#appearanceChoice [data-gender="female"]').click();await g.pg.locator('#startBtn').click();
    await g.pg.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live',null,{timeout:60000});
    if(nq)await g.pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});
    for(const selector of ['dialog[open]']) {
      const close=g.pg.locator(selector).getByRole('button',{name:/^(Đóng|Close)$/}).first();
      if(await close.isVisible())await close.click();
    }
    await g.pg.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.08,7),origin);
    if(mode==='on'&&nq&&!oldClient)await g.pg.evaluate(async()=>{
      localStorage.setItem('hp3d.nq.uniform.v1',JSON.stringify({on:true,look:'hs'}));
      window.__hp.player.setCostumeOverride('nq_hs');await window.__hp.player.ready;
    });
    await g.pg.waitForTimeout(1200);
    const gpu=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
    if(gpu.tier!==tier||!/Apple/.test(gpu.gpu+' '+gpu.renderer)||/swiftshader|llvmpipe|software/i.test(gpu.renderer))throw Error('GPU/tier gate '+JSON.stringify(gpu));
    await g.pg.evaluate(()=>{
      const hp=window.__hp,renderer=hp.renderer,render=renderer.render;
      renderer.render=function(scene,camera,...rest){
        const value=render.call(this,scene,camera,...rest);
        if(scene===hp.scene)window.__nqod4Main={draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,
          programs:renderer.info.programs.length,textures:renderer.info.memory.textures};
        return value;
      };
    });
    g.identity=gpu;g.account=b;return g;
  }catch(e){
    if(g){json('boot-failure.json',{tier,mode,errors:g.errors,failedResponses:g.failedResponses,
      state:await g.pg.evaluate(()=>({net:window.__hp?.net?.status?.(),title:document.getElementById('titleScreen')?.className,
        buttons:[...document.querySelectorAll('button')].filter(b=>b.checkVisibility()).map(b=>({id:b.id,text:b.innerText.slice(0,100)}))})).catch(()=>null)});await g.pg.screenshot({path:path.join(OUT,'boot-failure.png')}).catch(()=>{});await g.close();}
    else await browser?.close();throw e;
  }
}
async function untilLook(g,id,look,dressed=true){
  await g.pg.waitForFunction(({id,look,dressed})=>{const r=window.__hp.net.avatars()?.nqOf(id);return r?.look===look&&(!dressed||r.dressed);},{id,look,dressed},{timeout:30000});
}
async function snapshot(g,id,label){
  const row=await g.pg.evaluate(id=>{const hp=window.__hp;return {nq:hp.net.avatars()?.nqOf(id),stats:hp.net.avatars()?.stats(),...window.__nqod4Main};},id);
  row.png=label+'.png';await g.pg.screenshot({path:path.join(OUT,row.png)});return row;
}
async function frameMs(g){return g.pg.evaluate(async()=>{const samples=[];let last=performance.now();for(let i=0;i<60;i++){await new Promise(r=>requestAnimationFrame(r));const t=performance.now();samples.push(t-last);last=t;}samples.sort((a,b)=>a-b);return {p50:samples[30],p95:samples[57]};});}
async function motion(g,a,clip){
  let timer=null;const session=a.session(),start={x:session.entity.x,z:session.entity.z,y:session.entity.y??2};
  let travelled=0,last=performance.now();const speed=clip==='Run'?5.5:clip==='Walk'?1.5:0;
  const send=()=>{const t=performance.now(),dt=Math.min(.1,(t-last)/1000);last=t;travelled+=dt*speed;const x=start.x+Math.sin(travelled/2)*2,z=start.z+Math.cos(travelled/2)*2-2;
    a.c.state({clientMs:clk(),x,z,y:start.y,yaw:travelled/2+Math.PI/2,state:clip==='Sit'?MODE.SIT:MODE.WALK,vx:Math.cos(travelled/2)*speed,vz:-Math.sin(travelled/2)*speed});};
  send();timer=setInterval(send,50);
  try{
    await g.pg.waitForFunction(({id,clip})=>window.__hp.net.avatars()?.nqOf(id)?.clip===clip,{id:a.welcome.netId,clip},{timeout:clip==='Sit'?60000:15000});
    await g.pg.waitForTimeout(350);
    return await g.pg.evaluate(id=>window.__hp.net.avatars()?.nqOf(id),a.welcome.netId);
  }finally{clearInterval(timer);}
}
async function enabledTier(tier){
  const s=await fixture('on');let g,a;
  try{
    a=await actor(s,'male');await a.look('none');g=await boot(s,tier,'on');
    const combos=tier===3?[['hs','male'],['hs_bow','female'],['hsw','female'],['cn','male'],['le','male'],['le','female']]:[['hs_bow','female'],['le','male']];
    for(const [look,gender]of combos){
      await a.close();a=await actor(s,gender);await a.look('none');
      await untilLook(g,a.welcome.netId,'none',false);await g.pg.waitForTimeout(1000);
      const none=await snapshot(g,a.welcome.netId,`t${tier}-${look}-${gender}-none`);none.ms=await frameMs(g);
      await a.look(look);await untilLook(g,a.welcome.netId,look);
      const wanted=look==='le'?'nq_le':look==='hsw'?'nq_hsw':look==='cn'?'nq_cn':'nq_hs';
      const local=await g.pg.evaluate(()=>({gender:window.__hp.player.gender,costume:window.__hp.player.costumeOverride()}));
      if(local.gender!=='female'||local.costume!=='nq_hs')throw Error('local female student fixture missing');
      const row={tier,look,gender,local,identity:g.identity,none,poses:[]};
      for(const clip of ['Idle','Walk','Run','Sit']){
        const pose=await motion(g,a,clip),shot=await snapshot(g,a.welcome.netId,`t${tier}-${look}-${gender}-${clip.toLowerCase()}`);
        if(!pose.dressed||pose.costume!==wanted||pose.clip!==clip)throw Error('dress/clip '+JSON.stringify(pose));
        if(clip!=='Sit'&&(!(Math.abs(pose.footDy)<=.05)))throw Error('sole '+JSON.stringify(pose));
        row.poses.push({clip,...pose,...shot});
      }
      row.ms=await frameMs(g);
      // GLB requests are made by the asset worker, outside the page's ResourceTiming buffer.
      row.asset=[...manifest.keys()].find(p=>p.startsWith(tier===1?'assets_lite/':'assets/')&&p.endsWith(`/n2/${wanted}_${gender}.glb`));
      row.remoteGender=await g.pg.evaluate(id=>window.__hp.net.avatars().positions().find(p=>p.netId===id)?.gender,a.welcome.netId);
      if(row.remoteGender!==gender)throw Error('remote gender mismatch');
      if(!row.asset)throw Error('missing gender-specific outfit request');
      await a.close();a=await actor(s,gender,origin.x+60);await a.look(look);await untilLook(g,a.welcome.netId,look,false);await g.pg.waitForTimeout(1000);
      await g.pg.evaluate(({x,z})=>window.__hp.teleport(x,z,-Math.PI/2,.04,7),origin);await g.pg.waitForTimeout(500);
      row.far=await snapshot(g,a.welcome.netId,`t${tier}-${look}-${gender}-60m`);
      const far=await g.pg.evaluate(id=>window.__hp.net.avatars().positions().find(p=>p.netId===id),a.welcome.netId);
      if(far?.n1||row.far.stats.peds)throw Error('far procedural pop-in');
      await g.pg.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.08,7),origin);await g.pg.waitForTimeout(500);
      result.rows.push(row);json('remote.json',result);console.log(`NQOD4_REMOTE tier=${tier} look=${look} gender=${gender} pass=1`);
    }
    result.modes.push({mode:'on',tier,identity:g.identity,errors:g.errors,requests:g.networkRequests.filter(u=>new URL(u).pathname==='/v1/nq/look').length});
    if(g.errors.some(e=>/nq/i.test(e)))throw Error('NQ browser error');
  }finally{await a?.close();await g?.close();await s.app.stop();}
}
async function compatibility(mode,{oldClient=false,nq=true}={}){
  const s=await fixture(mode);let g,a;
  try{
    a=await actor(s,'female');if(mode==='on')await a.look('hsw');
    g=await boot(s,3,mode,{nq,oldClient});await g.pg.waitForTimeout(mode==='old'?16000:3000);
    const requests=g.networkRequests.filter(u=>new URL(u).pathname==='/v1/nq/look').length;
    const probe=await g.pg.evaluate(id=>window.__hp.net.avatars()?.nqOf?.(id)??null,a.welcome.netId);
    if(probe&&probe.look!=='none')throw Error(mode+' unexpected look');
    if((mode==='old'&&!oldClient&&nq&&requests!==1)||((!nq||oldClient)&&requests!==0))throw Error(mode+' request count '+requests);
    await g.pg.screenshot({path:path.join(OUT,`${mode}-${oldClient?'old-client':nq?'new-client':'nq-off'}.png`)});
    result.modes.push({mode,oldClient,nq,identity:g.identity,requests,probe,errors:g.errors});
    if(g.errors.some(e=>/nq/i.test(e)))throw Error('NQ browser error '+mode);
  }finally{await a?.close();await g?.close();await s.app.stop();}
}
async function solo(){
  clientRoot=ROOT;let g;
  try{
    g=await openGame({port,quality:'full',start:false,captureNetwork:true,blockServiceWorkers:true,
      extra:'&qaTier=3&nq2011=1&assetsrc=pages&server='+encodeURIComponent('http://127.0.0.1:'+port),chromeArgs:['--use-angle=metal'],beforeNavigate:localRequestsOnly});
    await enterSolo(g.pg);
    await g.pg.waitForTimeout(15000);
    const requests=g.networkRequests.filter(u=>new URL(u).pathname==='/v1/nq/look').length;
    if(requests)throw Error('solo sent look request');
    result.modes.push({mode:'solo',requests,tier:g.tier,gpu:g.gpu,errors:g.errors});
    await g.pg.screenshot({path:path.join(OUT,'solo.png')});
    if(g.errors.some(e=>/nq/i.test(e)))throw Error('NQ browser error solo');
  }finally{await g?.close();}
}
try{
  for(const tier of TIERS)await enabledTier(tier);
  await compatibility('off');await compatibility('old');await compatibility('on',{nq:false});
  for(const mode of ['old','off','on'])await compatibility(mode,{oldClient:true});
  await solo();
}catch(e){result.failures.push({message:e.message,stack:e.stack});console.error('NQOD4_REMOTE_FAIL '+e.message);process.exitCode=1;}
finally{
  result.assets=[...manifest.values()];result.pass=result.failures.length===0;
  json('remote.json',result);await new Promise(resolve=>staticHost.close(resolve));
}
