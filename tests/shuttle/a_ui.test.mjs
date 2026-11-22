await import('../net/register.mjs');
import { gitHas } from '../helpers/env_gate.mjs';
const { SHUTTLE_PLAY_CLIP } = await import('./cifix124_character_pin.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {createRegistry}=await import('../../js/shuttle/registry.js');
const {mountLadder,mountResult,ladderState}=await import('../../js/ui3/shuttle-ladder.js');
const {createShuttleHud}=await import('../../js/ui3/act-hud-shuttle.js');
const {createShuttleStage2d}=await import('../../js/ui3/shuttle-stage2d.js');
const {createSoloShuttle,SHUTTLE_SOLO_KEY}=await import('../../js/shuttle/solo_store.js');
const {createRun}=await import('../../js/shared/shuttle_sim.js');
const {eventStamp,createSimClock,bindShuttleInput,createShuttleController}=await import('../../js/shuttle/controller.js');
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const base='811ae2d423b0199280664dc7951da234d2abab72';
function enhance(doc){const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.classList.toggle=(name,on)=>{on??=!n.classList.contains(name);on?n.classList.add(name):n.classList.remove(name);};Object.defineProperty(n,'lastChild',{get:()=>n.children.at(-1)});return n;};doc.createElementNS=(_ns,tag)=>doc.createElement(tag);}
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
function log(start){const run=createRun(start.level,{seed:start.seed,assist:start.assist,offsetMs:start.offsetMs}),inputs=[];while(!run.result().ended&&inputs.length<100){const f=run.next(),i=[f.due+start.offsetMs,f.calledReceiver,f.pigeonBlocks.length?1:0];inputs.push(i);run.press({t:i[0],aim:i[1],flags:i[2]});}return {run,inputs};}
test('solo uses the authoritative engine and persists paid bits independently of pruned wallet receipts',async()=>{
 const memory=storage(),credits=[],wallet={credit:(...args)=>{credits.push(args);return {ok:true};}};let store=createSoloShuttle({storage:memory,wallet:()=>wallet,seed:()=>42});
 const start=await store.command({action:'start',level:1,requestId:'start-one'}),{run,inputs}=log(start),r=await store.command({action:'finish',runId:start.runId,inputs,assist:true,offsetMs:80});
 assert.equal(r.ok,true);assert.equal(r.okCount,0);assert.equal(r.bits,run.result().bits);assert.equal(r.money,1500);assert.deepEqual(credits.map(c=>c[0]),[0,1,2].map(b=>'shuttle:star:1:'+b));assert.ok(credits.every(c=>c[2]==='solo_life'));
 store=createSoloShuttle({storage:memory,wallet:()=>wallet,seed:()=>42});const second=await store.command({action:'start',level:1,requestId:'start-two'});await store.command({action:'finish',runId:second.runId,inputs:log(second).inputs});assert.equal(credits.length,3);assert.equal(store.getProgress().totalStars,3);
 const noWallet=createSoloShuttle({storage:storage(),wallet:()=>null,seed:()=>42});const third=await noWallet.command({action:'start',level:1,requestId:'start-off'}),offline=await noWallet.command({action:'finish',runId:third.runId,inputs:log(third).inputs});assert.equal(offline.bits,7);assert.equal(offline.money,0);assert.equal(offline.walletAttached,false);
 const bad=createSoloShuttle({storage:{getItem(){throw Error();},setItem(){throw Error();}},wallet:()=>wallet,seed:()=>42});const fourth=await bad.command({action:'start',level:1,requestId:'start-bad'});const last=await bad.command({action:'finish',runId:fourth.runId,inputs:log(fourth).inputs});assert.equal(last.bits,7);assert.equal(last.money,0);
});
test('real ladder nodes, locks, tab ordering, extension slots and result variants',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const reg=createRegistry();reg.registerTab({id:'free',order:2,vi:'Tự do',en:'Free',mount(){}});reg.registerTab({id:'ladder',order:1,vi:'Bậc thang',en:'Ladder',mount(){}});reg.registerTab({id:'daily',order:3,vi:'Hôm nay',en:'Today',mount(h){h.append(doc.createElement('article'));}});assert.deepEqual(reg.tabs().map(t=>t.id),['ladder','free','daily']);
 const store=createSoloShuttle({storage:storage(),wallet:()=>null}),p=store.getProgress();assert.equal(ladderState(p,1).state,'current');assert.equal(ladderState(p,2).state,'locked');
 let played;const view=mountLadder(host,{lang:'vi'},{registry:reg,progress:p,api:{},close(){},start:id=>played=id,openCircle(){},directions(){}});assert.equal(host.querySelectorAll('.shuttle-level-node').length,10);assert.equal(host.querySelector('[data-action="play"]').disabled,false);host.querySelector('[data-action="play"]').click();assert.equal(played,1);played=null;view.root.listeners.keydown({key:'Enter',target:host.querySelector('[data-level="1"] .shuttle-level-node'),preventDefault(){}});assert.equal(played,1);
 const locked=host.querySelector('[data-level="9"] .shuttle-level-node');locked.click();assert.match(host.textContent,/Cần 16 sao/);assert.equal(host.querySelector('[data-action="play"]').disabled,true);
 view.destroy();const s=await store.command({action:'start',level:1,requestId:'ui-start'}),r=await store.command({action:'finish',runId:s.runId,inputs:log(s).inputs});
 reg.registerResultSlot(result=>{assert.equal(result.starsBefore,0);const n=doc.createElement('aside');n.dataset.extension='c';return n;});
 let card=mountResult(host,r,{registry:reg,next(){},retry(){},back(){}});assert.equal(card.root.dataset.variant,'passed');assert.ok(host.querySelector('[data-extension="c"]'));card.destroy();
 card=mountResult(host,{...r,passed:false,bits:0},{registry:reg,retry(){},back(){},how(){}});assert.equal(card.root.dataset.variant,'failed');assert.ok(host.querySelector('.shuttle-tip'));card.destroy();
 card=mountResult(host,{...r,level:'free',newRecord:true},{registry:reg,retry(){},back(){}});assert.equal(card.root.dataset.variant,'record');card.destroy();
}));
test('TIER 0 renderer consumes the same engine, including receiver selection and skin CSS',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);let selected=-1;const run=createRun(7,{seed:42}),stage=createShuttleStage2d(host,{level:7,select:i=>selected=i,skin:{css:{'--shuttle-swatch':'#fff'}}});stage.dots[1].click();assert.equal(selected,1);const f=run.next();stage.update(run.result(),f,f.due-200,1,{reducedMotion:true});assert.equal(stage.root.dataset.sharedEngine,'shuttle_sim');assert.equal(stage.root.dataset.reduced,'true');assert.ok(stage.dots[1].classList.contains('selected'));assert.equal(stage.root.style['--shuttle-swatch'],'#fff');stage.destroy();
}));
test('copy classes keep approved names and all controls declare 44px targets and focus rings',()=>{
 const copy=JSON.parse(read('content/shuttle/copy.json')),limits={notice:[30,37],label:[16,20],chip:[24,30],name:[22,28],body:[120,160]};
 for(const [key,row] of Object.entries(copy)){assert.ok(limits[row.kind],key);for(const [i,lang] of ['vi','en'].entries())assert.ok([...row[lang]].length<=limits[row.kind][i],key+' '+lang+' '+row[lang]);}
 assert.equal(copy.l4Name.vi,'Đùi đỡ, chân chuyền');assert.equal(copy.l9Name.vi,'Qua lưới một chọi một');
 const css=read('css/ui3/shuttle.css');assert.match(css,/min-width:44px;min-height:44px/);assert.match(css,/\.primary\{min-height:48px/);assert.match(css,/\.shuttle-detail>\.primary\{min-height:52px/);assert.match(css,/:focus-visible\{outline:3px/);assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(read('js/ui3/shuttle-ladder.js'),/<(?:text|tspan)\b|fillText\(|strokeText\(/);
});
test('press timestamps, pause exclusion, phone direction latch and auto-pause use one clock',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const previous=[globalThis.innerWidth,globalThis.innerHeight];Object.assign(globalThis,{innerWidth:390,innerHeight:844});let wall=1000;const now=()=>wall,clock=createSimClock({now}),calls=[],hit=[],root=doc.createElement('div');host.append(root);let aim=0,paused=0,scheduled;
 const input=bindShuttleInput({root,clock,now,keyTarget:doc.defaultView,doc,incoming:()=>({due:1200,kind:'heel'}),aim:()=>aim,setAim:i=>aim=i,press:p=>calls.push(p),hit:k=>hit.push(k),pause:()=>{paused++;clock.pause();},active:()=>true,receivers:()=>[{x:20,y:500},{x:370,y:500}],schedule:fn=>{scheduled=fn;return 1;},cancel(){}});
 const event=(extra={})=>({target:root,button:0,pointerType:'mouse',pointerId:1,clientX:180,clientY:600,timeStamp:wall,preventDefault(){},stopPropagation(){},stopImmediatePropagation(){},...extra});
 assert.equal(eventStamp({timeStamp:1700000000000},now),1000);doc.defaultView._listeners;
 // EventTarget dispatch preserves a real event timestamp; listeners are also the DOM seam.
 const key=e=>{const ev=new Event('keydown');Object.defineProperties(ev,Object.fromEntries(Object.entries(e).map(([k,v])=>[k,{value:v}])));doc.defaultView.dispatchEvent(ev);};
 wall=2200;key({code:'Space',key:' ',repeat:false,target:root,timeStamp:2198});assert.equal(calls[0].t,1198);assert.equal(hit[0],'heel');key({code:'Space',key:' ',repeat:true,target:root,timeStamp:wall});assert.equal(calls.length,1);
 root.listeners.pointerdown(event({pointerType:'touch',timeStamp:2200}));assert.equal(input.pendingTime(),1200);wall=2250;root.listeners.pointermove(event({pointerType:'touch',clientX:180,clientY:540,timeStamp:wall}));scheduled();assert.equal(calls.at(-1).t,1200);assert.equal(calls.at(-1).flags,1);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));wall+=90000;assert.equal(clock.at(),1250);clock.resume();wall+=100;assert.equal(clock.at(),1350);assert.equal(paused,1);input.destroy();Object.assign(globalThis,{innerWidth:previous[0],innerHeight:previous[1]});
}));
test('legacy mount outside the reviewed circle hooks and emotes remain byte-identical to the pinned base',()=>{
 // Required immutable dispatch input: fail if absent; never silently skip the byte-preservation oracle.
 for(const file of ['js/life.js','js/character.js','js/emote_anim.js'])assert.equal(gitHas(base+':'+file),true,'required DACAU2A dispatch object: '+file);
 const source=read('js/life.js'),old=execFileSync('git',['show',base+':js/life.js'],{encoding:'utf8',timeout:10000});const mount=s=>s.slice(s.indexOf('  function mount('),s.indexOf('  function buildWorld('));
 const circleB=[
  [',detailsOpen=false,shuttleReceiver=null;',',detailsOpen=false;'],
  ["      if(action==='kick'&&Number.isInteger(shuttleReceiver)&&shuttleReceiver!==previous?.you&&shuttleReceiver<Math.max(2,previous?.players||0))extra={...extra,to:shuttleReceiver};\n",''],
  ["        if(joined&&!you){seat.dataset.receiver=i;seat.onpointerdown=event=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();shuttleReceiver=i;for(let n=0;n<seats.length;n++)seats[n].classList.toggle('is-selected',n===i);};}\n",''],
  ["        ring.className='act-life-ring kind-'+(['outside','heel'].includes(f?.kind)?f.kind:'inside');\n",'']
 ]; // DACAU2B Task 6/R16 explicitly owns only receiver aim and the kick-kind icon.
 let currentMount=mount(source);for(const [after,before]of circleB){assert.equal(currentMount.split(after).length,2,'exactly one reviewed circle hook');currentMount=currentMount.replace(after,before);}assert.equal(currentMount,mount(old));
 let character=read('js/character.js');
 for(const [after,before] of [
   ['        B.head.rotation.y = 0;\n','        B.head.rotation.y = Math.sin(time * 0.37) * 0.03;\n'], // NPCLOOK1, owner 22/11
   [SHUTTLE_PLAY_CLIP,''], // DACAU2A
 ]){
   assert.equal(character.split(after).length,2,'exactly one reviewed character hunk');
   character=character.replace(after,before);
 }
 assert.equal(character,execFileSync('git',['show',base+':js/character.js'],{encoding:'utf8',timeout:10000}));
 assert.equal(read('js/emote_anim.js'),execFileSync('git',['show',base+':js/emote_anim.js'],{encoding:'utf8',timeout:10000}));
});
test('every owned player-text module passes the release UiText provenance gate',async()=>{
 const {compileRules,checkContent,releaseText,parseSignBaseline}=await import('../../tools/build_pages.mjs');
 const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
 for(const file of ['js/shuttle/controller.js','js/shuttle/index.js','js/shuttle/registry.js','js/ui3/shuttle-ladder.js','js/ui3/act-hud-shuttle.js','js/ui3/shuttle-stage2d.js','js/act3d/shuttle.js','content/shuttle/copy.json']){const s=read(file);assert.deepEqual(checkContent(file,releaseText(file,s).check,rules,s).errors,[],file);}
});
test('the real life api keeps the story shuttle round in the legacy circle and counts hits',async()=>withTestDOM(async({doc,storage:memory})=>{
 enhance(doc);const {createSoloLife}=await import('../../js/life_solo.js'),{LIFE_POINTS}=await import('../../js/shared/life.js'),{createStory2Actions}=await import('../../js/ui/story2_actions.js');
 let time=100000,opened=[],ladder=0;const savedDate=Date.now;Date.now=()=>time;
 const ctx={pState:{pos:{x:-9,z:102}},dayNight:{activityHour:()=>6},surfaceY:()=>0,world:{},ui:{},input:{},net:null};
 const solo=options=>createSoloLife({...options,storage:memory,now:()=>time});const source=read('js/life.js').replace(/^import[\s\S]*?from\s+['"][^'"]+['"];\r?\n/gm,'').replaceAll('import.meta.url',JSON.stringify(new URL('../../js/life.js',import.meta.url).href)).replace(/export function initLife/,'function initLife').replace('  buildWorld();','  /* world boundary supplied by test */');
 const deps={THREE:{},createSoloLife:solo,LIFE_POINTS,localStorage:memory,sessionStorage:memory,document:doc,performance,initShuttle:c=>{c.shuttle={open(){ladder++;}};},openActivity:(id,p)=>opened.push(p),addPose(){},on(){},addInteraction(){},registerPhoneApp(){},initBoardBoot:()=>null,SHUTTLE_ACHIEVEMENTS:{},CustomEvent,shuttleClip(){}};
 const api=new Function('deps','const {'+Object.keys(deps).join(',')+'}=deps;'+source+';return initLife;')(deps)(ctx);
 let launch;const actions=createStory2Actions({ctx,progress:()=>[],render(){},lang:()=> 'vi',button:(_label,fn)=>{launch=fn;},append:()=>doc.createElement('p')});
 const q={id:'story.4.1',version:32},p={},n={id:'round',ack:'shuttle:round_end'};
 try{assert.equal(actions.bind(q,p,n).ready,false);await launch();assert.equal(ladder,0);assert.equal(opened.at(-1).view,'circle');const point=LIFE_POINTS.find(p=>p.id==='shuttle-opera');for(let i=0;i<5;i++){time+=1600;await api.command(point,'kick');time+=1600;await api.command(point,'poll');}assert.ok(api.states.get(point.id).hits>=5);time+=50000;actions.tick();assert.equal(actions.bind(q,p,n).ready,true);}finally{actions.destroy();Date.now=savedDate;}
}));
test('shuttle priority is evaluated against the real quest-desk provider, including its cached fallback',async()=>{
 const {fixture}=await import('../v2/fixtures/nx33/host.mjs'),hooks=await import('../../js/gamehooks.js'),{LIFE_POINTS,near}=await import('../../js/shared/life.js'),{STORY2_POINTS}=await import('../../js/shared/story2.js');
 const source=read('js/life.js'),provider=source.slice(source.indexOf('  addInteraction(pos=>'),source.indexOf('\n  let lastPoll=',source.indexOf('  addInteraction(pos=>')));
 await fixture(async f=>{f.game.pState.pos.set(-9,0,101);f.game.questEntries=[{id:'truc_so',...STORY2_POINTS.shuttle,name:{vi:'Bàn tin',en:'Desk'}}];const desk=hooks.interactions(f.game.pState.pos,f.game).find(e=>e.kind==='questDesk');assert.ok(desk);let played=0,off;
  new Function('deps','const {addInteraction,LIFE_POINTS,near,document,api}=deps;'+provider)({addInteraction:fn=>off=hooks.addInteraction(fn),LIFE_POINTS,near,document:f.doc,api:{open:id=>{assert.equal(id,'shuttle-opera');played++;}}});
  try{const entries=hooks.interactions(f.game.pState.pos,f.game),shuttle=entries.find(e=>e.experienceSource==='shuttle-opera');assert.ok(shuttle.d<desk.d);desk.run();assert.equal(played,1);f.game.pState.pos.set(-9,0,102);desk.run();assert.equal(played,2);}finally{off();}
 });
});

test('heel needle uses the approved 900ms sweep and keeps its target at contact time',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const run=createRun(5,{seed:42}),f=run.next(),hud=createShuttleHud(host,{level:5,pause(){},tier:1});assert.equal(f.heelSweepMs,900);
 for(const [at,angle]of [[f.due-900,-60],[f.due-450,0],[f.due,60]]){hud.update(run.result(),f,at);assert.equal(hud.timing.style['--needle-angle'],angle+'deg');}hud.destroy();
}));


