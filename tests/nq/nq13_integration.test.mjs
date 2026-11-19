await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');

class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
  count() { return [...this.listeners.values()].reduce((n,set)=>n+set.size,0); }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function host({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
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

const hooks=await import('../../js/gamehooks.js');
const {SITE}=await import('../../js/nq/site.js');
const {yardLayout}=await import('../../js/nq/yard/decor.js');
const entryURL=new URL('../../js/nq/index.js',import.meta.url);
const entry=await import(entryURL).catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND' && error.url===entryURL.href)return null;throw error;});

async function install(h,extra={}) {
  return entry?.installNq(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE:h.THREE,AudioContext:null,search:'?nq2011=1',...extra});
}
async function action(api,id) { assert.equal(api.qa.walkTo(id),true,'approach '+id); assert.equal(await api.qa.act(id),true,'act '+id); }
async function link(api,cell) { const a=api.state().actions.find(a=>a.act==='cell_link'&&a.point.o.to===cell); assert.ok(a,'link '+cell); await action(api,a.id); }

test('NQ13 full visit awards the badge exactly once',async()=>{
  const h=host(),badges=[];h.win.addEventListener('hp3d:nq',e=>{if(e.detail.type==='badge_earned')badges.push(e.detail);});let api;
  try {
    api=await install(h);
    if(api) {
      await api.ready;
      const run=async(kind,at)=>{h.game.place(at.x,at.z,0);const row=hooks.interactions(at,h.game).find(row=>row.kind===kind);assert.ok(row,kind);await row.run();};
      await run('nq:gate',SITE.gateWalkways[0]);
      h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);h.frame();
      await run('nq:stall',yardLayout(SITE).stalls[0]);
      await run('nq:d1',SITE.d1);
      await link(api,'nq_truyen_thong');
      for(const row of api.state().actions.filter(a=>a.act==='view_exhibit').slice(0,5))await action(api,row.id);
      await link(api,'nq_hanh_lang');await link(api,'nq_lop_hoc');
      await action(api,api.state().actions.find(a=>a.act==='sit').id);await api.qa.act('stand');
      await action(api,'write_board');h.submit(h.nodes().find(node=>node.name==='board-form'));
      h.click(h.nodes().find(node=>node.className?.includes('nqBoardClose')));
      await action(api,'teacher');
      const teachers=JSON.parse(fs.readFileSync(new URL('../../content/nq/teachers.json',import.meta.url)));
      const teacher=teachers.teachers.find(row=>row.id==='nq_t01');
      assert.ok(h.nodes().some(node=>teacher.alumni.some(pair=>node.textContent===pair.vi)),'uses NQ08 alumni copy');
      h.click(h.nodes().find(node=>node.tagName==='BUTTON'&&node.textContent===teachers.ui.give.vi));
      h.advance(800);h.render(); // GESTURE1 owner decision: flower state commits at the 0.8 s hand-over.
      h.click(h.nodes().find(node=>node.tagName==='BUTTON'&&node.textContent===teachers.ui.close.vi));
      await link(api,'nq_hanh_lang');await link(api,'nq_hoi_truong');
      await action(api,api.state().actions.find(a=>a.act==='watch_show').id);
      h.render();h.advance(65000);h.render();h.render();
      await api.qa.leave();
      // NQA34: no standalone photo prompt; the class photo reports the step (capture itself: nqtt3 + nqa34 tests).
      h.game.place(SITE.photo.x,SITE.photo.z,0);assert.equal(hooks.interactions(SITE.photo,h.game).some(row=>row.kind==='nq:photo'),false);
      for(let k=0;k<2;k++)h.win.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'photo_taken',spot:'nq_class_photo'}}));h.frame();
      assert.equal(api.progress().count,7);
    }
    assert.equal(badges.length,1,'NQ13: full visit must award the badge exactly once');
  } finally {await api?.dispose();h.restore();}
});

