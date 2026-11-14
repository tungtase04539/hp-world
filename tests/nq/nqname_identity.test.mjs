await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createIdentity,NQ_RULES,NAME_POLICY}=await import('../../js/nq/role/identity.js');
const {createRolePicker}=await import('../../js/nq/role/picker.js');
const {checkBoardText}=await import('../../js/shared/board_text.js');
const strings=JSON.parse(readFileSync(new URL('../../content/nq/roles.json',import.meta.url),'utf8'));
const board=JSON.parse(readFileSync(new URL('../../content/nq/board_templates.json',import.meta.url),'utf8'));
const NOW=Date.parse('2026-11-14T12:00:00+07:00'),KEY='hp3d.nq.role.v1';
function storage(){const rows=new Map();return {rows,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};}
const student={role:'student',name:'  TRẦN THỊ BÍCH NGỌC ',khoa:'2024–2027'};
const alumni={role:'alumni',name:'Nguyễn Hoàng Phương Thảo Anh',khoa:'1990–1993'};
test('NQNAME identity requires names and years, canonical keys, share and private events',()=>{
  const store=storage(),events=[],id=createIdentity({storage:store,now:()=>NOW,emit:e=>events.push(e)});
  assert.deepEqual(id.set({role:'student'}),{ok:false,code:'name_required'});
  assert.deepEqual(id.set({...student,khoa:''}),{ok:false,code:'khoa_required'});assert.equal(store.rows.size,0);assert.deepEqual(events,[]);
  const badClock=createIdentity({storage:null,now:()=>NaN,emit:e=>events.push(e)});
  assert.equal(badClock.set({role:'student',khoa:'bad'}).code,'name_required');
  assert.equal(badClock.set({...student,khoa:'bad'}).code,'format');
  assert.equal(badClock.set({...student,khoa:''}).code,'khoa_required');
  assert.equal(badClock.set(student).code,'invalid_time');assert.deepEqual(events,[]);
  assert.ok(id.set(student).ok);assert.deepEqual(id.get(),{role:'student',name:'Trần Thị Bích Ngọc',khoa:'2024–2027',at:NOW});
  assert.deepEqual(Object.keys(JSON.parse(store.rows.get(KEY))).sort(),['at','khoa','name','role']);
  id.set(student);assert.equal(events.length,1);id.get().name='changed';assert.equal(id.get().name,'Trần Thị Bích Ngọc');
  id.set(alumni);assert.deepEqual(Object.keys(id.get()).sort(),['at','khoa','name','role','share']);assert.equal(id.get().share,true);
  id.set({...alumni,share:false});assert.equal(id.get().share,false);id.set({...alumni,name:'Nguyễn Văn An',share:false});assert.equal(events.length,4);
  assert.equal(id.set({...alumni,share:'false'}).ok,false);
  id.set({role:'guest',name:'ignored',khoa:'ignored',share:true});assert.deepEqual(id.get(),{role:'guest',at:NOW});
  assert.deepEqual(events.map(e=>Object.keys(e).sort()),events.map(()=>['role','type']));assert.doesNotMatch(JSON.stringify(events),/Nguyễn|Ngọc|name|given/);
});
test('NQNAME decode rejects legacy, noncanonical, blocked and malformed records; caches once per raw',()=>{
  const store=storage();let calls=0;
  const moderate=s=>{calls++;return checkBoardText(s,{freeSay:true,schoolNames:board.schoolNames});};
  const id=createIdentity({storage:store,now:()=>NOW,moderate});
  const valid={...alumni,at:NOW,share:true};
  for(const row of [{role:'student',at:NOW},{role:'alumni',khoa:'1990–1993',at:NOW},{...valid,name:'Chủ Tịch Nam'},{...valid,name:'nguyễn văn an'},{...valid,khoa:'1990-1993'},{...valid,share:1},{...student,at:NOW,share:true},{role:'guest',at:NOW,name:'An Bình'},{role:'guest',at:NOW,share:false},{...valid,extra:1}]) {
    store.rows.set(KEY,JSON.stringify(row));assert.equal(id.get(),null,JSON.stringify(row));
  }
  store.rows.set(KEY,JSON.stringify(valid));calls=0;for(let i=0;i<100;i++)assert.ok(id.get());assert.equal(calls,1);
  store.rows.set(KEY,JSON.stringify({...valid,name:'Nguyễn Văn An'}));id.get();assert.equal(calls,2);
  assert.ok(Object.isFrozen(NQ_RULES));assert.ok(Object.isFrozen(NQ_RULES.legacySpan));assert.ok(Object.isFrozen(NAME_POLICY));
});
test('NQNAME graduated student reprompts with draft, custom pack storage and clear hook survive storage errors',()=>{
  const store=storage();let at=NOW,clears=0;
  const id=createIdentity({storage:store,now:()=>at,onClear:()=>clears++});id.set(student);
  at=Date.parse('2027-09-05T00:00:00+07:00');assert.equal(id.get(),null);assert.deepEqual(id.draft(),{name:'Trần Thị Bích Ngọc',khoa:'2024–2027'});
  id.clear();assert.equal(clears,1);assert.equal(id.get(),null);assert.equal(id.draft(),null);
  const custom=createIdentity({storage:store,storageKey:'pack.role',rules:{...NQ_RULES,gradeSpan:4,firstGrade:6},now:()=>NOW});
  assert.ok(custom.set({...student,khoa:'2023–2027'}).ok);assert.ok(store.rows.has('pack.role'));assert.equal(store.rows.has(KEY),false);
  for(const broken of [null,{getItem(){throw Error('read');}},{getItem(){return null;},setItem(){throw Error('write');},removeItem(){throw Error('remove');}}]) {
    const id=createIdentity({storage:broken,now:()=>NOW});assert.ok(id.set(alumni).ok);assert.equal(id.get().name,alumni.name);id.clear();assert.equal(id.get(),null);
  }
});
class Events {
  listeners=new Map();addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}removeEventListener(k,f){this.listeners.get(k)?.delete(f);}dispatchEvent(e){for(const f of this.listeners.get(e.type)??[])f(e);}count(){return [...this.listeners.values()].reduce((n,s)=>n+s.size,0);}
}
class Element extends Events {
  constructor(tag,doc){super();Object.assign(this,{tagName:tag.toUpperCase(),ownerDocument:doc,children:[],attributes:{},style:{},value:'',hidden:false,disabled:false,textContent:''});}
  appendChild(c){c.parentNode=this;this.children.push(c);return c;}remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return this.attributes[k]??null;}focus(){this.ownerDocument.activeElement=this;}click(){if(!this.disabled)this.dispatchEvent({type:'click',preventDefault(){}});}
}
const walk=e=>[e,...e.children.flatMap(walk)];
function fixture(opts={}) {
  const doc=new Events();doc.createElement=t=>new Element(t,doc);doc.body=doc.createElement('body');doc.activeElement=doc.body;
  const id=opts.identity??createIdentity({storage:null,now:()=>NOW}),done=[];
  const picker=createRolePicker({doc,identity:id,now:()=>NOW,outfits:()=>null,onDone:r=>done.push(r),...opts});picker.open();
  const all=()=>walk(doc.body),by=(k,v)=>all().find(e=>e.getAttribute(k)===v),field=k=>by('data-field',k),choose=r=>by('data-role',r).click(),save=()=>by('data-action','save').click();
  return {doc,id,picker,all,by,field,choose,save,done};
}
test('NQNAME picker required fields, all P6 messages and focus use one neutral blocked text',()=>{
  const f=fixture();f.choose('student');const name=f.field('name'),year=f.field('year');
  assert.equal(name.maxLength,60);assert.equal(name.required,true);assert.equal(year.required,true);assert.equal(name.autocomplete,'off');assert.equal(name.autocapitalize,'words');assert.equal(name.spellcheck,false);assert.equal(year.maxLength,9);
  const rows=[['','2024','student','name_required'],['A','2024','student','name_length'],['An','2024','student','name_words'],['Nguyễn 😀','2024','student','name_chars'],['Đ.M Văn','2024','student','name_blocked'],['Chủ Tịch Nam','2024','student','name_blocked'],['Test Test','2024','student','name_blocked'],['Nguyễn Văn An','','student','khoa_required'],['Nguyễn Văn An','bad','student','format'],['Nguyễn Văn An','1919–1922','student','range'],['Nguyễn Văn An','2024–2026','student','length'],['Nguyễn Văn An','2027','student','not_started'],['Nguyễn Văn An','2023','student','past'],['Nguyễn Văn An','2024','alumni','future'],['Nguyễn Văn An','1935','alumni','too_old']];
  for(const [n,y,r,code]of rows) {
    f.choose(r);name.value=n;year.value=y;f.save();const error=f.all().find(e=>e.getAttribute('role')==='alert');
    const expected=strings.errors[code].vi.replace('{founded}','1920').replace('{span}','3').replace('{minStart}','1936');
    assert.equal(error.textContent,expected,code);assert.equal(error.hidden,false,code);assert.equal(f.doc.activeElement,code.startsWith('name_')?name:year,code);assert.equal(f.doc.activeElement.getAttribute('aria-invalid'),'true');
  }
  f.picker.dispose();assert.equal(f.doc.count(),0);
});
test('NQNAME picker grade hint, share, clear, draft, focus trap, localization and 44px controls',()=>{
  const f=fixture();f.choose('student');f.field('name').value=student.name;f.field('year').value='2024';f.field('year').dispatchEvent({type:'input'});
  assert.ok(f.all().some(e=>e.textContent==='→ 2027 · Lớp 12'));assert.equal(f.field('share').hidden,true);assert.equal(f.field('share').style.display,'none','inline display must not override the hidden attribute');
  f.save();assert.equal(f.id.get().name,'Trần Thị Bích Ngọc');assert.equal(f.done[0].name,'Trần Thị Bích Ngọc');assert.equal(f.doc.count(),0);
  f.picker.open('panel');assert.equal(f.field('name').value,'Trần Thị Bích Ngọc');f.choose('alumni');assert.equal(f.field('share').style.display,'block');assert.equal(f.field('share').getAttribute('aria-pressed'),'true');f.field('share').click();f.field('year').value='1990';f.save();assert.equal(f.id.get().share,false);
  f.picker.open('panel');assert.equal(f.field('share').getAttribute('aria-pressed'),'false');
  for(const e of f.all().filter(e=>['INPUT','BUTTON'].includes(e.tagName)))assert.ok(parseInt(e.style.minHeight)>=44,e.tagName);
  const first=f.by('data-role','student'),last=f.by('data-action','close');first.focus();f.doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:true,preventDefault(){}});assert.equal(f.doc.activeElement,last);f.doc.dispatchEvent({type:'keydown',key:'Tab',shiftKey:false,preventDefault(){}});assert.equal(f.doc.activeElement,first);
  f.by('data-action','clear').click();assert.equal(f.id.get(),null);assert.ok(f.all().some(e=>e.textContent===strings.picker.cleared.vi));assert.equal(f.by('data-action','clear').hidden,true);
  f.choose('guest');assert.equal(f.field('name').hidden,true);assert.equal(f.field('year').hidden,true);f.save();assert.deepEqual(Object.keys(f.id.get()).sort(),['at','role']);f.picker.dispose();assert.equal(f.doc.count(),0);
  const en=fixture({L:p=>p.en});en.choose('student');en.save();assert.ok(en.all().some(e=>e.textContent===strings.errors.name_required.en));en.picker.dispose();
  const draft=fixture({identity:{get:()=>null,draft:()=>({name:'Nguyễn Văn An',khoa:'2023–2026'}),set:()=>({ok:false,code:'past'}),clear(){}}});assert.equal(draft.field('name').value,'Nguyễn Văn An');assert.equal(draft.field('year').value,'2023–2026');draft.picker.dispose();
});
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
  count() { return [...this.listeners.values()].reduce((n,set)=>n+set.size,0); }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function privacyHost({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
  const old = Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const win = new Target(), doc = new Target(), drawn = [], toasts = [], frames = [];
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; }
    append(...nodes) { for (const node of nodes) { node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() { return this.ctx ??= new Proxy({measureText:s=>({width:[...s].length*12}),fillText:(s)=>drawn.push(s),strokeText:s=>drawn.push(s)}, {get:(target,key)=>key in target?target[key]:key.startsWith('create')?()=>({addColorStop(){}}):()=>{}}); }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelector=s=>doc.find(s);
  globalThis.window=win; globalThis.document=doc;
  globalThis.CustomEvent=win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  globalThis.location=win.location={hostname:publicHost?'example.org':'localhost',search:'?qa=1&nq2011=1'};
  win.__hp={};
  let now=at, adapter=null;
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  if(role)storage.setItem('hp3d.nq.role.v1',JSON.stringify({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{}),at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},world:{colliders:[]},net:{nqBoardApi:async()=>({ok:true,data:{enabled:false,entries:[]}}),social:{trust:()=>({caps:{freeSay:true,readFree:true}})}},
    ui:{toast:text=>toasts.push(text)},releaseKeys(){},dismountNow(){this.pState.mounted=null;},
    place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  const renderer={toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(scene){frames.push(scene);}};
  const event=(type,extra={})=>({type,preventDefault(){},stopPropagation(){},...extra});
  const click=node=>{if(!node)throw Error('missing UI control');node.dispatchEvent(event('click'));};
  return {game,win,doc,storage,values,drawn,toasts,frames,THREE,now:()=>now,advance:ms=>now+=ms,setNow:ms=>now=ms,
    get adapter(){return adapter;},render:()=>adapter?.render(renderer),frame:()=>hooks.emit('frame',.016,now/1000,game),
    nodes:()=>descendants(doc.body),click,submit:form=>form.dispatchEvent(event('submit')),
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}
  };
}

test('NQNAME alumni board wall and QA state serialize no name',async()=>{
  const source=readFileSync(new URL('../../js/nq/glue/install.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/role:identity\.get\(\),tasks/);assert.match(source,/hasName:!!r\.name/);
  const h=privacyHost({at:NOW}),events=[],requests=[];let api;
  h.win.addEventListener('hp3d:nq',e=>events.push(e.detail));
  h.game.net.nqBoardApi=async(_method,body)=>{if(body)requests.push(body);return {ok:true,data:{enabled:true,entries:[]}};};
  const {createInstallation}=await import('../../js/nq/glue/install.js');
  const act=async id=>{assert.ok(api.qa.walkTo(id));assert.ok(await api.qa.act(id));};
  try {
    api=await createInstallation(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE,AudioContext:null,search:'?nq2011=1&nq2011sync=1',loadSync:()=>import('../../js/nq/board/sync.js')});await api.ready;
    assert.deepEqual(api.state().role,{role:'alumni',khoa:'1990–1993',share:true,hasName:true});
    await api.qa.enter('nq_lop_hoc');await act('write_board');h.submit(h.nodes().find(n=>n.name==='board-form'));
    h.click(h.nodes().find(n=>n.className?.includes('nqBoardClose')));await api.qa.leave();
    await api.qa.enter('nq_hanh_lang');await act('wall');h.submit(h.nodes().find(n=>n.tagName==='FORM'));
    await new Promise(resolve=>setImmediate(resolve));
    assert.ok(h.values.has('hp3d.nq.board.v1'));assert.ok(h.values.has('hp3d.nq.wall.v1'));
    const external={state:api.state(),events,requests,board:JSON.parse(h.values.get('hp3d.nq.board.v1')),wall:JSON.parse(h.values.get('hp3d.nq.wall.v1'))};
    assert.doesNotMatch(JSON.stringify(external),/Nguyễn|Van An|given|"name"/);
    assert.ok(requests.length>=2,'actual board and wall synchronization bodies');
    // Photo wiring acts on the live local sprite, and leaves its texture alone.
    api.tick(NOW);let tag;h.game.player.group.traverse(n=>{if(n.isSprite&&n.material.map?.image?.height===160)tag=n;});assert.ok(tag);
    h.game.photoMode={};api.tick(NOW+1);assert.equal(tag.visible,false);
  } finally {await api?.dispose();h.restore();}
});

test('NQNAME OFF main bootstrap and unconditional graph never reach identity code or policy',async()=>{
  const {parse}=await import('../../tools/gfx/patch_audit.mjs'),{posix}=await import('node:path');
  const seen=new Set(),queue=['js/main.js','js/nq/flag.js','js/net/nametags.js','js/club_world.js','js/ui/tour-postcard.js','js/phone/quan.js','js/interior/place_text.js','js/interior/shop4.js','js/interior/scene.js'];
  while(queue.length){const file=queue.pop();if(seen.has(file))continue;seen.add(file);const ast=parse(readFileSync(new URL('../../'+file,import.meta.url),'utf8'));for(const n of ast.body)if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)&&n.source?.value.startsWith('.')){const next=posix.normalize(posix.join(posix.dirname(file),n.source.value));if(/\.[cm]?js$/.test(next))queue.push(next);else seen.add(next);}}
  for(const file of ['js/shared/person_name.js','content/nq/name_policy.json'])assert.equal(seen.has(file),false,file);
  assert.equal(seen.has('js/shared/school_year.js'),true,'NQNAMENET uses shared gradeOf');
  assert.deepEqual([...seen].filter(f=>f.startsWith('js/nq/')),['js/nq/flag.js']);
  assert.match(readFileSync(new URL('../../js/main.js',import.meta.url),'utf8'),/import\('\.\/nq\/flag\.js'\)\.then\(f => f\.nqEnabled\(location\.search\) \? import\('\.\/nq\/index\.js'\)/);
});
