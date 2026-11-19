// FB-NQID 19/11/2026 (owner): another player's NQ name and cohort are drawn only while that
// player AND the viewer stand inside the campus; outside it players see each other as before.
// Also: the calm "your name is waiting for review" line, and the silent server-off fallback.
await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {createRemoteAvatars}=await import('../../js/net/remote_avatars.js');
const {withN1Gender}=await import('../../js/shared/n1.js');
const {inSite}=await import('../../js/nq/site.js');
const {createNqIdSync}=await import('../../js/nq/netid/sync.js');
const {createIdentity}=await import('../../js/nq/role/identity.js');
const {NQ_EVENT}=await import('../../js/nq/contract.js');
const {createRolePicker,ROLES}=await import('../../js/nq/role/picker.js');
const {createNqView}=await import('../../js/nq/glue/view.js');
const tables=await import('../../js/nq/glue/content.js');
const TEXT=JSON.parse(fs.readFileSync(new URL('../../content/nq/roles.json',import.meta.url),'utf8'));
const NOW=Date.parse('2026-11-19T12:00:00+07:00'),SEARCH='?nq2011=1&nq2011sync=1&nq2011id=1';
const YARD={x:-230,z:285},YARD2={x:-236,z:287},STREET={x:0,z:0},GATE_OUT={x:-180,z:274};
const STUDENT={role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027'},ALUMNI={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const HELD={...ALUMNI,name:'Vàng Thị Mỷ'};
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};

test('FB-NQID campus fixture points: the yard is inside, the street and the pavement beyond the gate are outside',()=>{
  for(const p of [YARD,YARD2])assert.equal(inSite(p.x,p.z),true);
  for(const p of [STREET,GATE_OUT])assert.equal(inSite(p.x,p.z),false);
});

function remote(){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.3,500);camera.position.set(YARD.x,6,YARD.z+10);camera.lookAt(YARD.x,1,YARD.z);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:1,world:{surfaceY:()=>2,footSurfaceY:()=>2}}),lines=[];
  const native=ra.tags.setIdLine;ra.tags.setIdLine=(id,row,...rest)=>{lines.push([id,row?{...row}:null]);return native(id,row,...rest);};
  let t=1000;const frame=()=>{for(let i=0;i<12;i++){t+=17;ra.frame(1/60,t,camera.position);}};
  const enter=(id,p)=>{ra.enter(id,{x:p.x,z:p.z,y:2,yaw:0,spd:0,state:0},withN1Gender(null,'male'),t);ra.update(id,{x:p.x,z:p.z,y:2,yaw:0,spd:0,state:0},t+50);};
  return {ra,lines,frame,enter,last:id=>lines.filter(l=>l[0]===id).at(-1)?.[1]??null};
}
test('FB-NQID remote renderer: a place gate withholds the whole NQ line of a player outside it, and follows the viewer',()=>{
  const h=remote(),row2={netId:2,kind:'a',name:ALUMNI.name,khoa:ALUMNI.khoa},row3={netId:3,kind:'s',given:'Ngọc',khoa:STUDENT.khoa};
  try{
    assert.equal(typeof h.ra.nqIdGate,'function');
    h.enter(2,YARD);h.enter(3,STREET);h.frame();
    let viewer=true;h.ra.nqIdGate((x,z)=>viewer&&inSite(x,z));
    h.ra.nqIds([row2,row3]);
    assert.deepEqual(h.ra.nqIdOf(2),{kind:'a',hasName:true,hasGiven:false,khoa:ALUMNI.khoa},'inside the campus: shown');
    assert.equal(h.ra.nqIdOf(3),null,'outside the campus: no NQ row at all');assert.equal(h.last(3),null);assert.equal(h.last(2).name,ALUMNI.name);
    // The viewer steps out: every line goes, with no new server answer.
    viewer=false;h.ra.nqIdGate();assert.equal(h.ra.nqIdOf(2),null);assert.equal(h.last(2),null);
    // Unblocking a player never brings a gated line back.
    h.ra.hide(2,true);h.ra.hide(2,false);assert.equal(h.last(2),null);assert.equal(h.ra.nqIdOf(2),null);
    viewer=true;h.ra.nqIdGate();assert.equal(h.last(2).name,ALUMNI.name);assert.equal(h.ra.nqIdOf(3),null);
    // An unchanged gate repaints nothing; a fresh poll re-applies the gate to its rows.
    const n=h.lines.length;h.ra.nqIdGate();assert.equal(h.lines.length,n);
    h.ra.nqIds([row2,row3]);assert.equal(h.last(3),null);assert.ok(h.ra.nqIdOf(2));
    // A reported name stays hidden whatever the gate says; a throwing or non-boolean gate is closed.
    h.ra.nqIdHide(2);h.ra.nqIdGate();assert.equal(h.last(2),null);
    h.ra.nqIds([row3]);h.ra.nqIdGate(()=>{throw Error('gate');});assert.equal(h.ra.nqIdOf(3),null);
    h.ra.nqIdGate(()=>1);assert.equal(h.ra.nqIdOf(3),null);
    // No gate (the pre-19/11 contract of this renderer): open.
    h.ra.nqIdGate(null);assert.ok(h.ra.nqIdOf(3));
    // An avatar that has not been placed yet is closed while a gate is set.
    h.ra.nqIdGate((x,z)=>inSite(x,z));h.ra.enter(4,{x:YARD.x,z:YARD.z,y:2,yaw:0,spd:0,state:0},withN1Gender(null,'male'),5000);
    h.ra.nqIds([{netId:4,kind:'s',given:'An',khoa:STUDENT.khoa}]);assert.equal(h.ra.nqIdOf(4),null);
    h.ra.leave(4);h.ra.leave(2);h.ra.leave(3);
  }finally{h.ra.dispose();}
});