test('NQ13 default-off main bootstrap imports the flag only until explicitly enabled',async()=>{
  const flags=await import('../../js/nq/flag.js');
  assert.equal(typeof flags.NQ_DEFAULT,'boolean');assert.equal(flags.NQ_SYNC_DEFAULT,true);
  const OFF=[['',false,false],['?nq2011=0',false,false],['?nq2011=yes',false,false],['?nq2011=1&nq2011=0',false,false],['?nq2011=1',true,true],['?nq2011sync=1',false,false],['?nq2011=1&nq2011sync=0',true,false],['?nq2011=1&nq2011sync=1',true,true]];
  const ON=[['',true,true],['?nq2011=0',false,false],['?nq2011=yes',true,true],['?nq2011=1&nq2011=0',true,true],['?nq2011=1',true,true],['?nq2011sync=1',true,true],['?nq2011=1&nq2011sync=0',true,false],['?nq2011=1&nq2011sync=1',true,true]];
  const cases=flags.NQ_DEFAULT?ON:OFF;
  for(const [search,on,sync]of cases){assert.equal(flags.nqEnabled(search),on,search);assert.equal(flags.nqSyncEnabled(search),sync,search);}
  const lines=fs.readFileSync(new URL('../../js/main.js',import.meta.url),'utf8').split('\n'),at=lines.indexOf('initInteriors(gameCtx);'),line=lines[at+1];
  assert.equal(line,"import('./nq/flag.js').then(f => f.nqEnabled(location.search) ? import('./nq/index.js') : null).then(m => m?.installNq(gameCtx)).catch(e => console.warn('[nq2011]', e));");
  assert.match(line,/^[\x20-\x7e]+$/);
  const boot=new Function('load','location','gameCtx','console','return '+line.replace(/\bimport\(/g,'load('));
  for(const [search,on] of cases) {
    const calls=[],installs=[],game={};
    await boot(async spec=>{calls.push(spec);return spec==='./nq/flag.js'?flags:{installNq:ctx=>installs.push(ctx)};},{search},game,{warn:()=>assert.fail('bootstrap warning')});
    assert.deepEqual(calls,on?['./nq/flag.js','./nq/index.js']:['./nq/flag.js']);
    assert.deepEqual(installs,on?[game]:[]);
  }
});

test('NQ13 clock emits six VN ceremony phases once, including indoor ticks',async()=>{
  const h=host({at:Date.parse('2026-11-20T07:20:00+07:00')}),events=[];let api;
  h.win.addEventListener('hp3d:nq',e=>{if(e.detail.type==='ceremony_phase')events.push(e.detail);});
  try {
    api=await install(h);await api.ready;assert.equal(await api.qa.enter('nq_hoi_truong'),true);
    for(let minute=20;minute<=50;minute++){h.setNow(Date.parse('2026-11-20T07:'+minute+':00+07:00'));h.render();h.frame();h.render();}
    assert.deepEqual(events.map(e=>e.phase),['gather','flag','speech','show','flowers','confetti']);
    assert.ok(events.every(e=>e.day==='2026-11-20'&&typeof e.session==='string'));
    assert.equal(api.state().phase,null);
    assert.equal(h.nodes().filter(node=>node.dataset?.nqCaption).length,0);
  } finally {await api?.dispose();h.restore();}
});

test('NQ13 25 November keeps only the permanent yard flag and photo frame',async()=>{
  const h=host({at:Date.parse('2026-11-25T07:31:00+07:00')});let api;
  try{h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);api=await install(h);await api.ready;h.frame();assert.deepEqual(api.state().yard,['flag','photo_frame']);assert.equal(hooks.interactions(yardLayout(SITE).stalls[0],h.game).some(row=>row.kind==='nq:stall'),false);}
  finally{await api?.dispose();h.restore();}
});

