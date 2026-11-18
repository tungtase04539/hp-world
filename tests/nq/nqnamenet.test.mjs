await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const optional=async p=>fs.existsSync(new URL(p,root))?import(new URL(p,root)):null;
const syncModule=await optional('js/nq/netid/sync.js'),uiModule=await optional('js/nq/netid/report_ui.js');
const {createIdentity}=await import('../../js/nq/role/identity.js');
const {NQ_EVENT,STORAGE_KEYS}=await import('../../js/nq/contract.js');
const THREE=await import('three');
const {createRemoteAvatars}=await import('../../js/net/remote_avatars.js');
const {createNameTags}=await import('../../js/net/nametags.js');
const {withN1Gender}=await import('../../js/shared/n1.js');
const {uiPlain,contentTable}=await import('../../js/shared/ui_text.js');
const ID_TABLE=contentTable((await import('../../content/nq/roles.json',{with:{type:'json'}})).default,'content/nq/roles.json');
const NOW=Date.parse('2026-11-14T12:00:00+07:00'),SEARCH='?nq2011=1&nq2011sync=1';
const STUDENT={role:'student',name:'Đặng Thị Hồng Nhung',khoa:'2024–2027'},ALUMNI={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
function fixture({value=STUDENT,response,online=true,search=SEARCH}={}){
  assert.ok(syncModule,'NQNAMENET sync implementation required');let clock=NOW,self=null,unknown=0,serial=0;
  const store=storage(),events=new EventTarget(),identity=createIdentity({storage:store,now:()=>clock,emit:detail=>events.dispatchEvent(new CustomEvent(NQ_EVENT,{detail}))});
  if(value)assert.equal(identity.set(value).ok,true);
  const calls=[],rows=[],hides=[],timers=new Map(),ra={nqIds:r=>{rows.push(r);unknown=0;},nqIdUnknown:()=>unknown,nqIdHide:id=>hides.push(id)};
  // FB-NQID 19/11: nearby identities are polled only while the viewer stands inside the campus.
  const game={pState:{pos:{x:-230,z:285}},net:{online,conn:online?'live':'off',ra:()=>ra,nqId:async(method,body,path='')=>{calls.push({method,body,path,at:clock});if(response)return response(method,body,path);if(method==='POST'&&!path)self=body;if(method==='DELETE')self=null;return {ok:true,data:path?{ok:true}:{enabled:true,self,ids:[]}};}}};
  const sync=syncModule.createNqIdSync({game,storage:store,now:()=>clock,events,search,setTimer(fn,ms){const id={n:++serial,unref(){this.unrefed=true;}};timers.set(id,{fn,ms});return id;},clearTimer:id=>timers.delete(id)});
  return {sync,identity,store,calls,rows,hides,timers,events,game,setUnknown:n=>unknown=n,setSelf:v=>self=v,
    async at(ms){clock=NOW+ms;await sync.tick();await flush();},async ready(){await flush();}};
}
function methodFactory(fetchImpl=fetch,origin='http://fixture.invalid'){
  const src=read('js/net/net.js'),match=/async nqId\(method='GET', body, path=''\) \{([\s\S]*?)\n    \},/.exec(src);assert.ok(match,'NQNAMENET net.nqId required');assert.match(match[1],/AbortSignal\.timeout\(8000\)/);
  return (mode='online',conn='live',session={ensureAccess:async()=>({ok:true,token:'fixture-only'})})=>new Function('mode','conn','session','cfg','fetch','return async function(method="GET",body,path=""){'+match[1]+'}')(mode,conn,session,{http:origin},fetchImpl);
}
test('NQNAMENET net.nqId offline zero fetch, DELETE no body, exact report path and never throws',async()=>{
  let calls=0;const make=methodFactory(async(url,o)=>{calls++;assert.equal(url,'http://fixture.invalid/v1/nq/id/report');assert.deepEqual(JSON.parse(o.body),{netId:2});assert.ok(o.signal instanceof AbortSignal);return {ok:true,json:async()=>({ok:true})};});
  assert.deepEqual(await make('solo')(),{ok:false,error:'offline'});assert.deepEqual(await make('online','off')(),{ok:false,error:'offline'});assert.equal(calls,0);
  assert.equal((await make()('POST',{netId:2},'/report')).ok,true);const n=calls;assert.equal((await make()('GET',undefined,'/bad')).ok,false);assert.equal(calls,n);
  await methodFactory(async(url,o)=>{assert.equal(o.method,'DELETE');assert.ok(!('body'in o));return {ok:true,json:async()=>({enabled:true,self:null})};})()('DELETE',{name:'must not send'});
  assert.equal((await methodFactory(async()=>{throw Error('down');})()()).error,'network');
  assert.equal((await make('online','live',{ensureAccess:async()=>{throw Error('auth');}})() ).error,'network');
});
test('NQNAMENET net.nqId real non-JSON old endpoint preserves 404',async()=>{
  const server=http.createServer((req,res)=>res.writeHead(404,{'content-type':'text/html'}).end('<p>old</p>'));await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try{const r=await methodFactory(fetch,'http://127.0.0.1:'+server.address().port)()();assert.equal(r.status,404);assert.equal(r.error,'non_json');}finally{await new Promise(r=>server.close(r));}
});
test('NQNAMENET wire table sends only student given, alumni share-on/off; guest clear legacy delete',async()=>{
  const f=fixture();await f.ready();await f.at(1000);assert.deepEqual(f.calls.find(x=>x.method==='POST').body,{kind:'s',given:'Nhung',khoa:STUDENT.khoa});
  f.identity.set(ALUMNI);await f.at(1100);await f.at(3100);assert.deepEqual(f.calls.filter(x=>x.method==='POST').at(-1).body,{kind:'a',name:ALUMNI.name,khoa:ALUMNI.khoa});
  f.identity.set({...ALUMNI,share:false});await f.at(3200);await f.at(5200);assert.deepEqual(f.calls.filter(x=>x.method==='POST').at(-1).body,{kind:'a',khoa:ALUMNI.khoa});
  f.identity.set({role:'guest'});await f.at(5300);await f.at(7300);assert.equal(f.calls.at(-1).method,'DELETE');
  f.identity.set(STUDENT);await f.at(7400);await f.at(9400);f.identity.clear();await f.at(9500);await f.at(11500);assert.equal(f.calls.at(-1).method,'DELETE');
  f.identity.set(STUDENT);await f.at(12000);await f.at(14000);assert.equal(f.calls.at(-1).method,'POST');f.store.setItem(STORAGE_KEYS.role,JSON.stringify({role:'student',khoa:STUDENT.khoa,at:NOW}));await f.at(15000);await f.at(17000);assert.equal(f.calls.at(-1).method,'DELETE');assert.equal(f.sync.state().kind,null);assert.deepEqual(Object.keys(f.sync.state()).sort(),['campus','kind','mode','pending','posted']);f.sync.dispose();
});
test('NQNAMENET own identity reader never writes storage or emits a name',async()=>{
  const f=fixture();await f.ready();let writes=0,emits=0;f.store.setItem=()=>writes++;f.store.removeItem=()=>writes++;f.events.addEventListener(NQ_EVENT,()=>emits++);for(let t=1000;t<6000;t+=1000)await f.at(t);assert.equal(writes,0);assert.equal(emits,0);assert.doesNotMatch(JSON.stringify(f.sync.state()),/Nhung|Đặng|given|name|khoa/);f.sync.dispose();
});
test('NQNAMENET compatibility old/new × off/old/on; once-per-connection old and ten-minute disabled',async()=>{
  for(const response of [{ok:false,status:404},{ok:true,data:null},{ok:false,status:500,error:'non_json'}]){const f=fixture({response:()=>response});await f.ready();await f.at(600000);assert.deepEqual(f.calls.map(x=>x.method),['GET']);assert.equal(f.sync.state().mode,'old');
    f.game.net.conn='off';await f.at(601000);f.game.net.conn='live';await f.at(602000);assert.equal(f.calls.length,2);f.sync.dispose();}
  for(const r of [{ok:true,data:{enabled:false,ids:[]}},{ok:false,status:503}]){const f=fixture({response:()=>r});await f.ready();await f.at(599999);assert.equal(f.calls.length,1);await f.at(600000);assert.equal(f.calls.length,2);assert.ok(f.calls.every(c=>c.method==='GET'));assert.deepEqual(f.rows.at(-1),[]);f.sync.dispose();}
  const offline=fixture({online:false});await offline.ready();await offline.at(600000);assert.equal(offline.calls.length,0);offline.sync.dispose();
  const gate=fixture({search:'?nq2011=1&nq2011sync=0'});await gate.ready();await gate.at(600000);assert.equal(gate.calls.length,0);gate.sync.dispose();
});
test('NQNAMENET pacing debounce 1s, >=2.1s writes, 12±2s reads, unknown >=3s and reconnect',async()=>{
  const f=fixture();await f.ready();await f.at(999);assert.equal(f.calls.filter(x=>x.method==='POST').length,0);await f.at(1000);
  f.identity.set({...STUDENT,name:'Nguyễn Văn An'});await f.at(1100);await f.at(2100);assert.equal(f.calls.filter(x=>x.method==='POST').length,1);await f.at(3100);assert.equal(f.calls.filter(x=>x.method==='POST').length,2);
  f.setUnknown(1);await f.at(3200);assert.equal(f.calls.filter(x=>x.method==='GET').length,2);f.setUnknown(1);await f.at(6199);assert.equal(f.calls.filter(x=>x.method==='GET').length,2);await f.at(6200);assert.equal(f.calls.filter(x=>x.method==='GET').length,3);
  for(let t=7200;t<80000;t+=1000)await f.at(t);const gets=f.calls.filter(x=>x.method==='GET').slice(2);assert.ok(gets.every((x,i)=>!i||(x.at-gets[i-1].at>=10000&&x.at-gets[i-1].at<=14000)));
  const count=f.calls.filter(x=>x.method==='POST').length;f.game.net.conn='off';await f.at(80000);assert.deepEqual(f.rows.at(-1),[]);f.game.net.conn='live';await f.at(81000);await f.at(82000);assert.ok(f.calls.filter(x=>x.method==='POST').length>count);f.sync.dispose();
});
test('NQNAMENET under-18 downgrade accepted without repost loop; 400 waits for wanted change',async()=>{
  let self=null;const f=fixture({value:ALUMNI,response:(m,b)=>{if(m==='POST')self={kind:'a',given:'Tuyết',khoa:b.khoa};return {ok:true,data:{enabled:true,self,ids:[]}};}});await f.ready();for(let t=1000;t<=80000;t+=1000)await f.at(t);assert.equal(f.calls.filter(x=>x.method==='POST').length,1);f.sync.dispose();
  const g=fixture({response:m=>m==='GET'?{ok:true,data:{enabled:true,self:null,ids:[]}}:{ok:false,status:400,error:'bad_request'}});await g.ready();for(let t=1000;t<=80000;t+=1000)await g.at(t);assert.equal(g.calls.filter(x=>x.method==='POST').length,1);g.identity.set({...STUDENT,name:'Nguyễn Văn An'});await g.at(81000);await g.at(83000);assert.equal(g.calls.filter(x=>x.method==='POST').length,2);g.sync.dispose();
});
test('NQNAMENET missing self heals DELETE, 429 and network backoff, report immediately hides',async()=>{
  const none=fixture({value:null,response:()=>({ok:true,data:{enabled:true,self:{kind:'a',khoa:'1990–1993'},ids:[]}})});await none.ready();await none.at(1000);assert.equal(none.calls.at(-1).method,'DELETE');none.sync.dispose();
  for(const [r,gap]of [[{ok:false,status:429},30000],[{ok:false,status:500},15000],[{ok:false,error:'network'},15000]]){const f=fixture({response:()=>r});await f.ready();await f.at(gap-1);assert.equal(f.calls.length,1);await f.at(gap);assert.equal(f.calls.length,2);assert.deepEqual(f.rows.at(-1),[]);f.sync.dispose();}
  let release;const f=fixture({response:(m,b,p)=>p?new Promise(r=>release=r):{ok:true,data:{enabled:true,self:null,ids:[]}}});await f.ready();const pending=f.sync.report(2);assert.deepEqual(f.hides,[2]);release({ok:true,data:{ok:true}});assert.equal(await pending,true);assert.deepEqual(f.calls.at(-1).body,{netId:2});assert.equal(f.calls.at(-1).path,'/report');f.sync.dispose();
});
test('NQNAMENET disposal clears all timers/listeners/rows and discards pending connection epochs',async()=>{
  let release;const f=fixture({response:()=>new Promise(r=>release=r)});await f.ready();assert.equal(f.timers.size,1);assert.ok([...f.timers.keys()][0].unrefed);f.sync.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.rows.at(-1),[]);
  release({ok:true,data:{enabled:true,self:null,ids:[{netId:2,kind:'s',given:'An',khoa:STUDENT.khoa}]}});await flush();assert.deepEqual(f.rows.at(-1),[]);const n=f.calls.length;f.identity.set(ALUMNI);await f.at(999999);assert.equal(f.calls.length,n);
  let finish,first=true;const g=fixture({response:()=>first?(first=false,new Promise(r=>finish=r)):{ok:true,data:{enabled:true,self:null,ids:[]}}});await g.ready();g.game.net.conn='off';await g.at(1000);g.game.net.conn='live';await g.at(2000);finish({ok:false,status:404});await flush();await g.at(3000);assert.equal(g.sync.state().mode,'enabled');g.sync.dispose();
});
test('NQNAMENET index gates id and report modules by sync flag/API/null loader and disposes both',async()=>{
  const installation={state:()=>({disposed:false}),dispose(){this.done=true;}};globalThis.__nqnamenetInstallation=installation;
  const glue='data:text/javascript,'+encodeURIComponent('export async function createInstallation(){return globalThis.__nqnamenetInstallation;}');
  let src=read('js/nq/index.js').replace("import('./glue/install.js')",'import('+JSON.stringify(glue)+')');src=src.replace("import('./flag.js')",'import('+JSON.stringify(new URL('js/nq/flag.js',root).href)+')');
  const {installNq}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));let loads=0,starts=0,stops=0;
  const loadIdSync=async()=>{loads++;return {createNqIdSync(){starts++;return {dispose(){stops++;}};}};},loadIdReport=async()=>({createNqIdReportUI(){starts++;return {dispose(){stops++;}};}});
  const opts={search:SEARCH+'&nq2011id=1',loadIdSync,loadIdReport,loadLookSync:null};
  await installNq({net:{}},opts);// Owner 19/11/2026: identity sync is ON by default; it is switched off by ?nq2011id=0, ?nq2011sync=0 or ?nq2011=0.
  for(const search of ['?nq2011=1&nq2011id=0','?nq2011=1&nq2011sync=0','?nq2011=0'])await installNq({net:{nqId(){}}},{...opts,search});await installNq({net:{nqId(){}}},{...opts,loadIdSync:null});assert.equal(loads,0);
  const installed=await installNq({net:{nqId(){}}},opts);assert.equal(loads,1);assert.equal(starts,2);installed.dispose();assert.equal(stops,2);
  const byDefault=await installNq({net:{nqId(){}}},{...opts,search:''});assert.equal(loads,2,'no query parameter: identity sync starts');byDefault.dispose();assert.equal(stops,4);delete globalThis.__nqnamenetInstallation;
});
function remote(){const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.3,500);camera.position.set(0,4,8);camera.lookAt(0,1,0);camera.updateMatrixWorld();return createRemoteAvatars({scene,camera,tier:1,world:{surfaceY:()=>2,footSurfaceY:()=>2}});}
test('NQNAMENET remote pending/replace/bad/hide/leave/reuse and QA redaction',()=>{
  const ra=remote();assert.equal(typeof ra.nqIds,'function');const row={netId:2,kind:'s',given:'An',khoa:STUDENT.khoa};ra.nqIds([row]);assert.deepEqual(ra.nqIdOf(2),{kind:'s',hasName:false,hasGiven:true,khoa:STUDENT.khoa});
  ra.enter(2,{x:0,z:0,y:2,yaw:0,spd:0,state:0},withN1Gender(null,'male'),1000);assert.equal(ra.nqIdUnknown(),0);ra.nqIdHide(2);assert.equal(ra.nqIdOf(2).hasGiven,false);ra.nqIds([row]);assert.equal(ra.nqIdOf(2).hasGiven,false);
  ra.leave(2);assert.equal(ra.nqIdOf(2),null);ra.enter(2,{x:0,z:0,y:2},withN1Gender(null,'male'),1100);assert.equal(ra.nqIdUnknown(),1);ra.nqIds([row]);assert.equal(ra.nqIdOf(2).hasGiven,true);
  for(const bad of [{...row,netId:2.5},{...row,kind:'guest'},{...row,extra:1},{...row,given:4},{...row,khoa:'2024-2027'}]){ra.nqIds([bad]);assert.equal(ra.nqIdOf(2),null);}
  ra.nqIds([row]);ra.nqIds([]);assert.equal(ra.nqIdOf(2),null);ra.dispose();
});
function painter(){const original=globalThis.document,commands=[];const ctx=new Proxy({},{get(t,k){if(k in t)return t[k];if(k==='measureText')return s=>({width:[...s].length*(parseFloat(t.font?.match(/([\d.]+)px/)?.[1])||14)*.45,actualBoundingBoxAscent:24,actualBoundingBoxDescent:6});if(k==='createRadialGradient'||k==='createLinearGradient')return()=>({addColorStop(){}});if(k==='fillText'||k==='strokeText')return(...args)=>commands.push([k,t.font,t.globalAlpha,...args]);return ()=>{};},set(t,k,v){t[k]=v;return true;}});
  globalThis.document={...original,createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx})};const tags=createNameTags({declutter:false,idTable:ID_TABLE});globalThis.document=original;
  const camera=new THREE.PerspectiveCamera(60,1,.3,500);camera.position.set(0,4,8);camera.lookAt(0,2,0);camera.updateMatrixWorld();
  return {tags,commands,render(d=3){for(let i=0;i<45;i++){tags.begin(camera,1/60);tags.tag(2,'Khách#1002',0,0,2,0,d,false,17,25);tags.end();tags.mesh.onBeforeRender({copyTextureToTexture(){}});}}};}