function syncFixture({value=STUDENT,pos=YARD,answer,installation,pState={pos:{...pos}}}={}){
  let clock=NOW,self=null;const store=memory(),events=new EventTarget();
  const identity=createIdentity({storage:store,now:()=>clock,emit:detail=>events.dispatchEvent(new CustomEvent(NQ_EVENT,{detail}))});
  if(value)assert.equal(identity.set(value).ok,true);
  const calls=[],rows=[],gates=[],toasts=[];let ids=[{netId:7,kind:'a',name:ALUMNI.name,khoa:ALUMNI.khoa}],pending=false;
  const ra={nqIds:r=>rows.push(r),nqIdUnknown:()=>0,nqIdHide(){},nqIdGate:fn=>gates.push(fn)};
  const game={pState,ui:{toast:(...a)=>toasts.push(a)},net:{online:true,conn:'live',ra:()=>ra,nqId:async(method,body,path='')=>{
    calls.push({method,body,path,at:clock});if(answer)return answer(method,body,path);
    if(method==='POST'&&!path)self=body;if(method==='DELETE')self=null;
    return {ok:true,data:path?{ok:true}:{enabled:true,self,...(pending&&self?.name?{pending:true}:{}),...(method==='GET'?{ids}:{})}};}}};
  const timers=new Map();let serial=0;
  const sync=createNqIdSync({game,installation,storage:store,now:()=>clock,events,search:SEARCH,setTimer(fn,ms){const id={n:++serial,unref(){}};timers.set(id,{fn,ms});return id;},clearTimer:id=>timers.delete(id)});
  return {sync,identity,game,calls,rows,gates,toasts,setPending:v=>{pending=v;},setIds:v=>{ids=v;},move:p=>Object.assign(game.pState.pos,p),
    gets:()=>calls.filter(c=>c.method==='GET').length,gate:()=>gates.findLast(g=>typeof g==='function'),
    async at(ms){clock=NOW+ms;await sync.tick();await flush();},async run(from,to){for(let t=from;t<=to;t+=1000)await this.at(t);}};
}
test('FB-NQID sync, viewer outside the campus: own identity is still stored, nobody is listed, nothing is polled',async()=>{
  const f=syncFixture({pos:STREET});await flush();await f.run(1000,90000);
  assert.equal(f.gets(),1,'one probe on connect, then no poll outside the campus');
  assert.deepEqual(f.calls.find(c=>c.method==='POST').body,{kind:'s',given:'Ngọc',khoa:STUDENT.khoa},'own identity is written wherever the player stands');
  assert.ok(f.rows.length>0&&f.rows.every(r=>r.length===0),'no row reaches the renderer outside the campus');
  assert.equal(typeof f.gate(),'function');assert.equal(f.gate()(YARD.x,YARD.z),false,'viewer outside: gate closed even for a player in the yard');
  assert.equal(f.sync.state().campus,false);
  // Walking in: polled at once, rows pass, the gate opens only for players inside.
  f.move(YARD);await f.at(91000);
  assert.equal(f.gets(),2);assert.deepEqual(f.rows.at(-1),[{netId:7,kind:'a',name:ALUMNI.name,khoa:ALUMNI.khoa}]);
  assert.equal(f.gate()(YARD2.x,YARD2.z),true);assert.equal(f.gate()(STREET.x,STREET.z),false);assert.equal(f.gate()(GATE_OUT.x,GATE_OUT.z),false);
  assert.equal(f.gate()(NaN,0),false);assert.equal(f.sync.state().campus,true);
  // Inside, the 10–14 s cadence is unchanged.
  await f.run(92000,131000);const inside=f.gets()-2;assert.ok(inside>=2&&inside<=4,'polls while inside: '+inside);
  // Walking out: rows are dropped in the same second and polling stops again.
  const before=f.gets();f.move(STREET);await f.at(132000);
  assert.deepEqual(f.rows.at(-1),[]);assert.equal(f.gate()(YARD.x,YARD.z),false);
  await f.run(133000,200000);assert.equal(f.gets(),before);
  f.sync.dispose();assert.equal(f.gates.at(-1),null,'dispose removes the gate');
});
test('FB-NQID sync: a missing or broken position counts as outside the campus',async()=>{
  for(const pState of [null,{},{pos:{x:NaN,z:NaN}},{get pos(){throw Error('pos');}}]){
    const f=syncFixture({pState});await flush();await f.run(1000,30000);
    assert.equal(f.gets(),1);assert.ok(f.rows.every(r=>r.length===0));assert.equal(f.sync.state().campus,false);f.sync.dispose();
  }
  const f=syncFixture();f.sync.dispose();
  const broken=createNqIdSync({game:f.game,storage:memory(),now:()=>NOW,events:new EventTarget(),search:SEARCH,site(){throw Error('site');},setTimer:()=>({unref(){}}),clearTimer(){}});
  await broken.tick();await flush();assert.equal(broken.state().campus,false);broken.dispose();
});
test('FB-NQID sync: the server holding the own name sets one pending flag, cleared by any change, refusal or switch-off',async()=>{
  const flags=[],installation={state:()=>({disposed:false}),namePending:v=>flags.push(v)};
  const f=syncFixture({value:HELD,installation});f.setPending(true);await flush();await f.run(1000,4000);
  assert.deepEqual(flags,[true]);assert.equal(f.sync.state().pending,true);
  assert.doesNotMatch(JSON.stringify(f.sync.state()),/Vàng|Mỷ|name|given|khoa/);
  // Still pending on later polls: told once, never again.
  await f.run(5000,40000);assert.deepEqual(flags,[true]);
  // The admin allows it: the next poll clears the flag.
  f.setPending(false);await f.run(41000,60000);assert.deepEqual(flags,[true,false]);
  // Held again, then the player hides the name: nothing is pending for a row without a name.
  f.setPending(true);await f.run(61000,80000);assert.deepEqual(flags,[true,false,true]);
  f.identity.set({...HELD,share:false});await f.at(81000);assert.deepEqual(flags,[true,false,true,false]);
  await f.run(82000,100000);assert.deepEqual(flags,[true,false,true,false]);
  f.sync.dispose();
  // A refused name is not "pending"; a throwing listener never breaks the sync.
  const g=syncFixture({value:ALUMNI,installation:{state:()=>({disposed:false}),namePending(){throw Error('ui');}},answer:method=>method==='GET'?{ok:true,data:{enabled:true,self:null,ids:[]}}:{ok:false,status:400}});
  await flush();await g.run(1000,6000);assert.equal(g.sync.state().pending,false);assert.equal(g.sync.state().mode,'enabled');g.sync.dispose();
  // Switched off on the server while pending: the flag drops.
  const flags2=[];let off=false;
  const h=syncFixture({value:HELD,installation:{state:()=>({disposed:false}),namePending:v=>flags2.push(v)},
    answer:(method,body)=>off?{ok:false,status:503,error:'nq_id_off'}:{ok:true,data:{enabled:true,self:method==='POST'?body:{kind:'a',name:HELD.name,khoa:HELD.khoa},pending:true,ids:[]}}});
  await flush();await h.run(1000,4000);assert.deepEqual(flags2,[true]);off=true;await h.run(5000,30000);assert.deepEqual(flags2,[true,false]);h.sync.dispose();
});
test('FB-NQID new client, server with NQ_ID off: silent — no toast, no console noise, no write, one probe per ten minutes',async()=>{
  const noisy=[],native={error:console.error,warn:console.warn};console.error=(...a)=>noisy.push(a);console.warn=(...a)=>noisy.push(a);
  try{
    for(const response of [{ok:true,status:200,data:{enabled:false,ids:[]}},{ok:false,status:503,error:'nq_id_off',data:{error:'nq_id_off'}}]){
      const flags=[],f=syncFixture({answer:()=>response,installation:{state:()=>({disposed:false}),namePending:v=>flags.push(v)}});
      await flush();await f.run(1000,599000);
      assert.equal(f.calls.length,1,'one probe, then quiet for ten minutes');assert.equal(f.calls[0].method,'GET');
      await f.run(600000,1199000);assert.equal(f.calls.length,2);assert.ok(f.calls.every(c=>c.method==='GET'),'never a write');
      assert.equal(f.sync.state().mode,'disabled');assert.ok(f.rows.every(r=>r.length===0));
      assert.deepEqual(f.toasts,[]);assert.deepEqual(flags,[]);
      // The role can still be changed locally; still no write and no error surface.
      assert.equal(f.identity.set(ALUMNI).ok,true);await f.run(1200000,1210000);assert.ok(f.calls.every(c=>c.method==='GET'));
      const n=f.calls.length;assert.equal(await f.sync.report(7),false);assert.equal(f.calls.length,n,'a report is not sent to a server that is off');
      assert.deepEqual(f.toasts,[]);f.sync.dispose();
    }
    assert.deepEqual(noisy,[]);
  }finally{Object.assign(console,native);}
});

