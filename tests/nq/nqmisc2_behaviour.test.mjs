await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const {installNq}=await import('../../js/nq/index.js');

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
    click(){if(!this.disabled)this.dispatchEvent({type:'click'});}
    toBlob(fn){fn(new Blob(['fixture'],{type:'image/png'}));}
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() {
      const state={fillStyle:'',font:''};
      return this.ctx ??= new Proxy(state, {get:(target,key)=>key in target?target[key]
        :key==='measureText'?s=>({width:[...s].length*(parseFloat(/(\d+(?:\.\d+)?)px/.exec(target.font)?.[1]??'16')*.5)})
        :key==='fillText'?(text,x,y)=>{drawn.push({text,x,y,canvas:this,fill:target.fillStyle,font:target.font});}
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
  doc.querySelectorAll=s=>descendants(doc.body).filter(node=>s.split(',').some(selector=>{
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector);
    if(data)return node.getAttribute?.('data-'+data[1])!=null&&(!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    if(selector.trim().startsWith('.'))return node.className?.split(/\s+/).includes(selector.trim().slice(1));
    return selector.includes('aria-modal')&&node.attributes?.['aria-modal']==='true';
  }));
  doc.querySelector=s=>s.includes('aria-modal')?descendants(doc.body).find(node=>node.attributes?.['aria-modal']==='true')??null:doc.find(s);
  win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  win.navigator={maxTouchPoints:0};win.URL={createObjectURL:()=> 'blob:fixture',revokeObjectURL(){}};
  return {win,doc,drawn,nodes:()=>descendants(doc.body)};
}
function host({at, search='?nq2011=1&nq2011sync=0', restored=true, inside=true}) {
  const old=Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,globalThis[key]]));
  const d=dom(), {win,doc}=d;
  globalThis.window=win;globalThis.document=doc;globalThis.CustomEvent=win.CustomEvent;
  globalThis.location=win.location={hostname:'localhost',search:'?qa=1&nq2011=1'};win.__hp={};
  let now=at, adapter=null;const toasts=[];
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  if(restored)storage.setItem('hp3d.nq.visit.v1',JSON.stringify({v:1,started:true,done:{gate:true},exhibits:[],seat:false,board:false,badgeAt:null}));
  storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier:1,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:inside?SITE.yard.centre.x:0,y:2,z:inside?SITE.yard.centre.z:0},yaw:0,mounted:null},world:{colliders:[]},net:{},
    ui:{toast:(text,ms)=>toasts.push({text,ms})},releaseKeys(){},dismountNow(){},place(){},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  return {...d,game,toasts,storage,advance:ms=>now+=ms,frame:()=>hooks.emit('frame',.016,now/1000,game),
    install:()=>installNq(game,{win,doc,storage,now:()=>now,THREE,AudioContext:null,search,loadSync:null}),
    clock:()=>d.nodes().find(node=>node.dataset?.nqClock)?.children[0].textContent??null,
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,value]of Object.entries(old))globalThis[key]=value;}};
}
const NOW=Date.parse('2026-11-20T11:20:20+07:00');
const fire=(h,detail)=>h.win.dispatchEvent(new h.win.CustomEvent('hp3d:nq',{detail}));
const modal=(h,key='nqReader')=>{const n=h.doc.createElement('section');n.dataset[key]='1';h.doc.body.append(n);return n;};
const {createTeacherTalk}=await import('../../js/nq/teachers/talk.js');
const {createFlowers}=await import('../../js/nq/teachers/flowers.js');
const {createNqNametag}=await import('../../js/nq/role/nametag.js');
const {createNqInteractions}=await import('../../js/nq/world/interactions.js');
const {anchorsFrom}=await import('../../js/nq/world/entrances.js');
const {yardLayout}=await import('../../js/nq/yard/decor.js');
const {createDoorSigns}=await import('../../js/nq/world/door_signs.js');
const {createKeepsake}=await import('../../js/nq/visit/keepsake.js');
const {createNqView}=await import('../../js/nq/glue/view.js');
const tables=await import('../../js/nq/glue/content.js');
const {ROLES}=await import('../../js/nq/role/picker.js');
const teacherJson=(await import('../../content/nq/teachers.json',{with:{type:'json'}})).default;
const {setLang}=await import('../../js/i18n.js');

