// FB-NQID 19/11/2026: two real browser clients on a loopback stack (campus-only names, held
// names, pending line, server-off fallback, release-2 web against an enabled server).
// Run ONLY through the GPU lock, one Chrome at a time:
//   node tools/qa/gpulock.mjs run -- node tools/qa/nq/fbnqid_browser.mjs [--only=main,legacy,off] [--force-id]
// Output: FBNQID_OUT (default C:/Users/Admin/hp-world-work/jobs-out/FBNQID). Nothing leaves 127.0.0.1.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
import {ROOT,account,bot,request,delay} from './nqidqa1_lib.mjs';
import {generateSecrets} from '../../../server/src/config.js';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';

const OUT=process.env.FBNQID_OUT||'C:/Users/Admin/hp-world-work/jobs-out/FBNQID';
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7)??'all';
const explicitId=process.argv.includes('--force-id');   // add ?nq2011id=1 (before the default flips)
const OLD_WEB='9e86c4f06',ASSETS='0120be106238e95d8db230ce960061a1defa15ec';
const YARD=[-230,285],STREET=[0,0],GATE_IN=[-201,274],GATE_OUT=[-188,274];
fs.mkdirSync(OUT,{recursive:true});
const result={at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),only,explicitId,shots:[],checks:{},pageErrors:[],failures:[]};
const saveResult=()=>fs.writeFileSync(path.join(OUT,'fbnqid-browser'+(only==='all'?'':'-'+only.replace(/,/g,'-'))+'.json'),JSON.stringify(result,null,1)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg'};
const cached=new Map();
function historical(ref,file){const key=ref+':'+file;if(cached.has(key))return cached.get(key);let data=null;
  try{data=execFileSync('git',['show',key],{cwd:ROOT,timeout:20000,maxBuffer:256*1024*1024,stdio:['ignore','pipe','ignore']});}catch{}
  cached.set(key,data);return data;
}
function resource(name,legacy){
  if(!/^(?:index\.html|js\/|css\/|content\/|data\/|assets(?:_lite)?\/|fonts\/|lib\/|vendor\/|favicon|manifest|sw\.js)/.test(name)||name.includes('..')||name.includes('\0'))return null;
  if(legacy&&!/^(assets|assets_lite|data)\//.test(name))return historical(OLD_WEB,name);
  const file=path.resolve(ROOT,name);
  if(file.startsWith(path.resolve(ROOT))&&fs.existsSync(file)&&fs.statSync(file).isFile())return fs.readFileSync(file);
  if(/^(assets|assets_lite)\//.test(name))return historical(ASSETS,name);
  return null;
}
const makeHost=legacy=>http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace(/^\//,'')||'index.html';
  const data=resource(name,legacy);res.writeHead(data?200:404,{'content-type':mime[path.extname(name)]??'application/octet-stream','cache-control':'no-store'});res.end(data??'');
});
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const host=makeHost(false),oldHost=makeHost(true);const port=await listen(host),oldPort=await listen(oldHost);
const dataDirs=[];
// Loopback only: a production-mode server would otherwise read the real identity-provider
// file from the user's home. A path that does not exist keeps this stack self-contained.
process.env.SUPABASE_CONFIG_FILE=path.join(os.tmpdir(),'fbnqid-no-identity-provider-'+process.pid+'.json');
delete process.env.SUPABASE_URL;delete process.env.SUPABASE_ANON_KEY;
async function boot(enabled){
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'fbnqid-server-'));dataDirs.push(dataDir);
  return bootTestServer({...generateSecrets(),NODE_ENV:'production',INVITE_REQUIRED:'false',PGLITE_DIR:'memory',DATA_DIR:dataDir,
    NQ_ID_ENABLED:String(enabled),NQ_BOARD_ENABLED:'true',NQ_LOOK_ENABLED:'true',NQ_FLOWERS_ENABLED:'true',NQ_CLASSPHOTO_ENABLED:'true',
    ALERT_DURABLE_SPOOL:'false',HP_VOICE_ENABLED:'false',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'});
}
let browser;const contexts=[],servers=[],bots=[];
async function client(s,auth,{legacy=false,label='client',scale=1}={}){
  const webPort=legacy?oldPort:port;
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:scale,serviceWorkers:'block'});contexts.push(context);
  await context.addInitScript(({server,refreshToken,account})=>{
    localStorage.setItem('hp3d.appearance.v1',JSON.stringify({gender:'male'}));localStorage.setItem('hp3d.server',server);
    localStorage.setItem('hp3d.mp.v1',JSON.stringify({[server]:{refreshToken,account}}));
    window.__idqa={writes:[],responses:[],fetchFailures:[],toasts:[]};
    const native=window.fetch;window.fetch=async function(input,opts){
      const route=new URL(typeof input==='string'?input:input.url,location.href).pathname;
      if(route==='/v1/nq/id'&&opts?.body){try{window.__idqa.writes.push({at:Date.now(),method:opts.method,body:JSON.parse(opts.body)});}catch{}}
      let r;try{r=await native.apply(this,arguments);}catch(error){window.__idqa.fetchFailures.push({path:route,name:error.name});throw error;}
      if(route.startsWith('/v1/nq/id'))r.clone().json().then(data=>window.__idqa.responses.push({at:Date.now(),route,method:opts?.method??'GET',status:r.status,data})).catch(()=>{});
      return r;
    };
    // Every toast the player would read, as shown.
    const watch=()=>{const t=document.getElementById('toast');if(!t){setTimeout(watch,500);return;}
      new MutationObserver(()=>{const text=t.textContent.trim();if(text&&window.__idqa.toasts.at(-1)!==text)window.__idqa.toasts.push(text);}).observe(t,{childList:true,characterData:true,subtree:true});};
    document.addEventListener('DOMContentLoaded',watch);
  },{server:s.game,refreshToken:auth.refreshToken,account:auth.account});
  const page=await context.newPage(),pageErrors=[],consoleErrors=[],idRequests=[],httpErrors=[];
  page.on('pageerror',error=>{pageErrors.push(error.message);result.pageErrors.push(label+': '+error.message);});
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text().slice(0,300));});
  page.on('response',response=>{const u=new URL(response.url());if(response.status()>=400)httpErrors.push({method:response.request().method(),path:u.pathname,status:response.status()});if(u.pathname.startsWith('/v1/nq/id'))idRequests.push({at:Date.now(),method:response.request().method(),path:u.pathname,status:response.status()});});
  await page.addLocatorHandler(page.locator('dialog.demo-dialog[open]'),async dialog=>{await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();});
  await page.addLocatorHandler(page.getByRole('dialog').filter({hasText:/Dữ liệu chi tiết: bạn quyết định|Detailed data: your choice/}),async dialog=>{await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();});
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(/^https?:$/.test(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname))return route.abort();
    return route.continue();
  });
  const query=`?qa=1&quality=full&qaTier=3&nq2011=1&nq2011sync=1${!legacy&&explicitId?'&nq2011id=1':''}&assetsrc=pages&time=08:00&timefreeze=1&weather=clear&nq2011date=2026-11-20T08:30&server=${encodeURIComponent(s.ws)}`;
  await page.goto(`http://127.0.0.1:${webPort}/index.html${query}`,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:300000});
  const portrait=page.getByRole('button',{name:/Vẫn chơi màn hình dọc|Continue.*portrait/i});if(await portrait.isVisible())await portrait.click();
  await page.locator('#appearanceChoice [data-gender="male"]').click();await page.locator('#startBtn').click();
  await page.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live'&&window.__hp?.nq,null,{timeout:120000});
  await page.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();window.__hp.pinQuality?.(true);});
  const gpu=await page.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
  assert.doesNotMatch(gpu.renderer,/SwiftShader|llvmpipe|software/i);
  return {s,page,context,auth,gpu,pageErrors,consoleErrors,idRequests,httpErrors,label};
}
const netIdOf=c=>c.s.app.get('sessions').byAccount.get(c.auth.account.id).netId;
async function setRole(c,value){
  return c.page.evaluate(async value=>{const {createIdentity}=await import('/js/nq/role/identity.js');const id=createIdentity();if(value===null){id.clear();return {ok:true};}return id.set(value);},value);
}
async function place(c,[x,z]){
  // Deterministic fixture relocation: this job's local server entity and its real browser move together.
  const sessions=c.s.app.get('sessions'),entity=sessions.byAccount.get(c.auth.account.id).entity;
  sessions.world.remove(entity);entity.setPose(x,z,2,0,0,0,0);sessions.world.add(entity);
  await c.page.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.12,10),{x,z});await delay(2500);
}
const rowOf=(c,id)=>c.page.evaluate(id=>window.__hp.net.avatars()?.nqIdOf(id)??null,id);
async function waitRow(c,id,want,timeout=45000){
  // want: null (no NQ row at all) or {hasGiven,hasName}
  await c.page.waitForFunction(({id,want})=>{const r=window.__hp.net.avatars()?.nqIdOf(id)??null;return want===null?r===null:!!r&&r.hasGiven===want.hasGiven&&r.hasName===want.hasName;},{id,want},{timeout});
}
async function closeOverlays(c){
  const consent=c.page.getByRole('dialog').filter({hasText:/Dữ liệu chi tiết: bạn quyết định|Detailed data: your choice/});
  if(await consent.isVisible())await consent.getByRole('button',{name:/^(Đóng|Close)$/}).click();
}
async function shot(c,id,name,note){
  await closeOverlays(c);await delay(2500);
  const data=await c.page.evaluate(async id=>{const hp=window.__hp,ra=hp.net.avatars(),{uiPlain}=await import('/js/shared/ui_text.js');
    const line=id?ra.tags.idLineOf(id):null;
    return {row:id?ra.nqIdOf(id):null,line:line?uiPlain(line):null,position:{x:Math.round(hp.pState.pos.x*10)/10,z:Math.round(hp.pState.pos.z*10)/10}};},id);
  const png=`fbnqid-${name}.png`;await c.page.screenshot({path:path.join(OUT,png)});
  const row={name,png,client:c.label,note,...data,gpu:c.gpu,pageErrors:[...c.pageErrors]};result.shots.push(row);saveResult();console.log('SHOT',name,JSON.stringify({row:data.row,line:data.line,position:data.position}));return row;
}
async function main(){
  const s=await boot(true);servers.push(s);
  const A=await client(s,await account(s,{x:YARD[0],z:YARD[1]}),{label:'A'});
  const B=await client(s,await account(s,{x:YARD[0],z:YARD[1]+6}),{label:'B',scale:2});
  result.gpu={A:A.gpu,B:B.gpu};
  const id=netIdOf(A),near=([x,z])=>[x,z+6];
  await place(A,YARD);await place(B,near(YARD));
  const student={role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027'},alumni={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993',share:true},held={role:'alumni',name:'Vàng Thị Mỷ',khoa:'1990–1993',share:true};
  // (a) student: given name + class/cohort; the full name never leaves A.
  assert.equal((await setRole(A,student)).ok,true);await waitRow(B,id,{hasGiven:true,hasName:false});
  const a=await shot(B,id,'a-student-seen-by-B','A là học sinh; B thấy tên gọi + lớp/khóa');
  assert.match(a.line,/^Ngọc · /);assert.match(a.line,/2024–2027/);assert.doesNotMatch(a.line,/Trần|Bích/);
  const studentWrites=await A.page.evaluate(()=>window.__idqa.writes.filter(w=>w.body?.kind==='s'));
  assert.ok(studentWrites.length&&studentWrites.every(w=>!('name' in w.body)&&w.body.given==='Ngọc'));
  result.checks.student={line:a.line,wire:studentWrites.map(w=>w.body),fullNameOnWire:false};
  // (b) alumnus, sharing on: full name + cohort.
  assert.equal((await setRole(A,alumni)).ok,true);await waitRow(B,id,{hasGiven:false,hasName:true});
  const b=await shot(B,id,'b-alumnus-share-on-seen-by-B','A là cựu học sinh, bật chia sẻ; B thấy họ tên + khóa');
  assert.match(b.line,/Nguyễn Thị Ánh Tuyết/);assert.match(b.line,/1990–1993/);result.checks.alumnusOn={line:b.line};
  // (c) alumnus, sharing off: role + cohort only.
  assert.equal((await setRole(A,{...alumni,share:false})).ok,true);await waitRow(B,id,{hasGiven:false,hasName:false});
  const c=await shot(B,id,'c-alumnus-share-off-seen-by-B','A tắt chia sẻ; B chỉ thấy vai + khóa');
  assert.doesNotMatch(c.line??'',/Tuyết|Nguyễn/);result.checks.alumnusOff={line:c.line,row:c.row};
  // (d) a held name: role + cohort only for B; (f) the calm pending line on A's own screen.
  assert.equal((await setRole(A,held)).ok,true);await delay(6000);await waitRow(B,id,{hasGiven:false,hasName:false});
  const answers=await A.page.evaluate(()=>window.__idqa.responses.filter(r=>r.route==='/v1/nq/id').slice(-4).map(r=>({method:r.method,status:r.status,pending:r.data?.pending===true,self:r.data?.self?{kind:r.data.self.kind,hasName:!!r.data.self.name}:null})));
  const d=await shot(B,id,'d-held-name-seen-by-B','Tên của A đang chờ duyệt; B chỉ thấy vai + khóa');
  assert.doesNotMatch(d.line??'',/Vàng|Mỷ/);assert.ok(answers.some(r=>r.pending),'server told A the name is pending');
  result.checks.held={lineSeenByB:d.line,rowSeenByB:d.row,serverAnswersToA:answers};
  await closeOverlays(A);await A.page.locator('[data-nq-control="role"]').click();
  await A.page.locator('[data-nq-pending]').waitFor({state:'visible',timeout:15000});
  const inView=await A.page.locator('[data-nq-pending]').evaluate(node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;});
  const pendingText=await A.page.locator('[data-nq-pending]').innerText(),focusTag=await A.page.evaluate(()=>document.activeElement?.tagName);
  await A.page.screenshot({path:path.join(OUT,'fbnqid-f-pending-line-picker-on-A.png')});
  result.shots.push({name:'f-pending-line-picker-on-A',png:'fbnqid-f-pending-line-picker-on-A.png',client:'A',note:'Dòng chờ duyệt trong bảng chọn vai của chính A',text:pendingText,focus:focusTag,visibleWithoutScrolling:inView});
  assert.match(pendingText,/tạm thời chưa hiện/);assert.notEqual(focusTag,'INPUT');assert.equal(inView,true,'pending line is on screen without scrolling');
  await A.page.locator('[data-action="close"]').click();
  await A.page.locator('[data-nq-control="tasks"]').click();
  const cardText=await A.page.locator('[data-nq-panel="tasks"] [data-nq-pending]').innerText();
  await A.page.screenshot({path:path.join(OUT,'fbnqid-f-pending-line-activities-on-A.png')});
  result.shots.push({name:'f-pending-line-activities-on-A',png:'fbnqid-f-pending-line-activities-on-A.png',client:'A',note:'Cùng dòng đó trong thẻ hoạt động',text:cardText});
  await A.page.keyboard.press('Escape');
  result.checks.pending={picker:pendingText,activities:cardText,focusAfterOpen:focusTag,toastsOnA:await A.page.evaluate(()=>window.__idqa.toasts)};
  // Own tag on A's screen keeps today's behaviour (full own name, in the school).
  await shot(A,0,'own-tag-on-A','Thẻ tên của chính A trên máy A (không đổi)');
  // The admin allows the held name: B now sees it (the review path works end to end).
  const adminHeaders={authorization:'Bearer '+s.config.secrets.adminToken,'content-type':'application/json'};
  const queue=await (await fetch(s.admin+'/admin/api/nq/id/reports',{headers:adminHeaders})).json();
  const entry=queue.reports?.find(r=>r.row?.name===held.name);
  if(entry){
    const allow=await fetch(s.admin+'/admin/api/nq/id/review',{method:'POST',headers:adminHeaders,body:JSON.stringify({hash:entry.hash,action:'allow'})});
    result.checks.adminAllow={status:allow.status,pendingInQueue:entry.pending};
    if(allow.status===200){await waitRow(B,id,{hasGiven:false,hasName:true});const allowed=await shot(B,id,'d2-held-name-after-admin-allow-seen-by-B','Sau khi quản trị cho phép: B thấy họ tên');result.checks.adminAllow.line=allowed.line;}
  }else result.checks.adminAllow={skipped:'review entry not found through the admin listener',status:queue?.error??null};
  // (e) both OUTSIDE the campus: no NQ name, role or cohort; the account nickname stays.
  assert.equal((await setRole(A,alumni)).ok,true);await waitRow(B,id,{hasGiven:false,hasName:true});
  await place(A,STREET);await place(B,near(STREET));await waitRow(B,id,null);await delay(15000);
  const e=await shot(B,id,'e-both-outside-campus-seen-by-B','Cả hai ở ngoài khuôn viên: không còn tên/khóa NQ, chỉ biệt danh tài khoản');
  assert.equal(e.row,null);assert.equal(e.line,null);
  const outsidePolls=B.idRequests.filter(r=>r.method==='GET'&&r.at>Date.now()-14000).length;
  result.checks.outside={row:e.row,line:e.line,pollsByBInLast14s:outsidePolls,serverAnswerToB:(await request(s,B.auth)).data};
  assert.deepEqual(result.checks.outside.serverAnswerToB.ids,[]);assert.equal(outsidePolls,0,'no polling outside the campus');
  // Mixed: A inside at the gate, B outside on the pavement; then B inside, A outside.
  await place(A,GATE_IN);await place(B,GATE_OUT);await delay(4000);
  const m1=await shot(B,id,'e2-A-inside-B-outside-seen-by-B','A trong cổng, B ngoài vỉa hè: B không thấy tên NQ');assert.equal(m1.row,null);
  await place(A,GATE_OUT);await place(B,GATE_IN);await delay(14000);
  const m2=await shot(B,id,'e3-A-outside-B-inside-seen-by-B','A ngoài vỉa hè, B trong cổng: B không thấy tên NQ');assert.equal(m2.row,null);
  result.checks.mixed={aInsideBOutside:m1.row,aOutsideBInside:m2.row,serverAnswerToB:(await request(s,B.auth)).data.ids};
  // Back inside together: the name returns without a reload.
  await place(A,YARD);await place(B,near(YARD));await waitRow(B,id,{hasGiven:false,hasName:true});
  const back=await shot(B,id,'g-back-inside-seen-by-B','Cả hai vào lại sân: tên hiện lại');assert.match(back.line,/Nguyễn Thị Ánh Tuyết/);
  result.checks.backInside={line:back.line};
  result.checks.console={A:A.consoleErrors,B:B.consoleErrors};result.checks.httpErrors={A:A.httpErrors,B:B.httpErrors};
  assert.ok(![...A.httpErrors,...B.httpErrors].some(r=>r.path.startsWith('/v1/nq/id')),'no failed identity request');
  for(const c of [A,B])await c.context.close();
}
async function legacy(){
  // Release-2 web (exact commit) against a server with NQ_ID enabled: unaffected.
  const s=servers[0]??await boot(true);if(!servers.includes(s))servers.push(s);
  bots.push(await bot(s,{x:YARD[0]+2,z:YARD[1]+1}));
  assert.equal((await request(s,bots.at(-1).auth,'POST',{kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'})).status,200);
  const old=await client(s,await account(s,{x:YARD[0],z:YARD[1]+6}),{legacy:true,label:'old'});
  await place(old,[YARD[0],YARD[1]+6]);await delay(20000);
  const data=await old.page.evaluate(()=>({conn:window.__hp.net.status().conn,peers:window.__hp.net.avatars()?.count?.()??null,hasIdApi:typeof window.__hp.net.avatars()?.nqIds}));
  await old.page.screenshot({path:path.join(OUT,'fbnqid-old-client-server-on.png')});
  result.checks.oldClient={commit:OLD_WEB,...data,idRequests:old.idRequests.length,pageErrors:old.pageErrors,consoleErrors:old.consoleErrors,httpErrors:old.httpErrors,toasts:await old.page.evaluate(()=>window.__idqa.toasts),gpu:old.gpu};
  result.shots.push({name:'old-client-server-on',png:'fbnqid-old-client-server-on.png',client:'old',note:'Web phát hành 2 (9e86c4f06) với máy chủ bật NQ_ID'});
  assert.equal(data.conn,'live');assert.equal(old.idRequests.length,0);assert.deepEqual(old.pageErrors,[]);
  await old.context.close();
}
async function off(){
  // New web against a server with NQ_ID disabled: silent.
  const s=await boot(false);servers.push(s);
  const N=await client(s,await account(s,{x:YARD[0],z:YARD[1]}),{label:'new-off'});
  await place(N,YARD);
  assert.equal((await setRole(N,{role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993',share:true})).ok,true);
  await delay(40000);
  await closeOverlays(N);await N.page.locator('[data-nq-control="role"]').click();await delay(800);
  const pendingVisible=await N.page.locator('[data-nq-pending]').isVisible();
  await N.page.screenshot({path:path.join(OUT,'fbnqid-new-client-server-off.png')});
  await N.page.locator('[data-action="close"]').click();
  const direct=await request(s,N.auth,'POST',{kind:'s',given:'Ngọc',khoa:'2024–2027'});
  result.checks.off={requests:N.idRequests,writes:await N.page.evaluate(()=>window.__idqa.writes),directPost:{status:direct.status,body:direct.data},
    toasts:await N.page.evaluate(()=>window.__idqa.toasts),consoleErrors:N.consoleErrors,httpErrors:N.httpErrors,pageErrors:N.pageErrors,pendingVisible,conn:await N.page.evaluate(()=>window.__hp.net.status().conn)};
  result.shots.push({name:'new-client-server-off',png:'fbnqid-new-client-server-off.png',client:'new-off',note:'Web mới với máy chủ tắt NQ_ID: im lặng'});
  assert.equal(direct.status,503);assert.equal(result.checks.off.writes.length,0);assert.ok(N.idRequests.length<=2,'no retry storm');
  assert.ok(N.idRequests.every(r=>r.method==='GET'&&r.status===200));assert.deepEqual(N.pageErrors,[]);assert.equal(pendingVisible,false);
  assert.ok(!result.checks.off.toasts.some(t=>/lỗi|error|503|nq_id/i.test(t)),'no error toast');
  assert.ok(!N.consoleErrors.some(t=>/nq\/id|nq_id/i.test(t)),'no console.error about the identity endpoint');
  await N.context.close();
}
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
    args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false',...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  for(const [name,run] of [['main',main],['legacy',legacy],['off',off]]){
    if(only!=='all'&&!only.split(',').includes(name))continue;
    try{await run();result.checks[name+'Done']=true;}
    catch(error){result.failures.push({scope:name,message:String(error?.message??error).split('\n').slice(0,3).join(' | ')});process.exitCode=1;
      let n=0;for(const context of contexts)for(const page of context.pages())await page.screenshot({path:path.join(OUT,`fbnqid-failure-${name}-${n++}.png`)}).catch(()=>{});
      for(const context of contexts.splice(0))await context.close().catch(()=>{});}
    saveResult();
  }
}catch(error){result.failures.push({scope:'launch',message:String(error?.message??error).split('\n')[0]});process.exitCode=1;}
finally{
  saveResult();for(const context of contexts)await context.close().catch(()=>{});await browser?.close().catch(()=>{});
  for(const c of bots)await c.close().catch(()=>{});for(const s of servers)await s.app.stop().catch(()=>{});
  for(const dir of dataDirs)fs.rmSync(dir,{recursive:true,force:true});
  await new Promise(resolve=>host.close(resolve));await new Promise(resolve=>oldHost.close(resolve));
  console.log('FBNQID_BROWSER',result.failures.length?'FAIL':'PASS',JSON.stringify(result.failures));
}
