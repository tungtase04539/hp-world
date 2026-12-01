// Run only through: node tools/qa/gpulock.mjs run -- node <this file>
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../pw.mjs';
import {ROOT,OUT,BASE,bootLocal,account,bot,request,save,delay} from './nqidqa1_lib.mjs';

const base=process.argv.includes('--base'),phone=process.argv.includes('--phone'),off=process.argv.includes('--off'),extended=process.argv.includes('--extended');
const legacyOnly=process.argv.includes('--legacy-only');
const label=(base?'base':'branch')+(phone?'-phone':'')+(off?'-off':'')+(legacyOnly?'-legacy':'')+(process.argv.includes('--proof')?'-proof':'');
const result={base,phone,production:true,clients:2,bots:0,shots:[],checks:{},pageErrors:[],failures:[]};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg'};
const cached=new Map();
function historical(ref,file){const key=ref+':'+file;if(cached.has(key))return cached.get(key);let data=null;
  try{data=execFileSync('git',['show',key],{cwd:ROOT,timeout:10000,maxBuffer:128*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
  cached.set(key,data);return data;
}
function resource(name,legacy=false){
  if(!/^(?:index\.html|js\/|css\/|content\/|data\/|assets(?:_lite)?\/|fonts\/|lib\/|vendor\/|favicon|manifest|sw\.js)/.test(name)||name.includes('..')||name.includes('\0'))return null;
  if(legacy&&!/^(assets|assets_lite|data)\//.test(name))return historical('9e86c4f06',name);
  if(base&&name==='js/nq/role/identity.js')return historical(BASE,name);
  const file=path.resolve(ROOT,name);
  if(file.startsWith(ROOT)&&fs.existsSync(file)&&fs.statSync(file).isFile())return fs.readFileSync(file);
  if(/^(assets|assets_lite)\//.test(name))return historical('0120be106238e95d8db230ce960061a1defa15ec',name);
  return null;
}
const makeHost=legacy=>http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace(/^\//,'')||'index.html';
  const data=resource(name,legacy);res.writeHead(data?200:404,{'content-type':mime[path.extname(name)]??'application/octet-stream','cache-control':'no-store'});res.end(data??'');
});
const host=makeHost(false),oldHost=makeHost(true);
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));const port=host.address().port;
await new Promise(resolve=>oldHost.listen(0,'127.0.0.1',resolve));const oldPort=oldHost.address().port;
let s,browser;const bots=[],contexts=[];
const saveResult=()=>{result.bots=bots.length;save('browser-'+label+'.json',result);};
async function client(auth,{mobile=false,legacy=false}={}){
  const webPort=legacy?oldPort:port;
  result.stage={step:'client',mobile,legacy,at:Date.now()};saveResult();
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,serviceWorkers:'block'});contexts.push(context);
  await context.addInitScript(({server,refreshToken,account})=>{
    localStorage.setItem('hp3d.appearance.v1',JSON.stringify({gender:'male'}));localStorage.setItem('hp3d.server',server);
    localStorage.setItem('hp3d.mp.v1',JSON.stringify({[server]:{refreshToken,account}}));
    window.__idqa={writes:[],responses:[],fetchFailures:[],draws:0,lastDraws:0,photoFrames:[]};
    const native=window.fetch;window.fetch=async function(input,opts){
      const route=new URL(typeof input==='string'?input:input.url,location.href).pathname;
      if(route==='/v1/nq/id'&&opts?.body){const b=JSON.parse(opts.body);window.__idqa.writes.push({at:Date.now(),method:opts.method,body:b});}
      let r;try{r=await native.apply(this,arguments);}catch(error){window.__idqa.fetchFailures.push({path:route,name:error.name});throw error;}
      if(route==='/v1/nq/id')r.clone().json().then(data=>window.__idqa.responses.push({at:Date.now(),method:opts?.method??'GET',status:r.status,data})).catch(()=>{});
      return r;
    };
  },{server:s.game,refreshToken:auth.refreshToken,account:auth.account});
  const page=await context.newPage();const pageErrors=[];page.on('pageerror',error=>{pageErrors.push(error.message);result.pageErrors.push(error.message);});
  const httpErrors=[],apiStatuses=[],sockets=[],requestFailures=[];
  page.on('requestfailed',request=>requestFailures.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
  page.on('websocket',socket=>{const row={path:new URL(socket.url()).pathname,closed:false};sockets.push(row);socket.on('close',()=>{row.closed=true;});});
  page.on('response',async response=>{if(response.status()<400)return;
    const pathname=new URL(response.url()).pathname;let code=null;
    if(pathname.startsWith('/v1/'))try{const body=await response.json();code=body?.error??body?.code??null;}catch{}
    httpErrors.push({path:pathname,status:response.status(),code});
  });
  page.on('response',response=>{const u=new URL(response.url());if(u.pathname.startsWith('/v1/'))apiStatuses.push({path:u.pathname,status:response.status(),source:u.port===String(webPort)?'static':'game'});});
  await page.addLocatorHandler(page.locator('dialog.demo-dialog[open]'),async dialog=>{
    await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();
  });
  await page.addLocatorHandler(page.getByRole('dialog').filter({hasText:/Dữ liệu chi tiết: bạn quyết định|Detailed data: your choice/}),async dialog=>{
    await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();
  });
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(/^https?:$/.test(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname))return route.abort();
    return route.continue();
  });
  const query=`?qa=1&quality=${mobile?'lite':'full'}&qaTier=${mobile?1:3}&nq2011=1&nq2011sync=1${legacy?'':'&nq2011id=1'}&assetsrc=pages&time=08:00&timefreeze=1&weather=clear&nq2011date=2026-11-20T08:30&server=${encodeURIComponent(s.ws)}`;
  await page.goto(`http://127.0.0.1:${webPort}/index.html${query}`,{waitUntil:'domcontentloaded',timeout:120000});
  result.stage.step='world-loading';saveResult();
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:180000});
  const portrait=page.getByRole('button',{name:/Vẫn chơi màn hình dọc|Continue.*portrait/i});if(await portrait.isVisible())await portrait.click();
  await page.locator('#appearanceChoice [data-gender="male"]').click();await page.locator('#startBtn').click();
  try{await page.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live'&&window.__hp?.nq,null,{timeout:60000});}
  catch(error){result.connectionFailure={legacy,httpErrors,apiStatuses,sockets,requestFailures,fetchFailures:await page.evaluate(()=>window.__idqa.fetchFailures),state:await page.evaluate(()=>{const s=window.__hp?.net?.status?.();return s?{mode:s.mode,conn:s.conn,started:s.started,attached:s.attached,visible:s.visible}:null;})};saveResult();throw error;}
  result.stage.step='online';saveResult();
  await page.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();window.__hp.pinQuality?.(true);});
  const gpu=await page.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
  assert.match(gpu.renderer,/Apple/);assert.doesNotMatch(gpu.renderer,/SwiftShader|llvmpipe|software/i);
  await page.evaluate(()=>{
    const hp=window.__hp,r=hp.renderer,mesh=hp.scene.getObjectByName('mp_nametags');
    if(!mesh)throw Error('missing real name-tag batch');
    const after=mesh.onAfterRender,render=r.render;
    mesh.onAfterRender=function(...args){window.__idqa.draws++;after?.apply(this,args);};
    r.render=function(scene,camera,...args){
      if(scene===hp.scene)window.__idqa.draws=0;
      const out=render.call(this,scene,camera,...args);
      if(scene===hp.scene){window.__idqa.lastDraws=window.__idqa.draws;if(hp.scene.getObjectByName('nq_classphoto_students')){
        const target=r.getRenderTarget();window.__idqa.photoFrames.push({capture:target?.width===1600&&target?.height===900,tagDraws:window.__idqa.draws,quads:hp.net.avatars().tags.stats().quads});
      }}
      return out;
    };
  });
  return {page,context,auth,gpu,pageErrors};
}
async function setRole(client,value){
  return client.page.evaluate(async value=>{const {createIdentity}=await import('/js/nq/role/identity.js');const id=createIdentity();if(value===null){id.clear();return {ok:true};}return id.set(value);},value);
}
async function waitRow(client,id,hasGiven,hasName,exists=true){
  await client.page.waitForFunction(({id,hasGiven,hasName,exists})=>{const r=window.__hp.net.avatars()?.nqIdOf(id);return exists?!!r&&r.hasGiven===hasGiven&&r.hasName===hasName:!r;},{id,hasGiven,hasName,exists},{timeout:35000});
}
async function shot(client,id,name){
  const consent=client.page.getByRole('dialog').filter({hasText:/Dữ liệu chi tiết: bạn quyết định|Detailed data: your choice/});
  if(await consent.isVisible())await consent.getByRole('button',{name:/^(Đóng|Close)$/}).click();
  await delay(1200);
  const data=await client.page.evaluate(async id=>{const hp=window.__hp,ra=hp.net.avatars(),{uiPlain}=await import('/js/shared/ui_text.js');
    return {row:ra.nqIdOf(id),line:ra.tags.idLineOf(id)?uiPlain(ra.tags.idLineOf(id)):null,tags:ra.tags.stats(),tagDraws:window.__idqa.lastDraws,position:{x:hp.pState.pos.x,z:hp.pState.pos.z}};},id);
  const png=`${label}-${name}.png`;await client.page.screenshot({path:path.join(OUT,png)});result.shots.push({name,png,...data,gpu:client.gpu,pageErrors:[...client.pageErrors]});saveResult();return data;
}
async function place(client,x,z){
  // Deterministic fixture relocation: move only this job's local server entity
  // and its real browser together; the public API and avatar rendering stay real.
  const sessions=s.app.get('sessions'),entity=sessions.byAccount.get(client.auth.account.id).entity;
  sessions.world.remove(entity);entity.setPose(x,z,2,0,0,0,0);sessions.world.add(entity);
  await client.page.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.12,10),{x,z});await delay(1500);
}
async function extendedChecks(sender,receiver,id,alumni){
  for(const [name,x,z]of [['gate',-201,274],['outside-campus',0,0]]){
    await place(sender,x,z);await place(receiver,x,z+6);await shot(receiver,id,name);
  }
  await place(sender,-209,260);await place(receiver,-210,262);
  for(const c of [sender,receiver])await c.page.evaluate(()=>{
    const hp=window.__hp,offer=hp.hooks.interactions(hp.pState.pos,hp).find(r=>r.kind.startsWith('nq:class_photo'));
    if(!offer)throw Error('photo interaction not in reach');offer.run();
  });
  await sender.page.locator('[data-classphoto-control="start"]').click();
  await receiver.page.locator('[data-classphoto-control="close"]').click();
  await receiver.page.evaluate(()=>{const hp=window.__hp;hp.hooks.interactions(hp.pState.pos,hp).find(r=>r.kind.startsWith('nq:class_photo')).run();});
  await receiver.page.locator('[data-classphoto-control="join"]').click();
  const download=receiver.page.waitForEvent('download',{timeout:45000});
  await sender.page.getByRole('button',{name:'Chụp ngay',exact:true}).click();
  const file=await download;await file.saveAs(path.join(OUT,label+'-classphoto.png'));
  await receiver.page.waitForSelector('.nq-classphoto-preview',{timeout:15000});
  await receiver.page.screenshot({path:path.join(OUT,label+'-classphoto-preview.png')});
  result.checks.classPhoto={png:label+'-classphoto.png',preview:label+'-classphoto-preview.png',frames:await receiver.page.evaluate(()=>window.__idqa.photoFrames.filter(r=>r.capture))};
  assert.ok(result.checks.classPhoto.frames.length);assert.ok(result.checks.classPhoto.frames.every(f=>f.tagDraws===0&&f.quads===0));
  for(const c of [sender,receiver]){await c.page.locator('.nq-classphoto-preview button').click();await c.page.keyboard.press('Escape');}
  await setRole(sender,alumni);
  for(const [cell,action]of [['nq_lop_hoc','write_board'],['nq_hanh_lang','wall']]){
    const open=async c=>c.page.evaluate(async({cell,action})=>{const qa=window.__hp.nq.qa;await qa.enter(cell);if(!qa.walkTo(action)||!await qa.act(action))throw Error('board/wall action unavailable');},{cell,action});
    await open(sender);await sender.page.locator('[role="dialog"] form button[type="submit"]').click();
    await sender.page.keyboard.press('Escape');await sender.page.evaluate(()=>window.__hp.nq.qa.leave());await delay(2000);
    await open(receiver);await delay(2000);
    const text=await receiver.page.locator('[role="dialog"][aria-modal="true"]').allTextContents();
    assert.ok(!text.join('\n').includes(alumni.name));
    const png=`${label}-${action}-signature.png`;await receiver.page.screenshot({path:path.join(OUT,png)});
    result.checks[action]={png,noFullName:true,text};
    await receiver.page.keyboard.press('Escape');await receiver.page.evaluate(()=>window.__hp.nq.qa.leave());
  }
  await place(sender,-230,285);await place(receiver,-230,291);
}
try{
  s=await bootLocal({base,enabled:!off});
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const sender=await client(await account(s,{x:-230,z:285}));
  const receiver=await client(await account(s,{x:-230,z:291}),{mobile:phone,legacy:legacyOnly});
  if(legacyOnly){
    await setRole(sender,{role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027'});await delay(16000);
    result.checks.oldClient={commit:'9e86c4f06',requests:await receiver.page.evaluate(()=>window.__idqa.responses.length),connection:await receiver.page.evaluate(()=>window.__hp.net.status().conn),pageErrors:receiver.pageErrors,gpu:receiver.gpu};
    assert.equal(result.checks.oldClient.requests,0);assert.equal(result.checks.oldClient.connection,'live');await shot(receiver,0,'old-client');
  }else if(off){
    await setRole(sender,{role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027'});await delay(16000);
    result.checks.off={wire:await sender.page.evaluate(()=>window.__idqa.responses),writes:await sender.page.evaluate(()=>window.__idqa.writes),directPost:(await request(s,sender.auth,'POST',{kind:'s',given:'Ngọc',khoa:'2024–2027'})).status};
    assert.equal(result.checks.off.directPost,503);assert.equal(result.checks.off.writes.length,0);
    await shot(receiver,0,'server-off');
  }else{
  for(let i=0;i<10;i++)bots.push(await bot(s,{x:-244+i*2,z:281}));
  const id=s.app.get('sessions').byAccount.get(sender.auth.account.id).netId;
  await receiver.page.evaluate(()=>window.__hp.teleport(-230,291,0,.12,10));
  const student={role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027'},alumni={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993',share:true};
  assert.equal((await setRole(sender,student)).ok,true);await waitRow(receiver,id,true,false);await shot(receiver,id,'student');
  result.checks.studentWrites=await sender.page.evaluate(()=>window.__idqa.writes.filter(w=>w.body?.kind==='s'));
  assert.ok(result.checks.studentWrites.length&&result.checks.studentWrites.every(w=>!('name' in w.body)&&w.body.given==='Ngọc'));
  assert.equal((await setRole(sender,alumni)).ok,true);await waitRow(receiver,id,false,true);await shot(receiver,id,'alumnus-on');
  const offAt=Date.now();assert.equal((await setRole(sender,{...alumni,share:false})).ok,true);await waitRow(receiver,id,false,false);
  result.checks.sharingOffMs=Date.now()-offAt;await shot(receiver,id,'alumnus-off');
  const guestAt=Date.now();assert.equal((await setRole(sender,{role:'guest'})).ok,true);await waitRow(receiver,id,false,false,false);
  result.checks.guestDeleteMs=Date.now()-guestAt;await shot(receiver,id,'guest');
  await setRole(sender,null);await shot(receiver,id,'no-role');
  await setRole(sender,{role:'student',name:'Nguyễn Văn An',khoa:'2024–2027'});await waitRow(receiver,id,true,false);
  await request(s,bots[0].auth,'POST',{kind:'s',given:'An',khoa:'2024–2027'});
  for(const c of bots.slice(1,4))assert.equal((await request(s,c.auth,'POST',{netId:id},'/v1/nq/id/report')).status,200);
  await waitRow(receiver,id,false,false);
  await receiver.page.waitForFunction(({id,base})=>{const r=window.__hp.net.avatars().nqIdOf(id);return r&&r.hasGiven===!base;},{id:bots[0].welcome.netId,base},{timeout:35000});
  const reported=await shot(receiver,id,'reported');
  await place(receiver,-244,287);
  const unreported=await shot(receiver,bots[0].welcome.netId,'same-name-unreported');
  assert.equal(!!unreported.line?.startsWith('An ·'),!base);
  result.checks.reportIsolation={reported,unreported};
  await place(receiver,-230,291);
  const cohort=await setRole(sender,{...alumni,khoa:'1920–1923'});result.checks.foundingCohort=cohort;
  await sender.page.locator('[data-nq-control="role"]').click();
  await sender.page.locator('[data-role="alumni"]').click();
  await sender.page.locator('[data-field="name"]').fill(alumni.name);
  await sender.page.locator('[data-field="year"]').fill('1920–1923');
  await sender.page.locator('[data-action="save"]').click();
  await sender.page.screenshot({path:path.join(OUT,`${label}-founding-picker.png`)});
  result.checks.foundingPicker={png:`${label}-founding-picker.png`,error:await sender.page.locator('[role="alert"]').allTextContents()};
  if(base)await sender.page.keyboard.press('Escape');
  if(cohort.ok){await waitRow(receiver,id,false,true);await shot(receiver,id,'founding-cohort');}
  if(!base){
    if(extended){try{await extendedChecks(sender,receiver,id,alumni);}catch(error){result.failures.push({scope:'extended',message:error.message.split('\n')[0]});saveResult();}}
    // Real reporting UI, including immediate local hide and Escape cleanup.
    await setRole(sender,student);await waitRow(receiver,id,true,false);await delay(1000);
    const opener=receiver.page.getByRole('button',{name:'Tên quanh đây',exact:true});await opener.click();
    const row=receiver.page.locator('.nq-id-row').filter({hasText:'Ngọc'});await row.getByRole('button',{name:'Báo cáo tên',exact:true}).click();
    const at=Date.now();await receiver.page.getByRole('button',{name:'Xác nhận',exact:true}).click();await waitRow(receiver,id,false,false);
    result.checks.localReportMs=Date.now()-at;await shot(receiver,id,'report-ui');await receiver.page.keyboard.press('Escape');
    result.checks.reportDialogClosed=await receiver.page.locator('.nq-id-overlay').count()===0;
    // Same phone renderer, 40 real WS actors. Count actual atlas draw calls.
    if(phone){
      while(bots.length<40)bots.push(await bot(s,{x:-244+(bots.length%10)*2,z:279-Math.floor(bots.length/10)*2}));
      for(const c of bots)assert.equal((await request(s,c.auth,'POST',{kind:'s',given:'An',khoa:'2024–2027'})).status,200);
      await delay(16000);result.checks.crowd=await shot(receiver,bots.at(-1).welcome.netId,'40-players');
      result.checks.crowd.connected=bots.length;
    }
    // Release-2 web from the exact requested commit; default OFF makes no id calls.
    if(!process.argv.includes('--no-legacy')){
      const legacy=await client(await account(s,{x:-228,z:290}),{legacy:true});await delay(15000);
      result.checks.oldClient={commit:'9e86c4f06',requests:await legacy.page.evaluate(()=>window.__idqa.responses.length),pageErrors:legacy.pageErrors,gpu:legacy.gpu};
      await legacy.context.close();
    }
  }
  }
}catch(error){result.failures.push({message:error.message.split('\n')[0]});process.exitCode=1;
  let n=0;for(const context of contexts)for(const page of context.pages())await page.screenshot({path:path.join(OUT,`${label}-failure-${n++}.png`)}).catch(()=>{});
}
finally{
  saveResult();for(const context of contexts)await context.close().catch(()=>{});await browser?.close();
  for(const c of bots)await c.close();await s?.app.stop();await new Promise(resolve=>host.close(resolve));await new Promise(resolve=>oldHost.close(resolve));
}
