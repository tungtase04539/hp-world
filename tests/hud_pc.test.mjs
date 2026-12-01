import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {cleanStamps,SOLO_KEY} from '../js/tour/progress.js';
import {setText,setAttr,setProp,setClass,setStyle} from '../js/ui/hud-dom.js';
import {createNoticeCenter} from '../js/ui/notice-center.js'; // NQHUD2: real shared scheduler in the VM boundary.

// Run the actual dialogue controller with deterministic audio/DOM adapters.
function controller() {
  const nodes=new Map(),handlers=new Map(),audioCalls=[],bodyClasses=new Set();
  const element=id=>{if(!nodes.has(id)){const classes=new Set(id==='dialogue'?['hidden']:[]);nodes.set(id,{textContent:'',classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},addEventListener:(name,fn)=>handlers.set(id+':'+name,fn),focus(){},setAttribute(){},prepend(){},replaceChildren(){},append(){}});}return nodes.get(id);};
  const document={createElement:()=>({setAttribute(){},append(){}}),getElementById:element,querySelector:selector=>selector.includes('langPick')?element('langPick'):null,querySelectorAll:()=>[],activeElement:{focus(){}},body:{classList:{add:x=>bodyClasses.add(x),remove:x=>bodyClasses.delete(x)}},addEventListener:(name,fn)=>handlers.set(name,fn)};
  element('dialogue');
  const source=fs.readFileSync('js/ui.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,'');
  const context={document,window:{addEventListener(){},dispatchEvent(){}},navigator:{maxTouchPoints:0},lang:'vi',t:()=>'',tx:x=>typeof x==='string'?x:x.vi,setLang(){},emit(){},cdeImage:()=>null,everydayTalk:()=>({vi:'Lời chào',en:'Hello'}),icon:()=>({}),CustomEvent:class{},audio:{setDucking:(...args)=>audioCalls.push(args),stopSpeech:()=>audioCalls.push(['stop']),sfx(){},isMuted:()=>false},performance,console};
  context.noticeCenter=()=>{}; // NQHUD2: dialogue-only host has no notice surfaces.
  vm.createContext(context);vm.runInContext(source+'; globalThis.api={startDialogue,advanceDialogue,closeDialogue,isDialogueOpen,initUI,hudText};',context);
  context.api.initUI();
  return {...context.api,nodes,handlers,audioCalls,bodyClasses};
}
const npc={data:{id:'test',name:{vi:'Người hàng xóm'},lines:[{vi:'Lời tiếp'}]}};
test('dialogue continuation preserves authored order and completes exactly once',()=>{
  const c=controller();let ended=0;c.startDialogue(npc,()=>ended++);
  assert.equal(c.nodes.get('dlgProgress').textContent,'1/2');assert.equal(c.nodes.get('dlgText').textContent,'Lời chào');
  c.advanceDialogue();assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');assert.equal(c.nodes.get('dlgText').textContent,'Lời tiếp');
  c.advanceDialogue();c.advanceDialogue();assert.equal(ended,1);assert.equal(c.isDialogueOpen(),false);assert.ok(c.audioCalls.some(x=>x[0]===false));
});
test('numbered Leave cancels without completion; Space cannot also jump or double advance',()=>{
  const c=controller();let ended=0;c.startDialogue(npc,()=>ended++);
  const event=code=>({code,target:{closest:()=>null},preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}});
  const space=event('Space');c.handlers.get('keydown')(space);assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');assert.ok(space.prevented&&space.stopped);
  const leave=event('Digit2');c.handlers.get('keydown')(leave);assert.equal(ended,0);assert.equal(c.isDialogueOpen(),false);assert.equal(c.bodyClasses.has('u3-dialogue-open'),false);
});
test('dialogue buttons stop bubbling and repeated keys do not advance',()=>{
  const c=controller();c.startDialogue(npc);let stopped=false;c.handlers.get('dlgContinue:click')({stopPropagation(){stopped=true;}});
  assert.equal(stopped,true);assert.equal(c.nodes.get('dlgProgress').textContent,'2/2');
  c.handlers.get('keydown')({code:'Space',repeat:true,target:{closest:()=>null}});assert.equal(c.isDialogueOpen(),true);
});
test('legacy HUD emoji are removed while Vietnamese names, numbers and key markup survive',()=>{
  const c=controller();assert.equal(c.hudText('🏍️ <b>E</b> — Đến Quán Hoa · 120 m'),'<b>E</b> — Đến Quán Hoa · 120 m');
});