for(const restored of [false,true])test(`NQMISC2 #2 campus spawn counts gate once; restored=${restored}`,async()=>{
 const h=host({at:NOW,restored});let api;
 try{api=await h.install();await api.ready;assert.equal(api.progress().steps[0].done,true);assert.equal(api.progress().count,1);
  assert.equal(h.toasts.length,restored?0:1);for(let i=0;i<20;i++){h.advance(6000);h.frame();}assert.equal(h.toasts.length,restored?0:1);
  fire(h,{type:'photo_taken'});assert.equal(api.progress().count,2);assert.equal(JSON.parse(h.storage.getItem('hp3d.nq.visit.v1')).started,true);
 }finally{await api?.dispose();h.restore();}
});
for(const arrival of ['teleport','side-gate','room-exit'])test('NQMISC2 #2 live '+arrival+' starts passport before the next fact',async()=>{
 const h=host({at:NOW,restored:false,inside:false});let api;
 try{api=await h.install();await api.ready;assert.equal(api.progress().count,0);assert.equal(h.toasts.length,0);
  if(arrival==='room-exit'){assert.equal(await api.qa.enter('nq_hanh_lang'),true);api.tick(NOW);await api.qa.leave();}
  else {Object.assign(h.game.pState.pos,SITE.yard.centre);if(arrival==='side-gate')h.frame();}
  fire(h,{type:'photo_taken'});h.frame();assert.equal(api.progress().steps[0].done,true);assert.equal(api.progress().steps[6].done,true);
  assert.equal(h.toasts.length,1);for(let i=0;i<3;i++){h.advance(5200);h.frame();}assert.equal(h.toasts.filter(t=>/cổng/i.test(t.text)).length,1);assert.equal(h.toasts.filter(t=>/ảnh/i.test(t.text)).length,1);
 }finally{await api?.dispose();h.restore();}
});

test('NQMISC2 #3 tasks, stall, passport and badge share one deferred FIFO with current locale',async()=>{
 const h=host({at:NOW,search:'?nq2011=1&nq2011sync=0&nq2011ceremony=flowers'});let api;
 try{api=await h.install();await api.ready;const card=modal(h);
  fire(h,{type:'role_task',task:'tour'});
  const stall=yardLayout(SITE).stalls[0];Object.assign(h.game.pState.pos,stall);
  hooks.interactions(h.game.pState.pos,h.game).find(x=>x.kind==='nq:stall').run();fire(h,{type:'photo_taken'});
  assert.deepEqual(h.toasts,[],'all NQ notices defer');assert.equal(api.progress().count,2);
  // The actual host UI remains usable by non-NQ callers while NQ is modal.
  h.game.ui.toast('outside NQ');assert.equal(h.toasts.length,1);h.toasts.length=0;
  setLang('en');card.remove();h.frame();assert.equal(h.toasts.length,1);assert.match(h.toasts[0].text,/Completed:/);
  h.advance(5199);h.frame();assert.equal(h.toasts.length,1);h.advance(1);h.frame();assert.equal(h.toasts.length,2);assert.match(h.toasts[1].text,/bouquet/i);
  h.advance(5200);h.frame();assert.equal(h.toasts.length,3);assert.match(h.toasts[2].text,/photo/i);
  const other=modal(h);fire(h,{type:'badge_earned'});await new Promise(r=>setImmediate(r));assert.equal(h.toasts.length,3);
  await api.dispose();other.remove();h.advance(6000);api.tick(NOW+60000);assert.equal(h.toasts.length,3);
 }finally{await api?.dispose();h.restore();}
});

test('NQMISC2 #3 salute and task completion cannot overwrite one another',async()=>{
 const h=host({at:NOW,search:'?nq2011=1&nq2011sync=0&nq2011ceremony=flag'});let api;
 try{api=await h.install();await api.ready;Object.assign(h.game.pState.pos,{x:SITE.flagpole.x+7,z:SITE.flagpole.z});h.frame();
  assert.equal(api.qa.yardAct(),true);assert.equal(h.toasts.length,1);assert.match(h.toasts[0].text,/chào cờ/i);
  fire(h,{type:'role_task',task:'flag'});assert.equal(h.toasts.length,1);h.advance(5200);h.frame();assert.equal(h.toasts.length,2);
  h.advance(5200);h.frame();assert.equal(h.toasts.length,3);assert.match(h.toasts[2].text,/Hoàn thành/);
 }finally{await api?.dispose();h.restore();}
});

