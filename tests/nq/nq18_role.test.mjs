import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const NOW = Date.parse('2026-11-20T00:30:00+07:00');
const JAN = Date.parse('2027-01-01T00:00:00+07:00');
const JUN = Date.parse('2027-06-15T00:00:00+07:00');
const ROLE_KEY = 'hp3d.nq.role.v1', TASK_KEY = 'hp3d.nq.roletasks.v1';
async function loadOrStub(path, stub) {
  const url = new URL(path, import.meta.url);
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return stub;
    throw error;
  }
}
function memoryStorage(initial = {}) {
  const rows = new Map(Object.entries(initial));
  return {rows, reads:0, writes:0, removes:0,
    getItem(key) { this.reads++; return rows.get(key) ?? null; },
    setItem(key, value) { this.writes++; rows.set(key, value); },
    removeItem(key) { this.removes++; rows.delete(key); }};
}
class Events {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { for (const fn of [...this.listeners.get(event.type) ?? []]) fn(event); return true; }
  fire(detail) { this.dispatchEvent({type:'hp3d:nq',detail}); }
  count() { return [...this.listeners.values()].reduce((n, s) => n+s.size,0); }
}
const THREE = await import('three');
const ui = await import('../../js/shared/ui_text.js');
const {L} = await import('../../js/nq/contract.js');
const {SITE} = await import('../../js/nq/site.js');
const effects = {storage:0, listeners:0, timers:0, dom:0};
const watched = ['localStorage','window','document','setTimeout','setInterval'];
const descriptors = new Map(watched.map(key => [key,Object.getOwnPropertyDescriptor(globalThis,key)]));
const globalKeys = Reflect.ownKeys(globalThis);
const probeStorage = {getItem(){effects.storage++;return null;},setItem(){effects.storage++;},removeItem(){effects.storage++;}};
const probeWindow = {addEventListener(){effects.listeners++;},removeEventListener(){effects.listeners++;}};
try {
  Object.defineProperty(globalThis,'localStorage',{value:probeStorage,configurable:true});
  Object.defineProperty(globalThis,'window',{value:probeWindow,configurable:true});
  Object.defineProperty(globalThis,'document',{value:{createElement(){effects.dom++;return {};},addEventListener(){effects.listeners++;}},configurable:true});
  for (const name of ['setTimeout','setInterval']) Object.defineProperty(globalThis,name,{value:()=>{effects.timers++;return 0;},configurable:true});
  var identityModule = await loadOrStub('../../js/nq/role/identity.js',{
    parseKhoa:()=>({ok:true}),createIdentity:()=>({get:()=>null,set:()=>({ok:true}),clear(){}}),NQ18_EVENT_TYPES:{}});
  var pickerModule = await loadOrStub('../../js/nq/role/picker.js',{shouldPromptOnEnter:()=>false,createRolePicker:()=>({open(){},close(){},dispose(){}})});
  var nametagModule = await loadOrStub('../../js/nq/role/nametag.js',{createNqNametag:()=>({update:()=>false,dispose(){},stats:()=>({})})});
  var tasksModule = await loadOrStub('../../js/nq/role/tasks.js',{createRoleTasks:()=>({start(){},stop(){},available:()=>[],progress:()=>({}),dutyHold:()=>false,metTeacher:()=>false,classroomWelcome:()=>false,alumniLinesFor:()=>false})});
} finally {
  for (const [key,descriptor] of descriptors) { if (descriptor) Object.defineProperty(globalThis,key,descriptor); else delete globalThis[key]; }
}
const keysAfterImports = Reflect.ownKeys(globalThis);
const {parseKhoa,createIdentity} = identityModule;
const {createRolePicker,shouldPromptOnEnter} = pickerModule;
const {createNqNametag} = nametagModule;
const {createRoleTasks} = tasksModule;
const stringsPath = new URL('../../content/nq/roles.json',import.meta.url);
const strings = existsSync(stringsPath) ? JSON.parse(readFileSync(stringsPath,'utf8')) : {};