test('NQ13 every integrated room plus teachers and wall fits T0 to T3 budgets',async t=>{
  const {ROOM_BUDGETS}=await import('../../js/shared/interior.js'),rows=[];
  for(let tier=0;tier<=3;tier++){
    const h=host({tier});let api;
    try{api=await install(h);await api.ready;
      for(const cell of ['nq_hanh_lang','nq_lop_hoc','nq_truyen_thong','nq_hoi_truong','nq_hanh_lang_a2','nq_lop_van_cao','nq_lop_nguyen_van_linh','nq_lop_hoang_ngoc_phach']){
        assert.equal(await api.qa.enter(cell),true,cell);h.render();
        const room=api.state().rooms.find(row=>row.cell===cell);assert.ok(room);
        assert.ok(room.calls+2<=ROOM_BUDGETS[tier].calls,JSON.stringify({tier,...room}));
        assert.ok(room.triangles<=ROOM_BUDGETS[tier].triangles,JSON.stringify({tier,...room}));
        rows.push({tier,...room});await api.qa.leave();
        assert.equal(h.game.pState.pos.x,SITE.d1.x);assert.equal(h.game.pState.pos.z,SITE.d1.z);
      }
    }finally{await api?.dispose();h.restore();}
  }
  t.diagnostic('NQ13_BUDGETS '+JSON.stringify(rows));
});