for(const t of teacherJson.teachers)for(const role of ['student','alumni','guest'])test(`NQMISC2 #4 ${t.id}/${role} has five original bilingual lines and cycles without repeats`,()=>{
 const {doc}=dom(),flowers=createFlowers({storage:null,now:()=>NOW,teacherIds:teacherJson.teachers.map(x=>x.id)});let language='vi';
 const talk=createTeacherTalk({document:doc,L:p=>p[language],content:teacherJson,flowers});
 try{const rows=t[role==='student'?'greet':role];assert.ok(rows?.length>=5);for(const l of ['vi','en'])assert.equal(new Set(rows.map(x=>x[l])).size,rows.length);
  talk.show({teacherId:t.id,role});const first=talk.root.querySelector('p').textContent,seen=[];
  for(let i=0;i<rows.length;i++){seen.push(talk.root.querySelector('p').textContent);descendants(talk.root).find(n=>n.tagName==='BUTTON'&&n.textContent===teacherJson.ui.next.vi).click();}
  assert.equal(new Set(seen).size,rows.length);assert.equal(talk.root.querySelector('p').textContent,first);
  language='en';talk.refreshLocale();assert.equal(talk.root.querySelector('p').textContent,rows[0].en);
 }finally{talk.dispose();}
});

test('NQMISC2 #6 facing stall A wins ahead of the nearer greeter, only in range',()=>{
 const anchors=anchorsFrom(SITE,{stalls:yardLayout(SITE).stalls}),stall=anchors.stalls[0],a=yardLayout(SITE).stalls[0].yaw*Math.PI/180;
 const player={pos:{x:stall.x+2.7*Math.sin(a),z:stall.z+2.7*Math.cos(a)},yaw:a+Math.PI};let claims=0;
 const world=createNqInteractions({enabled:true,anchors,strings:tables.world,decorOn:()=>true,flowers:{claim(){claims++;}}});
 try{const get=()=>world.provider(player.pos,{pState:player}).find(x=>x.kind==='nq:stall');
  const offered=get(),greeterDistance=2.7-1.65;assert.ok(offered.d<greeterDistance);offered.run();assert.equal(claims,1);
  player.yaw=a;assert.ok(get().d>greeterDistance,'looking away leaves normal distance ordering');
  player.pos.x+=20;assert.equal(get(),undefined);world.dispose();assert.deepEqual(world.provider(player.pos,{pState:player}),[]);
 }finally{world.dispose();}
});

test('NQMISC2 #7 own tag fades below bloom at night without repaints, stays readable, locale repaints once',()=>{
 const {doc,drawn}=dom(),parent=new THREE.Group();let night=0,lang='vi';
 const tag=createNqNametag({THREE,parent,night:()=>night,lang:()=>lang,now:()=>NOW,makeCanvas:()=>doc.createElement('canvas')});
 const record={role:'student',name:'Minh An',khoa:'2024–2027',at:NOW};
 try{tag.update(record,true,3);const sprite=parent.children[0],texture=sprite.material.map,version=texture.version;assert.equal(sprite.material.color.r,1);
  let last=1;for(const n of [.001,.01,.02,.039,.04,.1,.25,.5,.75,1]){night=n;tag.update(record,true,3);assert.ok(sprite.material.color.r<=last);last=sprite.material.color.r;if(n>.04)assert.ok(last*1.18<.87,'below bloom whenever the pass is enabled');}
  assert.ok(last*1.18<.87);assert.ok(last>=.7,'readable linear brightness');assert.equal(texture.version,version,'no canvas churn for lighting');
  lang='en';tag.update(record,true,3);assert.equal(texture.version,version+1);assert.ok(drawn.some(r=>/Grade/.test(r.text)));
  night=0;tag.update(record,true,3);assert.equal(sprite.material.color.r,1);tag.update(record,false,3);assert.equal(parent.children.length,0);
 }finally{tag.dispose();}
});

