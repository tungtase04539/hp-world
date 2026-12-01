await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const flags=await import('../../js/nq/flag.js');
const fs=await import('node:fs');
const {createFlowerVase}=await import('../../js/nq/vase/vase.js');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const THREE=await import('three');
const {makeHumanoid}=await import('../../js/character.js');
const hooks=await import('../../js/gamehooks.js');
// Owner 19/11/2026 ("players should see each other's NAME and COHORT inside the campus — make it work"):
// identity sync is ON by default from FB-NQID; ?nq2011id=0 and ?nq2011sync=0 still switch it off.
test('NQTT2 release 2 defaults board sync ON; identity sync ON by default since the 19/11 owner decision',()=>{
  assert.equal(flags.NQ_SYNC_DEFAULT,true);assert.equal(flags.nqSyncEnabled(''),true);assert.equal(flags.nqSyncEnabled('?nq2011sync=0'),false);assert.equal(flags.NQ_ID_SYNC_DEFAULT,true);assert.equal(flags.nqIdSyncEnabled(''),true);assert.equal(flags.nqIdSyncEnabled('?nq2011id=1'),true);assert.equal(flags.nqIdSyncEnabled('?nq2011id=0'),false);assert.equal(flags.nqIdSyncEnabled('?nq2011=0'),false);assert.equal(flags.nqIdSyncEnabled('?nq2011sync=0&nq2011id=1'),false);
});
test('NQTT2 school vase module is available',async()=>{const {createFlowerVase}=await import('../../js/nq/vase/vase.js');assert.equal(typeof createFlowerVase,'function');});

const KEY='hp3d.nq.vase.v1',DAY='2026-11-20';
const settle=async()=>{for(let i=0;i<100;i++)await Promise.resolve();};
class Target{
  listeners=new Map();
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
  removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
  dispatchEvent(e){for(const f of [...(this.listeners.get(e.type)??[])])f(e);return true;}
  count(){return [...this.listeners.values()].reduce((n,s)=>n+s.size,0);}
}
function fixture({search='',khoa='2025–2028',total=0,online=true,enabled=true,reduced=false,tier=1,cell=null,school=true,publicHost=false,transport=true,seed}={}){
  const win=new Target(),doc={},timers=new Map(),calls=[],values=new Map();let clock=Date.parse(DAY+'T10:00:00+07:00'),serial=0,changes=0,clockReads=0;
  class Element extends Target{
    constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attributes={};this.textContent='';}
    appendChild(n){n.parentNode=this;this.children.push(n);return n;}
    append(...nodes){for(const n of nodes)this.appendChild(n);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}
    getContext(){return new Proxy({},{get:()=>()=>{}});}
    animate(frames,opts){this.animation={frames,opts};return {cancel(){}};}
    getBoundingClientRect(){return {left:100,top:100,width:80,height:40};}
  }
  const nodes=()=>{const walk=n=>[n,...n.children.flatMap(walk)];return walk(doc.body).slice(1);};
  doc.body=new Element('body');doc.createElement=tag=>new Element(tag);doc.querySelector=()=>null;
  Object.assign(win,{location:{hostname:publicHost?'example.org':'localhost',search},innerWidth:1280,innerHeight:720,devicePixelRatio:1,__hp:{},matchMedia:()=>({matches:reduced}),
    setTimeout(fn,ms){const id=++serial;timers.set(id,{fn,at:clock+ms});return id;},clearTimeout(id){timers.delete(id);},requestAnimationFrame(fn){return this.setTimeout(()=>fn(clock),16);},cancelAnimationFrame(id){this.clearTimeout(id);}});
  if(seed)values.set(KEY,JSON.stringify(seed));
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  const net={online,async nqFlowersApi(method='GET',body,query=''){
    calls.push({method,body,query});if(!enabled)return {ok:true,data:{enabled:false}};
    if(method==='POST')total++;
    return {ok:true,data:{enabled:true,day:new Date(clock+7*3600000).toISOString().slice(0,10),total,khoa:khoa===null?null:{label:khoa,total:Math.floor(total/2)},...(method==='POST'?{counted:true}:{milestones:[100,500,1000]})}};
  }};
  if(!transport)delete net.nqFlowersApi;
  const vase=createFlowerVase({win,doc,storage,now:()=>{clockReads++;return clock;},lang:()=> 'vi',tier,search,net,identity:{get:()=>khoa===null?null:{khoa}},getCell:()=>cell,inSchool:()=>school,onChange:()=>changes++,qa:true});
  async function advance(ms){const end=clock+ms;for(let n=0;n<100000;n++){const entry=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!entry)break;clock=entry[1].at;timers.delete(entry[0]);entry[1].fn();await settle();}clock=end;await settle();}
  const fire=(type,extra={})=>win.dispatchEvent({type:'hp3d:nq',detail:{type,...extra}});
  return {vase,net,win,doc,nodes,timers,calls,values,storage,advance,fire,get changes(){return changes;},get clockReads(){return clockReads;},setCell:v=>cell=v,setSchool:v=>school=v,setKhoa:v=>khoa=v,setEnabled:v=>enabled=v,setTotal:v=>total=v,now:()=>clock,state:()=>win.__hp.nqVase?.state(),header:()=>vase.yardHeader()?uiPlain(vase.yardHeader().header):undefined,dispose:()=>vase.dispose()};
}