test('NQ18 rejects an overlong school cohort before any other assertion', () => {
  assert.equal(parseKhoa('1990–1997', NOW, 'alumni').ok, false, 'NQ18: years length 7 must be rejected');
});
test('NQ18 identity stores exactly the private schema', () => {
  const storage=memoryStorage(), identity=createIdentity({storage,now:()=>NOW});
  identity.set({role:'alumni',name:'NGUYỄN VĂN AN',khoa:'1990-1993'});
  assert.deepEqual(Object.keys(JSON.parse(storage.getItem('hp3d.nq.role.v1')) ?? {}).sort(), ['at','khoa','name','role','share'], 'NQ18: stored keys');
  assert.deepEqual(identity.get(),{role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993',share:true,at:NOW});
});
test('NQ18 imports change no global, storage, DOM, listener or timer', () => {
  assert.deepEqual(effects,{storage:0,listeners:0,timers:0,dom:0});
  assert.deepEqual(keysAfterImports,globalKeys);
});

const cases = [
  ['',NOW,'student',{ok:false,code:'khoa_required'}], ['  ',NOW,'alumni',{ok:false,code:'khoa_required'}],
  ['1990 - 1993',NOW,'alumni',{ok:true,khoa:'1990–1993'}],
  ['1990–1997',NOW,'alumni',{ok:false,code:'length'}],
  ['1990–1991',NOW,'alumni',{ok:false,code:'length'}],
  ['1919–1922',NOW,'alumni',{ok:false,code:'range'}],
  ['1920–1923',NOW,'alumni',{ok:false,code:'too_old'}],
  ['2027–2030',NOW,'student',{ok:false,code:'not_started'}],
  ['2026–2029',NOW,'student',{ok:true,khoa:'2026–2029',grade:10}],
  ['2026–2029',NOW,'alumni',{ok:false,code:'future'}],
  ['1990—1993',NOW,'alumni',{ok:false,code:'format'}],
  ['１９９０–１９９３',NOW,'alumni',{ok:false,code:'format'}],
  ['1990/1993',NOW,'alumni',{ok:false,code:'format'}],
  ['1990–1993 trailing',NOW,'alumni',{ok:false,code:'format'}],
  ['1990–1993',NOW,'student',{ok:false,code:'past'}],
  ['2024–2027',JAN,'student',{ok:true,khoa:'2024–2027',grade:12}],
  ['2024–2027',JAN,'alumni',{ok:false,code:'future'}],
  ['2024–2027',JUN,'alumni',{ok:true,khoa:'2024–2027'}],
  ['2024–2027',JUN,'student',{ok:true,khoa:'2024–2027',grade:12}],
  ['2023–2026',Date.parse('2026-09-04T16:59:59Z'),'student',{ok:true,khoa:'2023–2026',grade:12}],
  ['2023–2026',Date.parse('2026-09-04T17:00:00Z'),'student',{ok:false,code:'past'}],
  ['invalid',NOW,'guest',{ok:true}], [undefined,NOW,'student',{ok:false,code:'khoa_required'}],
  [1990,NOW,'alumni',{ok:false,code:'format'}],
  ['1990–1994',NOW,'alumni',{ok:false,code:'length'}],
  ['1990–1989',NOW,'alumni',{ok:false,code:'length'}],
  ['2023–2026',JAN,'alumni',{ok:true,khoa:'2023–2026'}],
  ['2025–2028',NOW,'student',{ok:true,khoa:'2025–2028',grade:11}],
  ['1990–1993',NaN,'alumni',{ok:false,code:'invalid_time'}]
];
test('NQ18 cohort grammar, lengths and VN January/June/September school boundaries', () => {
  for (const [input,at,role,expected] of cases) assert.deepEqual(parseKhoa(input,at,role),expected,JSON.stringify([input,at,role]));
});
test('NQ18 invalid and corrupt identities, atomic validation and defensive snapshots', () => {
  const storage=memoryStorage(), emitted=[]; let at=NOW;
  const identity=createIdentity({storage,now:()=>at,emit:e=>emitted.push(e)});
  assert.equal(identity.get(),null); assert.equal(shouldPromptOnEnter(identity),true);
  for (const raw of ['{','null','[]','{}','{"role":"other","at":1}','{"role":"guest","at":"x"}','{"role":"alumni","at":1,"khoa":"bad"}']) {
    storage.rows.set(ROLE_KEY,raw);assert.equal(identity.get(),null,raw);
  }
  storage.rows.delete(ROLE_KEY);
  assert.deepEqual(identity.set({role:'other'}),{ok:false,code:'role'});
  assert.deepEqual(identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1997'}),{ok:false,code:'length'});
  assert.equal(storage.writes,0);assert.deepEqual(emitted,[]);
  assert.deepEqual(identity.set({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027'}),{ok:true});
  const saved=storage.getItem(ROLE_KEY),snapshot=identity.get();snapshot.role='guest';
  at+=1000;assert.deepEqual(identity.set({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027'}),{ok:true});
  assert.equal(storage.getItem(ROLE_KEY),saved);assert.equal(emitted.length,1);
  assert.equal(shouldPromptOnEnter(identity),false);
  assert.deepEqual(identity.set({role:'guest',khoa:'anything'}),{ok:true});
  assert.deepEqual(identity.get(),{role:'guest',at});
  assert.deepEqual(emitted,[{type:'role_set',role:'student'},{type:'role_set',role:'guest'}]);
  identity.clear();identity.clear();assert.equal(identity.get(),null);
  assert.equal(shouldPromptOnEnter(identity),true);
  assert.deepEqual(emitted.at(-1),{type:'role_set',role:null});
  assert.ok(Object.isFrozen(identityModule.NQ18_EVENT_TYPES));
  assert.deepEqual(identityModule.NQ18_EVENT_TYPES,{role_set:'role_set',role_task:'role_task'});
});
test('NQ18 persistent reload and cohort changes emit only the role and retain no extra fields', () => {
  const storage=memoryStorage(),emitted=[];let at=NOW;
  const identity=createIdentity({storage,now:()=>at,emit:e=>emitted.push(e)});
  identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993'});at++;
  identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'1991 - 1994',birthYear:1975,id:'discard'});
  assert.deepEqual(emitted,[{type:'role_set',role:'alumni'},{type:'role_set',role:'alumni'}]);
  const reload=createIdentity({storage,now:()=>JAN});
  assert.deepEqual(reload.get(),{role:'alumni',name:'Nguyễn Văn An',khoa:'1991–1994',share:true,at});
  const saved=storage.getItem(ROLE_KEY);
  assert.deepEqual(identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'2026–2029'}),{ok:false,code:'future'});
  assert.equal(storage.getItem(ROLE_KEY),saved);assert.equal(emitted.length,2);
  for(const extra of [{role:'guest',at:NOW,name:'X'},{role:'guest',at:NOW,khoa:'1990–1993'},{role:'alumni',at:NOW,khoa:'1990-1993'}]){
    storage.rows.set(ROLE_KEY,JSON.stringify(extra));assert.equal(reload.get(),null);
  }
  const invalid=createIdentity({storage:memoryStorage(),now:()=>NaN});
  assert.deepEqual(invalid.set({role:'guest'}),{ok:false,code:'invalid_time'});
});
test('NQ18 throwing storage and unavailable default storage fall back to memory', () => {
  for (const broken of [null,{getItem(){throw Error('read');}},{getItem(){return null;},setItem(){throw Error('write');},removeItem(){throw Error('remove');}}]) {
    const identity=createIdentity({storage:broken,now:()=>NOW});
    assert.deepEqual(identity.set({role:'alumni',name:'Nguyễn Văn An',khoa:'1990-1993'}),{ok:true});
    assert.deepEqual(identity.get(),{role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993',share:true,at:NOW});
    identity.clear();assert.equal(identity.get(),null);
  }
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('denied');}});
    const identity=createIdentity({now:()=>NOW});identity.set({role:'guest'});assert.equal(identity.get().role,'guest');
  } finally { if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage; }
});

class Element extends Events {
  constructor(tag,doc){super();this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.style={};this.attributes={};this.value='';this.hidden=false;this.disabled=false;this.textContent='';}
  appendChild(child){child.parentNode=this;this.children.push(child);return child;}
  append(...children){for(const child of children)this.appendChild(child);}
  removeChild(child){this.children=this.children.filter(x=>x!==child);child.parentNode=null;}
  remove(){this.parentNode?.removeChild(this);}
  setAttribute(key,value){this.attributes[key]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  focus(){this.ownerDocument.activeElement=this;}
  contains(child){return this===child||this.children.some(c=>c.contains(child));}
  click(){this.dispatchEvent({type:'click',target:this,preventDefault(){}});}
}
function fakeDocument(){const doc=new Events();doc.createElement=tag=>new Element(tag,doc);doc.body=doc.createElement('body');doc.activeElement=doc.body;return doc;}
const elements = root => [root,...root.children.flatMap(elements)];
test('NQ18 picker requires name and years, is accessible, compact, validates inline and restores focus', () => {
  const doc=fakeDocument(), opener=doc.createElement('button');doc.body.append(opener);opener.focus();
  const storage=memoryStorage(),identity=createIdentity({storage,now:()=>NOW}),done=[];
  const picker=createRolePicker({doc,L,strings,identity,onDone:r=>done.push(r)});
  assert.equal(doc.count(),0);picker.open('first');picker.open('first');
  let all=elements(doc.body),dialog=all.find(e=>e.getAttribute('role')==='dialog');
  assert.ok(dialog);assert.equal(dialog.getAttribute('aria-modal'),'true');
  assert.ok(dialog.contains(doc.activeElement));
  assert.ok(/(?:min\(|100%|100vw|calc\()/.test(dialog.style.width));
  const roleButtons=all.filter(e=>e.getAttribute('data-role'));
  assert.deepEqual(roleButtons.map(e=>e.getAttribute('data-role')),['student','alumni','guest']);
  const input=all.find(e=>e.getAttribute('data-field')==='year'),name=all.find(e=>e.getAttribute('data-field')==='name');assert.ok(input);assert.ok(name);assert.equal(all.filter(e=>e.tagName==='INPUT').length,2);name.value='NGUYỄN VĂN AN';
  assert.equal(input.inputMode,'numeric');assert.equal(input.maxLength,9);assert.equal(input.type,'text');
  const save=all.find(e=>e.getAttribute('data-action')==='save');assert.ok(save);
  roleButtons[1].click();input.value='1990–1997';save.click();
  assert.equal(identity.get(),null);assert.equal(done.length,0);
  const error=all.find(e=>e.getAttribute('role')==='alert');assert.equal(error.textContent,L(strings.errors.length).replace('{span}','3'));
  for(const [value,code] of [['bad','format'],['1919–1922','range'],['2026–2029','future']]){
    input.value=value;save.click();assert.equal(error.textContent,L(strings.errors[code]).replace('{founded}','1920'));
  }
  roleButtons[0].click();input.value='1990–1993';save.click();assert.equal(error.textContent,L(strings.errors.past));
  roleButtons[1].click();input.value='1990-1993';save.click();
  assert.equal(identity.get().khoa,'1990–1993');assert.equal(done.length,1);assert.equal(done[0].name,'Nguyễn Văn An');assert.equal(doc.activeElement,opener);
  assert.equal(doc.body.children.length,1);assert.equal(doc.count(),0);
  picker.open('panel');all=elements(doc.body);assert.equal(all.find(e=>e.getAttribute('data-field')==='year').value,'1990–1993');
  all.find(e=>e.getAttribute('data-role')==='guest').click();
  {const rb=all.filter(e=>e.getAttribute('data-role'));assert.deepEqual(rb.map(e=>e.getAttribute('data-selected')),['false','false','true']);assert.notEqual(rb[2].style.background,rb[0].style.background);}
  assert.equal(elements(doc.body).filter(e=>e.tagName==='INPUT'&&!e.hidden&&!e.parentNode.hidden).length,0);
  all.find(e=>e.getAttribute('data-action')==='save').click();assert.equal(identity.get().role,'guest');assert.equal(identity.get().khoa,undefined);
  picker.open('panel');let prevented=0;doc.dispatchEvent({type:'keydown',key:'Escape',preventDefault(){prevented++;}});
  assert.equal(doc.body.children.length,1);assert.equal(doc.activeElement,opener);assert.ok(prevented>0);
  picker.open('panel');all=elements(doc.body);const first=all.find(e=>e.getAttribute('data-role')==='student');first.focus();
  const close=all.find(e=>e.getAttribute('data-action')==='close');
  doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:true,preventDefault(){}});assert.equal(doc.activeElement,close);
  doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:false,preventDefault(){}});assert.equal(doc.activeElement,first);
  all.find(e=>e.getAttribute('data-action')==='close').click();assert.equal(doc.count(),0);
  picker.open('panel');const detached=elements(doc.body);picker.dispose();picker.dispose();
  assert.equal(doc.count(),0);assert.equal(doc.body.children.length,1);assert.ok(detached.every(e=>e.count()===0));
  picker.open('first');assert.equal(doc.body.children.length,1);
});
test('NQ18 picker localises with injected L and never mutates identity on cancel', () => {
  const doc=fakeDocument(),identity=createIdentity({storage:memoryStorage(),now:()=>NOW});
  const picker=createRolePicker({doc,L:obj=>L(obj,'en'),strings,identity});
  picker.open('first');assert.ok(elements(doc.body).some(e=>e.textContent===strings.picker.title.en));
  picker.close();assert.equal(identity.get(),null);assert.equal(shouldPromptOnEnter(identity),true);picker.dispose();
});

function canvasFixture(){const draws=[];const ctx={clearRect(){},fillRect(){},beginPath(){},roundRect(){},rect(){},fill(){},stroke(){},measureText(s){return {width:s.length*parseInt(this.font.match(/(\d+)px/)[1])*0.5};},fillText(text,x,y,maxW){draws.push({text,x,y,maxW,stack:new Error().stack,font:this.font,width:this.measureText(text).width});}};return {draws,canvas:{width:0,height:0,getContext:()=>ctx}};}
test('NQ18 local nametag uses one sprite and typed NFC drawing, with exact ownership', () => {
  const parent=new THREE.Group(),fixture=canvasFixture();
  const tag=createNqNametag({THREE,parent,lang:'vi',makeCanvas:()=>fixture.canvas});
  assert.equal(parent.children.length,0);assert.equal(tag.update({role:'guest'},true),false);
  assert.equal(tag.update({role:'student',at:NOW},false),false);
  assert.equal(tag.update({role:'student',at:NOW},true),true);assert.equal(parent.children.length,1);
  const sprite=parent.children[0];assert.equal(sprite.isSprite,true);assert.equal(sprite.parent,parent);assert.equal(sprite.position.y,2.25);
  assert.equal(fixture.canvas.width,512);assert.equal(fixture.canvas.height,160);assert.equal(sprite.material.isSpriteMaterial,true);assert.equal(sprite.material.map.isCanvasTexture,true);
  assert.equal(fixture.draws.at(-1).text,'Học sinh NQ');assert.match(fixture.draws.at(-1).font,/system-ui/);
  let disposedTextures=0,disposedMaterials=0;sprite.material.map.addEventListener('dispose',()=>disposedTextures++);sprite.material.addEventListener('dispose',()=>disposedMaterials++);
  const track=()=>{const s=parent.children[0];s.material.map.addEventListener('dispose',()=>disposedTextures++);s.material.addEventListener('dispose',()=>disposedMaterials++);};
  const count=fixture.draws.length;tag.update({role:'student',at:NOW+1,name:undefined},true);assert.equal(fixture.draws.length,count);
  tag.update({role:'alumni',name:'Nguyễn Văn An',khoa:'1990-1993',at:NOW},true);assert.equal(parent.children[0],sprite);
  assert.equal(fixture.draws.at(-1).text,'Cựu học sinh NQ · khóa 1990–1993');
  tag.update({role:'alumni',at:NOW},true);assert.equal(fixture.draws.at(-1).text,'Cựu học sinh NQ');
  tag.update({role:'alumni',name:'Nguyễn Văn An',khoa:'a name',at:NOW},true);assert.equal(fixture.draws.at(-1).text,'Cựu học sinh NQ');
  for(const draw of fixture.draws){assert.equal(draw.text,draw.text.normalize('NFC'));assert.match(draw.stack,/drawUiText/);assert.ok(draw.y>=32&&draw.y<=128);assert.ok(draw.maxW<=480);assert.ok(draw.width<=480);assert.ok(Number(draw.font.match(/(\d+)px/)[1])>=24);}
  assert.throws(()=>ui.drawUiText(fixture.canvas.getContext('2d'),'plain',0,0),TypeError);
  tag.update(null,true);assert.equal(parent.children.length,0);assert.equal(disposedTextures,1);assert.equal(disposedMaterials,1);
  tag.update({role:'student'},true);track();tag.update({role:'student'},false);
  tag.update({role:'alumni'},true);track();tag.dispose();tag.dispose();
  assert.equal(disposedTextures,3);assert.equal(disposedMaterials,3);assert.equal(parent.children.length,0);
  assert.equal(tag.stats().textures,0);assert.equal(tag.stats().materials,0);assert.equal(tag.stats().sprites,0);
  assert.equal(tag.stats().disposedTextures,3);assert.equal(tag.stats().disposedMaterials,3);
  assert.equal(tag.update({role:'student'},true),false);
});
test('NQ18 English nametag and no-year welcomes are typed and content-owned', () => {
  const fixture=canvasFixture(),parent=new THREE.Group(),tag=createNqNametag({THREE,parent,lang:'en',makeCanvas:()=>fixture.canvas});
  tag.update({role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993'},true);assert.equal(fixture.draws.at(-1).text,strings.nametag.alumniYears.en.replace('{khoa}','1990–1993'));tag.dispose();
  const identity={get:()=>({role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993',share:true,at:NOW})};
  const tasks=createRoleTasks({identity,now:()=>NOW,storage:memoryStorage(),lang:'en'});
  assert.equal(ui.isUiText(tasks.classroomWelcome()),true);
  assert.equal(ui.uiPlain(tasks.classroomWelcome()),strings.classroom.years.en.replace('{khoa}','1990–1993'));
});
test('NQ18 nametag language changes redraw once and guest/outside updates allocate nothing', () => {
  let language='vi',canvases=0;
  const fixture=canvasFixture(),parent=new THREE.Group();
  const tag=createNqNametag({THREE,parent,lang:()=>language,makeCanvas:()=>{canvases++;return fixture.canvas;}});
  tag.update({role:'guest'},true);tag.update(null,true);tag.update({role:'student'},false);
  assert.equal(canvases,0);tag.update({role:'student'},true);language='en';tag.update({role:'student'},true);
  assert.equal(fixture.draws.length,2);assert.equal(fixture.draws.at(-1).text,strings.nametag.student.en);
  tag.update({role:'student'},true);assert.equal(fixture.draws.length,2);assert.equal(canvases,1);tag.dispose();
});

const anchors={flagpole:{x:0,z:0},duty_board:{x:1,z:1},plant:{x:10,z:0}};
const seatRows=[{id:'c'},{id:'a'},{id:'b'}];
function taskFixture(role='student',extra={}){let at=NOW,pos={x:0,z:0,cell:'nq_lop_hoc'};const storage=memoryStorage(),events=new Events(),emitted=[];
  const identity=createIdentity({storage:memoryStorage(),now:()=>at,emit:detail=>events.fire(detail)});identity.set({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{})});
  const tasks=createRoleTasks({identity,now:()=>at,storage,events,emit:detail=>emitted.push(detail),getPos:()=>pos,anchors,seats:seatRows,...extra});
  return {tasks,identity,storage,events,emitted,setTime(v){at=v;},setPos(v){pos=v;}};
}
test('NQ18 per-role availability, typed welcome, exact teacher titles and guest exclusion', () => {
  for(const [role,expected] of [['student',['flag','seat','duty','drum']],['alumni',['visit','reunion','old_class']],['guest',['tour','flowers']]]){
    const f=taskFixture(role);assert.deepEqual(f.tasks.available(),expected);f.tasks.start();
    if(role==='alumni'){
      assert.equal(ui.isUiText(f.tasks.classroomWelcome()),true);assert.equal(ui.uiPlain(f.tasks.classroomWelcome()),'Chào mừng khóa 1990–1993 về thăm lớp');
      for(const id of ['nq_t01','nq_t02','nq_t03','nq_t04']){const lines=f.tasks.alumniLinesFor(id);assert.deepEqual(lines,strings.alumniLines[id].map(row=>L(row)));assert.equal(lines.length,2);}
      assert.equal(f.tasks.alumniLinesFor('other'),false);
      assert.equal(f.identity.set({role:'alumni',name:'Nguyễn Văn An'}).code,'khoa_required');assert.equal(ui.uiPlain(f.tasks.classroomWelcome()),L(strings.classroom.years).replace('{khoa}','1990–1993'));
    }else{assert.equal(f.tasks.classroomWelcome(),false);assert.equal(f.tasks.alumniLinesFor('nq_t01'),false);}
    if(role==='guest'){
      assert.equal(f.tasks.metTeacher('nq_t01'),false);assert.equal(f.tasks.dutyHold('duty_board',10,{...anchors.duty_board,cell:'nq_lop_hoc'}),false);
      for(const detail of [{type:'badge_earned'},{type:'ceremony_phase',phase:'flag'},{type:'gate_enter'}])f.events.fire(detail);
      assert.deepEqual(f.emitted,[]);assert.deepEqual(f.tasks.progress().done,[]);
      // NQQA1: the guest's own two activities can be finished; a seat never earns a student/alumni task.
      f.events.fire({type:'seat',cell:'nq_lop_hoc',seatId:'a'});f.events.fire({type:'seat',cell:'nq_lop_hoc',seatId:'a'});
      assert.deepEqual(f.tasks.progress().done,['tour']);assert.deepEqual(f.emitted.map(row=>row.task),['tour']);
    }f.tasks.stop();assert.equal(f.events.count(),0);
  }
});
test('NQ18 flag radius, exact NQ00 seat fields and deterministic daily assignment', () => {
  const f=taskFixture();f.tasks.start();f.tasks.start();assert.equal(f.events.count(),1);
  f.setPos({x:25.001,z:0});f.events.fire({type:'ceremony_phase',phase:'flag'});assert.equal(f.emitted.length,0);
  f.setPos({x:25,z:0});f.events.fire({type:'ceremony_phase',phase:'gather'});assert.equal(f.emitted.length,0);
  f.events.fire({type:'ceremony_phase',phase:'flag'});f.events.fire({type:'ceremony_phase',phase:'flag'});
  assert.deepEqual(f.emitted,[{type:'role_task',task:'flag',day:'2026-11-20'}]);
  const p=f.tasks.progress(),assigned=p.assignedSeat;assert.ok(['a','b','c'].includes(assigned));
  const second=taskFixture('student',{seats:[...seatRows].reverse()});assert.equal(second.tasks.progress().assignedSeat,assigned);
  const wrong=['a','b','c'].find(id=>id!==assigned);
  for(const detail of [{type:'seat',cell:'nq_hoi_truong',seatId:assigned},{type:'seat',cell:'nq_lop_hoc',seatId:wrong},{type:'seat',cell:'nq_lop_hoc',seat:assigned}])f.events.fire(detail);
  assert.equal(f.emitted.length,1);f.events.fire({type:'seat',cell:'nq_lop_hoc',seatId:assigned});f.events.fire({type:'seat',cell:'nq_lop_hoc',seatId:assigned});
  assert.equal(f.emitted.filter(e=>e.task==='seat').length,1);
  const saved=JSON.parse(f.storage.getItem(TASK_KEY));assert.deepEqual(Object.keys(saved).sort(),['day','done']);assert.deepEqual(saved.done,['flag','seat']);
  p.done.push('duty');assert.equal(f.tasks.progress().done.includes('duty'),false);
  f.tasks.stop();f.tasks.stop();assert.equal(f.events.count(),0);f.events.fire({type:'badge_earned'});assert.equal(f.emitted.length,2);
});
test('NQ18 duty requires both bounded holds, resets outside, and fires once on each of three VN days', () => {
  const f=taskFixture();f.tasks.start();const p={...anchors.duty_board,cell:'nq_lop_hoc'},w={...anchors.plant,cell:'world'};
  for(let day=0;day<3;day++){
    f.setTime(NOW+day*86400000);assert.deepEqual(f.tasks.progress().done,[]);
    assert.equal(f.tasks.dutyHold('duty_board',2,p),false);
    assert.equal(f.tasks.dutyHold('duty_board',2,{...p,x:3.001}),false);
    assert.equal(f.tasks.dutyHold('duty_board',1,p),false);
    assert.equal(f.tasks.progress().duty.duty_board,1);
    assert.equal(f.tasks.dutyHold('duty_board',2,{...p,cell:'nq_hoi_truong'}),false);
    assert.equal(f.tasks.progress().duty.duty_board,0);
    for(const dt of [-1,NaN,Infinity])assert.equal(f.tasks.dutyHold('duty_board',dt,p),false);
    assert.equal(f.tasks.dutyHold('unknown',3,p),false);
    f.tasks.dutyHold('duty_board',1.5,p);f.tasks.dutyHold('duty_board',1.5,p);
    f.tasks.dutyHold('duty_water',2,w);assert.equal(f.emitted.length,day);
    f.tasks.dutyHold('duty_water',1,{...w,x:12});assert.equal(f.emitted.length,day+1);
    f.tasks.dutyHold('duty_board',10,p);f.tasks.dutyHold('duty_water',10,w);assert.equal(f.emitted.length,day+1);
    assert.equal(f.tasks.progress().duty.duty_board,3);assert.equal(f.tasks.progress().duty.duty_water,3);
  }
  assert.deepEqual(f.emitted.map(e=>e.day),['2026-11-20','2026-11-21','2026-11-22']);
  assert.ok(f.emitted.every(e=>e.type==='role_task'&&e.task==='duty'));
  f.tasks.stop();assert.equal(f.events.count(),0);f.setTime(NOW+3*86400000);assert.equal(f.tasks.dutyHold('duty_board',3,p),false);assert.equal(f.emitted.length,3);
});
test('NQ18 duty never combines days or identities and reload retains completed tasks only', () => {
  const f=taskFixture();f.tasks.start();const p={...anchors.duty_board,cell:'nq_lop_hoc'},w={...anchors.plant,cell:'world'};
  f.tasks.dutyHold('duty_board',3,p);f.setTime(Date.parse('2026-11-20T17:00:00Z'));f.tasks.dutyHold('duty_water',3,w);assert.equal(f.emitted.length,0);
  f.identity.set({role:'guest'});f.identity.set({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027'});f.tasks.dutyHold('duty_board',3,p);assert.equal(f.emitted.length,0);
  f.tasks.dutyHold('duty_water',3,w);assert.equal(f.emitted.length,1);
  const reload=createRoleTasks({identity:f.identity,now:()=>Date.parse('2026-11-20T17:00:00Z'),storage:f.storage,events:f.events,emit:e=>f.emitted.push(e),anchors,seats:seatRows});
  f.tasks.stop();reload.start();reload.dutyHold('duty_board',3,p);reload.dutyHold('duty_water',3,w);assert.equal(f.emitted.length,1);reload.stop();assert.equal(f.events.count(),0);
});
test('NQ18 alumni flows use badge/seat and accept only the four role ids', () => {
  const f=taskFixture('alumni');f.tasks.start();assert.equal(f.tasks.metTeacher('real-person'),false);
  f.events.fire({type:'seat',cell:'nq_hoi_truong'});assert.equal(f.emitted.length,0);
  for(let i=0;i<2;i++){f.events.fire({type:'badge_earned',badgeId:'visit'});f.tasks.metTeacher('nq_t01');f.events.fire({type:'seat',cell:'nq_lop_hoc'});}
  assert.deepEqual(f.emitted.map(e=>e.task),['visit','reunion','old_class']);
  assert.ok(f.emitted.every(e=>Object.keys(e).sort().join(',')==='day,task,type'));f.tasks.stop();assert.equal(f.tasks.metTeacher('nq_t02'),false);
});
test('NQ18 corrupt/throwing progress storage, defaults and bus callback are safe', () => {
  for(const raw of ['{','null','{"day":"2026-11-20","done":["bogus"]}','{"day":"2026-11-19","done":["flag"]}']){
    const f=taskFixture('student',{storage:memoryStorage({[TASK_KEY]:raw})});assert.deepEqual(f.tasks.progress().done,[]);f.tasks.stop();
  }
  const broken={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  const f=taskFixture('alumni',{storage:broken});f.tasks.start();f.events.fire({type:'badge_earned'});f.events.fire({type:'badge_earned'});assert.equal(f.emitted.length,1);f.tasks.stop();
  const events=new Events(),emitted=[];events.CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};events.addEventListener('hp3d:nq',e=>emitted.push(e.detail));
  const identity=createIdentity({storage:memoryStorage(),now:()=>NOW});identity.set({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027'});
  const tasks=createRoleTasks({identity,now:()=>NOW,storage:memoryStorage(),events,getPos:()=>SITE.flagpole});
  tasks.start();events.fire({type:'ceremony_phase',phase:'flag'});assert.equal(emitted.filter(e=>e.type==='role_task').length,1);tasks.stop();assert.equal(events.count(),1);
});
test('NQ18 start/stop owns exactly one listener and schedules no timers', () => {
  let timers=0;const timeout=globalThis.setTimeout,interval=globalThis.setInterval;
  const f=taskFixture();
  try {
    globalThis.setTimeout=globalThis.setInterval=()=>{timers++;return 0;};
    for(let i=0;i<3;i++){f.tasks.start();f.tasks.start();assert.equal(f.events.count(),1);f.tasks.stop();f.tasks.stop();assert.equal(f.events.count(),0);}
  } finally {globalThis.setTimeout=timeout;globalThis.setInterval=interval;}
  assert.equal(timers,0);
  const guest=taskFixture('guest');guest.tasks.start();const p={...anchors.duty_board,cell:'nq_lop_hoc'},w={...anchors.plant,cell:'world'};
  for(let i=0;i<3;i++){guest.setTime(NOW+i*86400000);guest.tasks.dutyHold('duty_board',3,p);guest.tasks.dutyHold('duty_water',3,w);guest.tasks.metTeacher('nq_t01');guest.events.fire({type:'badge_earned'});}
  assert.deepEqual(guest.emitted,[]);guest.tasks.stop();assert.equal(guest.events.count(),0);
});
test('NQ18 content pairs are nonempty NFC with identical placeholders and no extra personal fields', () => {
  let pairs=0;
  function visit(node){if(!node||typeof node!=='object')return;if('vi'in node||'en'in node){pairs++;for(const lang of ['vi','en']){assert.equal(typeof node[lang],'string');assert.ok(node[lang].trim());assert.equal(node[lang],node[lang].normalize('NFC'));}const vars=s=>[...s.matchAll(/\{([a-z_]+)\}/g)].map(m=>m[1]).sort();assert.deepEqual(vars(node.vi),vars(node.en));}else for(const value of Object.values(node))visit(value);}
  visit(strings);assert.ok(pairs>=35);assert.deepEqual(Object.keys(strings.alumniLines).sort(),['nq_t01','nq_t02','nq_t03','nq_t04']);
  for(const id of ['student','alumni','guest'])assert.ok(strings.roles[id]);
  for(const id of ['flag','seat','duty','drum','visit','reunion','old_class','tour','flowers']){assert.ok(strings.activities[id].title);assert.ok(strings.activities[id].hint);}
});
