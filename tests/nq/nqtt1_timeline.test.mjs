await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => JSON.parse(fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'));
const historyRaw = read('content/nq/history.json');
const tableRaw = fs.existsSync(new URL('../../content/nq/timeline.json', import.meta.url)) ? read('content/nq/timeline.json') : {cards:{}};
const gameURL = new URL('../../js/nq/timeline/game.js', import.meta.url);
const game = fs.existsSync(gameURL) ? await import(gameURL) : {timelinePool:()=>[]};
const {contentTable} = await import('../../js/shared/ui_text.js');
const {brandHits} = await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const {compileRules,checkContent,releaseText} = await import('../../tools/build_pages.mjs');
const {exhibitEntries,panelGroups} = await import('../../js/nq/tex/exhibit.js');
const {createTeacherTalk} = await import('../../js/nq/teachers/talk.js');
const {createVisitTracker} = await import('../../js/nq/visit/tracker.js');
const {L} = await import('../../js/nq/contract.js');
const {createInstallation} = await import('../../js/nq/glue/install.js');
const {makeHumanoid} = await import('../../js/character.js');
const THREE = await import('three');
const hooks = await import('../../js/gamehooks.js');
const uiURL = new URL('../../js/nq/timeline/ui.js', import.meta.url);
const {createNqTimeline} = fs.existsSync(uiURL) ? await import(uiURL)
  : {createNqTimeline:()=>assert.fail('NQTT1 timeline factory must exist')};
const history = contentTable(historyRaw,'content/nq/history.json');
const plaques = contentTable(read('content/nq/plaques.json'),'content/nq/plaques.json');
const room = read('content/nq/rooms/truyen_thong.json');
const teachers = read('content/nq/teachers.json');
const pool = game.timelinePool(history,tableRaw);
const years = new Map(history.milestones.map(row=>[row.id,row.year]));
const ordered = cards => cards.slice().sort((a,b)=>a.year-b.year).map(row=>row.id);
const words = line => line.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const fives = line => {const w=words(line);return Array.from({length:Math.max(0,w.length-4)},(_,i)=>w.slice(i,i+5).join(' '));};

test('NQTT1 pool contains exactly the approved H/M milestones, with labels', () => {
  const expected = historyRaw.milestones.filter(row => row.approved === true && ['H','M'].includes(row.conf));
  const pool = game.timelinePool(historyRaw, tableRaw);
  assert.deepEqual(pool.map(row=>row.id).sort(), expected.map(row=>row.id).sort());
  assert.ok(!pool.some(row=>row.id==='m1929_youth_cell'));
  for (const row of pool) assert.ok(tableRaw.cards[row.id]?.vi && tableRaw.cards[row.id]?.en, row.id);
});

test('NQTT1 teacher talk provides the optional extraActions hook', () => {
  const source=fs.readFileSync(new URL('../../js/nq/teachers/talk.js',import.meta.url),'utf8');
  assert.match(source, /extraActions\s*=\s*\(\)\s*=>\s*\[\]/);
});

test('NQTT1 original bilingual labels, NFC, modest copy, and release text gates', () => {
  assert.equal(tableRaw.schema,'nq.timeline/1');assert.equal(tableRaw.seconds,60);
  assert.deepEqual(tableRaw.rounds,[{cards:4,minGap:15},{cards:5,minGap:6},{cards:6,minGap:1,closePairs:2,closeGap:10}]);
  assert.deepEqual(scanContentPairs(tableRaw,{file:'content/nq/timeline.json'}),[]);
  for (const [key,pair] of Object.entries({...tableRaw.labels,...tableRaw.cards})) {
    assert.deepEqual(Object.keys(pair).sort(),['en','vi'],key);
    for (const lang of ['vi','en']) {
      assert.equal(pair[lang],pair[lang].normalize('NFC'),key);
      assert.deepEqual(brandHits(pair[lang]),[],key);
    }
    assert.doesNotMatch(pair.vi,/(?<!hạng )(?<![\p{L}\p{M}])nhất(?![\p{L}\p{M}])/iu,key);
    assert.doesNotMatch(pair.en,/\b(oldest|best|largest|biggest|greatest|first-ever)\b/i,key);
  }
  for (const row of pool) {
    const pair=tableRaw.cards[row.id];assert.ok([...pair.vi].length<=60,row.id);
    for (const lang of ['vi','en']) {
      assert.doesNotMatch(pair[lang],/\p{N}|(?<![\p{L}\p{M}])(?:năm|year|years)(?![\p{L}\p{M}])/iu,row.id);
      const original=new Set(fives(row.text[lang]));assert.deepEqual(fives(pair[lang]).filter(s=>original.has(s)),[],row.id+'/'+lang);
    }
  }
  const missing=structuredClone(tableRaw);delete missing.cards[pool[0].id];
  assert.equal(game.timelinePool(history,missing).length,pool.length-1);
  const blank=structuredClone(tableRaw);blank.cards[pool[0].id].en=' ';
  assert.equal(game.timelinePool(history,blank).length,pool.length-1);
  const changed=structuredClone(historyRaw);changed.milestones[0].approved=false;
  assert.ok(!game.timelinePool(changed,tableRaw).some(row=>row.id===changed.milestones[0].id));
  const rules=compileRules(read('tools/pages_manifest.json'));
  for(const file of ['content/nq/timeline.json','js/nq/timeline/game.js','js/nq/timeline/ui.js']){
    const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
    assert.deepEqual(checkContent(file,releaseText(file,source).check,rules,source).errors,[],file);
  }
});

test('NQTT1 six thousand reproducible deals satisfy the three difficulty contracts', () => {
  for(const spec of tableRaw.rounds)for(let seed=0;seed<2000;seed++){
    const cards=game.dealRound(pool,spec,game.seededRng(seed)),again=game.dealRound(pool,spec,game.seededRng(seed));
    assert.deepEqual(cards,again);assert.equal(cards.length,spec.cards);assert.equal(new Set(cards.map(c=>c.year)).size,cards.length);
    const sorted=cards.slice().sort((a,b)=>a.year-b.year),gaps=sorted.slice(1).map((c,i)=>c.year-sorted[i].year);
    assert.ok(gaps.every(g=>g>=spec.minGap));
    if(spec.closePairs)assert.ok(gaps.filter(g=>g<=spec.closeGap).length>=spec.closePairs);
    assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
  }
  for(const spec of [{cards:20,minGap:1},{cards:4,minGap:1000},{cards:6,minGap:1,closePairs:5,closeGap:1}]){
    assert.throws(()=>game.dealRound(pool,spec,game.seededRng(1)),RangeError);
  }
  assert.throws(()=>game.dealRound(pool,tableRaw.rounds[0],()=>1),RangeError);
});

test('NQTT1 order errors are exact, and every milestone resolves to its existing reader point', () => {
  const cards=[{id:'c',year:2000},{id:'a',year:1920},{id:'b',year:1940}];
  assert.deepEqual(game.checkOrder(cards,['a','b','c']),{ok:true,wrong:[]});
  assert.deepEqual(game.checkOrder(cards,['b','a','c']),{ok:false,wrong:[0,1]});
  assert.deepEqual(game.checkOrder(cards,['a','b']),{ok:false,wrong:[2]});
  assert.deepEqual(game.checkOrder(cards,['a','b','c','c']),{ok:false,wrong:[3]});
  assert.deepEqual(game.checkOrder(cards,['a','a','c']),{ok:false,wrong:[1]});
  for(const lang of ['vi','en']){
    const groups=panelGroups(exhibitEntries(history,plaques.labels,lang));
    for(const card of pool){
      const panel=game.panelFor(card.id,history,plaques.labels,lang);
      assert.equal(panel,groups.findIndex(g=>g.some(c=>c.id===card.id))+1,card.id);
      assert.ok(room.pointsOut.some(p=>p.act==='view_exhibit'&&p.o?.panel==='panel_'+String(panel).padStart(2,'0')),card.id);
    }
  }
  assert.equal(game.panelFor('missing',history,plaques.labels),null);
});

class Target {
  listeners = new Map();
  addEventListener(type,fn,options){const capture=options===true||options?.capture===true;if(!this.listeners.has(type))this.listeners.set(type,[]);if(!this.listeners.get(type).some(r=>r.fn===fn&&r.capture===capture))this.listeners.get(type).push({fn,capture});}
  removeEventListener(type,fn,options){const capture=options===true||options?.capture===true;this.listeners.set(type,(this.listeners.get(type)??[]).filter(r=>r.fn!==fn||r.capture!==capture));}
  dispatchEvent(event){
    event.target??=this;const path=[];for(let n=this;n;n=n.parentNode)path.push(n);
    let stopped=false,immediate=false;event.preventDefault??=()=>{event.defaultPrevented=true;};
    event.stopPropagation=()=>{stopped=true;};event.stopImmediatePropagation=()=>{stopped=immediate=true;};
    const run=(node,capture)=>{for(const row of [...(node.listeners.get(event.type)??[])]){if(row.capture===capture){row.fn(event);if(immediate)break;}}};
    for(const node of path.slice().reverse()){run(node,true);if(stopped)return true;}
    for(const node of path){run(node,false);if(stopped)break;}
    return true;
  }
  count(){return [...this.listeners.values()].reduce((n,rows)=>n+rows.length,0);}
}
const descendants=node=>[node,...(node.children??[]).flatMap(descendants)];
function fakeHost({throwStorage=false,lang='vi'}={}){
  const old=Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const win=new Target(),doc=new Target(),created=[],jobs=new Map(),values=new Map(),events=[];
  let at=Date.parse('2026-11-20T02:00:00Z'),timerId=0,phase=null,cell='nq_truyen_thong',adapter=null;
  class Element extends Target{
    constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attributes={};this.textContent='';this.value='';this.className='';created.push(this);}
    append(...nodes){for(const node of nodes){node.parentNode?.children&&(node.parentNode.children=node.parentNode.children.filter(n=>n!==node));node.parentNode=this;this.children.push(node);}}
    appendChild(node){this.append(node);return node;}
    replaceChildren(...nodes){for(const node of this.children)node.parentNode=null;this.children=[];this.textContent='';this.append(...nodes);}
    remove(){if(this.parentNode?.children)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);}
    getAttribute(key){return this.attributes[key]??(key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null)??null;}
    get isConnected(){let n=this;while(n){if(n===doc)return true;n=n.parentNode;}return false;}
    focus(){doc.activeElement=this;}
    querySelectorAll(selector){return descendants(this).filter(node=>node!==this&&matches(node,selector));}
    querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
    closest(selector){for(let node=this;node?.tagName;node=node.parentNode)if(matches(node,selector))return node;return null;}
    getContext(){return this.ctx??=new Proxy({measureText:s=>({width:[...s].length*12}),fillText(){},strokeText(){}},{get:(target,key)=>key in target?target[key]:key.startsWith('create')?()=>({addColorStop(){}}):()=>{}});}
  }
  function matches(node,selector){if(selector==='*')return true;const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector);if(data)return node.getAttribute?.('data-'+data[1])!=null&&(!data[2]||node.getAttribute('data-'+data[1])===data[2]);return node.tagName?.toLowerCase()===selector;}
  doc.body=new Element('body');doc.head=new Element('head');doc.body.parentNode=doc.head.parentNode=doc;doc.parentNode=win;
  doc.documentElement={lang};doc.defaultView=win;doc.activeElement=doc.body;doc.createElement=tag=>new Element(tag);
  doc.querySelector=selector=>[...descendants(doc.head),...descendants(doc.body)].find(n=>matches(n,selector))??null;
  win.setInterval=fn=>{jobs.set(++timerId,fn);return timerId;};win.clearInterval=id=>jobs.delete(id);
  win.CustomEvent=class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}};
  win.location={hostname:'localhost',search:'?qa=1&nq2011=1'};win.__hp={};
  Object.assign(globalThis,{window:win,document:doc,CustomEvent:win.CustomEvent,location:win.location});
  const storage={getItem:key=>{if(throwStorage)throw Error('denied');return values.get(key)??null;},setItem:(key,value)=>{if(throwStorage)throw Error('denied');values.set(key,value);}};
  const rig={group:new THREE.Group()};rig.group.rotation.y=.7;rig.group.position.set(4,0,3);
  const emit=(type,detail)=>{events.push({type,...detail});win.dispatchEvent(new win.CustomEvent('hp3d:nq',{detail:{type,...detail}}));};
  const options={doc,win,history,plaques,storage,lang:()=>doc.documentElement.lang,now:()=>at,emit,getPhase:()=>phase,getCell:()=>cell,cellData:()=>room,teacherRig:()=>rig,openPanel:id=>events.push({open:id})};
  const click=node=>{assert.ok(node,'control exists');if(!node.disabled)node.dispatchEvent({type:'click'});};
  const renderer={toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(1280,720),setRenderTarget(){},render(){}};
  return {doc,win,created,jobs,values,storage,options,events,rig,now:()=>at,
    nodes:()=>descendants(doc.body),count:()=>doc.count()+win.count()+created.reduce((n,node)=>n+node.count(),0),
    setPhase:value=>phase=value,setCell:value=>cell=value,advance:ms=>{at+=ms;for(const fn of [...jobs.values()])fn();},
    click,key:key=>doc.activeElement.dispatchEvent({type:'keydown',key}),render:()=>adapter?.render(renderer),
    button:key=>descendants(doc.body).find(n=>n.dataset?.timelineAction===key),cards:()=>descendants(doc.body).filter(n=>n.dataset?.timelineCard),
    restore(){for(const[key,value]of Object.entries(old))globalThis[key]=value;},
    game(){const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});return{tier:1,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},world:{colliders:[]},
      net:{social:{trust:()=>({caps:{freeSay:true,readFree:true}})}},ui:{toast(){}},releaseKeys(){},place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;},
      interior:{get active(){return!!adapter;},transition:async fn=>fn(),adopt:value=>adapter=value}};}
  };
}
function solve(h){
  const ids=h.cards().map(n=>n.dataset.timelineCard).sort((a,b)=>years.get(a)-years.get(b));
  ids.forEach((id,index)=>{let current=h.cards().findIndex(n=>n.dataset.timelineCard===id);while(current>index){h.cards()[current].focus();h.key('ArrowUp');current--;}});
}
function ensureWrong(h){solve(h);h.cards()[0].focus();h.key('ArrowDown');}