test('NQTT2F yard chip shows the board count only in the outdoor school zone',async()=>{
  const h=fixture({total:18});
  const chips=()=>h.nodes().filter(n=>['yard','hall'].includes(n.dataset.nqVase));
  try{
    assert.equal(chips().length,0);await h.advance(0);
    assert.deepEqual(chips().map(n=>[n.dataset.nqVase,n.textContent]),[['yard','Hôm nay cả trường gửi 18 bông · khóa bạn 9 bông']]);
    assert.equal(chips()[0].textContent,h.header());assert.equal(chips()[0].attributes.role,'status');
    h.win.__hp.nqVase.inject({total:24,khoa:{label:'2025–2028',total:12}});
    assert.equal(chips()[0].textContent,'Hôm nay cả trường gửi 24 bông · khóa bạn 12 bông');
    h.setSchool(false);await h.advance(1000);assert.equal(chips().length,0);
    h.setSchool(true);await h.advance(1000);assert.equal(chips()[0].dataset.nqVase,'yard');
    h.setCell('nq_hanh_lang');await h.advance(1000);assert.equal(chips().length,0);
    h.setCell('nq_hoi_truong');await h.advance(1000);assert.deepEqual(chips().map(n=>n.dataset.nqVase),['hall']);
    h.setCell(null);h.setKhoa(null);h.fire('role_set');await settle();
    assert.deepEqual(chips().map(n=>[n.dataset.nqVase,n.textContent]),[['yard','Hôm nay cả trường gửi 18 bông']]);
    h.net.online=false;await h.advance(1000);assert.equal(chips().length,0);
  }finally{h.dispose();assert.equal(chips().length,0);assert.equal(h.timers.size,0);}
});
test('NQTT2F yard chip stays inert with sync off, no transport, offline or disabled server',async()=>{
  for(const options of [{search:'?nq2011sync=0'},{search:'?nq2011=0'},{transport:false},{online:false},{enabled:false}]){
    const h=fixture({total:18,...options});
    try{
      await h.advance(0);h.fire('flower_given',{teacherId:'nq_t01'});h.fire('gate_enter');await h.advance(60001);
      assert.equal(h.nodes().length,0);assert.equal(h.header(),undefined);
      assert.equal(h.calls.length,options.enabled===false?1:0);
      if(options.search||options.transport===false){assert.equal(h.clockReads,0);assert.equal(h.timers.size,0);assert.equal(h.win.count(),0);}
    }finally{h.dispose();}
  }
});

