await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
const {contentTable}=await import('../../js/shared/ui_text.js');
const {createNqTimeline}=await import('../../js/nq/timeline/ui.js');
const {createInstallation}=await import('../../js/nq/glue/install.js');
const {createNqView}=await import('../../js/nq/glue/view.js');
const game=await import('../../js/nq/timeline/game.js');
const read=file=>JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
const history=contentTable(read('content/nq/history.json'),'content/nq/history.json');
const plaques=contentTable(read('content/nq/plaques.json'),'content/nq/plaques.json');
const room=read('content/nq/rooms/truyen_thong.json');
const pool=game.timelinePool(history,read('content/nq/timeline.json'));
const years=new Map(history.milestones.map(r=>[r.id,r.year]));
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


const flush=()=>new Promise(r=>setImmediate(r));
for(const hasRig of [true,false])test('NQPOLISH2 item 2: reader close resumes the failed round unchanged, teacher rig '+hasRig,async()=>{
  const h=fakeHost();let timeline,reader;
  h.options.teacherRig=()=>hasRig?h.rig:null;
  h.options.openPanel=()=>{reader=h.doc.createElement('section');reader.dataset.nqReader='1';h.doc.body.append(reader);};
  timeline=createNqTimeline(h.options);
  try{
    timeline.open();solve(h);h.click(h.button('done'));h.click(h.button('next'));ensureWrong(h);
    const order=h.cards().map(n=>n.dataset.timelineCard);h.click(h.button('done'));
    const feedback=h.nodes().filter(n=>n.tagName==='P').map(n=>n.textContent);
    h.click(h.button('viewPanel'));assert.equal(h.cards().length,0);
    if(hasRig)h.advance(4000);await flush();assert.ok(reader?.parentNode);
    h.key('Escape');assert.equal(h.cards().length,0,'timeline leaves reader keys alone');
    reader.remove();h.advance(100);await flush();
    assert.deepEqual(h.cards().map(n=>n.dataset.timelineCard),order,'same five-card round returns');
    assert.deepEqual(h.nodes().filter(n=>n.tagName==='P').map(n=>n.textContent),feedback);
    assert.ok(h.button('retry'));assert.equal(h.button('done'),undefined);assert.equal(h.jobs.size,1);
    h.click(h.button('retry'));assert.equal(h.cards().length,5,'retry stays on round two');
    h.key('Escape');assert.equal(h.jobs.size,0);
  }finally{timeline.dispose();assert.equal(h.count(),0);assert.equal(h.jobs.size,0);h.restore();}
});
for(const cancel of ['leave','ceremony','dispose'])test('NQPOLISH2 item 2: suspended reader never resurrects after '+cancel,async()=>{
  const h=fakeHost();let reader;
  h.options.openPanel=()=>{reader=h.doc.createElement('section');reader.dataset.nqReader='1';h.doc.body.append(reader);};
  const timeline=createNqTimeline(h.options);
  try{
    timeline.open();ensureWrong(h);h.click(h.button('done'));h.click(h.button('viewPanel'));h.advance(4000);await flush();
    assert.ok(reader);if(cancel==='leave')h.setCell(null);else if(cancel==='ceremony')h.setPhase('flag');else timeline.dispose();
    reader.remove();h.advance(100);await flush();assert.equal(h.cards().length,0);assert.equal(h.jobs.size,0);
  }finally{timeline.dispose();assert.equal(h.count(),0);h.restore();}
});
test('NQPOLISH2 item 2: rejected reader open restores the round without unhandled rejection',async()=>{
  const h=fakeHost();h.options.teacherRig=()=>null;h.options.openPanel=()=>Promise.reject(Error('reader unavailable'));
  const timeline=createNqTimeline(h.options);
  try{timeline.open();ensureWrong(h);h.click(h.button('done'));const ids=h.cards().map(n=>n.dataset.timelineCard);h.click(h.button('viewPanel'));await flush();assert.deepEqual(h.cards().map(n=>n.dataset.timelineCard),ids);}
  finally{timeline.dispose();h.restore();}
});

test('NQPOLISH2 item 9: real installation offers both readers and shows their approved content',async()=>{
  const h=fakeHost(),gameHost=h.game();let installation;
  try{
    installation=await createInstallation(gameHost,{doc:h.doc,win:h.win,storage:h.storage,now:h.now,THREE,AudioContext:null,search:'?nq2011=1'});await installation.ready;
    assert.equal(await installation.qa.enter('nq_truyen_thong'),true);
    for(const id of ['view_names','view_sources']){
      assert.ok(installation.state().actions.some(a=>a.id===id),'visible action '+id);
      assert.equal(installation.qa.walkTo(id),true);assert.equal(await installation.qa.act(id),true);
      const reader=h.doc.querySelector('[data-nq-reader]');assert.ok(reader,'existing reader opens');
      const lines=descendants(reader).filter(n=>n.tagName==='P').map(n=>n.textContent);assert.ok(lines.length>0);
      if(id==='view_names')assert.deepEqual(lines,plaques.figures.filter(f=>f.approved).map(f=>f.name));
      else for(const line of lines)assert.ok(history.milestones.some(m=>m.approved&&m.sources.some(s=>s.domain===line)));
      reader.querySelector('button').onclick();assert.equal(h.doc.querySelector('[data-nq-reader]'),null);
    }
  }finally{await installation?.dispose();gameHost.player.group.traverse(n=>{n.geometry?.dispose();n.skeleton?.dispose();});h.restore();}
});