test('NQTT1 optional talk actions preserve the other teachers, default DOM, listeners and focus', () => {
  const h=fakeHost(),timeline=createNqTimeline(h.options),flowers={state:()=>({held:0,day:'2026-11-20',given:{}})};
  const snapshot=node=>({tag:node.tagName,text:node.textContent,attrs:node.attributes,style:node.style,disabled:node.disabled,children:node.children.map(snapshot)});
  try{
    for(const id of ['nq_t01','nq_t03','nq_t04']){
      const normal=createTeacherTalk({document:h.doc,L:p=>L(p,'vi'),content:teachers,flowers});normal.show({teacherId:id});
      const before=JSON.stringify(snapshot(normal.root)),listeners=normal.listenerCount;normal.dispose();
      const extra=createTeacherTalk({document:h.doc,L:p=>L(p,'vi'),content:teachers,flowers,extraActions:timeline.actionsFor});extra.show({teacherId:id});
      assert.equal(JSON.stringify(snapshot(extra.root)),before,id);assert.equal(extra.listenerCount,listeners);extra.dispose();
      assert.deepEqual(timeline.actionsFor({teacherId:id}),[]);
    }
    for(const phase of [null,'gather','flag']){
      h.setPhase(phase);const talk=createTeacherTalk({document:h.doc,L:p=>L(p,'vi'),content:teachers,flowers,extraActions:timeline.actionsFor});talk.show({teacherId:'nq_t02'});
      const item=timeline.actionsFor({teacherId:'nq_t02'})[0],button=h.nodes().find(n=>n.textContent===(phase?tableRaw.labels.locked.vi:tableRaw.labels.button.vi));
      assert.deepEqual(item.label,phase?tableRaw.labels.locked:tableRaw.labels.button);assert.equal(button.disabled,!!phase);
      if(phase){h.click(button);assert.ok(talk.root);assert.ok(!h.nodes().some(n=>Object.hasOwn(n.dataset,'nqTimeline')));assert.equal(timeline.open(),false);}
      else {h.key('Tab');assert.equal(h.doc.activeElement,button);h.click(button);assert.equal(talk.root,null);assert.ok(h.cards().length);h.key('Escape');}
      talk.dispose();
    }
  }finally{timeline.dispose();assert.equal(h.count(),0);assert.equal(h.jobs.size,0);h.restore();}
});