class Target{
  listeners=new Map();
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
  dispatchEvent(event){for(const fn of [...(this.listeners.get(event.type)??[])])fn(event);this['on'+event.type]?.(event);return true;}
}
const descendants=node=>[node,...(node.children??[]).flatMap(descendants)];
function dom(){
  const win=new Target(),doc=new Target();const focused=[];
  class Element extends Target{
    constructor(tag){super();Object.assign(this,{tagName:tag.toUpperCase(),children:[],style:{},dataset:{},attributes:{},textContent:'',value:'',className:'',hidden:false,disabled:false});}
    append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
    appendChild(node){this.append(node);return node;}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null;}
    setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);}
    getAttribute(key){return this.attributes[key]??null;}
    focus(){doc.activeElement=this;focused.push(this);}
    click(){if(!this.disabled)this.dispatchEvent({type:'click',preventDefault(){}});}
    querySelector(){return null;}
  }
  doc.body=new Element('body');doc.documentElement={lang:'vi'};doc.createElement=tag=>new Element(tag);doc.activeElement=doc.body;
  doc.querySelector=()=>null;doc.querySelectorAll=()=>[];doc.getElementById=()=>null;
  win.CustomEvent=class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}};win.navigator={maxTouchPoints:5};
  return {win,doc,focused,nodes:()=>descendants(doc.body)};
}
const heldLine=d=>d.nodes().find(node=>node.attributes?.['data-nq-pending']!==undefined||node.dataset?.nqPending!==undefined);
test('FB-NQID content: the pending line exists in vi and en, in calm words',()=>{
  const {vi,en}=TEXT.picker.pending;
  // LEGAL1 19/11/2026 (owner): names are no longer held for pre-review, so the line no longer says "review".
  assert.equal(vi,'Tên của bạn tạm thời chưa hiện với bạn khác. Vai và niên khóa vẫn hiện.');
  assert.equal(en,'Your name is not shown to other players for now. Your role and cohort still show.');
  for(const text of [vi,en])assert.doesNotMatch(text,/!|lỗi|cấm|vi phạm|từ chối|error|denied|banned|violation|rejected/i);
});
test('FB-NQID role picker shows one quiet pending line for the held name only, without an alert and without focusing a text field',()=>{
  for(const lang of ['vi','en']){
    let pending=true;const d=dom(),identity=createIdentity({storage:memory(),now:()=>NOW});
    assert.equal(identity.set({...HELD,share:true}).ok,true);
    const picker=createRolePicker({doc:d.doc,L:pair=>pair[lang],identity,now:()=>NOW,outfits:()=>null,pending:()=>pending});picker.open('panel');
    const line=heldLine(d);assert.ok(line);assert.equal(line.hidden,false);assert.equal(line.style.display,'block');
    assert.equal(line.textContent,TEXT.picker.pending[lang]);
    assert.equal(line.getAttribute('role'),null,'not an alert');assert.equal(line.getAttribute('aria-live'),null);assert.notEqual(line.style.color,'#9b2525');
    // A touch screen must not pop the keyboard: focus stays on the role button, never on an input.
    assert.ok(d.focused.length>0&&d.focused.every(node=>node.tagName==='BUTTON'),'only buttons were focused');assert.equal(d.doc.activeElement.getAttribute('data-role'),'alumni');
    const by=(key,value)=>d.nodes().find(node=>node.getAttribute?.(key)===value);
    // Typing a different name, hiding the name, or another role: the line is about the stored name only.
    const name=by('data-field','name');name.value='Vàng Thị Mai';name.dispatchEvent({type:'input'});assert.equal(line.hidden,true);
    name.value=HELD.name;name.dispatchEvent({type:'input'});assert.equal(line.hidden,false);
    by('data-field','share').click();assert.equal(line.hidden,true);by('data-field','share').click();assert.equal(line.hidden,false);
    by('data-role','guest').click();assert.equal(line.hidden,true);by('data-role','student').click();assert.equal(line.hidden,true);
    by('data-role','alumni').click();assert.equal(line.hidden,false);
    picker.close();pending=false;picker.open('panel');assert.equal(heldLine(d).hidden,true);assert.equal(heldLine(d).style.display,'none');picker.dispose();
  }
  // Default (no sync, NQ_ID off, old server): the line never shows; a throwing probe counts as "not pending".
  for(const opts of [{},{pending(){throw Error('probe');}}]){
    const d=dom(),identity=createIdentity({storage:memory(),now:()=>NOW});identity.set(ALUMNI);
    const picker=createRolePicker({doc:d.doc,identity,now:()=>NOW,outfits:()=>null,...opts});picker.open('panel');assert.equal(heldLine(d).hidden,true);picker.dispose();
  }
});
test('FB-NQID activities card carries the same pending line only when asked',()=>{
  for(const lang of ['vi','en']){
    const d=dom();d.doc.documentElement.lang=lang;
    const view=createNqView({doc:d.doc,win:d.win,content:tables.integration,interior:tables.interior,captions:{ceremony:{}},lang:()=>lang,onRole(){},onTasks(){},onUniform(){}});
    view.activities(ROLES,['tour'],{done:[],assignedSeat:null},tables.classroom,undefined,true);
    const line=heldLine(d);assert.ok(line);assert.equal(line.textContent,TEXT.picker.pending[lang]);assert.equal(line.tagName,'P');
    view.activities(ROLES,['tour'],{done:[],assignedSeat:null},tables.classroom);assert.equal(heldLine(d),undefined);
    view.dispose();
  }
});