test('NQTT2 callback-free factory; first pull follows deferred start and gives formatted n/m header',async()=>{
  const h=fixture({total:18,seed:{v:1,queue:[{day:'2026-11-19',teacherId:'nq_t01',khoa:null}]}});try{assert.equal(h.clockReads,0,'even a stored queue must not invoke the injected clock during creation');assert.equal(h.calls.length,0);assert.equal(h.changes,0);assert.equal(h.header(),undefined);await h.advance(0);assert.equal(h.calls.length,1);assert.equal(h.header(),'Hôm nay cả trường gửi 18 bông · khóa bạn 9 bông');assert.equal(h.changes,1);assert.deepEqual(h.nodes().map(n=>n.dataset.nqVase),['yard']);}finally{h.dispose();}
});
test('NQTT2 flower event sends one exact POST, pulls fresh totals and flies for 900ms',async()=>{
  const h=fixture();try{await h.advance(0);h.fire('flower_given',{teacherId:'nq_t01',day:DAY});await settle();assert.deepEqual(h.calls.filter(c=>c.method==='POST').map(c=>c.body),[{teacherId:'nq_t01',khoa:'2025–2028'}]);assert.equal(h.calls.filter(c=>c.method==='GET').length,2);const fly=h.nodes().find(n=>n.dataset.nqVase==='flying');assert.ok(fly);assert.equal(fly.animation.opts.duration,900);await h.advance(901);assert.ok(!h.nodes().some(n=>n.dataset.nqVase==='flying'));}finally{h.dispose();}
});
test('NQTT2 offline queue stays bounded and deduplicated, flushes on next pull with idempotent body',async()=>{
  const h=fixture({online:false});try{await h.advance(0);for(let i=0;i<100;i++)h.fire('flower_given',{teacherId:'nq_t0'+(1+i%4),day:DAY});await settle();assert.equal(h.calls.length,0);assert.ok(h.state().queue.length<=8);assert.equal(h.state().queue.length,4);assert.equal(h.header(),undefined);assert.equal(h.nodes().length,0);
    h.net.online=true;h.fire('gate_enter');await settle();assert.equal(h.state().queue.length,0);assert.equal(h.calls.filter(c=>c.method==='POST').length,4);
  }finally{h.dispose();}
});
test('NQTT2 failed retry preserves body, waits five minutes outside next-pull retry and stops on 400/403',async()=>{
  const h=fixture();try{await h.advance(0);const request=h.net.nqFlowersApi;let failed=true;
    h.net.nqFlowersApi=async(method,body,q)=>{if(method==='POST'&&failed){h.calls.push({method,body,query:q});return {ok:false,status:503};}return request(method,body,q);};
    h.fire('flower_given',{teacherId:'nq_t01'});await settle();const body=h.calls.find(c=>c.method==='POST').body;assert.equal(h.state().queue.length,1);await h.advance(59000);assert.equal(h.calls.filter(c=>c.method==='POST').length,1);
    failed=false;await h.advance(1001);assert.equal(h.state().queue.length,0);assert.deepEqual(h.calls.filter(c=>c.method==='POST').map(c=>c.body),[body,body]);
    for(const status of [400,403]){h.net.nqFlowersApi=async()=>({ok:false,status});h.fire('flower_given',{teacherId:'nq_t02'});await settle();assert.equal(h.state().queue.length,0);}
  }finally{h.dispose();}
});
test('NQTT2 disabled server removes all UI, suppresses polls/posts for ten minutes',async()=>{
  const h=fixture({enabled:false,cell:'nq_hoi_truong'});try{await h.advance(0);assert.equal(h.calls.length,1);assert.equal(h.header(),undefined);h.fire('flower_given',{teacherId:'nq_t01'});h.fire('gate_enter');await h.advance(599999);assert.equal(h.calls.length,1);assert.equal(h.nodes().length,0);h.setEnabled(true);await h.advance(1);assert.ok(h.calls.length>1);assert.equal(h.state().queue.length,0);}finally{h.dispose();}
});
test('NQTT2 school-only line for no cohort, hall chip only in hall and no polls outside school',async()=>{
  const h=fixture({khoa:null,total:27,school:false});try{await h.advance(0);assert.equal(h.calls.length,0);h.setCell('nq_hanh_lang');await h.advance(1000);assert.equal(h.header(),'Hôm nay cả trường gửi 27 bông');assert.equal(h.nodes().length,0);h.setCell('nq_hoi_truong');await h.advance(1000);assert.equal(h.nodes().find(n=>n.dataset.nqVase==='hall').textContent,h.header());h.setCell(null);await h.advance(60000);assert.equal(h.nodes().length,0);assert.equal(h.calls.length,1);}finally{h.dispose();}
});
test('NQTT2 initial >=1000 celebrates highest only; each day/milestone persists once on device',async()=>{
  const h=fixture({total:1000});try{await h.advance(0);assert.deepEqual(h.state().celebrated.map(c=>c.at),[100,500,1000]);assert.equal(h.nodes().filter(n=>n.dataset.nqVase==='confetti').length,1);assert.match(h.nodes().find(n=>n.dataset.nqVase==='toast').textContent,/1000/);h.win.__hp.nqVase.inject({total:1000});assert.equal(h.nodes().filter(n=>n.dataset.nqVase==='confetti').length,1);await h.advance(6001);assert.deepEqual(h.nodes().map(n=>n.dataset.nqVase),['yard']);h.fire('gate_enter');await settle();assert.deepEqual(h.nodes().map(n=>n.dataset.nqVase),['yard']);
    const saved=JSON.parse(h.values.get(KEY+'.celebrated'));assert.equal(saved.length,3);await h.advance(14*3600000-6001);assert.equal(h.state().day,'2026-11-21');assert.ok(h.nodes().some(n=>n.dataset.nqVase==='confetti'));assert.ok(h.state().celebrated.every(c=>c.day==='2026-11-21'));
  }finally{h.dispose();}
});
test('NQTT2 reduced motion keeps only text; TIER alone chooses all confetti counts',async()=>{
  const h=fixture({total:1000,reduced:true});try{await h.advance(0);h.fire('flower_given',{teacherId:'nq_t01'});await settle();assert.ok(h.nodes().some(n=>n.dataset.nqVase==='caption'));assert.ok(!h.nodes().some(n=>['flying','confetti'].includes(n.dataset.nqVase)));}finally{h.dispose();}
  for(const [tier,n] of [[0,60],[1,120],[2,200],[3,300]]){const f=fixture({total:1000,tier});try{f.win.ontouchstart=()=>{};await f.advance(0);assert.equal(f.nodes().find(x=>x.dataset.nqVase==='confetti').dataset.particles,String(n));}finally{f.dispose();}}
});
test('NQTT2 stale offline queue expires at VN midnight and invalid stored entries cannot post',async()=>{
  const h=fixture({online:false,seed:{v:1,queue:[{day:'2026-11-19',teacherId:'nq_t01',khoa:null},{day:DAY,teacherId:'bad',khoa:null}]}});try{await h.advance(0);assert.equal(h.state().queue.length,0);h.fire('flower_given',{teacherId:'nq_t01'});assert.equal(h.state().queue.length,1);await h.advance(14*3600000);assert.equal(h.state().queue.length,0);h.net.online=true;h.fire('gate_enter');await settle();assert.equal(h.calls.filter(c=>c.method==='POST').length,0);}finally{h.dispose();}
});
test('NQTT2 dispose removes every node, listener, timer, QA and ignores pending responses',async()=>{
  const h=fixture({total:1000,cell:'nq_hoi_truong'});await h.advance(0);assert.ok(h.nodes().length>0);h.dispose();h.dispose();assert.equal(h.nodes().length,0);assert.equal(h.win.count(),0);assert.equal(h.timers.size,0);assert.equal(h.win.__hp.nqVase,undefined);const n=h.calls.length;await h.advance(600000);assert.equal(h.calls.length,n);
  const f=fixture();let resolve;f.net.nqFlowersApi=()=>new Promise(r=>resolve=r);await f.advance(0);f.dispose();resolve({ok:true,data:{enabled:true,day:DAY,total:1000,khoa:null}});await settle();assert.equal(f.nodes().length,0);assert.equal(f.changes,0);
});
test('NQTT2 sync opt-out, missing transport and offline leave the base chalk op log identical',async()=>{
  const {createBlackboard}=await import('../../js/nq/tex/blackboard.js');
  const original=document.createElement;
  async function log(header){const ops=[];document.createElement=tag=>tag==='canvas'?{width:0,height:0,getContext:()=>new Proxy({measureText:s=>({width:[...s].length*12})},{get:(t,k)=>k in t?t[k]:(...args)=>ops.push([k,...args]),set:(t,k,v)=>{t[k]=v;ops.push(['set',k,v]);return true;}})}:original(tag);
    try{const c=createBlackboard({tier:1});await c.ready;c.update([],header);c.dispose();return ops;}finally{document.createElement=original;}}
  const baseline=await log(undefined);
  for(const options of [{search:'?nq2011sync=0'},{search:'?nq2011=0'},{online:false}]){const h=fixture(options);try{await h.advance(0);h.fire('flower_given',{teacherId:'nq_t01'});assert.equal(h.calls.length,0);assert.equal(h.nodes().length,0);assert.deepEqual(await log(h.vase.yardHeader()),baseline);}finally{h.dispose();}}
  const h=fixture({publicHost:true});try{await h.advance(0);assert.equal(h.win.__hp.nqVase,undefined);}finally{h.dispose();}
  const win=new Target();assert.equal(createFlowerVase({win,search:'',net:{}}).yardHeader(),undefined);assert.equal(win.count(),0);
});
test('NQTT2 content is mirrored NFC, original thanks, no brands/superlatives, all shipped text gates pass',async()=>{
  const {checkContent,releaseText,compileRules}=await import('../../tools/build_pages.mjs'),{brandHits}=await import('../../tools/ci_brand_grep.mjs');
  const rules=compileRules(JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json',import.meta.url),'utf8')));
  for(const file of ['content/nq/vase.json','js/nq/vase/vase.js','js/nq/vase/overlay.js']){const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');assert.equal(source,source.normalize('NFC'));assert.deepEqual(checkContent(file,releaseText(file,source).check,rules,source).errors,[],file);assert.deepEqual(brandHits(source),[]);}
  const content=JSON.parse(fs.readFileSync(new URL('../../content/nq/vase.json',import.meta.url),'utf8'));assert.equal(content.schema,'nq.vase/1');assert.deepEqual(content.milestones.map(m=>m.at),[100,500,1000]);
  function walk(node){if(!node||typeof node!=='object')return;if(Object.hasOwn(node,'vi')){assert.ok(node.vi&&node.en);for(const v of [node.vi,node.en]){assert.equal(v,v.normalize('NFC'));assert.doesNotMatch(v,/(?<!hạng )(?<![\p{L}\p{M}])nhất(?![\p{L}\p{M}])/iu);assert.doesNotMatch(v,/\b(oldest|best|largest|biggest|greatest|first-ever)\b/i);assert.doesNotMatch(v,/\p{Extended_Pictographic}/u);}}for(const v of Object.values(node))walk(v);}walk(content);
  for(const m of content.milestones){assert.ok(m.thanks.length>=2&&m.thanks.length<=3);assert.ok(m.thanks.every(t=>/^nq_t0[1-4]$/.test(t.teacher)));}
});
test('NQTT2 real net method encodes only khoa query, stays offline without auth/fetch',async()=>{
  const src=fs.readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');const body=/async nqFlowersApi\(method='GET', body, query=''\) \{([\s\S]*?)\n    \},/.exec(src)[1];const calls=[];
  const create=(mode,conn)=>new Function('mode','conn','session','cfg','fetch','return async function(method="GET",body,query=""){'+body+'}')(mode,conn,{ensureAccess:async()=>({ok:true,token:'nqtt2-fixture'})},{http:'http://fixture.invalid'},async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({enabled:true})};});
  assert.equal((await create('offline','idle')()).error,'offline');assert.equal(calls.length,0);assert.equal((await create('online','live')('GET',undefined,'?khoa=2025–2028')).ok,true);assert.equal(calls[0].url,'http://fixture.invalid/v1/nq/flowers?khoa=2025%E2%80%932028');assert.equal(calls[0].options.headers.authorization,'Bearer nqtt2-fixture');assert.equal((await create('online','live')('GET',undefined,'?name=x')).error,'bad_query');assert.equal(calls.length,1);
});

