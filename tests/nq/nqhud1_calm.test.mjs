await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {ACTIONS,firstVisit,markVisited,chooseContext,walkingSurfaces,createNoticeQueue}=await import('../../js/nq/ui/calm-state.js');
const {createCalmHud,campusText,campusRoomNames}=await import('../../js/nq/ui/calm.js');
const {makeDocument,makeStorage}=await import('../net/dom_stub.mjs');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const {readFileSync}=await import('node:fs');
const {compileRules,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {installNoticeBridge,renderCampusNotice}=await import('../../js/nq/ui/notices.js');
const {afterYardHubClose,openCampusChat}=await import('../../js/nq/ui/install-calm.js');

test('NQHUD1 chat opens its online owner and retains the solo emote fallback without clicking a hidden control',()=>{
  let calls=0,solo=0;const chat={open(){assert.equal(this,chat);calls++;return true;}};
  assert.equal(openCampusChat({net:{chat:()=>chat}},()=>++solo),true);assert.equal(calls,1);assert.equal(solo,0);
  assert.equal(openCampusChat({net:{chat:()=>null}},()=>++solo),1);assert.equal(calls,1);
});

test('NQHUD1 hub yard actions wait for modal eligibility to return and never trigger a changed phase',async()=>{
  let act=null,calls=0;const frames=[],win={requestAnimationFrame:fn=>frames.push(fn)},yard={state:()=>({act}),trigger:()=>++calls};
  const first=afterYardHubClose(win,yard,'salute');assert.equal(calls,0);frames.shift()();act='salute';frames.shift()();assert.equal(await first,1);
  const stale=afterYardHubClose(win,yard,'salute');frames.shift()();act='clap';frames.shift()();assert.equal(await stale,false);assert.equal(calls,1);
  const source=readFileSync(new URL('../../js/nq/ui/install-calm.js',import.meta.url),'utf8');for(const id of ['salute','clap'])assert.ok(source.includes("run:()=>afterYardHubClose(win,yardActs,'"+id+"')"));
});

test('NQHUD1 shipped labels pass the real release UiText gate',()=>{
  const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
  for(const p of ['js/nq/ui/calm.js','js/nq/ui/install-calm.js','js/nq/ui/calm-state.js','js/nq/ui/notices.js','content/nq/calm_hud.json']){const s=read(p);assert.deepEqual(checkContent(p,releaseText(p,s).check,rules,s).errors,[],p);}
});
test('NQHUD1 live extension bridge validates typed text and merges reward notices in both languages',()=>{
  let now=0,inside=true,flushes=0;const win=new EventTarget(),queue=createNoticeQueue({now:()=>now});
  const dispose=installNoticeBridge({win,queue,inside:()=>inside,flush:()=>flushes++});
  const emit=detail=>win.dispatchEvent(new CustomEvent('hp:nq-notice',{detail}));
  emit({text:'raw string'});assert.equal(queue.size(),0);
  emit({reward:{coins:-1}});assert.equal(queue.size(),0);
  emit({reward:{coins:50}});now=100;emit({reward:{xp:20}});now=500;
  const merged=queue.take();assert.equal(renderCampusNotice(merged,'vi'),'+50 xu · +20 XP');assert.equal(renderCampusNotice(merged,'en'),'+50 coins · +20 XP');
  emit({text:campusText('hub','en'),critical:true});assert.equal(renderCampusNotice(queue.take({blocked:true}),'en'),'School');
  inside=false;emit({reward:{coins:4}});assert.equal(queue.size(),0);dispose();inside=true;emit({reward:{coins:4}});assert.equal(queue.size(),0);assert.ok(flushes>=3);
});

test('NQHUD1 walking budgets cover six situations, both phone orientations and PC',()=>{
  for(const phone of [true,false])for(const orientation of ['portrait','landscape'])for(const situation of ['gate','yard','corridor','drum','teacher','room'])for(const first of [false,true]){
    const state=walkingSurfaces({phone,context:situation!=='yard',first,notice:true});
    assert.ok(state.targets.length<=(phone?6:5),JSON.stringify({phone,orientation,situation,state}));
    if(!phone)assert.ok(state.groups.length<=5);assert.ok(state.text.length<=2);
    assert.deepEqual(walkingSurfaces({phone,blocked:true}),{targets:[],groups:[],text:[]});
  }
});
test('NQHUD1 inventory includes every school and host action, with no orphan routes',()=>{
  const expected=['schedule','drum','flowers','teacher','board','wall','timeline','photo','salute','clap','uniform','identity','passport','rooms','help','info','phone','map','quests','wallet','chat','voice','emotes','vehicle','jump','leave'];
  assert.deepEqual(ACTIONS.map(r=>r.id),expected);assert.equal(new Set(expected).size,ACTIONS.length);
  for(const a of ACTIONS){assert.ok(['hub','both'].includes(a.place));for(const lang of ['vi','en'])assert.ok(uiPlain(campusText('actions.'+a.id,lang)).length>0);}
});
test('NQHUD1 room guide retains the full approved names with their doorway destinations',()=>{
  for(const lang of ['vi','en']){const rows=campusRoomNames(lang);assert.deepEqual(rows.map(r=>uiPlain(r.label)),['Hoàng Thế Thiện','Văn Cao','Nguyễn Văn Linh','Hoàng Ngọc Phách']);assert.deepEqual(rows.map(r=>r.door),['L1','L2','L2','L2']);}
});
test('NQHUD1 context respects explicit priority, proximity, unavailable actions and modal ownership',()=>{
  const run=()=>{},near={id:'teacher',d:.4,run},door={id:'door',d:1,priority:10,run},disabled={id:'unavailable',d:0,priority:100,run,available:false};
  assert.equal(chooseContext([near,door,disabled]),door);assert.equal(chooseContext([near,{...door,priority:0}]),near);
  assert.equal(chooseContext([near,door],{blocked:true}),null);
  assert.equal(chooseContext([{d:NaN,run},{d:0}]),null);
});
test('NQHUD1 notices merge rewards and wait through an activity, with bounded FIFO and critical bypass',()=>{
  let now=0;const q=createNoticeQueue({now:()=>now,limit:3});
  q.push({reward:{coins:50,xp:0}});now=100;q.push({reward:{coins:0,xp:20}});
  assert.equal(q.size(),1);assert.equal(q.take(),null);now=500;assert.equal(q.take({blocked:true}),null);
  assert.deepEqual(q.take().reward,{coins:50,xp:20});
  const render=()=> 'notice';q.push({id:'a',render});assert.equal(q.push({id:'a',render}),false);
  q.push({id:'critical',render,critical:true});assert.equal(q.take({blocked:true}).id,'critical');
  for(const id of ['b','c','d','e'])q.push({id,render});assert.equal(q.size(),3);
  now=5000;assert.equal(q.take().id,'c');q.clear();assert.equal(q.size(),0);
});
test('NQHUD1 first visit is per device; unavailable storage is nonfatal',()=>{
  const a=makeStorage(),b=makeStorage();assert.equal(firstVisit(a),true);markVisited(a);assert.equal(firstVisit(a),false);assert.equal(firstVisit(b),true);
  const blocked={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};assert.equal(firstVisit(blocked),true);assert.doesNotThrow(()=>markVisited(blocked));
});
function fixture(){
  const doc=makeDocument(),win=new EventTarget();win.CustomEvent=CustomEvent;win.KeyboardEvent=class extends Event{constructor(type,o){super(type);Object.assign(this,{key:o.key,code:o.code});}};
  const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);el.focus=()=>doc.activeElement=el;el.style.setProperty=(k,v)=>el.style[k]=v;Object.defineProperty(el,'isConnected',{get:()=>doc.body.contains(el)});return el;};
  doc.body.dataset.hudLayout='phone';let inside=true,indoor=false,locale='vi',closed=0,ran=[];
  const all=()=>doc.body.descendants(),one=key=>all().find(n=>Object.hasOwn(n.dataset,key));
  const rows=()=>Object.fromEntries(ACTIONS.map(({id})=>[id,{run:()=>ran.push(id)}]));
  const game={pState:{},releaseKeys(){},ui:{registerModal:()=>()=>{}}},storage=makeStorage();
  const hud=createCalmHud({doc,win,storage,lang:()=>locale,game,inside:()=>inside,indoor:()=>indoor,rows,
    context:()=>[{id:'drum',d:1,label:campusText('actions.drum',locale),run:()=>ran.push('context')}],closePeers:()=>closed++,details:()=>[campusText('actions.schedule',locale)],roomRows:()=>[]});
  return {doc,win,hud,storage,all,one,ran,get closed(){return closed;},set inside(v){inside=v;},set indoor(v){indoor=v;},set locale(v){locale=v;}};
}
test('NQHUD1 live DOM renders hub rows, runs owners, dismisses coach once and restores city scope',()=>{
  const f=fixture();f.hud.tick();assert.equal(f.doc.body.classList.contains('nq-calm'),true);assert.ok(f.one('nqHubCoach'));
  f.one('nqHubButton').onclick();assert.equal(f.hud.isOpen(),true);assert.equal(f.one('nqHubCoach'),undefined);
  assert.deepEqual(f.all().filter(n=>n.dataset.nqHubAction).map(n=>n.dataset.nqHubAction),ACTIONS.map(a=>a.id));
  for(const id of ACTIONS.map(a=>a.id).filter(id=>!['schedule','rooms','info'].includes(id))){
    f.hud.open();f.all().find(n=>n.dataset.nqHubAction===id).onclick();assert.equal(f.hud.isOpen(),false);assert.equal(f.ran.at(-1),id);
  }
  f.hud.tick();f.one('nqContext').onclick();assert.equal(f.ran.at(-1),'context');
  f.locale='en';f.hud.tick();assert.equal(f.one('nqHubButton').textContent,'School');assert.equal(f.one('nqContext').textContent,'Play the drum');
  f.indoor=true;f.hud.tick();assert.equal(f.one('nqJoystick').hidden,false);
  f.inside=false;f.hud.tick();assert.equal(f.doc.body.classList.contains('nq-calm'),false);assert.equal(f.one('nqHubButton').hidden,true);assert.equal(f.one('nqJoystick').hidden,true);
  f.inside=true;f.hud.tick();assert.equal(f.one('nqHubCoach'),undefined);f.hud.dispose();assert.equal(f.one('nqHubButton'),undefined);
});
test('NQHUD1 PC hub key and Escape keep the room owner intact; PC context has its key hint',()=>{
  const f=fixture();f.doc.body.dataset.hudLayout='pc';f.hud.tick();
  assert.equal(f.one('nqHubButton').textContent,'U · Trường');assert.equal(f.one('nqContext').textContent,'E · Đánh trống');
  f.win.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'u',code:'KeyU'}));assert.equal(f.hud.isOpen(),true);
  f.hud.tick();assert.equal(f.one('nqContext').hidden,true);assert.equal(f.one('nqHubButton').hidden,true);
  f.win.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));assert.equal(f.hud.isOpen(),false);assert.equal(f.one('nqHubButton').hidden,false);assert.deepEqual(f.ran,[]);
  f.hud.tick();f.win.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'e',code:'KeyE'}));assert.deepEqual(f.ran,['context'],'outdoor E runs the displayed owner, including yard and extension actions');f.hud.dispose();
});
test('NQHUD1 a generic activity dialog hides walking controls and keeps its own keyboard handler',()=>{
  const f=fixture(),modal=f.doc.createElement('section');f.doc.body.append(modal);
  f.doc.querySelectorAll=selector=>selector.includes('[role="dialog"][aria-modal="true"]')?[modal]:[];
  f.hud.tick();assert.equal(f.one('nqHubButton').hidden,true);assert.equal(f.one('nqContext').hidden,true);
  assert.equal(f.doc.body.classList.contains('nq-activity-open'),true);
  modal.hidden=true;f.hud.tick();assert.equal(f.one('nqHubButton').hidden,false);assert.equal(f.one('nqContext').hidden,false);
  f.hud.dispose();
});
test('NQHUD1 information exposes the original live weather/location and restores their owner visibility',()=>{
  const f=fixture(),create=f.doc.createElement;
  f.doc.createElement=tag=>{const n=create(tag),query=n.querySelectorAll.bind(n);n.querySelectorAll=s=>s.includes('data-hud-removed')?n.descendants().filter(v=>['weather-chip','place-pill'].includes(v.dataset.hudRemoved)):query(s);return n;};
  const owner=f.doc.createElement('div'),top=f.doc.createElement('section'),weather=f.doc.createElement('span'),location=f.doc.createElement('div');
  top.id='hud-top';weather.dataset.hudRemoved='weather-chip';location.dataset.hudRemoved='place-pill';weather.hidden=location.hidden=true;
  f.doc.body.append(owner);owner.append(top,location);top.append(weather);f.doc.getElementById=id=>f.all().find(n=>n.id===id);f.doc.querySelector=s=>s.includes('place-pill')?location:null;
  f.hud.tick();f.hud.open('info');assert.equal(top.parentNode,f.one('nqHub'));assert.equal(location.parentNode,f.one('nqHub'));assert.equal(weather.hidden,false);assert.equal(location.hidden,false);
  f.hud.close();assert.equal(top.parentNode,owner);assert.equal(location.parentNode,owner);assert.equal(weather.hidden,true);assert.equal(location.hidden,true);f.hud.dispose();
});