test('NQMISC2 #9 door and yard signs repaint the same atlas after a live locale switch',async()=>{
 const {doc,drawn}=dom();let lang='vi';const signs=createDoorSigns({anchors:anchorsFrom(SITE,{stalls:yardLayout(SITE).stalls}),lang:()=>lang,createCanvas:()=>doc.createElement('canvas')});
 try{await signs.ready;const map=signs.mesh.material.map,version=map.version;assert.ok(drawn.some(r=>/Quầy hoa/.test(r.text)));drawn.length=0;
  lang='en';signs.sync();assert.equal(signs.mesh.material.map,map);assert.equal(map.version,version+1);assert.ok(drawn.some(r=>/flower/i.test(r.text)));
  for(let i=0;i<100;i++)signs.sync();assert.equal(map.version,version+1);
 }finally{signs.dispose();}
});

test('NQMISC2 #9 open activities and keepsake labels/image repaint without reload',async()=>{
 const h=host({at:NOW});let api;
 try{api=await h.install();await api.ready;h.nodes().find(n=>n.dataset.nqControl==='tasks').click();
  assert.equal(h.nodes().find(n=>n.dataset.nqPanel==='tasks').querySelector('h2').textContent,tables.integration.tasks.vi);
  setLang('en');h.frame();assert.equal(h.nodes().find(n=>n.dataset.nqPanel==='tasks').querySelector('h2').textContent,tables.integration.tasks.en);
  const card=createKeepsake({doc:h.doc,win:h.win,lang:()=>h.doc.documentElement.lang,getYear:()=>2026});let urls=0,revokes=0;
  h.win.URL={createObjectURL:()=> 'blob:fixture-'+(++urls),revokeObjectURL(){revokes++;}};
  try{await card.open();const root=h.nodes().find(n=>n.dataset.nqKeepsake),img=root.querySelector('img'),first=img.src;
   setLang('vi');await card.refreshLocale();assert.notEqual(img.src,first);assert.equal(revokes,1);assert.equal(root.querySelector('h2').textContent,'Thẻ kỷ niệm ngày về trường');
   assert.equal(card.isOpen(),true);card.close();assert.equal(revokes,2);
  }finally{card.dispose();}
 }finally{await api?.dispose();h.restore();}
});

test('NQMISC2 #3 adapter supports the real host ESM namespace without mutating it',async()=>{
 const h=host({at:NOW});let api;
 const ui=await import('data:text/javascript,export const calls=[];export function toast(text){calls.push(text)}');
 h.game.ui=ui;Object.freeze(h.game);
 try{api=await h.install();await api.ready;assert.equal(h.game.ui,ui);const card=modal(h);fire(h,{type:'role_task',task:'tour'});assert.deepEqual(ui.calls,[]);
  card.remove();h.frame();assert.equal(ui.calls.length,1);assert.match(ui.calls[0],/Hoàn thành/);
 }finally{await api?.dispose();h.restore();ui.calls.length=0;}
});

test('NQMISC2 #9 live setLang also replaces seasonal signs, frees their atlas, and translates the chalk header',async()=>{
 const h=host({at:NOW,search:'?nq2011=1&nq2011sync=0&nq2011ceremony=flag'});let api;
 try{api=await h.install();await api.ready;const signs=h.game.scene.getObjectByName('nq_yard_atlas'),map=signs.material.map,chalk=h.game.scene.getObjectByName('nq_yard_messages').material.map.image;let freed=0;map.addEventListener('dispose',()=>freed++);h.drawn.length=0;
  setLang('en');h.frame();assert.equal(freed,1);assert.notEqual(h.game.scene.getObjectByName('nq_yard_atlas').material.map,map);
  assert.equal(h.drawn.filter(r=>r.canvas===chalk&&r.text===tables.classroom.header.en).length,1,'one chalk repaint');assert.ok(h.drawn.some(r=>r.text==='Flowers of thanks'));
  const current=h.game.scene.getObjectByName('nq_yard_atlas').material.map;for(let i=0;i<100;i++)h.frame();assert.equal(h.game.scene.getObjectByName('nq_yard_atlas').material.map,current);
  assert.equal(h.drawn.filter(r=>r.canvas===chalk&&r.text===tables.classroom.header.en).length,1,'no per-frame chalk repaint');
  assert.equal(h.nodes().find(n=>n.dataset.nqClassphoto==='panel').getAttribute('aria-label'),'Take a class photo');
 }finally{await api?.dispose();h.restore();}
});