// Real glue host, copied from the NQ15 boot fixture; no test-module import.
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function fullHost({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
  const old = Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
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
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,descriptor]of Object.entries(old)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
  };
}

// Owner 19/11/2026 (FB-NQID): identity sync is ON by default, so the default installation asks for the identity
// module exactly once (this fixture's loader refuses: the installation must stay whole, with no identity call and
// no report UI). With sync switched off nothing is asked, as before (R6/R13).
test('NQTT2 real installation with preseeded storage defers vase callbacks, default syncs board; a failed identity load leaves no identity UI',async()=>{
  const {installNq}=await import('../../js/nq/index.js'),{SITE}=await import('../../js/nq/site.js');
  for(const search of ['', '?nq2011sync=0']){
    const h=fullHost(),calls=[],scheduled=new Map();let api,serial=0,idLoads=0,releaseSync,resolveFlowers;
    h.win.setTimeout=(fn,ms)=>{const id=++serial;scheduled.set(id,{fn,ms});return id;};h.win.clearTimeout=id=>scheduled.delete(id);
    h.game.place(SITE.yard.centre.x,SITE.yard.centre.z,0);
    h.storage.setItem(KEY,JSON.stringify({v:1,day:DAY,total:1000,queue:[]}));
    h.storage.setItem('hp3d.nq.timeline.v1',JSON.stringify({day:DAY}));
    h.game.net={online:true,nqId:async()=>{calls.push('id');},social:{trust:()=>({caps:{freeSay:true,readFree:true}})},
      nqBoardApi:async()=>{calls.push('board');return {ok:true,data:{enabled:true,entries:[]}};},
      nqFlowersApi:async()=>{calls.push('flowers');return new Promise(resolve=>resolveFlowers=resolve);}};
    try{
      api=await installNq(h.game,{win:h.win,doc:h.doc,storage:h.storage,now:h.now,THREE,AudioContext:null,search,loadLookSync:null,
        ...(search===''?{loadSync:()=>new Promise(resolve=>releaseSync=()=>resolve(import('../../js/nq/board/sync.js')))}:{}),
        loadIdSync:async()=>{idLoads++;throw Error('unapproved identity load');},loadIdReport:async()=>{idLoads++;throw Error('unapproved report UI');}});
      await settle();
      if(search===''){
        assert.equal(typeof releaseSync,'function');
        for(const [id,t]of [...scheduled])if(t.ms===0){scheduled.delete(id);t.fn();}await settle();
        assert.deepEqual(calls,[],'vase must await installation.ready even when the board loader is delayed');
        releaseSync();
      }
      await api.ready;await settle();assert.equal(idLoads,search===''?1:0);assert.equal(calls.includes('id'),false);assert.ok(!h.nodes().some(n=>/nq.*report/i.test(n.className)));
      const before=h.drawn.length;
      for(const [id,t]of [...scheduled])if(t.ms===0){scheduled.delete(id);t.fn();}await settle();
      if(search===''){assert.equal(typeof resolveFlowers,'function');resolveFlowers({ok:true,data:{enabled:true,day:DAY,total:7,khoa:{label:'1990–1993',total:3}}});await settle();assert.equal(calls.filter(c=>c==='board').length,2);assert.equal(calls.filter(c=>c==='flowers').length,1);assert.equal(h.drawn.slice(before).filter(x=>x==='Hôm nay cả trường gửi 7 bông · khóa bạn 3 bông').length,1);}
      else{assert.deepEqual(calls,[]);assert.equal(h.drawn.length,before);}
    }finally{await api?.dispose();assert.equal(scheduled.size,0);h.restore();}
  }
});
