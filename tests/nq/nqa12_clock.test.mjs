await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const ui=await import('../../js/shared/ui_text.js');
const {parseCeremonyTable,ceremonyStateAt,createCeremonyClock,parseCeremonyOverrides}=await import('../../js/nq/shared/ceremony.js');
const {ceremonyNotice,ceremonyNoticeText}=await import('../../js/nq/glue/clock.js');
const {createNqView}=await import('../../js/nq/glue/view.js');
const {createBlackboard}=await import('../../js/nq/tex/blackboard.js');
const tables=await import('../../js/nq/glue/content.js');
const {installNq}=await import('../../js/nq/index.js');

const read=file=>JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
const RAW=read('content/nq/ceremony.json'), TEXT=read('content/nq/integration.json');
const TABLE=parseCeremonyTable(RAW);
const vn=text=>Date.parse(text+'+07:00');
const TIMES=RAW.sessions.map(row=>row.start).join(' · ');
const line=(at,lang='vi',table=TABLE)=>{const text=ceremonyNoticeText(tables.integration,tables.ceremony,ceremonyNotice(at,table,ceremonyStateAt(at,table)),lang);return text===null?null:ui.uiPlain(text);};

test('NQA12 clock: before a session it names the next start and the minutes left', () => {
  assert.equal(line(vn('2026-11-20T07:00:00')),'Lễ tri ân tiếp theo lúc 07:30 · còn 30 phút');
  assert.equal(line(vn('2026-11-20T07:19:30')),'Lễ tri ân tiếp theo lúc 07:30 · còn 11 phút','rounds up, never shows less than the gather lead');
  assert.equal(line(vn('2026-11-20T11:20:00')),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
  assert.equal(line(vn('2026-11-20T07:50:00')),'Lễ tri ân tiếp theo lúc 12:00 · còn 4 giờ 10 phút','between sessions');
  assert.equal(line(vn('2026-11-20T00:00:00')),'Lễ tri ân tiếp theo lúc 07:30 · còn 7 giờ 30 phút');
  assert.equal(line(vn('2026-11-20T10:00:00')),'Lễ tri ân tiếp theo lúc 12:00 · còn 2 giờ 00 phút');
  assert.equal(line(vn('2026-11-20T20:35:00')),'Lễ tri ân tiếp theo lúc 21:00 · còn 25 phút');
  assert.equal(line(vn('2026-11-20T11:20:00'),'en'),'Next tribute ceremony at 12:00 · in 40 min');
  assert.equal(line(vn('2026-11-20T07:50:00'),'en'),'Next tribute ceremony at 12:00 · in 4 h 10 min');
  assert.deepEqual(ceremonyNotice(vn('2026-11-20T11:20:00'),TABLE,ceremonyStateAt(vn('2026-11-20T11:20:00'),TABLE)),{key:'next',time:'12:00',m:40});
});

test('NQA12 clock: gather invites to the yard, live phases are named, the day closes after the last session', () => {
  for (const at of ['2026-11-20T07:20:00','2026-11-20T07:25:00','2026-11-20T07:29:59','2026-11-20T20:55:00'])
    assert.equal(line(vn(at)),'Sắp chào cờ · mời bạn ra sân trường',at);
  assert.equal(line(vn('2026-11-20T07:25:00'),'en'),TEXT.clock.gather.en);
  for (const [at,phase] of [['07:30:00',1],['07:35:00',2],['07:40:00',3],['07:47:00',4],['07:49:59',5]]) {
    assert.equal(line(vn('2026-11-20T'+at)),'Lễ tri ân đang diễn ra · '+RAW.phases[phase].label.vi,at);
    assert.equal(line(vn('2026-11-20T'+at),'en'),'Tribute ceremony in progress · '+RAW.phases[phase].label.en,at);
  }
  for (const at of ['2026-11-20T21:20:00','2026-11-20T22:10:00','2026-11-20T23:59:59'])
    assert.equal(line(vn(at)),'Buổi lễ hôm nay đã khép lại. Trường vẫn mở cửa đón bạn.',at);
  assert.equal(line(vn('2026-11-20T21:19:59')),'Lễ tri ân đang diễn ra · '+RAW.phases[5].label.vi);
});

test('NQA12 clock: 13–19/11 list the real session times; outside the decor week and on 21/11 there is no line', () => {
  for (const at of ['2026-11-13T00:00:00','2026-11-15T12:00:00','2026-11-18T10:00:00','2026-11-19T23:59:59'])
    assert.equal(line(vn(at)),'Ngày 20/11 có lễ tri ân lúc '+TIMES,at);
  assert.equal(TIMES,'07:30 · 12:00 · 17:30 · 19:30 · 21:00','content/nq/ceremony.json sessions');
  assert.equal(line(vn('2026-11-18T10:00:00'),'en'),'Tribute ceremonies on 20/11 at '+TIMES);
  for (const at of ['2026-11-12T23:59:59','2026-11-21T00:00:00','2026-11-21T08:00:00','2026-11-22T08:00:00','2026-06-01T08:00:00'])
    assert.equal(line(vn(at)),null,at);
  assert.equal(ceremonyNotice(NaN,TABLE,ceremonyStateAt(vn('2026-11-20T08:00:00'),TABLE)),null);
  assert.equal(ceremonyNotice(vn('2026-11-20T08:00:00'),TABLE,null),null);
});

test('NQA12 clock: times and the day come from the ceremony table, never from literals', () => {
  const other=parseCeremonyTable({...RAW,ceremonyDay:'11-19',sessions:[{id:'a',start:'08:15'},{id:'b',start:'15:45'}]});
  assert.equal(line(vn('2026-11-18T10:00:00'),'vi',other),'Ngày 19/11 có lễ tri ân lúc 08:15 · 15:45');
  assert.equal(line(vn('2026-11-19T07:45:00'),'vi',other),'Lễ tri ân tiếp theo lúc 08:15 · còn 30 phút');
  assert.equal(line(vn('2026-11-19T16:10:00'),'vi',other),TEXT.clock.closed.vi);
  assert.equal(line(vn('2026-11-20T07:00:00'),'vi',other),null);
  const source=fs.readFileSync(new URL('../../js/nq/glue/clock.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/\d\d:\d\d|20\/11/);
});

test('NQA12 clock honours the QA overrides nq2011date and nq2011ceremony', () => {
  const real=vn('2026-07-01T09:00:00');let now=real;
  const state=search=>{const clock=createCeremonyClock({now:()=>now,table:TABLE,overrides:parseCeremonyOverrides(search,{flagOn:true})});
    return ()=>{const text=ceremonyNoticeText(tables.integration,tables.ceremony,ceremonyNotice(clock.nowMs(),TABLE,clock.state()),'vi');return text&&ui.uiPlain(text);};};
  assert.equal(state('?nq2011=1')(),null,'July: no line');
  assert.equal(state('?nq2011date=2026-11-20T07:25')(),TEXT.clock.gather.vi);
  assert.equal(state('?nq2011date=2026-11-20T21:30')(),TEXT.clock.closed.vi);
  assert.equal(state('?nq2011date=2026-11-18T10:00')(),'Ngày 20/11 có lễ tri ân lúc '+TIMES);
  assert.equal(state('?nq2011ceremony=gather')(),TEXT.clock.gather.vi);
  assert.equal(state('?nq2011ceremony=show')(),'Lễ tri ân đang diễn ra · Văn nghệ');
  // The overridden date keeps running from the real clock.
  const running=state('?nq2011date=2026-11-20T11:20');
  assert.equal(running(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
  now=real+59000;assert.equal(running(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
  now=real+61000;assert.equal(running(),'Lễ tri ân tiếp theo lúc 12:00 · còn 39 phút');
  now=real+30*60000;assert.equal(running(),TEXT.clock.gather.vi);
});

test('NQA12 clock copy is bilingual with matching placeholders', () => {
  assert.deepEqual(Object.keys(TEXT.clock).sort(),['closed','gather','live','next','nextHours','time','upcoming']);
  const holes=text=>[...text.matchAll(/\{[a-z]+\}/g)].map(match=>match[0]).sort();
  for (const [key,pair] of Object.entries(TEXT.clock)) {
    assert.deepEqual(Object.keys(pair).sort(),['en','vi'],key);assert.ok(pair.vi.trim()&&pair.en.trim());
    assert.deepEqual(holes(pair.vi),holes(pair.en),key);
  }
});

class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function dom() {
  const win=new Target(), doc=new Target(), drawn=[];
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; this.hidden=false; }
    append(...nodes) { for (const node of nodes) { node.parentNode?.children && (node.parentNode.children=node.parentNode.children.filter(other=>other!==node)); node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() {
      const state={fillStyle:'',font:''};
      return this.ctx ??= new Proxy(state, {get:(target,key)=>key in target?target[key]
        :key==='measureText'?s=>({width:[...s].length*(parseFloat(/(\d+(?:\.\d+)?)px/.exec(target.font)?.[1]??'16')*.5)})
        :key==='fillText'?(text,x,y)=>{drawn.push({text,x,y,fill:target.fillStyle,font:target.font});}
        :key.startsWith?.('create')?()=>({addColorStop(){}}):()=>{},
        set:(target,key,value)=>{target[key]=value;return true;}});
    }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelector=s=>s.includes('aria-modal')?descendants(doc.body).find(node=>node.attributes?.['aria-modal']==='true')??null:doc.find(s);
  win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  win.navigator={maxTouchPoints:0};
  return {win,doc,drawn,nodes:()=>descendants(doc.body)};
}
const notice=at=>ceremonyNoticeText(tables.integration,tables.ceremony,ceremonyNotice(at,TABLE,ceremonyStateAt(at,TABLE)),'vi');

test('NQA12 clock line sits under the chips, stays visible beside the phone menu and survives rebuilt controls', () => {
  const d=dom();Object.assign(d.win,{innerWidth:932,innerHeight:430});d.win.navigator.maxTouchPoints=5;
  const view=createNqView({doc:d.doc,win:d.win,content:tables.integration,interior:tables.interior,captions:{ceremony:{}},lang:()=>'vi',onRole(){},onTasks(){},onUniform(){},visit:tables.visit});
  const controls=()=>d.nodes().find(node=>node.dataset?.nqControls), clock=()=>d.nodes().filter(node=>node.dataset?.nqClock);
  try {
    view.setVisit(1,7);view.showControls(true);assert.equal(clock().length,0,'no line without a notice');
    view.setClock(notice(vn('2026-11-20T11:20:00')));
    assert.equal(clock().length,1);const node=clock()[0];
    assert.equal(node.parentNode,controls());assert.equal(node.tagName,'P');assert.equal(node.children[0].tagName,'SPAN');
    assert.equal(node.children[0].textContent,'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
    assert.equal(controls().dataset.compact,'1');assert.ok(!node.hidden,'visible while the chips are folded under "Thêm"');
    assert.ok(d.nodes().filter(el=>el.dataset?.nqControl).every(el=>el.hidden));
    view.setClock(notice(vn('2026-11-20T11:21:00')));
    assert.equal(clock()[0],node);assert.equal(node.children[0].textContent,'Lễ tri ân tiếp theo lúc 12:00 · còn 39 phút');
    view.showControls(true,true);assert.equal(controls(),undefined);
    view.setClock(notice(vn('2026-11-20T11:50:00')));assert.equal(controls(),undefined,'no controls inside a room');
    view.showControls(true,false);
    assert.equal(clock().length,1);assert.equal(clock()[0].parentNode,controls());assert.equal(clock()[0].children[0].textContent,TEXT.clock.gather.vi);
    view.setClock(null);assert.equal(clock().length,0);
    view.showControls(true,false);assert.equal(clock().length,0);
    assert.throws(()=>view.setClock('raw text'),TypeError,'only registered UI text');
  } finally { view.dispose(); }
  const css=fs.readFileSync(new URL('../../css/nq.css',import.meta.url),'utf8');
  assert.match(css,/\[data-nq-controls\] \[data-nq-clock\]\{[^}]*pointer-events:none/);
});

test('NQA12 chalkboard draws the clock line once per update and is unchanged without one', () => {
  const old=globalThis.document, d=dom();globalThis.document=d.doc;
  try {
    for (const tier of [1,3]) {
      const board=createBlackboard({tier,lang:'vi'}), card={text:notice(vn('2026-11-20T21:30:00')),sig:notice(vn('2026-11-20T07:25:00'))};
      d.drawn.length=0;board.update([card]);const plain=d.drawn.map(row=>({...row}));
      d.drawn.length=0;board.update([card],{clock:null});assert.deepEqual(d.drawn,plain,'clock:null equals the old output');
      const version=board.texture.version;
      d.drawn.length=0;board.update([card],{clock:notice(vn('2026-11-18T10:00:00'))});
      assert.equal(board.texture.version,version+1,'one upload per update');
      const rows=d.drawn.filter(row=>row.text==='Ngày 20/11 có lễ tri ân lúc '+TIMES);
      assert.equal(rows.length,1,'tier '+tier);assert.equal(rows[0].fill,'#ffe08a');assert.ok(rows[0].y>43,'below the header rule');
      assert.ok(parseFloat(/(\d+(?:\.\d+)?)px/.exec(rows[0].font)[1])>=(tier<2?44:64)*.9);
      const body=text=>d.drawn.find(row=>row.text===text)?.y??plain.find(row=>row.text===text).y;
      const first=ui.uiPlain(card.text).slice(0,10), before=plain.find(row=>row.text.startsWith(first)), after=d.drawn.find(row=>row.text.startsWith(first));
      assert.ok(after.y>before.y&&after.y>rows[0].y+20,'cards start below the clock line');
      assert.equal(d.drawn.length,plain.length+1);void body;
      assert.throws(()=>board.update([card],{clock:'raw'}),TypeError);
      board.dispose();
    }
  } finally { globalThis.document=old; }
});

function host({at, search='?nq2011=1'}) {
  const old=Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const d=dom(), {win,doc}=d;
  globalThis.window=win;globalThis.document=doc;globalThis.CustomEvent=win.CustomEvent;
  globalThis.location=win.location={hostname:'localhost',search:'?qa=1&nq2011=1'};win.__hp={};
  let now=at, adapter=null;
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier:1,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:SITE.yard.centre.x,y:2,z:SITE.yard.centre.z},yaw:0,mounted:null},world:{colliders:[]},net:{},
    ui:{toast(){}},releaseKeys(){},dismountNow(){},place(){},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  return {...d,game,advance:ms=>now+=ms,frame:()=>hooks.emit('frame',.016,now/1000,game),
    install:()=>installNq(game,{win,doc,storage,now:()=>now,THREE,AudioContext:null,search,loadSync:null}),
    clock:()=>d.nodes().find(node=>node.dataset?.nqClock)?.children[0].textContent??null,
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}};
}
const REAL=vn('2026-11-20T11:20:20');

test('NQA12 installed clock: chip + yard chalkboard update at most once a minute', async () => {
  const h=host({at:REAL});let api;
  try {
    api=await h.install();await api.ready;h.frame();
    assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
    const board=h.game.scene.getObjectByName('nq_yard_messages');assert.ok(board,'yard chalkboard is up on 20/11');
    const texture=board.material.map, writes=()=>h.drawn.filter(row=>row.text.startsWith('Lễ tri ân tiếp theo lúc 12:00')).length;
    assert.ok(writes()>=1,'header line painted on the chalkboard');
    const version=texture.version, painted=writes();
    for(let i=0;i<39;i++){h.advance(1000);h.frame();}   // 11:20:59 — 39 frames inside the same minute
    assert.equal(texture.version,version,'no canvas redraw or texture upload within the minute');assert.equal(writes(),painted);
    assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 40 phút');
    h.advance(1000);h.frame();
    assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 39 phút');
    assert.equal(texture.version,version+1,'exactly one upload when the minute turns');assert.equal(writes(),painted+1);
    for(let i=0;i<120;i++){h.advance(500);h.frame();}
    assert.equal(texture.version,version+2);assert.equal(h.clock(),'Lễ tri ân tiếp theo lúc 12:00 · còn 38 phút');
    // Gather lasts ten minutes with one unchanged line: no repaint at all.
    h.advance(vn('2026-11-20T11:50:00')-vn('2026-11-20T11:22:00'));h.frame();
    assert.equal(h.clock(),TEXT.clock.gather.vi);const gathered=texture.version;
    for(let i=0;i<9;i++){h.advance(60000);h.frame();}
    assert.equal(texture.version,gathered);assert.equal(h.clock(),TEXT.clock.gather.vi);
    h.advance(60000);h.frame();assert.equal(h.clock(),'Lễ tri ân đang diễn ra · Chào cờ');
    // Far from the school the clock sleeps (no repaint); it catches up on return.
    const paints=()=>h.drawn.filter(row=>row.fill==='#ffe08a').length;
    h.game.pState.pos.x+=1000;h.frame();const away=paints();
    for(let i=0;i<5;i++){h.advance(60000);h.frame();}
    assert.equal(paints(),away);
    h.game.pState.pos.x-=1000;h.frame();
    assert.equal(paints(),away+1);assert.equal(h.clock(),'Lễ tri ân đang diễn ra · Lời tri ân');
  } finally { await api?.dispose(); h.restore(); }
});

test('NQA12 installed clock follows nq2011date / nq2011ceremony and disappears outside the decor week', async () => {
  const july=vn('2026-07-01T09:00:00');
  for (const [search,expected] of [['?nq2011=1',null],['?nq2011=1&nq2011date=2026-11-18T10:00','Ngày 20/11 có lễ tri ân lúc '+TIMES],
    ['?nq2011=1&nq2011date=2026-11-20T21:30',TEXT.clock.closed.vi],['?nq2011=1&nq2011ceremony=gather',TEXT.clock.gather.vi],['?nq2011=1&nq2011date=2026-11-21T09:00',null]]) {
    const h=host({at:july,search});let api;
    try {
      api=await h.install();await api.ready;h.frame();
      assert.equal(h.clock(),expected,search);
      if(expected)assert.ok(h.drawn.some(row=>row.text===expected),'chalkboard header '+search);
      else assert.equal(h.drawn.some(row=>Object.values(TEXT.clock).some(pair=>row.text===pair.vi)),false);
    } finally { await api?.dispose(); h.restore(); }
  }
});
