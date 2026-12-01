// Functional QA only. Adapts the installed hp-box helper; one Chromium launch.
// No third party assets, alternate shutter, game source edits, or FPS claims.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

async function dismissGameBlockers(pg,S,save,stage){
 // Dismiss only through the blocker owner's UI. Unknown blockers fail the
 // hit-test below and remain in evidence; QA must never hide them with CSS.
 for(let attempt=0;attempt<6;attempt++){
  const blocker=await pg.evaluate(()=>{
   const visible=el=>el&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
   const rotate=document.getElementById('rotateDismiss');
   if(visible(rotate))return {selector:'#rotateDismiss',text:rotate.textContent};
   const scene=document.getElementById('v2-story-scene');
   if(visible(scene)){
    const close=[...scene.querySelectorAll('button')].find(b=>/^(Đóng|Close)$/.test(b.textContent.trim()));
    return {selector:close?'#v2-story-scene button':null,text:scene.innerText,closeText:close?.textContent};
   }
   const origin=[...document.querySelectorAll('button')].find(b=>visible(b)&&/^(Bắt đầu với|Start with)/.test(b.textContent.trim()));
   return origin?{selector:'origin',text:origin.textContent}:null;
  });
  if(!blocker)return;
  (S.g16d.dismissed??=[]).push({stage,...blocker});save();
  if(!blocker.selector)throw Error('QA blocker has no close control: '+JSON.stringify(blocker));
  if(blocker.selector==='origin')await pg.getByRole('button',{name:/^(Bắt đầu với|Start with)/}).first().click({timeout:60000});
  else if(blocker.closeText)await pg.locator(blocker.selector).filter({hasText:/^(Đóng|Close)$/}).click({timeout:60000});
  else await pg.locator(blocker.selector).click({timeout:60000});
  await pg.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 }
 throw Error('QA blockers kept reappearing at '+stage);
}