test('NQ13 one installation, three visits and dispose restore the host baseline',async()=>{
  const h=host(),originalMaterial=h.game.player.mesh.material,before={win:h.win.count(),doc:h.doc.count(),scene:h.game.scene.children.length,rig:h.game.player.group.children.length};let api;
  try{
    const pair=await Promise.all([install(h),install(h)]);api=pair[0];assert.equal(pair[1],api);assert.ok(Object.isFrozen(api));assert.ok(Object.isFrozen(api.qa));await api.ready;
    assert.equal(h.win.__hp.nq,api);
    for(let n=0;n<3;n++){assert.equal(await api.qa.enter('nq_hanh_lang'),true);await action(api,'wall');h.advance(300);h.render();assert.equal(api.state().uniform,true);await api.qa.leave();h.render();}
    await api.dispose();await api.dispose();
    assert.equal(h.adapter,null);assert.equal(h.win.count(),before.win);assert.equal(h.doc.count(),before.doc);assert.equal(h.doc.body.children.length,0);assert.equal(h.doc.head.children.length,0);
    assert.equal(h.game.player.mesh.material,originalMaterial);assert.equal(h.game.scene.children.length,before.scene);assert.equal(h.game.player.group.children.length,before.rig);assert.equal(h.win.__hp.nq,undefined);
    for(const p of [SITE.gateWalkways[0],SITE.d1,SITE.photo,...yardLayout(SITE).stalls])assert.deepEqual(hooks.interactions(p,h.game).filter(row=>row.kind.startsWith('nq:')),[]);
    assert.equal(api.state().disposed,true);assert.equal(await api.qa.enter('nq_hanh_lang'),false);
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 sync respects its switches, creates the resource and disposes late loaders',async()=>{
  for(const search of ['?nq2011=1','?nq2011=0&nq2011sync=1','?nq2011=1&nq2011sync=0','?nq2011=1&nq2011sync=1']){
    const h=host();let calls=0,created=0,disposed=0,api;
    try{api=await install(h,{search,loadSync:async feeds=>{calls++;assert.equal(typeof feeds.feedBoardLines,'function');assert.equal(typeof feeds.feedWallPanels,'function');feeds.feedBoardLines([]);feeds.feedWallPanels([]);return{createNqSync(options){created++;assert.equal(typeof options.request,'function');assert.equal(options.isOnline(),true);assert.equal(options.readFree(),true);return{dispose(){disposed++;}};}};}});await api.ready;assert.equal(calls,['?nq2011=1','?nq2011=1&nq2011sync=1'].includes(search)?1:0);assert.equal(created,calls);await api.dispose();assert.equal(disposed,created);}
    finally{await api?.dispose();h.restore();}
  }
  const h=host();let api,release,disposed=0;
  try{api=await install(h,{search:'?nq2011=1&nq2011sync=1',loadSync:()=>new Promise(resolve=>release=()=>resolve({dispose(){disposed++;}}))});while(!release)await new Promise(resolve=>setImmediate(resolve));await api.dispose();release();await api.ready;assert.equal(disposed,1);}
  finally{await api?.dispose();h.restore();}
});

test('NQ13 refuses a posted brand line before any canvas and drops unsafe saved board lines',async()=>{
  const {BRAND_WATCH}=await import('../../js/brands.js'),raw=BRAND_WATCH[0],h=host();let api,posts=0;
  h.win.addEventListener('hp3d:nq',e=>{if(e.detail.type==='board_post')posts++;});
  h.storage.setItem('hp3d.nq.board.v1',JSON.stringify({version:1,entries:[{id:'unsafe',kind:'free',text:raw,sig:'alumni',at:h.now()}],counter:{day:'2026-11-20',count:1}}));
  try{api=await install(h);await api.ready;await api.qa.enter('nq_lop_hoc');await action(api,'write_board');
    h.nodes().find(node=>node.name==='kind').value='free';h.nodes().find(node=>node.name==='text').value=raw;h.submit(h.nodes().find(node=>node.name==='board-form'));h.render();
    assert.equal(posts,0);assert.equal(h.drawn.some(s=>s.includes(raw)),false);assert.equal(JSON.parse(h.storage.getItem('hp3d.nq.board.v1')).entries.length,1);
    const {feedBoardLines}=await import('../../js/nq/glue/feeds.js'),tables=await import('../../js/nq/glue/content.js'),{isUiText}=await import('../../js/shared/ui_text.js');
    const lines=feedBoardLines({entries:[],seed:tables.board_seed,templates:tables.board_templates,lang:'vi'});assert.equal(lines.length,12);assert.ok(lines.every(row=>isUiText(row.text)&&isUiText(row.sig)));
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 emit adapter accepts both APIs and NQ18 extras, rejects unknown types once',async()=>{
  const {createNqEmitter}=await import('../../js/nq/glue/events.js'),h=host(),received=[],warned=[];
  h.win.addEventListener('hp3d:nq',e=>received.push(e.detail));const bus=createNqEmitter(h.win,(...args)=>warned.push(args));
  try{bus.emit('seat',{cell:'nq_lop_hoc',type:'unknown'});bus.emit({type:'board_post',kind:'tpl'});bus.emit({type:'role_set',role:'guest'});bus.emit('role_task',{task:'duty'});bus.emit('unknown');bus.emit({type:'unknown'});assert.deepEqual(received.map(d=>d.type),['seat','board_post','role_set','role_task']);assert.equal(warned.length,1);bus.dispose();bus.emit('seat');assert.equal(received.length,4);}
  finally{bus.dispose();h.restore();}
});

test('NQ13 public hosts never expose __hp.nq',async()=>{
  const h=host({publicHost:true});let api;try{api=await install(h);await api.ready;h.frame();assert.equal(h.win.__hp.nq,undefined);}finally{await api?.dispose();h.restore();}
});

test('NQ13 manifest ships NQ code, data and CSS, and offGraph has no opaque edges',async()=>{
  const {compileRules,selectFiles}=await import('../../tools/build_pages.mjs'),manifest=JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url)));
  const rules=compileRules(manifest),paths=['content/nq/integration.json','content/nq/rooms/hanh_lang.json','js/nq/index.js','js/nq/glue/install.js','css/nq.css','tests/nq/nq13_integration.test.mjs','tools/nq/cell_view.html','docs/NQ13_REPORT.md'];
  assert.deepEqual(selectFiles(paths,rules).files.sort(),paths.slice(0,5).sort());
  assert.equal(manifest.include.filter(row=>row.glob==='content/nq/**/*.json').length,1);assert.equal(manifest.include.some(row=>row.glob==='content/nq/roles.json'),false);
  const {offGraph}=await import('../../tools/qa/i1_offgraph.mjs'),graph=offGraph();assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
});