test('Space on the Leave button preserves native cancellation instead of advancing dialogue',()=>{
  const c=controller();let ended=0;c.startDialogue(npc,()=>ended++);
  const event={code:'Space',target:{closest:selector=>selector==='#dialogue button'?{}:null},preventDefault(){throw Error('native button action blocked');},stopPropagation(){this.stopped=true;},stopImmediatePropagation(){throw Error('native button action blocked');}};
  c.handlers.get('keydown')(event);
  assert.equal(c.nodes.get('dlgProgress').textContent,'1/2');
  assert.equal(event.stopped,true,'choice key must not reach movement/jump input');
  c.handlers.get('dlgLeave:click')({stopPropagation(){}});
  assert.equal(c.isDialogueOpen(),false);assert.equal(ended,0);
});

function hints({desktop=true,blocked=false,safety=false}={}){
  const source=fs.readFileSync('js/ui/game-hud.js','utf8');
  const nodes=new Map(['toast','resident-coach','prompt','map2Turn'].map(id=>{const classes=new Set();return [id,{id,hidden:false,textContent:id,dataset:{hudPriority:id==='toast'&&safety?'100':'20'},classList:{contains:x=>classes.has(x),toggle(x,value){value?classes.add(x):classes.delete(x);}}}];}));
  const c={hintNodes:nodes,matchMedia:()=>({matches:desktop}),document:{getElementById:id=>id==='phone'?{hidden:true}:{classList:{contains:()=>true}},querySelector:()=>blocked,body:{classList:{contains:()=>false}}}};
  vm.createContext(c);vm.runInContext('let hintPending=false;'+source.slice(source.indexOf('  function selectHint(){'),source.indexOf('  function queueHint()'))+';selectHint();',c);
  return [...nodes.values()].filter(n=>!n.inert).map(n=>n.id).sort();
}
test('PC route, coach hint and interaction coexist; safety preempts navigation without erasing context',()=>{
  assert.deepEqual(hints(),['map2Turn','prompt','resident-coach']);
  assert.deepEqual(hints({safety:true}),['prompt','resident-coach','toast']);
  assert.deepEqual(hints({blocked:true,safety:true}),['toast']);
  assert.deepEqual(hints({blocked:true}),[]);
});
test('touch retains one contextual surface and safety priority',()=>{
  assert.deepEqual(hints({desktop:false}),['resident-coach']);
  assert.deepEqual(hints({desktop:false,safety:true}),['toast']);
});