export async function runProbe({pg,S,OUT,ROOT,save}){
 const evidence=path.dirname(OUT),base=fs.readFileSync(path.join(evidence,'dispatch_sha.txt'),'utf8').trim();
 S.g16d={phase:'context',pass:false,scenarios:[],assertions:[],note:'QA-only seed/pose/hour forcing. SwiftShader proves function, no performance or Safari claim.'};save();
 const check=(name,value)=>{S.g16d.assertions.push({name,pass:!!value});save();assert.ok(value,name);};
 await dismissGameBlockers(pg,S,save,'fresh solo entry');

 await pg.evaluate(async()=>{
  const {on}=await import('/js/gamehooks.js');
  const game=await new Promise(resolve=>{const stop=on('frame',(_dt,_time,game)=>{stop();resolve(game);});});
  const {makeSoThumbnails}=await import('/js/v2/so_thumb.js');
  const qa=window.__g16d={game,events:[],holdEncoding:false,encodingStarted:false,releases:[],url:{created:0,revoked:0,active:0,max:0},imageRequests:[]};
  const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL),owned=new Set();
  URL.createObjectURL=blob=>{const url=create(blob);if(new Error().stack.includes('/js/v2/so_view.js')){owned.add(url);qa.url.created++;qa.url.active++;qa.url.max=Math.max(qa.url.max,qa.url.active);}return url;};
  URL.revokeObjectURL=url=>{if(owned.delete(url)){qa.url.revoked++;qa.url.active--;}return revoke(url);};
  window.addEventListener('hp-photo-shot',e=>{qa.events.push({photoId:e.detail.photoId,shot:Object.fromEntries(['capturedAtMs','width','height','position','camera','landmarkId','tags'].map(k=>[k,e.detail[k]])),frozen:Object.isFrozen(e.detail)&&Object.isFrozen(e.detail.camera)});});
  // Only this QA wrapper delays encoding, to exercise choice immutability.
  game.soOptions={thumbnail:async(blob,options)=>{
   const result=await makeSoThumbnails(blob,options);
   if(qa.holdEncoding){qa.encodingStarted=true;await new Promise(resolve=>qa.releases.push(resolve));}
   return result;
  }};
  localStorage.setItem('hp3d.progress.v1',JSON.stringify({flowerIdx:[0,3],flowers:2,discovered:['opera','quanhoa','lechan'],food:true}));
  localStorage.setItem('hp3d.life2.solo.v1',JSON.stringify({stamps:['opera'],items:{}}));
  localStorage.setItem('hp3d.tour.stamps.solo.v1',JSON.stringify(['opera']));
  window.__hp.pinQuality(true);window.__hp.setPR?.(.5);
 });
 const flowers=await pg.evaluate(()=>window.__hp.world.flowerPickups.map((p,index)=>({
  index,id:'so.rare.flower_'+index,x:p.position.x,y:p.position.y,baseY:p.userData.baseY,z:p.position.z,
  radius:p.geometry.parameters?.radius,visible:p.visible
 })));
 fs.writeFileSync(path.join(evidence,'flower_spots.json'),JSON.stringify({base,method:'read world.flowerPickups; mesh.position and immutable userData.baseY, runtime array order',spots:flowers},null,2)+'\n');
 check('ten runtime flower indices and finite measured positions/radii',flowers.length===10&&flowers.every(f=>[f.x,f.baseY,f.z,f.radius].every(Number.isFinite)&&f.radius>0));
 // The follow-up is read-only with respect to content, including flower data.
 S.g16d.phase='first phone mount';save();
 await pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('so');});
 await pg.waitForSelector('.so16',{timeout:90000});
 await pg.evaluate(async()=>{
  const {startSo}=await import('/js/v2/so_boot.js'),qa=window.__g16d,service=qa.service=startSo(qa.game);await service.ready;
  if(!service.state?.progress)throw Error('Sổ state unavailable: '+service.error);
  const api=service.api,cat=service.content.catalog;
  for(const id of ['so.landmarks.passport_opera','so.landmarks.passport_quanhoa']){const r=await api.confirm(id,{kind:'proximity',serverConfirmed:true,atMs:Date.now()});if(!r.ok)throw Error('seed landmark '+r.error);}
  for(const id of ['so.cong_trinh.ct01','so.cong_trinh.ct05']){const r=await api.confirm(id,{kind:'proximity',serverConfirmed:true,atMs:Date.now()});if(!r.ok)throw Error('seed building '+r.error);}
  for(const kind of ['find','taste','cook']){const r=await api.confirm('so.am_thuc.mon01',{kind,serverConfirmed:true,atMs:Date.now()});if(!r.ok)throw Error('seed food '+r.error);}
  for(const kind of ['find','taste'])await api.confirm('so.am_thuc.mon02',{kind,serverConfirmed:true,atMs:Date.now()});
  const pending=cat.rows.find(r=>r.page==='landmarks'&&!r.waiting&&!service.state.entries[r.id]&&r.art.site==='museum')??cat.byId['so.landmarks.passport_station'];
  const locked=cat.rows.filter(r=>r.waiting).map(r=>r.id);
  await api.command({action:'import',requestId:crypto.randomUUID(),ids:[pending.id,...locked]});
  await service.refresh();
  qa.a=cat.rows.find(r=>r.kind==='mission'&&['any','day'].includes(r.hours)&&['any','kho'].includes(r.weather)&&cat.places[r.id].subjectRadiusM<35);
  qa.b=cat.rows.find(r=>r.kind==='mission'&&r.id!==qa.a.id);
  qa.before=(await api.albumList()).data.photos.length;
  if(qa.before!==0)throw Error('fresh solo album expected');
  service.selectMission(qa.a.id);qa.holdEncoding=true;
  qa.game.weather.force?.('clear',true);__hp.setTime(10/24);
  const {closePhone}=await import('/js/phone/registry.js');closePhone();
 });
 // Opening the existing phone camera launcher creates/reuses photo4.
 await pg.evaluate(async()=>{
  const qa=window.__g16d,p=qa.service.content.catalog.places[qa.a.id],r=qa.service.content.catalog.pages.layout.rules.sizeBands[qa.a.size];
  const distance=p.subjectRadiusM/Math.tan((r[0]+r[1])/2*Math.PI/6);
  __hp.teleport(p.x,p.z+distance,0,0,3);
  qa.originalFpv=qa.game.fpv;
  qa.game.fpv={selected:true,copyEyeCamera(camera){camera.fov=60;camera.position.set(qa.game.pState.pos.x,p.y,qa.game.pState.pos.z);camera.lookAt(p.x,p.y,p.z);camera.updateProjectionMatrix();}};
  const {openPhone}=await import('/js/phone/registry.js');openPhone('photo');
 });
 await pg.waitForFunction(()=>!!window.__g16d.game.photoMode?.camera,null,{timeout:90000});
 await pg.evaluate(()=>{
  const qa=__g16d;qa.game.fpv=qa.originalFpv;
  const c=qa.game.photoMode.camera,p=qa.service.content.catalog.places[qa.a.id];
  c.fov=60;c.position.set(qa.game.pState.pos.x,p.y,qa.game.pState.pos.z);c.lookAt(p.x,p.y,p.z);c.updateProjectionMatrix();
 });
 await pg.waitForSelector('.d4-photo:not([hidden]) .a4-shutter',{timeout:60000});
 await dismissGameBlockers(pg,S,save,'before real shutter');
 await pg.locator('.d4-photo .a4-shutter').click({timeout:60000});
 await pg.waitForFunction(()=>__g16d.events.length===1&&__g16d.encodingStarted,null,{timeout:180000});
 await pg.evaluate(()=>{const qa=__g16d;qa.service.selectMission(qa.b.id);qa.holdEncoding=false;qa.releases.splice(0).forEach(fn=>fn());});
 await pg.evaluate(()=>__g16d.service.whenIdle());
 const gate=await pg.evaluate(async()=>{
  const qa=__g16d,list=await qa.service.api.albumList(),state=await qa.service.api.state();
  return {events:qa.events.length,event:qa.events[0],photos:list.data.photos,metrics:{...qa.service.metrics},chosenAtReceipt:qa.a.id,currentChoice:qa.service.missionId,
   evidence:state.data.evidence.missions[qa.a.id]??null,otherEvidence:state.data.evidence.missions[qa.b.id]??null,phoneClosed:document.getElementById('phone').hidden};
 });
 fs.writeFileSync(path.join(evidence,'real_shutter_gate.json'),JSON.stringify(gate,null,2)+'\n');
 check('close Sổ -> real shutter: exactly one event and one saved record',gate.events===1&&gate.photos.length===1&&gate.metrics.shots===1&&gate.metrics.saved===1);
 check('first shot passed with captured mission while picker changed',gate.evidence?.photoId===gate.event.photoId&&gate.currentChoice!==gate.chosenAtReceipt&&gate.otherEvidence===null&&gate.photos[0].frameId==='tem'&&gate.event.frozen&&gate.phoneClosed);
 const schema=await pg.evaluate(()=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('hp3d-v2-album');
  request.onupgradeneeded=()=>{request.transaction.abort();reject(Error('Album DB missing after real shutter'));};
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{const db=request.result;resolve({name:db.name,version:db.version,objectStoreNames:[...db.objectStoreNames].sort(),afterShutters:__g16d.events.length});db.close();};
 }));
 fs.writeFileSync(path.join(evidence,'native_schema_after_shutter.json'),JSON.stringify(schema,null,2)+'\n');
 check('native hp3d-v2-album has exactly images/photos/receipts after one real shutter',schema.afterShutters===1&&JSON.stringify(schema.objectStoreNames)===JSON.stringify(['images','photos','receipts']));
 // A second real shutter produces a saved failed mission (the pass proof remains).
 await pg.evaluate(()=>{const qa=__g16d;qa.service.selectMission(qa.a.id);qa.game.photoMode.camera.rotateY(Math.PI);});
 await pg.locator('.d4-photo .a4-shutter').click({timeout:60000});
 await pg.waitForFunction(()=>__g16d.events.length===2,null,{timeout:180000});
 await pg.evaluate(()=>__g16d.service.whenIdle());
 const failed=await pg.evaluate(async()=>{
  const qa=__g16d,r=await qa.service.api.albumList();return {photos:r.data.photos,events:qa.events.length,status:qa.service.status,metrics:{...qa.service.metrics}};
 });
 fs.writeFileSync(path.join(evidence,'failed_shutter.json'),JSON.stringify(failed,null,2)+'\n');
 check('failed mission retains its photo; supplied tem and generic instant frame',failed.events===2&&failed.photos.length===2&&failed.status==='fail'&&failed.photos.some(p=>p.frameId==='tem')&&failed.photos.some(p=>p.frameId==='polaroid'));

 // Exercise native IDB completion/abort and independent-connection cap/receipt races.
 S.g16d.phase='native IndexedDB';save();
 const idb=await pg.evaluate(async()=>{
  const {createSoloSo,createIndexedAlbum}=await import('/js/v2/solo/so.js');
  const {makeSoThumbnails}=await import('/js/v2/so_thumb.js'),qa=__g16d,cat=qa.service.content.catalog;
  const s=qa.events[0].shot;
  const bytes=await qa.service.api.albumImage(qa.events[0].photoId,'image'),thumb=await makeSoThumbnails(bytes.data,{rules:cat.pages.layout.rules});
  const makeStore=()=>{const map=new Map();const store={get:k=>structuredClone(map.get(k)),set:(k,v)=>map.set(k,structuredClone(v)),tx:fn=>{const before=structuredClone(map);try{const r=fn(store);if(r?.then)throw Error('async');return r;}catch(e){map.clear();for(const [k,v]of before)map.set(k,v);throw e;}}};return store;};
  const make=albumStore=>createSoloSo({catalog:cat,accountId:'qa-cap',store:makeStore(),now:()=>s.capturedAtMs,position:()=>s.position,hour:()=>10,weather:()=>({state:'clear',precipitation:0}),albumStore});
  const a=make(createIndexedAlbum()),b=make(createIndexedAlbum()),body=()=>({requestId:crypto.randomUUID(),photoId:crypto.randomUUID(),shot:s,...thumb.data});
  for(let i=0;i<99;i++){const r=await a.albumPost(body());if(!r.ok)throw Error('native fill '+i+' '+r.error);}
  const same=body(),pair=await Promise.all([a.albumPost(same),b.albumPost(same)]),full=await b.albumPost(body()),list=await a.albumList();
  const ac=new AbortController(),album=createIndexedAlbum(),abort=album.post({accountId:'qa-abort',requestId:crypto.randomUUID(),photoId:crypto.randomUUID(),fingerprint:'qa-abort',capacity:100,signal:ac.signal,makeRecord(){ac.abort();return {ok:true,data:{photo:{id:'qa'},shot:s,image:'',tile:''}};}});
  const aborted=await abort,afterAbort=await album.list('qa-abort');
  // Native backend errors also fail closed without a success publication.
  const denied=createIndexedAlbum({indexedDB:{open(){throw Error('denied');}}}),denial=await denied.list('qa-denied');
  const result={pair:pair.map(r=>r.ok),full,cap:list.data.photos.length,aborted,afterAbort:afterAbort.data.length,denial};
  for(const p of list.data.photos)await a.albumDelete(p.id,{requestId:crypto.randomUUID()});
  a.dispose();b.dispose();return result;
 });
 idb.schema=schema;
 fs.writeFileSync(path.join(evidence,'native_indexeddb.json'),JSON.stringify(idb,null,2)+'\n');
 check('native IndexedDB two-client cap/receipt race, abort and unavailable',idb.pair.every(Boolean)&&idb.full.error==='album_full'&&idb.cap===100&&idb.aborted.ok===false&&idb.afterAbort===0&&idb.denial.ok===false);
 await pg.evaluate(()=>{document.querySelector('.d4-photo .a4-photo-top button')?.click();});
 await captureScreens({pg,S,OUT,save});
}

