await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('../lib/three.module.js');
const actions=await import('../js/discover_actions.js');
const uiText=await import('../js/shared/ui_text.js');
const {setProp,setAttr,setStyle}=await import('../js/ui/hud-dom.js');
const {LIFE_POINTS}=await import('../js/shared/life.js');
const {FISHING_SPOTS,CHECKINS}=await import('../js/shared/life2.js');
const {KITE_SPOTS}=await import('../js/shared/kite_spots.js');
const {interiorPlaces}=await import('../js/shared/interior.js');

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const spots=JSON.parse(read('content/discover/spots.json'));
const source=read('js/discover.js').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
const byId=id=>spots.find(s=>s.id===id);
const providerAnchors=[...LIFE_POINTS,...FISHING_SPOTS,...CHECKINS,...KITE_SPOTS,...interiorPlaces()];
const anchor=s=>providerAnchors.find(p=>p.id===s.source)||s;

async function harness({online=false,canPhoto=true,lang='vi'}={}) {
 const nodes=new Map(),events=new Map(),providers=[],log=[];
 const calls={phone:0,layer:0,destination:0,run:0,photo:0,job:[],toast:[],quest:0,notify:[]};
 const dataKey=k=>k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
 const element=tag=>({tagName:tag.toUpperCase(),hidden:false,dataset:{},style:{getPropertyValue(k){return this[k]||'';},setProperty(k,v){this[k]=v;}},children:[],textContent:'',classList:{toggle(){},add(){},remove(){},contains(){return false;}},
  getAttribute(k){return this.dataset[dataKey(k)]??null;},setAttribute(k,v){this.dataset[dataKey(k)]=v;},hasAttribute(k){return this.getAttribute(k)!==null;},removeAttribute(k){delete this.dataset[dataKey(k)];},
  append(...items){this.children.push(...items);for(const item of items)if(item.id)nodes.set(item.id,item);},replaceChildren(...items){this.children=[];this.append(...items);},getContext:()=>new Proxy({}, {get:()=>()=>{}})});
 const body=element('body');
 const document={body,documentElement:{lang},createElement:element,addEventListener(name,fn){const list=events.get(name)||[];list.push(fn);events.set(name,list);},dispatchEvent(e){for(const fn of events.get(e.type)||[])fn(e);},getElementById:id=>id==='phone'?{hidden:true}:id==='btnQuest3'?{click(){calls.quest++;}}:nodes.get(id)};
 let frame,now=300,destination=null,entries=[];
 const game={scene:new THREE.Scene(),pState:{pos:{x:-9,z:101}},surfaceY:()=>0,net:{online},camera:new THREE.PerspectiveCamera(60,1,.1,1000),ui:{toast(msg){calls.toast.push(msg);log.push(['toast',msg]);}},openJobOffer(id){calls.job.push(id);log.push(['job',id]);}};
 if(canPhoto)game.openPhoto=()=>{calls.photo++;log.push(['photo']);};
 game.camera.position.set(-9,8,120);game.camera.lookAt(-9,4,102);game.camera.updateMatrixWorld();
 const deps={...actions,...uiText,setProp,setAttr,setStyle,innerWidth:1000,innerHeight:1000,document,window:{addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},THREE,performance:{now:()=>now},Date:{now:()=>1000000},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},queueMicrotask:fn=>fn(),setTimeout:()=>1,clearTimeout(){},
  fetch:async()=>({ok:true,json:async()=>JSON.parse(JSON.stringify(spots))}),on:(_name,fn)=>{frame=fn;},addInteraction:fn=>providers.push(fn),interactions:(pos,ctx)=>[...entries,...providers.flatMap(fn=>fn(pos,ctx))],setExperienceSpots(){},openExperienceLayer(){calls.layer++;log.push(['layer']);},getMapInfo:()=>({destination}),openPhone(app){calls.phone++;log.push(['phone',app]);},notify:options=>calls.notify.push(options),setDestination(){calls.destination++;}};
 // Content loading stays local and repeatable in this renderer harness.
 deps.loadContentTable=async()=>uiText.contentTable(spots,'content/discover/spots.json');
 const init=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;\n${source}\nreturn initDiscover;`)(deps);
 await init(game);
 const signs=nodes.get('experienceSigns').children.filter(n=>!n.className.includes('trackedWaypoint'));
 const text=n=>typeof n==='string'?n:n?(n.textContent||'')+(n.children||[]).map(text).join(''):'';
 return {calls,log,game,document,providers,sign:s=>signs[spots.indexOf(s)],toast:()=>text(nodes.get('experienceApproach')),
  entries(value){entries=value;},frame(){now+=300;frame();},destination(value){destination=value;},waypoint:nodes.get('experienceSigns').children[0],
  entry(s,d=1,extra={}){return {kind:'fake-'+s.kind,experienceSource:s.source,experienceKind:s.kind,d,label:s.name[lang],run(ctx){assert.equal(ctx,game);calls.run++;log.push(['run',s.id]);},...extra};}};
}

test('PHONEACT sign near Đá cầu starts the activity',async()=>{
 const h=await harness(),s=byId('shuttle-opera');h.entries([h.entry(s)]);h.sign(s).onclick();
 assert.equal(h.calls.phone+h.calls.layer,0,'PHONEACT sign opened phone: '+JSON.stringify(h.log));
 assert.equal(h.calls.run,1);
});

test('PHONEACT a projected sign retains the pointer release while its screen position moves',async()=>{
 const h=await harness(),s=byId('shuttle-opera'),sign=h.sign(s);h.entries([h.entry(s)]);
 assert.equal(typeof sign.onpointerdown,'function');let captured;
 sign.setPointerCapture=id=>captured=id;sign.onpointerdown({button:0,pointerId:23});
 assert.equal(captured,23);assert.equal(h.calls.run,0,'pressing down waits for activation');
 sign.onclick();assert.equal(h.calls.run,1);assert.equal(h.calls.phone+h.calls.layer,0);
});

for(const s of spots)test('PHONEACT near sign owns '+s.id,async()=>{
 const h=await harness({online:true});h.game.pState.pos={...anchor(s)};h.entries(s.kind==='quan'?[]:[h.entry(s)]);h.sign(s).onclick();
 assert.equal(h.calls.layer,0,s.id);assert.equal(h.calls.destination,0);
 if(s.kind==='quan'){
  // The actual discovery E entry owns the quan app, so use it rather than a fake.
  assert.deepEqual(h.log.filter(x=>x[0]==='phone'),[['phone','quan']]);
 }else if(s.kind==='photographer'){assert.equal(h.calls.photo,1);assert.equal(h.calls.phone,0);}
 else if(s.online){assert.deepEqual(h.calls.job,[s.kind]);assert.equal(h.calls.phone,0);}
 else{assert.equal(h.calls.run,1);assert.equal(h.calls.phone,0);}
});

for(const s of spots)test('PHONEACT far sign explains approach without routing '+s.id,async()=>{
 const h=await harness({online:true});h.game.pState.pos={x:s.x+26,z:s.z};await h.sign(s).onclick();
 assert.equal(h.calls.phone+h.calls.layer+h.calls.destination,0);
 assert.equal(h.toast(),'Lại gần '+s.name.vi+' để bắt đầu');
 assert.equal(h.calls.run+h.calls.photo+h.calls.job.length,0);
});

test('PHONEACT pure selector uses source before kind, then minimum distance, without mutation',()=>{
 assert.equal(typeof actions.experienceAction,'function');
 const s=byId('shuttle-opera'),wrong={experienceKind:'shuttle',d:-1},far={experienceSource:s.source,d:2},near={experienceSource:s.source,d:1},entries=Object.freeze([far,wrong,near]);
 assert.deepEqual(actions.experienceAction(s,{entries,online:false}),{type:'run',entry:near});
 assert.deepEqual(actions.experienceAction(s,{entries:[wrong],online:false}),{type:'run',entry:wrong});
 assert.deepEqual(actions.experienceAction(s,{entries:[],online:false}),{type:'approach'});
 for(const job of spots.filter(s=>s.online)){
  assert.deepEqual(actions.experienceAction(job,{entries:[],online:false,canPhoto:false}),{type:'hidden'});
  assert.deepEqual(actions.experienceAction(job,{entries:[{experienceSource:job.source,d:0}],online:true,canPhoto:false}),{type:'job',jobId:job.kind});
 }
 const photo=byId('photo-job-opera');assert.deepEqual(actions.experienceAction(photo,{entries:[{experienceSource:photo.source,d:1}],online:false,canPhoto:true}),{type:'photo'});
 assert.deepEqual(actions.experienceAction(photo,{entries:[],online:false,canPhoto:true}),{type:'approach'});
 assert.equal(actions.shouldShowExperienceSign({distance:1,hidden:true}),false);
});

test('PHONEACT offline hides four job signs but leaves camera available',async()=>{
 for(const s of spots.filter(s=>s.online&&s.kind!=='photographer')){
  const h=await harness();h.game.pState.pos={x:s.x,z:s.z};h.frame();assert.equal(h.sign(s).hidden,true,s.id);
 }
 const h=await harness(),s=byId('photo-job-opera');h.game.pState.pos={x:s.x,z:s.z};
 const es=h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game));assert.equal(es.length,1);es[0].run(h.game);
 assert.equal(h.calls.photo,1);assert.equal(h.calls.quest,0);assert.equal(h.calls.phone+h.calls.layer,0);
});

test('PHONEACT offline camera E wins a stale legacy desk distance after a collision nudge',async()=>{
 const h=await harness(),s=byId('photo-job-opera');h.game.pState.pos={x:s.x-.81,z:s.z+.81};
 const desk={kind:'questDesk',d:-.01,run(){h.calls.quest++;}};
 const entries=[desk,...h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game))];
 entries.reduce((best,e)=>!best||e.d<best.d?e:best,null).run(h.game);
 assert.equal(h.calls.photo,1);assert.equal(h.calls.quest,0);assert.equal(h.calls.phone+h.calls.layer,0);
});

test('PHONEACT online E opens the named offer and avoids duplicate Try labels and mojibake',async()=>{
 for(const lang of ['vi','en'])for(const s of spots.filter(s=>s.online)){
  const h=await harness({online:true,canPhoto:false,lang});h.game.pState.pos={x:s.x,z:s.z};
  const entry=h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game)).find(e=>e.experienceSource===s.source);
  assert.ok(entry,s.id+' missing tagged E');assert.equal(entry.label,'<b>E</b> — '+s.name[lang]);entry.run(h.game);
  assert.deepEqual(h.calls.job,[s.kind]);assert.equal(h.calls.quest,0);
 }
 assert.doesNotMatch(read('js/discover.js'),/Ngh\?|\?ang t\?m/);
});

test('PHONEACT missing job service gives clean Vietnamese or English notice',async()=>{
 for(const lang of ['vi','en']){
  const h=await harness({online:true,canPhoto:false,lang}),s=byId('shipper-station');h.game.openJobOffer=undefined;h.game.pState.pos={x:s.x,z:s.z};
  h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game))[0].run(h.game);
  assert.deepEqual(h.calls.toast,[lang==='en'?'Jobs are taking a break. Please try again.':'Nghề đang tạm nghỉ, bạn thử lại nhé.']);assert.equal(h.calls.quest,0);
 }
});

test('PHONEACT greet evaluates proximity at tap; far greet and waypoint keep routing',async()=>{
 const s=byId('shuttle-opera'),h=await harness();h.game.pState.pos={x:-9,z:101};h.entries([h.entry(s)]);h.frame();
 const greeting=h.calls.notify.find(n=>n.title.includes(s.name.vi));assert.ok(greeting);greeting.action();
 assert.equal(h.calls.run,1);assert.equal(h.calls.layer+h.calls.phone,0);
 h.entries([]);h.game.pState.pos={x:-9,z:140};greeting.action();assert.equal(h.calls.layer,1);
 h.destination({x:10,z:10,label:'Đích đến'});h.frame();h.waypoint.onclick();assert.deepEqual(h.log.at(-1),['phone','maps']);
});

test('PHONEACT quan E keeps quan, and provider tags cover all fifteen sources',async()=>{
 const h=await harness(),s=byId('quan-chosat');h.game.pState.pos={x:s.x,z:s.z};h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game))[0].run(h.game);assert.deepEqual(h.log.at(-1),['phone','quan']);
 for(const [path,sourceTag,kindTag] of [
  ['js/life.js','p.id','p.kind'],['js/life2.js','spot.id',"'fish'"],['js/life2.js','spot.id',"'checkin'"],
  ['js/act3d/board-boot.js','t.id',"'chess'"],['js/interior/index.js','p.id','p.kind'],['js/discover.js','s.source','s.kind'],
 ]){
  const text=read(path);assert.match(text,new RegExp('experienceSource\\s*:\\s*'+sourceTag.replace(/[.]/g,'\\.')),path);assert.ok(text.includes('experienceKind'),path);assert.ok(text.includes(kindTag),path);
 }
 assert.match(read('js/hobby/kite_install.js'),/way\.experienceSource=LEGACY\[i\]\.f\.id/);
 assert.match(read('js/hobby/kite_install.js'),/entry\.experienceSource=s\.id/);
 assert.match(read('js/discover.js'),/photographer\s*:\s*'quest\.photo'/);
});

test('PHONEACT coach job touch fallback never points at the phone',()=>{
 const text=read('js/coach/index.js'),targets=new Map([['hud.phone',{id:'phone'}]]);
 const resolve=new Function('lookup','doc','visible',text.slice(text.indexOf('  function resolve('),text.indexOf('  function unmark('))+';return resolve;')(key=>targets.get(key),{getElementById:()=>null,querySelectorAll:()=>[],body:{classList:{contains:()=>true}}},()=>false);
 assert.equal(resolve('quest.job.shipper'),null);
 targets.set('hud.right',{id:'menu'});assert.equal(resolve('quest.job.shipper'),null,'touch has no desktop menu fallback');
});

test('PHONEACT HUD leaves B/P/M untouched for modal, overlay, camera, cinema and jobs4',()=>{
 const text=read('js/ui/hud-pc.js'),start=text.indexOf("  document.addEventListener('keydown',e=>{\n    if(e.repeat");assert.ok(start>=0);
 const body=text.slice(start+"  document.addEventListener('keydown',e=>{".length,text.indexOf('  },true);',start));
 for(const mode of ['modal','overlay','photo','cine','job','service','port','transport'])for(const code of ['KeyB','KeyP','KeyM']){
  let phones=0,prevented=0,stopped=0;
  const marker={job:'[data-job]',service:'[data-service-job]',port:'.pc-port',transport:'.g5t-frame'}[mode];
  const doc={body:{dataset:{hudLayout:'pc'},classList:{contains:c=>mode==='photo'&&c==='d4-photograph'}},querySelector:q=>mode==='overlay'&&q.includes('act-overlay')||marker&&q.includes(marker)?{}:null};
  const run=new Function('document','window','hud','isModalOpen','openPhone','ridingNow','pressJump','e',body);
  run(doc,{__cine:{active:mode==='cine'}},{classList:{contains:()=>false}},()=>mode==='modal',()=>phones++,false,()=>{}, {code,target:{},preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});
  assert.deepEqual([phones,prevented,stopped],[0,0,0],mode+' '+code);
 }
});

test('PHONEACT waypoint and out-of-range greet keep Map navigation',async()=>{
 const h=await harness(),s=byId('shuttle-opera');h.game.pState.pos={x:s.x+30,z:s.z};h.frame();
 h.calls.notify.find(n=>n.title.includes(s.name.vi)).action();assert.equal(h.calls.layer,1);
 h.waypoint.onclick();assert.deepEqual(h.log.at(-1),['phone','maps']);
});

test('PHONEACT quan native E still opens only quan',async()=>{
 const h=await harness(),s=byId('quan-chosat');h.game.pState.pos={x:s.x,z:s.z};h.providers.flatMap(fn=>fn(h.game.pState.pos,h.game))[0].run(h.game);
 assert.deepEqual(h.log,[['phone','quan']]);
});

for(const s of spots)test('PHONEACT greeting starts '+s.id+' nearby and routes after walking away',async()=>{
 const h=await harness({online:true});h.game.pState.pos={x:s.x,z:s.z};h.entries([h.entry(s)]);h.frame();
 const greet=h.calls.notify.find(n=>n.title.includes(s.name.vi));assert.ok(greet,s.id);await greet.action();
 assert.equal(h.calls.layer,0);assert.ok(h.log.every(row=>row[0]!=='phone'||row[1]==='quan'));
 h.entries([]);h.game.pState.pos={x:s.x+40,z:s.z};await greet.action();assert.equal(h.calls.layer,1);
});

test('PHONEACT approach toast preserves the English content name',async()=>{
 const h=await harness({lang:'en'}),s=byId('shuttle-opera');h.game.pState.pos={x:s.x+30,z:s.z};await h.sign(s).onclick();
 assert.equal(h.toast(),'Walk up to '+s.name.en+' to start');assert.equal(h.calls.phone+h.calls.layer+h.calls.destination,0);
});

test('PHONEACT real dot3q legacy offer focuses the named job, unknown IDs explain failure',async()=>{
 const {fixture}=await import('./v2/fixtures/nx33/host.mjs');
 await fixture(async f=>{
  assert.equal(typeof f.game.openJobOffer,'function');
  assert.equal(await f.game.openJobOffer('musician'),true);
  const row=f.doc.querySelector('[data-job-offer="musician"]');assert.ok(row);assert.match(row.textContent,/Nhạc công/);assert.equal(row.getAttribute('aria-current'),'true');
  assert.equal(f.game.openJobOffer('unknown'),false);assert.equal(f.messages.length,1);assert.match(f.messages[0],/tạm nghỉ/);
 });
});

test('PHONEACT real dot3q v2 job view selects jobs and shows only that job',async()=>{
 const {fixture}=await import('./v2/fixtures/nx33/host.mjs');
 await fixture(async f=>{
  assert.equal(typeof f.game.openJobOffer,'function');
  const jobs=JSON.parse(read('content/dot3q/jobs.json')).quests.map(q=>({...q,status:'live'}));
  f.game.quest3Content.jobs={quests:jobs};
  assert.equal(await f.game.openJobOffer('shipper'),true);
  const view=f.doc.querySelector('.dot3q-book');assert.ok(view);assert.equal(view.dataset.jobOffer,'shipper');
  const cards=view.querySelectorAll('.dot3q-quest-card');assert.equal(cards.length,3);assert.ok(cards.every(card=>/Giao kiện/.test(card.textContent)));
  assert.ok(view.querySelector('.dot3q-tab.is-active').textContent.includes('Nghề'));
  view.querySelector('.dot3q-icon-button').click();assert.equal(view.isConnected,false);
 },{v2:true});
});

test('PHONEACT concurrent job taps leave one book focused on the last job',async()=>{
 const {fixture}=await import('./v2/fixtures/nx33/host.mjs');
 await fixture(async f=>{
  assert.equal(typeof f.game.openJobOffer,'function');
  f.game.quest3Content.jobs={quests:JSON.parse(read('content/dot3q/jobs.json')).quests.map(q=>({...q,status:'live'}))};
  await Promise.all([f.game.openJobOffer('shipper'),f.game.openJobOffer('musician')]);
  const books=f.doc.querySelectorAll('.dot3q-book');assert.equal(books.length,1);assert.equal(books[0].dataset.jobOffer,'musician');
 },{v2:true});
});

// PHONEACTF additions: the capture listener must yield before consuming a key.
// The original PHONEACT HUD case evaluates a callback with Function(), so expose
// its new imported dependency without changing any existing case or assertion.
const phoneactfGuard=await import('../js/ui/phone_key_guard.js').catch(error=>{
 if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;
 return {isPhoneKeyBlocked:()=>false};
});
const previousPhoneGuard=Object.getOwnPropertyDescriptor(globalThis,'isPhoneKeyBlocked');
globalThis.isPhoneKeyBlocked=phoneactfGuard.isPhoneKeyBlocked;
test.after(()=>{if(previousPhoneGuard)Object.defineProperty(globalThis,'isPhoneKeyBlocked',previousPhoneGuard);else delete globalThis.isPhoneKeyBlocked;});

function phoneactfKeys(mode='street'){
 const marker={job:'[data-job]',service:'[data-service-job]',port:'.pc-port',transport:'.g5t-frame'}[mode];
 const root={hidden:false,isConnected:true,getClientRects(){return this.hidden?[]:[{}];}};
 const doc={body:{dataset:{hudLayout:'pc'},classList:{contains:c=>mode==='photo'&&c==='d4-photograph'}},
  querySelector:q=>q.includes('act-overlay')&&mode==='overlay'?{}:marker&&q.includes(marker)&&root.isConnected?root:null,
  querySelectorAll:q=>marker&&q.includes(marker)&&root.isConnected?[root]:[]};
 const win={__cine:{active:mode==='cine'}},isModalOpen=()=>mode==='modal';
 const registry=read('js/phone/registry.js'),hud=read('js/ui/hud-pc.js');
 const extract=(text,start)=>{const i=text.indexOf(start);assert.ok(i>=0);return text.slice(i+start.length,text.indexOf('  },true);',i));};
 const registryBody=extract(registry,"  document.addEventListener('keydown',e=>{");
 // Match the same callback as the original test, skipping key-teaching listeners.
 const hudStart=hud.indexOf("  document.addEventListener('keydown',e=>{\n    if(e.repeat");
 const hudHandler=hud.slice(hudStart+"  document.addEventListener('keydown',e=>{".length,hud.indexOf('  },true);',hudStart));
 const keyAction=new Function('e','visible',registry.slice(registry.indexOf('export function phoneKeyAction(e,visible){')+'export function phoneKeyAction(e,visible){'.length,registry.indexOf('\nexport const onPhone=')-2));
 return {root,press(key,owner='registry'){
  const opened=[];let prevented=0,stopped=0;
  const event={key,code:'Key'+key.toUpperCase(),target:{tagName:'BODY'},preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}};
  const deps={document:doc,window:win,game:{ui:{isAnyModalOpen:isModalOpen}},host:{hidden:true},phoneKeyAction:keyAction,isPhoneKeyBlocked:phoneactfGuard.isPhoneKeyBlocked,
   hud:{classList:{contains:()=>false}},isModalOpen,openPhone:id=>opened.push(id??'home'),backPhone(){},ridingNow:false,pressJump(){},e:event};
  new Function(...Object.keys(deps),owner==='registry'?registryBody:hudHandler)(...Object.values(deps));
  return {opened,prevented,stopped};
 }};
}
for(const mode of ['modal','overlay','photo','cine','job','service','port','transport'])for(const key of ['m','b','p'])test('PHONEACTF '+key+' yields untouched to '+mode+' in both listeners',()=>{
 const h=phoneactfKeys(mode);
 for(const owner of ['registry','hud'])assert.deepEqual(h.press(key,owner),{opened:[],prevented:0,stopped:0},owner);
});
for(const mode of ['street','service','transport'])test('PHONEACTF shortcuts resume after '+mode+' roots unmount or hide',()=>{
 const h=phoneactfKeys(mode);
 const expected={m:'maps',b:'wardrobe',p:'home'};
 for(const state of mode==='street'?['removed']:['hidden','removed']){
  h.root.hidden=state==='hidden';h.root.isConnected=state!=='removed';
  for(const [key,app] of Object.entries(expected))for(const owner of ['registry','hud'])assert.deepEqual(h.press(key,owner),{opened:[app],prevented:1,stopped:1},state+' '+owner+' '+key);
 }
});

test('PHONEACTF legacy quest desk E yields to a current tagged activity',async()=>{
 const {fixture}=await import('./v2/fixtures/nx33/host.mjs');
 const hooks=await import('../js/gamehooks.js');
 await fixture(async f=>{
  f.game.questEntries=[{id:'desk',x:0,z:0,name:{vi:'Bàn tin',en:'Desk'}}];
  const desk=hooks.interactions(f.game.pState.pos,f.game).find(e=>e.kind==='questDesk');assert.ok(desk);
  let played=0;
  const off=hooks.addInteraction(()=>[{kind:'life',experienceSource:'shuttle-opera',experienceKind:'shuttle',d:1,run(){played++;}}]);
  try{desk.run(f.game);assert.equal(played,1);assert.equal(f.doc.querySelector('.dot3q-menu')?.hidden,true);assert.deepEqual(f.messages,[]);}
  finally{off();}
 });
});

test('PHONEACTF Photo4 hides nameplate material and restores visibility without changing LOD',async()=>{
 const {photoNameplate=plate=>plate}=await import('../js/npcs.js');
 const classes=new Set(),doc={body:{classList:{contains:c=>classes.has(c)}}};
 const plate={visible:true,material:{visible:true}},hidden={visible:false,material:{visible:false}};
 assert.equal(photoNameplate(plate,doc),plate);photoNameplate(hidden,doc);
 assert.equal(plate.material.visible,true);classes.add('d4-photograph');
 assert.equal(plate.material.visible,false);assert.equal(plate.visible,true);
 plate.visible=false;plate.material.visible=false;classes.delete('d4-photograph');
 assert.equal(plate.material.visible,false);assert.equal(hidden.material.visible,false);
 plate.material.visible=true;assert.equal(plate.material.visible,true);assert.equal(plate.visible,false);
});