test('NQTT1 three correct rounds reveal runtime years, count passport exhibits and save only a local result', () => {
  const h=fakeHost(),timeline=createNqTimeline(h.options),tracker=createVisitTracker({content:read('content/nq/visit.json'),events:h.win,storage:h.storage,now:h.now});
  try{
    h.options.emit('gate_enter',{gate:'test'});assert.equal(timeline.open(),true);
    const expected=[];
    for(let n=0;n<3;n++){
      assert.equal(h.cards().length,tableRaw.rounds[n].cards);assert.ok(h.cards().every(c=>c.tagName==='INPUT'&&c.type==='radio'));
      assert.ok(!h.nodes().some(n=>/^Năm \d/.test(n.textContent)));
      solve(h);expected.push(...h.cards().map(c=>c.dataset.timelineCard));h.click(h.button('done'));
      assert.equal(h.nodes().filter(n=>/^Năm \d/.test(n.textContent)).length,tableRaw.rounds[n].cards);
      for(const card of h.cards())assert.ok(h.nodes().some(n=>n.textContent==='Năm '+years.get(card.dataset.timelineCard)));
      if(n===1)assert.equal(tracker.progress().steps.find(s=>s.id==='exhibits').done,true);
      if(n<2)h.click(h.button('next'));
    }
    assert.deepEqual(h.events.filter(e=>e.type==='exhibit_view').map(e=>e.id).sort(),expected.sort());
    assert.ok(h.events.filter(e=>e.type==='exhibit_view').every(e=>e.cell==='nq_truyen_thong'));
    assert.deepEqual(JSON.parse(h.values.get('hp3d.nq.timeline.v1')),{v:1,best:3});
    assert.ok(h.nodes().some(n=>n.textContent===tableRaw.labels.allDone.vi));
    h.key('Escape');assert.equal(h.jobs.size,0);assert.equal(h.cards().length,0);
  }finally{timeline.dispose();tracker.dispose();assert.equal(h.count(),0);h.restore();}
});