test('TIER 0 heel exposes the same 120 degree contact sweep as the 3D HUD',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const run=createRun(5,{seed:42}),f=run.next(),stage=createShuttleStage2d(host,{level:5,select(){}}),target=stage.root.querySelector('.shuttle-2d-target');
 assert.ok(target.querySelector('.shuttle-heel-needle'));
 for(const [at,angle]of [[f.due-900,-60],[f.due-450,0],[f.due,60]]){stage.update(run.result(),f,at,0);assert.equal(target.style['--needle-angle'],angle+'deg');assert.equal(stage.root.dataset.kind,'heel');}stage.destroy();
}));


test('registered daily and net modes own their lifecycle without falling through to the solo court gate',async()=>{
 const reg=createRegistry(),calls=[],ctx={shuttle:{id:'extension-api'}},settings={assist:false,offsetMs:20};
 for(const mode of ['net','daily'])reg.registerPlayMode(mode,{where:{x:20,z:20,r:8,label:mode},start:async(level,options,api)=>{calls.push({mode,level,options,api});return true;}});
 const controller=createShuttleController(ctx,{registry:reg,settings,command(){throw Error('core command called');},getProgress(){throw Error('core progress called');}});
 assert.equal(await controller.start(9),true);assert.equal(await controller.start('daily'),true);assert.deepEqual(calls.map(c=>[c.mode,c.level]),[['net',9],['daily','daily']]);assert.ok(calls.every(c=>c.api===ctx.shuttle&&c.options.offsetMs===20));controller.destroy();
});