export async function captureScreens({pg,S,OUT,save}){
 const evidence=path.dirname(OUT);
 const check=(name,value)=>{S.g16d.assertions.push({name,pass:!!value});save();assert.ok(value,name);};
 const scenes=['index','landmarks','building','food','album','overlay'];
 S.shots=[];S.g16d.phase='screens';save();
 for(const [sceneIndex,scene]of scenes.entries())for(let device=0;device<2;device++){
  const viewport=device?{width:1366,height:768}:{width:390,height:844},hour=(sceneIndex+device)%2===0?10:21;
  await pg.setViewportSize(viewport);
  await dismissGameBlockers(pg,S,save,scene+' '+(device?'pc':'phone'));
  await pg.evaluate(async({scene,hour,device})=>{
   const qa=__g16d;__hp.setTime(hour/24);__hp.setPR?.(.5);
   const {openPhone,closePhone}=await import('/js/phone/registry.js');
   if(scene==='overlay'){
    closePhone();qa.service.selectMission(qa.a.id);
    qa.game.fpv={selected:true,copyEyeCamera(camera){const p=qa.service.content.catalog.places[qa.a.id];camera.fov=60;camera.position.set(qa.game.pState.pos.x,p.y,qa.game.pState.pos.z);camera.lookAt(p.x,p.y,p.z);}};
    await qa.game.openPhoto?.();if(!qa.game.photoMode)openPhone('photo');
   }else{
    if(qa.game.photoMode)document.querySelector('.d4-photo .a4-photo-top button')?.click();
    const params=scene==='landmarks'?{page:'landmarks'}:scene==='building'?{page:'cong_trinh',entryId:device?'so.cong_trinh.ct05':'so.cong_trinh.ct01'}:scene==='food'?{page:'am_thuc'}:{};
    closePhone();openPhone(scene==='album'?'album':'so',params);
   }
  },{scene,hour,device});
  if(scene==='overlay'){
   await pg.waitForFunction(()=>!!__g16d.game.photoMode?.camera,null,{timeout:60000});
   await pg.evaluate(()=>{__g16d.game.fpv=__g16d.originalFpv;});
   await pg.waitForSelector('.so16-overlay',{timeout:60000});
  }else await pg.waitForSelector('.so16',{timeout:60000});
  await pg.waitForFunction(hour=>Math.abs(__hp.dayNight.hours-hour)<.1,hour,{timeout:60000});
  await pg.evaluate(()=>document.fonts.ready);
  // Readiness, not a software-render performance benchmark.
  await new Promise(r=>setTimeout(r,1500));
  if(scene==='landmarks'&&!device){
   // One phone shot explicitly shows all three waiting regions.
   await pg.evaluate(()=>{const select=document.querySelector('.so16-filters select');select.value='locked';select.dispatchEvent(new Event('change',{bubbles:true}));});
  }else if(scene==='landmarks'){
   await pg.evaluate(async()=>{
    const {tileRange}=await import('/js/v2/so_view.js'),scroll=document.querySelector('.so16-scroll');
    scroll.scrollTop=tileRange({count:100,width:scroll.clientWidth,height:scroll.clientHeight,scrollTop:0}).rowHeight;
   });
  }
  await dismissGameBlockers(pg,S,save,'capture '+scene+' '+device);
  if(scene==='overlay'){
   const timer=pg.locator('.so16-timer'),hide=pg.locator('.so16-hide-toggle');
   for(let i=0;i<3&&!/3/.test(await timer.innerText());i++)await timer.click({timeout:60000});
   check('timer cycles via own control '+device,/3/.test(await timer.innerText()));
   await hide.click({timeout:60000});
   await pg.waitForFunction(()=>document.querySelector('.d4-photo')?.classList.contains('so16-hide-ui'),null,{timeout:60000});
   check('Hide UI hides brief and timer but retains its return control '+device,await pg.evaluate(()=>document.querySelector('.so16-brief').hidden&&document.querySelector('.so16-timer').hidden&&!document.querySelector('.so16-hide-toggle').hidden));
   await hide.click({timeout:60000});
   await pg.waitForFunction(()=>!document.querySelector('.so16-brief')?.hidden,null,{timeout:60000});
  }
  const visibility=await pg.evaluate(scene=>{
   const target=document.querySelector(scene==='overlay'?'.so16-overlay':'.so16');
   const visible=n=>n&&!n.hidden&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
   const selectors=scene==='overlay'?['.so16-brief summary','.so16-brief select','.so16-timer','.so16-hide-toggle']:['.so16-storage-note',scene==='index'?'.so16-page-tile':scene==='building'?'.so16-detail h3':scene==='album'?'.so16-album-tabs':'.so16-filters'];
   const probes=selectors.map(selector=>{
    const el=target?.querySelector(selector),r=el?.getBoundingClientRect();
    if(!visible(el))return {selector,pass:false,reason:'missing or hidden'};
    const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
    return {selector,pass:x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&!!hit&&(el.contains(hit)||hit.contains(el)),rect:{x:r.x,y:r.y,w:r.width,h:r.height},hit:hit?{tag:hit.tagName,id:hit.id,class:hit.className,text:hit.textContent?.slice(0,160)}:null};
   });
   const blockers=['#v2-story-scene','#rotateHint','dialog[open]'].flatMap(s=>[...document.querySelectorAll(s)].filter(visible).map(n=>({selector:s,text:n.innerText?.slice(0,300)})));
   return {pass:visible(target)&&probes.every(p=>p.pass)&&!blockers.length,probes,blockers};
  },scene);
  S.g16d.lastVisibility={scene,device,...visibility};save();
  check('screen is visible and not occluded '+scene+' '+device,visibility.pass);
  if(scene==='overlay'){
   const geometry=await pg.evaluate(()=>{
    const selectors=['.so16-brief','.so16-timer','.so16-hide-toggle','.a4-photo-filters'];
    const rects=Object.fromEntries(selectors.map(s=>{const r=document.querySelector(s)?.getBoundingClientRect();return [s,r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom}:null];}));
    const pairs=[['.so16-brief','.so16-timer'],['.so16-brief','.so16-hide-toggle'],['.so16-timer','.so16-hide-toggle'],['.so16-timer','.a4-photo-filters']];
    const overlaps=pairs.filter(([a,b])=>{a=rects[a];b=rects[b];return a&&b&&Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);});
    return {rects,overlaps};
   });
   (S.g16d.overlayControls??=[]).push({viewport,hour,...geometry});save();
   check('brief, Hide UI, timer and filters do not overlap '+device,geometry.overlaps.length===0);
  }
  if(scene==='album')await pg.waitForFunction(()=>[...document.querySelectorAll('.so16-album-tile img')].filter(n=>n.complete&&n.naturalWidth>0).length>=2,null,{timeout:90000});
  const snapshot=await pg.evaluate(()=>({
   text:document.querySelector('.so16')?.innerText??document.querySelector('.so16-overlay')?.innerText??'',
   opened:document.querySelectorAll('.so16-open').length,pending:document.querySelectorAll('.so16-pending').length,locked:document.querySelectorAll('.so16-locked').length,unseen:document.querySelectorAll('.so16-unseen').length,
   duplicateHeadings:document.querySelectorAll('#phone .so16-heading').length,
   captionsFit:[...document.querySelectorAll('.so16-entry small')].every(n=>n.getBoundingClientRect().bottom<=n.closest('.so16-entry').getBoundingClientRect().bottom+1),
   visiblePending:[...document.querySelectorAll('.so16-entry.so16-pending')].some(n=>{const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!hit&&n.contains(hit);}),
   columns:document.querySelector('.so16-entry-grid')?getComputedStyle(document.querySelector('.so16-entry-grid')).gridTemplateColumns:null,
   tiles:__g16d.service.journalTiles,album:__g16d.service.albumTiles,urls:{...__g16d.url},hour:__hp.dayNight.hours,tier:__hp.tier,gpu:__hp.gpu,
   decoded:document.querySelectorAll('.so16 .so16-entry-grid img').length,
   frames:[...document.querySelectorAll('.so16 [data-frame-id]')].map(n=>n.dataset.frameId)
  }));
  if(scene!=='overlay')check('single phone app title '+scene+' '+device,snapshot.duplicateHeadings===0);
  check('entry captions fit the reserved tile height '+scene+' '+device,snapshot.captionsFit);
  if(scene==='landmarks'&&device)check('opened, pending and unseen entries visible',snapshot.opened>0&&snapshot.pending>0&&snapshot.unseen>0&&snapshot.visiblePending);
  if(scene==='index')check('index /281 '+device,snapshot.text.includes('281'));
  if(scene==='building')check('building scale/estimate '+device,snapshot.text.includes('Thước')&&(!device||snapshot.text.includes('ước tính')));
  if(scene==='album')check('album both supplied styles '+device,snapshot.frames.includes('tem')&&snapshot.frames.includes('polaroid'));
  check('retained decoded tile bound '+scene+' '+device,snapshot.decoded<=40&&(snapshot.tiles?.maxRetained??0)<=40&&(snapshot.album?.maxRetained??0)<=40);
  const name=String(S.shots.length+1).padStart(2,'0')+'-'+scene+'-'+(device?'pc':'phone')+'-'+hour+'.png',file=path.join(OUT,name);
  await pg.screenshot({path:file,timeout:300000});
  S.shots.push({file,scene,viewport,hour});S.g16d.scenarios.push({scene,viewport,hour,visibility,...snapshot});save();
  console.log('G16d screen '+S.shots.length+'/12 '+name);
 }
 await pg.evaluate(async()=>{
  const {closePhone}=await import('/js/phone/registry.js');closePhone();
  document.querySelector('.d4-photo .a4-photo-top button')?.click();
 });
 const cleanup=await pg.evaluate(()=>({urls:{...__g16d.url},journal:__g16d.service.journalTiles,album:__g16d.service.albumTiles,tiers:{tier:__hp.tier,gpu:__hp.gpu}}));
 fs.writeFileSync(path.join(evidence,'ui_bounds_cleanup.json'),JSON.stringify(cleanup,null,2)+'\n');
 check('all G16d object URL leases revoked after phone unmount',cleanup.urls.active===0&&cleanup.urls.created===cleanup.urls.revoked);
 check('pending/unseen/locked included',S.g16d.scenarios.some(s=>s.pending>0)&&S.g16d.scenarios.some(s=>s.unseen>0)&&S.g16d.scenarios.some(s=>s.locked>=3));
 check('12 screens cover all four viewport/hour combinations',S.shots.length===12&&new Set(S.shots.map(s=>s.viewport.width+':'+s.hour)).size===4);
 S.g16d.phase='review';S.g16d.pass=true;save();
 const session={cdpURL:'http://127.0.0.1:9227',stageURL:new URL('/tools/qa/g3c_stage.html',S.url).href};
 fs.writeFileSync(path.join(evidence,'g3c_session.json'),JSON.stringify(session,null,2)+'\n');
 fs.writeFileSync(path.join(evidence,'qa-ready'),new Date().toISOString());
 // Leave this one browser available for image inspection and the existing
 // G3c layout test's supported CDP attachment. Final checks never boot a second.
 const reviewDeadline=Date.now()+1200000;
 while(Date.now()<reviewDeadline&&!fs.existsSync(path.join(evidence,'qa-finish')))await new Promise(r=>setTimeout(r,1000));
 if(!fs.existsSync(path.join(evidence,'qa-finish')))throw Error('QA review deadline: no extra browser may be launched');
 S.g16d.phase='done';save();
}