test('NQTT1 wrong answer points the teacher at the matching existing panel for four seconds', () => {
  const h=fakeHost(),timeline=createNqTimeline(h.options);let panel;
  try{
    timeline.open();ensureWrong(h);
    const cards=h.cards().map(c=>pool.find(row=>row.id===c.dataset.timelineCard)),ids=cards.map(c=>c.id),bad=game.checkOrder(cards,ids).wrong;
    panel=game.panelFor(ids[bad[0]],history,plaques.labels);
    const point=room.pointsOut.find(p=>p.act==='view_exhibit'&&p.o?.panel==='panel_'+String(panel).padStart(2,'0'));
    h.click(h.button('done'));assert.ok(h.nodes().some(n=>n.textContent===tableRaw.labels.review.vi));
    assert.equal(h.cards().filter(c=>c.parentNode.style.border==='3px solid #ffb5a7').length,bad.length);
    assert.equal(h.events.filter(e=>e.type==='exhibit_view').length,0);
    h.click(h.button('viewPanel'));assert.equal(h.cards().length,0);
    assert.equal(h.rig.group.rotation.y,Math.atan2(point.x-4,point.z-3));
    h.advance(3999);assert.ok(!h.events.some(e=>e.open));h.advance(1);
    assert.equal(h.rig.group.rotation.y,.7);assert.deepEqual(h.events,[{open:point.id}]);assert.equal(h.jobs.size,0);
  }finally{timeline.dispose();assert.equal(h.count(),0);h.restore();}
});