test('a frame hitch pauses at the last rendered time and cannot consume lives on resume',async()=>withTestDOM(async({doc,host})=>{
 enhance(doc);const saved={performance:globalThis.performance,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight};let wall=1000,frame;
 Object.assign(globalThis,{performance:{now:()=>wall},requestAnimationFrame:fn=>{frame=fn;return 1;},cancelAnimationFrame(){},innerWidth:1440,innerHeight:900});
 const store=createSoloShuttle({storage:storage(),wallet:()=>null,seed:()=>42}),reg=createRegistry(),ctx={tier:0,pState:{pos:{x:-9,z:102},mounted:false},releaseKeys(){},player:{playClip(){}},ui:{registerModal:()=>()=>{}}};
 const controller=createShuttleController(ctx,{registry:reg,command:store.command,getProgress:async()=>store.getProgress(),open(){},settings:{assist:false,offsetMs:0,reducedMotion:false},saveSettings(){}});
 try{
  assert.equal(await controller.start(1),true);while(wall<4200){wall+=16;frame();}
  const s=controller.session,before=s.clock.at();assert.equal(s.phase,'play');assert.equal(s.run.result().misses,0);
  wall+=60000;frame();assert.equal(s.phase,'pause');assert.equal(s.clock.at(),before,'the frozen clock must exclude the unrendered gap');
  controller.resume();wall+=16;frame();assert.equal(s.phase,'play');assert.equal(s.clock.at(),before+16);assert.equal(s.run.result().misses,0);
 }finally{controller.destroy();Object.assign(globalThis,saved);}
}));