test('NQNAMENET nametags NFC student grade, full alumni, opt-out, shared atlas and steady repaint',async()=>{
  const f=painter();assert.equal(typeof f.tags.setIdLine,'function');const texture=f.tags.texture,mesh=f.tags.mesh,mat=f.tags.material;
  for(const [row,line]of [[{kind:'s',given:'Nhung',khoa:STUDENT.khoa},'Nhung · Lớp 12 · khóa 2024–2027 (tự khai)'],[{kind:'a',name:ALUMNI.name.normalize('NFD'),khoa:ALUMNI.khoa},'Nguyễn Thị Ánh Tuyết · khóa 1990–1993 (tự khai)'],[{kind:'a',khoa:ALUMNI.khoa},'Cựu học sinh NQ · khóa 1990–1993 (tự khai)'],[{kind:'a',name:STUDENT.name,khoa:ALUMNI.khoa},'Đặng Thị Hồng Nhung · khóa 1990–1993 (tự khai)']]){
    await f.tags.setIdLine(2,row,NOW);f.commands.length=0;f.render();const split=line.indexOf(' · khóa');
    assert.ok(f.commands.some((c,i)=>c[0]==='fillText'&&c[3]===line.slice(0,split)&&f.commands[i+1]?.[3]===line.slice(split+3)),'exact NFC identity and cohort rows');const n=f.tags.stats().draws;f.render();assert.equal(f.tags.stats().draws,n);}
  assert.equal(f.tags.texture,texture);assert.equal(f.tags.mesh,mesh);assert.equal(f.tags.material,mat);assert.equal(f.tags.stats().quads,1);f.tags.dispose();
});
test('NQNAMENET nametags refused/changed drop name, distant levels omit line, no row BASE cell hash',async()=>{
  const f=painter();assert.equal(typeof f.tags.setIdLine,'function');await f.tags.setIdLine(2,{kind:'a',name:'Lê Văn Pepsi',khoa:ALUMNI.khoa},NOW);f.render();assert.ok(!f.commands.some(c=>String(c[3]).includes('Pepsi')));
  f.tags.setIdLine(2,{kind:'s',given:'An',khoa:STUDENT.khoa},NOW);f.commands.length=0;f.render(23);assert.ok(!f.commands.some(c=>String(c[3]).includes('khóa')));f.tags.dispose();
  const base=painter();base.render();const hash=createHash('sha256').update(JSON.stringify(base.commands)).digest('hex');assert.equal(hash,'21e49a38397e855af2b68207fbffe7c2ef20044c43c23e6cbd6b2f7d9ffa7e6a');base.tags.dispose();
  const none=painter();none.tags.setIdLine(2,null,NOW);none.render();assert.equal(createHash('sha256').update(JSON.stringify(none.commands)).digest('hex'),hash);none.tags.dispose();
});
class Events{constructor(){this.listeners=new Map();}addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}removeEventListener(k,f){this.listeners.get(k)?.delete(f);}dispatchEvent(e){for(const f of this.listeners.get(e.type)??[])f(e);}}
class Element extends Events{constructor(tag,doc){super();this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.style={};this.attributes={};this.hidden=false;this._text='';}append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}replaceChildren(...nodes){this.children=[];this.append(...nodes);}setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return this.attributes[k]??null;}set textContent(v){this.children=[];this._text=String(v);}get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}focus(){this.ownerDocument.activeElement=this;}click(){this.dispatchEvent({type:'click',preventDefault(){}});}contains(n){return this===n||this.children.some(c=>c.contains(n));}}
const descend=n=>[n,...n.children.flatMap(descend)];
test('NQNAMENET report UI only named within 12m, eight nearest, confirm, polite status, focus trap Esc dispose',async()=>{
  assert.ok(uiModule,'NQNAMENET report UI required');const doc=new Events();doc.createElement=t=>new Element(t,doc);doc.body=doc.createElement('body');doc.activeElement=doc.body;doc.documentElement={lang:'vi'};
  const lines=Array.from({length:12},(_,i)=>({netId:i+1,text:null,distance:i+1}));const {userText}=await import('../../js/shared/ui_text.js');const {checkBoardText}=await import('../../js/shared/board_text.js');for(const row of lines){const raw='An';row.text=userText(checkBoardText(raw,{freeSay:true}));}
  const reports=[],timers=new Map();let photo=false,current=[];const game={net:{ra:()=>({nqIdLines:()=>current})},get photoMode(){return photo;}};
  const ui=uiModule.createNqIdReportUI({game,sync:{report:async id=>{reports.push(id);return true;}},doc,setTimer:(f,ms)=>{const id={unref(){}};timers.set(id,{f,ms});return id;},clearTimer:id=>timers.delete(id)});
  ui.update();assert.equal(descend(doc.body).filter(n=>n.tagName==='BUTTON'&&!n.hidden).length,0);current=lines;ui.update();const opener=descend(doc.body).find(n=>n.tagName==='BUTTON'&&!n.hidden);assert.equal(opener.textContent,'Tên quanh đây');assert.ok(parseFloat(opener.style.minHeight)>=44);opener.focus();opener.click();
  let dialog=descend(doc.body).find(n=>n.getAttribute('role')==='dialog');assert.equal(dialog.getAttribute('aria-modal'),'true');let buttons=descend(dialog).filter(n=>n.textContent==='Báo cáo tên');assert.equal(buttons.length,8);buttons[0].click();assert.equal(reports.length,0);
  const confirm=descend(dialog).find(n=>n.textContent==='Xác nhận');assert.ok(confirm);confirm.click();await flush();assert.deepEqual(reports,[1]);const status=descend(dialog).find(n=>n.getAttribute('role')==='status');assert.equal(status.textContent,'Đã ẩn tên này với bạn và gửi để kiểm tra.');assert.doesNotMatch(status.textContent,/\bAn\b/);
  const focusables=descend(dialog).filter(n=>n.tagName==='BUTTON'&&!n.hidden&&!n.disabled);focusables.at(-1).focus();let prevented=false;doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:false,preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(doc.activeElement,focusables[0]);
  doc.dispatchEvent({type:'keydown',key:'Escape',preventDefault(){}});assert.equal(doc.activeElement,opener);photo=true;ui.update();assert.equal(opener.hidden,true);ui.dispose();assert.equal(doc.body.children.length,0);assert.equal(timers.size,0);assert.equal([...doc.listeners.values()].reduce((n,s)=>n+s.size,0),0);
});
test('NQNAMENET report target 404 keeps the enabled capability and exceptions never escape',async()=>{
  const f=fixture({response:(m,b,p)=>p?{ok:false,status:404,error:'not_found'}:{ok:true,data:{enabled:true,self:null,ids:[]}}});await f.ready();assert.equal(await f.sync.report(2),false);assert.equal(f.sync.state().mode,'enabled');
  Object.defineProperty(f.game.net,'conn',{get(){throw Error('host disposed');}});await assert.doesNotReject(()=>f.sync.report(2));await assert.doesNotReject(()=>f.sync.tick());f.sync.dispose();
});
test('NQNAMENET long name fitting preserves cohort and declaration through ellipsis',async()=>{
  const f=painter();assert.equal(typeof f.tags.setIdLine,'function');await f.tags.setIdLine(2,{kind:'a',name:'Nguyễn Hoàng Phương Thảo Anh Hoàng Phương Thảo Anh',khoa:ALUMNI.khoa},NOW);f.render();
  const lines=f.commands.filter(c=>c[0]==='fillText'&&String(c[3]).includes('khóa'));assert.ok(lines.length);assert.ok(lines.every(c=>c[3].includes('1990–1993 (tự khai)')));assert.ok(f.commands.some(c=>c[0]==='fillText'&&String(c[3]).includes('…')));f.tags.dispose();
});
test('NQNAMENET GET cadence stays within fourteen seconds even when the 1Hz tick starts before the request clock',async()=>{
  const random=Math.random;Math.random=()=>.999999;let f;
  try{f=fixture({value:null});await f.ready();for(let t=999;t<=60000;t+=1000)await f.at(t);const gets=f.calls.filter(c=>c.method==='GET');assert.ok(gets.every((g,i)=>!i||g.at-gets[i-1].at<=14000));}finally{f?.sync.dispose();Math.random=random;}
});