test('NQTT1 timeout at sixty seconds, retry, tap swapping, pointer drag, and storage denial', () => {
  const h=fakeHost({throwStorage:true}),timeline=createNqTimeline(h.options);
  try{
    timeline.open();const before=h.cards().map(c=>c.dataset.timelineCard);
    h.click(h.cards()[0]);h.click(h.cards()[1]);assert.deepEqual(h.cards().map(c=>c.dataset.timelineCard),[before[1],before[0],...before.slice(2)]);
    const source=h.cards()[0],target=h.cards()[2];
    source.dispatchEvent({type:'pointerdown',button:0,pointerId:1,clientX:10,clientY:10});
    h.win.dispatchEvent({type:'pointermove',pointerId:1,clientX:20,clientY:120});h.doc.elementFromPoint=()=>target;
    h.win.dispatchEvent({type:'pointerup',pointerId:1,clientX:20,clientY:120});
    assert.equal(h.cards()[2].dataset.timelineCard,before[1]);
    const afterDrag=h.cards().map(c=>c.dataset.timelineCard);
    h.click(h.cards()[0]);h.click(h.cards()[1]);
    assert.deepEqual(h.cards().map(c=>c.dataset.timelineCard),[afterDrag[1],afterDrag[0],...afterDrag.slice(2)]);
    h.advance(59999);assert.ok(h.button('done'));h.advance(1);assert.ok(h.nodes().some(n=>n.textContent===tableRaw.labels.timeout.vi));
    assert.equal(h.events.length,0);h.click(h.button('retry'));assert.equal(h.cards().length,4);
    assert.ok(h.nodes().some(n=>n.textContent==='60 giây'));solve(h);h.click(h.button('done'));assert.equal(h.events.length,4);
    h.key('Escape');assert.equal(h.count(),0);assert.equal(h.jobs.size,0);
    timeline.open();h.setCell(null);h.advance(100);assert.equal(h.cards().length,0);assert.equal(h.count(),0);assert.equal(h.jobs.size,0);
    h.setCell('nq_truyen_thong');timeline.open();h.setPhase('flag');h.advance(100);assert.equal(h.cards().length,0);
    timeline.dispose();timeline.dispose();assert.equal(timeline.open(),false);
  }finally{timeline.dispose();assert.equal(h.count(),0);h.restore();}
});