async function main(){
 const args=process.argv.slice(2),arg=(key,d)=>{const i=args.indexOf('--'+key);return i<0?d:args[i+1];};
 const runner=arg('runner','/opt/box/game-shot.mjs'),out=path.resolve(arg('out','/work/evidence/g16d')),root=process.cwd();
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'dispatch_sha.txt'),execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}));
 let source=fs.readFileSync(runner,'utf8');
 const hook="S.phase = 'settle'; save();",loop='for (let i = 0; i < SHOTS; i++) {';
 if(source.split(hook).length!==2||source.split(loop).length!==2)throw Error('Installed helper interface changed; no browser launched.');
 const moduleURL=new URL('./g16d_shots.mjs',import.meta.url).href;
 const inject=[
  "S.phase='g16d'; save();",
  "try { const {runProbe}=await import("+JSON.stringify(moduleURL)+"); await runProbe({pg,S,OUT,ROOT,save}); }",
  "catch(error){ S.g16dFailure=String(error.stack||error); S.phase='g16d-failed'; save(); console.error(S.g16dFailure);",
  // Preserve the single browser for inspection on failure. No extra launch.
  "const deadline=Date.now()+600000; while(Date.now()<deadline&&!fs.existsSync(path.join(path.dirname(OUT),'qa-finish'))){await sleep(1000);} throw error; }",
  hook
 ].join('\n');
 source=source.replace(hook,inject).replace(loop,'for (let i = 0; i < 0; i++) {');
 source=source.replace('await browser.newContext({ viewport:', 'await browser.newContext({ hasTouch: true, viewport:');
 source=source.replace('S.pass = !S.fatal &&', 'S.pass = S.g16d?.pass === true && !S.fatal &&');
 const adapted=path.join(out,'runner_adapted.mjs');fs.writeFileSync(adapted,source);
 const child=spawn(process.execPath,[adapted,'--root',root,'--out',out,'--name','session','--path','/index.html?quality=lite&v2=1&aq=0&labels=0','--shots','12','--title-shot','off','--frames','0','--settle-s','0','--time','10','--w','640','--h','360','--timeout-s','3600','--chrome-arg','--remote-debugging-port=9227'],{stdio:'inherit'});
 process.exitCode=await new Promise(resolve=>child.on('exit',code=>resolve(code??1)));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