// Execute the perimeter controller, with only DOM/network/storage boundaries adapted.
function perimeter({saved='[]',timers={}}={}){
  const all=[],events=new Map(),windowEvents=new Map(),hooks=new Map();
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={getPropertyValue(k){return this[k]||'';},setProperty(k,v){this[k]=v;}};this.textContent='';this.classes=new Set();this.classList={contains:x=>this.classes.has(x),add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),toggle:(x,on)=>{if(on)this.classes.add(x);else this.classes.delete(x);}};all.push(this);}
    append(...items){this.children.push(...items);} prepend(...items){this.children.unshift(...items);} replaceChildren(...items){this.children=items;}
    get lastElementChild(){return this.children.at(-1);}getAttribute(k){return this[k]??null;}setAttribute(k,v){this[k]=v;}focus(){}addEventListener(){}
    querySelector(){return this.children.find(x=>x.tagName==='button');}
    matches(){return ['interiorInside','homeInside','d4-photograph'].some(x=>this.classes.has(x));}
    showModal(){this.open=true;}close(){this.open=false;}
  }
  const nodes=new Map(['hud','hud-left-body','hud-top-body','hud-right','objective','clock','btnMoto','prompt'].map(id=>[id,new Element('div')]));nodes.get('hud-right').append(new Element('button'));nodes.get('prompt').tagName='DIV';nodes.get('prompt').replaceWith=n=>nodes.set('prompt',n);
  const state={blocked:false,modal:false,funds:150000,horns:0,wakes:0,dismounts:0,interactions:0,reads:[],now:0};nodes.get('btnMoto').click=()=>state.dismounts++;
  const body=new Element('body'),document={body,hidden:false,documentElement:new Element('html'),createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),getElementById:id=>nodes.get(id),querySelector:s=>s==='.hud-objective-open'?nodes.get('objective'):state.blocked?{}:null,addEventListener:(type,fn)=>events.set(type,fn)};document.documentElement.dataset.theme='day';
  const context={...timers,setText,setAttr,setProp,setClass,setStyle,document,on:(name,fn)=>hooks.set(name,fn),window:{addEventListener:(type,fn)=>windowEvents.set(type,fn)},lang:'vi',onLangChange(){},icon:()=>new Element('svg'),readSoloFunds:()=>({balance:state.funds}),cleanStamps,SOLO_KEY,localStorage:{getItem:()=>saved},fetch:async()=>({ok:true,json:async()=>({stamps:[{id:'a'},{id:'b'}]})}),URL,performance:{now:()=>state.now},Intl,matchMedia:()=>({matches:true}),pressJump:()=>state.horns++,pressInteract:()=>state.interactions++,console};
  const source=fs.readFileSync('js/ui/hud-pc.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,'').replaceAll('import.meta.url',"'http://localhost/js/ui/hud-pc.js'");
  vm.createContext(context);vm.runInContext(source+';globalThis.init=initPCHUD;',context);
  const hud=context.init(nodes.get('hud'),{wake(){state.wakes++;},openPhone(){},isModalOpen:()=>state.modal,readWallet:()=>new Promise(resolve=>state.reads.push(resolve))});
  return {state,body,ready:hooks.get('worldReady'),window:context.window,node:id=>nodes.get(id),update:(value={})=>hud.update({playerId:'solo',clock:'12:00',weather:'clear',...value}),key:events.get('keydown'),stamp:windowEvents.get('hp3d:stamp-added'),find:cls=>all.find(x=>x.className?.split(' ').includes(cls))};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('interaction prompt is a native button and calls the original interaction input',()=>{
  const p=perimeter(),prompt=p.node('prompt');assert.equal(prompt.tagName,'button');assert.equal(prompt.id,'prompt');assert.equal(prompt['aria-keyshortcuts'],'E');prompt.onclick();assert.equal(p.state.interactions,1);
});
test('Escape remains available to rooms, photo, cinematic, wheel/share and registered modals',()=>{
  const p=perimeter();const event=()=>({code:'Escape',target:{closest:()=>null},preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}});
  for(const cls of ['interiorInside','homeInside','d4-photograph']){p.body.classes.add(cls);const e=event();p.key(e);assert.equal(e.stopped,undefined);p.body.classes.clear();}
  for(const owner of ['blocked','modal']){p.state[owner]=true;const e=event();p.key(e);assert.equal(e.stopped,undefined);p.state[owner]=false;}
  p.window.__cine={active:true};const cine=event();p.key(cine);assert.equal(cine.stopped,undefined);p.window.__cine.active=false;
  const street=event();p.key(street);assert.equal(street.prevented,true);assert.equal(p.find('u3-pc-menu').open,true);
});
test('solo wallet and deduplicated stamps hydrate; account changes clear the previous progress',async()=>{
  const p=perimeter({saved:'["a","a","b","invalid"]'});p.update();await tick();
  assert.equal(p.find('u3-pc-money').lastElementChild.textContent,'150.000 đ');
  const steps=p.find('u3-pc-steps');assert.equal(steps.hidden,false);assert.equal(steps.children.filter(x=>x.classes.has('is-done')).length,2);assert.equal(steps.children[2].classes.has('is-current'),true);
  p.state.funds=123456;p.state.now=1001;p.update();assert.equal(p.find('u3-pc-money').lastElementChild.textContent,'123.456 đ');
  p.update({playerId:'account-b'});assert.equal(steps.hidden,true);assert.equal(steps.children.some(x=>x.classes.has('is-done')),false);
  p.stamp({detail:{total:8}});assert.equal(steps.hidden,true);
});
test('late wallet reply cannot leak through an A to B to A account switch',async()=>{
  const p=perimeter();p.update({playerId:'a'});await tick();assert.equal(p.state.reads.length,1);p.update({playerId:'b'});p.update({playerId:'a'});
  p.state.reads[0]({ok:true,data:{balance:900000}});await tick();assert.equal(p.find('u3-pc-money').lastElementChild.textContent,'Ví & cửa hàng');
  p.update({playerId:'a'});await tick();p.state.reads[1]({ok:true,data:{balance:43210}});await tick();assert.equal(p.find('u3-pc-money').lastElementChild.textContent,'43.210 đ');
});
test('online HUD polls at the 60-second boundary, never at the former 15-second cadence',async()=>{
  const p=perimeter();p.update({playerId:'a'});await tick();
  assert.equal(p.state.reads.length,1);p.state.reads[0]({ok:true,data:{balance:123}});await tick();
  for(const now of [14999,15000,30000,45000,59999]){p.state.now=now;p.update({playerId:'a'});await tick();assert.equal(p.state.reads.length,1,`no poll at ${now}ms`);}
  p.state.now=60000;p.update({playerId:'a'});await tick();assert.equal(p.state.reads.length,2);
  p.state.now=120000;p.update({playerId:'a'});await tick();assert.equal(p.state.reads.length,2,'an unresolved request cannot overlap');
});
test('online stamp tracker hydrates from the existing world book and rejects stale account reads',async()=>{
  const p=perimeter(),reads=[];let owner='a';p.update({playerId:owner});
  p.ready({net:{online:true,hudIdentity:()=>({playerId:owner})},readTourStamps:()=>new Promise(resolve=>reads.push(resolve))});await tick();
  reads[0](['first','second','third']);await tick();const steps=p.find('u3-pc-steps');assert.equal(steps.hidden,false);assert.equal(steps.children.filter(n=>n.classes.has('is-done')).length,3);
  owner='b';p.update({playerId:owner});await tick();owner='a';p.update({playerId:owner});await tick();reads[1](['other-account']);await tick();assert.equal(steps.hidden,true);
  reads[2](['first','second','third','fourth']);await tick();assert.equal(steps.children.filter(n=>n.classes.has('is-done')).length,4);
});
test('riding controls use actual horn/dismount actions and actual vehicle speed',()=>{
  const p=perimeter(),ride=p.find('u3-pc-ridebar');p.update({mounted:{type:'motorbike',land:true,speed:11.11,vel:5}});
  assert.equal(ride.hidden,false);assert.equal(p.find('u3-pc-quickbar').hidden,true);ride.children[0].onclick();ride.children[1].onclick();assert.equal(p.state.horns,1);assert.equal(p.state.dismounts,1);
  assert.equal(p.find('u3-pc-speed-cap').textContent,'Tối đa 40 km/h');p.update({mounted:{type:'boat',land:false,speed:6.94,vel:0}});assert.equal(ride.children[0].hidden,true);
  p.update();assert.equal(ride.hidden,true);assert.equal(p.find('u3-pc-quickbar').hidden,false);
});