test('NQTT1 factory defers injected callbacks and English dialogs use registered mirror copy', () => {
  const h=fakeHost({lang:'en'});let pulls=0;
  const timeline=createNqTimeline({...h.options,getCell:()=>{pulls++;return'nq_truyen_thong';},getPhase:()=>{pulls++;return null;},cellData:()=>{pulls++;return room;},teacherRig:()=>{pulls++;return h.rig;}});
  try{assert.equal(pulls,0);timeline.open();assert.ok(pulls>0);assert.ok(h.nodes().some(n=>n.textContent===tableRaw.labels.title.en));assert.ok(h.nodes().some(n=>n.textContent==='60 seconds'));}
  finally{timeline.dispose();assert.equal(h.count(),0);h.restore();}
});

test('NQTT1 real interior capture lets arrows reorder and Escape close, and leaving clears timers and DOM', async () => {
  const h=fakeHost();let installation,gameHost;
  h.values.set('hp3d.nq.timeline.v1',JSON.stringify({v:1,best:2}));
  h.values.set('hp3d.nq.vase.v1',JSON.stringify({v:1,day:'2026-11-20',total:100}));
  try{
    gameHost=h.game();installation=await createInstallation(gameHost,{doc:h.doc,win:h.win,storage:h.storage,now:h.now,THREE,AudioContext:null,search:'?nq2011=1'});await installation.ready;
    const start=async()=>{
      assert.equal(await installation.qa.enter('nq_truyen_thong'),true);
      const teacher=installation.state().actions.find(row=>['teacher','talk'].includes(row.act));assert.ok(teacher);
      assert.equal(installation.qa.walkTo(teacher.id),true);assert.equal(await installation.qa.act(teacher.id),true);
      h.click(h.nodes().find(n=>n.tagName==='BUTTON'&&n.textContent===tableRaw.labels.button.vi));assert.equal(h.cards().length,4);
    };
    await start();h.render();const before={...installation.state().room.player},ids=h.cards().map(n=>n.dataset.timelineCard);
    h.cards()[0].focus();h.key('ArrowDown');assert.deepEqual(h.cards().map(n=>n.dataset.timelineCard),[ids[1],ids[0],...ids.slice(2)]);
    h.advance(50);h.render();assert.deepEqual(installation.state().room.player,before);
    h.key('e');assert.equal(h.cards().length,4);
    h.doc.body.focus();h.nodes().find(n=>n.tagName==='H2'&&n.textContent===tableRaw.labels.title.vi).dispatchEvent({type:'pointerdown',button:0});
    assert.equal(h.doc.activeElement.tagName,'INPUT','dialog copy keeps the keyboard on an input');
    h.key('Escape');assert.equal(installation.state().cell,'nq_truyen_thong');assert.equal(h.cards().length,0);
    await installation.qa.leave();await start();await installation.qa.leave();h.advance(100);
    assert.equal(h.cards().length,0);assert.equal(h.jobs.size,0);
    await installation.dispose();assert.equal(h.doc.body.children.length,0);assert.equal(h.doc.head.children.length,0);assert.equal(h.count(),0);
  }finally{await installation?.dispose();gameHost?.player.group.traverse(n=>{n.geometry?.dispose();n.skeleton?.dispose();});h.restore();}
});

test('NQTT1 merge gate rejects duplicate migration versions in the current tree', async () => {
  const {listMigrations}=await import('../../server/src/db/migrate.js');
  const rows=listMigrations();assert.ok(rows.length>0);assert.equal(new Set(rows.map(row=>row.version)).size,rows.length);
});