test('NQ13 released NQ modules preserve UI text provenance and isolated imports',async()=>{
  const {checkContent,releaseText,compileRules}=await import('../../tools/build_pages.mjs'),rules=compileRules(JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url))));
  const root=new URL('../../js/nq/',import.meta.url),walk=url=>fs.readdirSync(url,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(e.name+'/',url)):[new URL(e.name,url)]);
  const errors=[];
  for(const url of walk(root).filter(url=>url.pathname.endsWith('.js'))){const file=url.pathname.slice(new URL('../../',import.meta.url).pathname.length),s=fs.readFileSync(url,'utf8');errors.push(...checkContent(file,releaseText(file,s).check,rules,s).errors);if(file==='js/nq/index.js'||file.startsWith('js/nq/glue/'))assert.doesNotMatch(s,/setBoard|setInterval|Math\.random|(?:from\s*|import\()\s*['"][^'"]*(?:\/v2\/|\/special\/|npc80)/);}
  assert.deepEqual(errors,[]);
});

test('NQ13 wall template entries render identical registered text on canvas and DOM',async()=>{
  const {drawWall,WALL_TEX}=await import('../../js/nq/tex/wall_tex.js');
  const {createWallUI}=await import('../../js/nq/wall/ui.js');
  const {listCombos,composeTemplate}=await import('../../js/nq/board/rules.js');
  const {contentTable,contentText,uiPlain}=await import('../../js/shared/ui_text.js');
  const read=name=>JSON.parse(fs.readFileSync(new URL('../../content/nq/'+name+'.json',import.meta.url)));
  const content=contentTable(read('wall_seed'),'content/nq/wall_seed.json');
  const templates=contentTable(read('board_templates'),'content/nq/board_templates.json');
  const h=host();
  try {
    // Unregistered tables must still be rejected at the DOM text boundary.
    const unregistered=createWallUI({doc:h.doc,content:read('wall_seed'),templates,store:{list:()=>[]}});
    assert.throws(()=>unregistered.open(),/ui_text_unregistered/);
    unregistered.dispose();
    for(const lang of ['vi','en'])for(const tpl of listCombos(templates)) {
      h.doc.documentElement.lang=lang;
      // Saved template IDs, never a stale or injected text field, select the copy.
      const mark={id:'nq13-template',kind:'tpl',khoa:'1990–1993',tpl,text:'NQSCHOOL',at:0};
      const expected=composeTemplate(templates,tpl,lang);
      const ui=createWallUI({doc:h.doc,content,templates,store:{list:()=>[mark]},getRole:()=>({role:'guest'})});
      try {
        assert.equal(ui.open(),true);
        const articles=h.nodes().filter(node=>node.tagName==='ARTICLE');
        assert.equal(articles.length,content.marks.length+1);
        assert.ok(articles.some(node=>node.children[0].textContent===expected),lang+' '+JSON.stringify(tpl));
        for(const tier of [1,3]) {
          const drawn=[],[w,height]=WALL_TEX[tier];
          // Keep the message on one line: this checks copy/provenance, not font layout.
          const ctx=new Proxy({measureText:s=>({width:[...s].length}),fillText:s=>drawn.push(s)},
            {get:(target,key)=>key in target?target[key]:()=>{}});
          drawWall(ctx,{w,h:height,tier,lang,panels:[{khoa:mark.khoa,marks:[mark]}]});
          assert.deepEqual(drawn,[uiPlain(contentText(content,'ui.title',lang)),
            uiPlain(contentText(content,'ui.panel',lang)).replace('{khoa}',mark.khoa),expected,
            uiPlain(contentText(content,'signature',lang)).replace('{khoa}',mark.khoa)]);
        }
      } finally {ui.dispose();}
    }
    const raw=fs.readFileSync(new URL('../../js/nq/tex/wall_tex.js',import.meta.url),'utf8');
    assert.doesNotMatch(raw,/templateText/);
    assert.match(fs.readFileSync(new URL('../../js/nq/wall/ui.js',import.meta.url),'utf8'),/from ['"]\.\.\/glue\/templates\.js['"]/);
  } finally {h.restore();}
});

test('NQ13 gate picker, student flag/seat/duty and uniform use the merged role APIs',async()=>{
  const h=host({role:null}),facts=[];let api;h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);
  h.win.addEventListener('hp3d:nq',e=>facts.push(e.detail));
  try{
    api=await install(h);await api.ready;
    hooks.interactions(SITE.gateWalkways[0],h.game).find(row=>row.kind==='nq:gate').run();
    h.click(h.nodes().find(node=>node.dataset.role==='student'));h.nodes().find(node=>node.dataset.field==='name').value='Nguyễn Văn An';h.nodes().find(node=>node.dataset.field==='year').value='2024';h.click(h.nodes().find(node=>node.dataset.action==='save'));
    assert.equal(api.state().role.role,'student');
    h.setNow(Date.parse('2026-11-20T07:30:00+07:00'));h.frame();
    await api.qa.enter('nq_lop_hoc');
    const seat=api.state().tasks.assignedSeat;assert.ok(seat);await action(api,'sit:'+seat);await api.qa.act('stand');
    await action(api,'duty_board');for(let i=0;i<32;i++){h.advance(100);h.render();}
    assert.equal(api.state().tasks.duty.duty_board,3);
    await api.qa.leave();h.game.place(SITE.plant.x,SITE.plant.z,0);
    const water=()=>hooks.interactions(SITE.plant,h.game).find(row=>row.kind==='nq:duty-water').run();water();for(let i=0;i<32;i++){h.advance(100);h.frame();}
    water();for(let i=0;i<32;i++){h.advance(100);h.frame();}
    assert.equal(facts.filter(f=>f.type==='role_task'&&f.task==='duty').length,1);
    assert.ok(api.state().tasks.done.includes('seat'));assert.ok(api.state().tasks.done.includes('flag'));
    assert.equal(api.state().uniform,true);
    h.game.place(SITE.yard.centre.x+1000,SITE.yard.centre.z,0);h.advance(300);h.frame();assert.equal(api.state().uniform,true);
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 props push out on foot and every crowd path avoids their collider circles',async()=>{
  const h=host();let api;
  try{h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);api=await install(h);await api.ready;
    const state=api.state(),{colliderCircles}=await import('../../js/nq/glue/collision.js');assert.equal(state.crowd.count,12);
    const crowdRoot=h.game.scene.children.find(g=>g.name==='nq_runtime').children.find(g=>g.name==='nq_crowd');assert.equal(crowdRoot.children[0].getWorldPosition(new THREE.Vector3()).y,2);
    const circles=colliderCircles(state.colliders);for(const position of state.crowd.positions)for(const c of circles)assert.ok(Math.hypot(position.x-c.x,position.z-c.z)>=c.r+.5-1e-6);
    const stall=state.colliders.find(c=>c.kind==='stall_a'),center={x:stall.ring.reduce((n,p)=>n+p[0],0)/4,z:stall.ring.reduce((n,p)=>n+p[1],0)/4};
    h.game.place(center.x,center.z,0);h.frame();assert.ok(Math.hypot(h.game.pState.pos.x-center.x,h.game.pState.pos.z-center.z)>.9);
    h.game.pState.mounted={};h.game.place(center.x,center.z,0);h.frame();assert.equal(h.game.pState.pos.x,center.x);assert.equal(h.game.pState.pos.z,center.z);
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 QA date and forced hall show keep public watch completion and subtitles alive',async()=>{
  const h=host({at:0}),events=[];let api;h.win.addEventListener('hp3d:nq',e=>events.push(e.detail));
  try{api=await install(h,{search:'?nq2011=1&nq2011date=2026-11-20T19:30&nq2011ceremony=show'});await api.ready;assert.equal(api.state().day,'2026-11-20');assert.equal(api.state().phase,'show');
    await api.qa.enter('nq_hoi_truong');h.render();assert.equal(api.state().room.showState,'show');assert.ok(h.nodes().some(node=>node.dataset.nqCaption));
    await action(api,api.state().actions.find(row=>row.act==='watch_show').id);h.advance(65000);h.render();h.render();
    assert.equal(events.filter(e=>e.type==='show_watched').length,1);assert.equal(events.filter(e=>e.type==='ceremony_phase').length,1);
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 cancelled first picker stays dismissed until the role control is used',async()=>{
  const h=host({role:null});let api;
  try{api=await install(h);await api.ready;h.game.place(SITE.gateWalkways[0].x,SITE.gateWalkways[0].z,0);h.frame();
    const gate=()=>hooks.interactions(SITE.gateWalkways[0],h.game).find(row=>row.kind==='nq:gate').run();gate();assert.equal(h.nodes().filter(node=>node.dataset.role).length,3);
    h.click(h.nodes().find(node=>node.dataset.action==='close'));h.advance(31000);gate();assert.equal(h.nodes().filter(node=>node.dataset.role).length,0);
    const content=JSON.parse(fs.readFileSync(new URL('../../content/nq/integration.json',import.meta.url)));h.click(h.nodes().find(node=>node.tagName==='BUTTON'&&node.textContent===content.role.vi));assert.equal(h.nodes().filter(node=>node.dataset.role).length,3);
  }finally{await api?.dispose();h.restore();}
});

test('NQ13 forced ceremony state reaches NQ11 outside the seasonal date window',async()=>{
  const h=host({at:0});let api;
  try{h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);api=await install(h,{search:'?nq2011=1&nq2011date=2026-11-25T07:31&nq2011ceremony=confetti'});await api.ready;assert.equal(api.state().phase,'confetti');assert.ok(api.state().yard.includes('stage'));assert.equal(api.state().day,'2026-11-25');}
  finally{await api?.dispose();h.restore();}
});

test('NQ13 every crowd tier clears actual props throughout gathering',async()=>{
  const {colliderCircles}=await import('../../js/nq/glue/collision.js');
  for(let tier=0;tier<=3;tier++){
    const h=host({tier,at:Date.parse('2026-11-20T07:20:00+07:00')});let api;
    try{h.game.place(SITE.flagpole.x,SITE.flagpole.z,0);api=await install(h);await api.ready;
      for(let step=0;step<10;step++){if(step){h.advance(60000);h.frame();}const state=api.state();assert.equal(state.crowd.count,[8,12,16,24][tier]);
        for(const p of state.crowd.positions)for(const c of colliderCircles(state.colliders))assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>=c.r+.5-1e-6,'crowd prop clearance T'+tier);
      }
    }finally{await api?.dispose();h.restore();}
  }
});

test('NQ13 late host QA attachment works before Start and is cancelled on dispose',async()=>{
  for(const disposeFirst of [false,true]){
    const h=host(),pending=new Map();let serial=0,api;delete h.win.__hp;
    h.win.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial;};h.win.cancelAnimationFrame=id=>pending.delete(id);
    try{api=await install(h);await api.ready;assert.equal(pending.size,1);
      if(disposeFirst){await api.dispose();assert.equal(pending.size,0);h.win.__hp={};assert.equal(h.win.__hp.nq,undefined);}
      else{h.win.__hp={};const [id,fn]=pending.entries().next().value;pending.delete(id);fn();assert.equal(h.win.__hp.nq,api);assert.equal(pending.size,0);}
    }finally{await api?.dispose();h.restore();}
  }
});