test('structured toast keeps text safe and safety preemption preserves the ordinary notice time',()=>{
  let now=10,next=0;const timers=new Map(),classes=new Set();
  const element=()=>({children:[],append(...ns){this.children.push(...ns);},replaceChildren(...ns){this.children=ns;},setAttribute(k,v){this[k]=v;},dataset:{},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)}});
  const toast=element(),document={getElementById:id=>id==='toast'?toast:null,createElement:element,dispatchEvent(){}}; // NQHUD2: distinct owner lookups.
  const context={document,window:{},icon:name=>({name}),Event:class{},MutationObserver:class{observe(){}},performance:{now:()=>now},setTimeout:(fn,ms)=>{timers.set(++next,{fn,ms});return next;},clearTimeout:id=>timers.delete(id)};
  const center=createNoticeCenter({doc:document,win:{},now:()=>now,later:context.setTimeout,cancel:context.clearTimeout,blocked:()=>false,renderIcon:context.icon});context.enqueueHudNotice=(...args)=>center.enqueue(...args); // NQHUD2
  const source=fs.readFileSync('js/ui.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,'');vm.createContext(context);vm.runInContext(source+';globalThis.notice=toast;',context);
  context.notice('Saved',1000,{icon:'stamp',title:'<script>untrusted title</script>',detail:'Detail',reward:'+40 XP'});
  assert.equal(toast.role,'status');assert.equal(toast.children[0].children[0].name,'stamp');assert.equal(toast.children[1].children[0].textContent,'<script>untrusted title</script>');assert.equal(toast.children[2].textContent,'+40 XP');
  now=110;context.notice('Safety',500,{priority:'safety'});assert.equal(toast.role,'alert');assert.equal(toast.children[0].children[0].name,'warning');
  const safety=[...timers.values()][0];assert.equal(safety.ms,500);timers.clear();now+=500;safety.fn();assert.equal(toast.role,'status');assert.equal(toast.children[1].children[0].textContent,'<script>untrusted title</script>');
  const resumed=[...timers.values()][0];assert.equal(resumed.ms,900);now+=resumed.ms;resumed.fn();assert.equal(classes.has('hidden'),true); // NQHUD2: advance the same clock as the timer.
});

test('speed cap badge is transient, persists above the cap, and absent telemetry never invents full fuel',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const p=perimeter({timers:{setTimeout,clearTimeout}}),vehicle={type:'motorbike',land:true,speed:40/3.6,vel:0};
  p.update({mounted:vehicle});const dial=p.find('u3-pc-driving'),badge=p.find('u3-pc-speed-limit');
  assert.equal(badge.hidden,false);assert.equal(dial.style['--u3-fuel'],'0');assert.match(dial.title,/—/);
  t.mock.timers.tick(3000);assert.equal(badge.hidden,true);
  p.update({mounted:{...vehicle,vel:50/3.6,fuel:.5,durability:.8}});assert.equal(badge.hidden,false);assert.equal(dial.classes.has('is-speeding'),true);
  assert.equal(dial.style['--u3-fuel'],'50');assert.equal(dial.style['--u3-durability'],'80');
  t.mock.timers.tick(6000);assert.equal(badge.hidden,false);
  p.update({mounted:vehicle});assert.equal(badge.hidden,true);assert.equal(dial.classes.has('is-speeding'),false);
});

test('real wallet changes wake the HUD once; unchanged polls do not postpone fading',async()=>{
  const p=perimeter();p.update();await tick();const initial=p.state.wakes;
  p.state.now=1001;p.update();assert.equal(p.state.wakes,initial);
  p.state.funds=123456;p.state.now=2002;p.update();assert.equal(p.state.wakes,initial+1);
});
