await import('../net/register.mjs');
// NQBOARD3: the same executable regressions can load immutable production blobs from the pinned base.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const root=fileURLToPath(new URL('../../',import.meta.url));
if(process.env.NQBOARD3_BASE){
  const {registerHooks}=await import('node:module');
  const paths=new Set(['js/nq/board/ui.js','js/nq/board/sync.js','js/nq/wall/ui.js','js/nq/classphoto/session.js','js/nq/classphoto/ui.js','js/nq/glue/install.js','content/nq/board_templates.json','content/nq/wall_seed.json','content/nq/classphoto.json']);
  registerHooks({load(url,context,next){
    const relative=url.startsWith('file:')?fileURLToPath(url).slice(root.length):'';
    if(paths.has(relative))return {format:relative.endsWith('.json')?'json':'module',source:execFileSync('git',['show',process.env.NQBOARD3_BASE+':'+relative],{cwd:root,timeout:10000}),shortCircuit:true};
    return next(url,context);
  }});
}
const {createBoardUI}=await import('../../js/nq/board/ui.js');
const {createBoardStore}=await import('../../js/nq/board/store.js');
const {createWallUI}=await import('../../js/nq/wall/ui.js');
const {createWallStore}=await import('../../js/nq/wall/wall.js');
const {createNqSync}=await import('../../js/nq/board/sync.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {board_templates:templates,board_seed:seed,wall_seed:wall}=await import('../../js/nq/glue/content.js');
const {feedBoardLines}=await import('../../js/nq/glue/feeds.js');
const {uiPlain}=await import('../../js/shared/ui_text.js');
const {photoHost,flush}=await import('./nqfix1f_host.mjs');
const {createRouter}=await import('../../server/src/http/router.js');
const {register:registerPhoto}=await import('../../server/src/api/nq_classphoto.js');
const {SITE}=await import('../../js/nq/site.js');
const NOW=Date.parse('2026-11-20T08:00:00+07:00');
const tpl=(i=0)=>({o:templates.openers[i%3].id,t:templates.targets[i%6].id,w:templates.wishes[i%10].id});
const memory=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
function dom(){
  class Target{
    listeners=new Map();addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
    removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
    dispatchEvent(e){e.target??=this;e.preventDefault??=()=>{};e.stopPropagation??=()=>{};for(const f of [...this.listeners.get(e.type)??[]])f(e);}
  }
  const doc=new Target(),win=new Target();
  class Node extends Target{
    constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attributes={};this.hidden=false;this.own='';this.value='';}
    get textContent(){return this.own+this.children.map(n=>n.textContent).join('');}set textContent(v){this.own=String(v??'');this.children=[];}
    append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}appendChild(n){this.append(n);return n;}
    replaceChildren(...nodes){this.children=[];this.append(...nodes);}remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}focus(){doc.activeElement=this;}contains(n){return all(this).includes(n);}
  }
  const all=n=>[n,...n.children.flatMap(all)];
  Object.assign(doc,{createElement:t=>new Node(t),documentElement:{lang:'vi'},body:new Node('body'),head:new Node('head'),defaultView:win});
  return {doc,win,all:()=>all(doc.body),named:name=>all(doc.body).find(n=>n.name===name),submit:form=>form.dispatchEvent({type:'submit'})};
}
for(const lang of ['vi','en'])test('NQBOARD3 guest signature and shared board renderers '+lang,()=>{
  for(const [role,expected] of [['guest','parent'],['student','student'],['alumni','alumni']]){
    const h=dom(),store=createBoardStore({storage:memory(),now:()=>NOW});h.doc.documentElement.lang=lang;
    const ui=createBoardUI({doc:h.doc,templates,seed,store,getRole:()=>({role}),emit(){}});
    try{
      ui.open();assert.equal(h.named('sig').value,expected);
      const label=lang==='vi'?'Một phụ huynh hoặc khách':'A parent or visitor';
      assert.equal(h.named('sig').children.find(n=>n.value==='parent').textContent,label);
      h.submit(h.named('board-form'));assert.equal(store.list()[0].sig,expected);
      if(role==='guest'){
        assert.ok(h.all().find(n=>n.className==='nqBoardEntry').textContent.includes(label));
        assert.equal(uiPlain(feedBoardLines({entries:store.list(),seed:[],templates,lang})[0].sig),label,'texture uses the same signature');
      }
    }finally{ui.dispose();}
  }
});
for(const surface of ['board','wall'])test('NQBOARD3 '+surface+' live online/offline copy in both languages',()=>{
  const h=dom();let online=false;
  const store={list:()=>[],post:()=>({ok:false}),syncStatus:()=>online?'online':'local'};
  const ui=surface==='board'?createBoardUI({doc:h.doc,templates,seed,store}):createWallUI({doc:h.doc,content:wall,templates,store,getRole:()=>({role:'guest'})});
  try{
    ui.open();assert.match(h.doc.body.textContent,/sẽ gửi khi kết nối trở lại/);
    online=true;ui.refresh();assert.match(h.doc.body.textContent,/chia sẻ với mọi người/);assert.doesNotMatch(h.doc.body.textContent,/sẽ gửi khi kết nối trở lại/);
    h.doc.documentElement.lang='en';ui.refresh();assert.match(h.doc.body.textContent,/shared with everyone/);
    online=false;ui.refresh();assert.match(h.doc.body.textContent,/will be sent when the connection returns/);
  }finally{ui.dispose();}
});
test('NQBOARD3 alumni form is removed on role change, language change, takeover and reopen',()=>{
  const h=dom();let role='alumni',posts=0;
  const ui=createWallUI({doc:h.doc,content:wall,templates,store:{list:()=>[],post:()=>{posts++;return {ok:true};}},getRole:()=>({role,khoa:'1990–1993'})});
  const forms=()=>h.all().filter(n=>n.tagName==='FORM');
  try{
    ui.open();assert.equal(forms().length,1);const stale=forms()[0];
    role='student';h.win.dispatchEvent({type:'hp3d:nq',detail:{type:'role_set'}});ui.refresh();assert.equal(forms().length,0,'revoke the offer, not just submit permission');
    h.submit(stale);assert.equal(posts,0);
    for(const nonAlumni of ['guest','student',undefined]){
      role='alumni';ui.refresh();assert.equal(forms().length,1);
      role=nonAlumni;h.doc.documentElement.lang='en';ui.refresh();assert.equal(forms().length,0);
      ui.close();ui.open();assert.equal(forms().length,0);
    }
    role='alumni';ui.refresh();assert.equal(forms().length,1);
    role='guest';h.win.dispatchEvent({type:'storage'});assert.equal(forms().length,0);assert.equal(posts,0);
  }finally{ui.dispose();}
});
function outbox({request,backing=memory(),rows,online=true}={}){
  let at=NOW,live=online;const calls=[];
  const local=rows??{board:[],wall:[]};
  const sync=createNqSync({templates,storage:backing,now:()=>at,isOnline:()=>live,readFree:()=>true,localEntries:s=>local[s],request:async(method,body,query)=>{
    calls.push({method,body,query,at});
    if(request)return request(method,body,query);
    return method==='GET'?{ok:true,data:{enabled:true,entries:[]}}:{ok:true,data:{enabled:true,entry:{id:String(calls.length),surface:body.surface,kind:body.kind,tpl:body.tpl??null,text:body.text??null,sig:body.sig??null,khoa:body.khoa??null,day:'2026-11-20',at}}};
  }});
  return {sync,calls,local,backing,advance:ms=>at+=ms,online:v=>live=v,posts:()=>calls.filter(c=>c.method==='POST')};
}
const row=(id,at=NOW)=>({id,at,day:'2026-11-20',kind:'tpl',tpl:tpl(),sig:'parent'});
test('NQBOARD3 outbox is empty until a user writes; chronological, paced and acknowledged across reloads',async()=>{
  const f=outbox({online:false});
  assert.equal(typeof f.sync.resync,'function');await f.sync.resync();assert.deepEqual(f.calls,[]);
  f.online(true);await f.sync.resync();assert.equal(f.posts().length,0);
  f.local.board.push(row('new',NOW+2),row('old',NOW));f.advance(1000);
  await Promise.all([f.sync.resync(),f.sync.resync()]);assert.deepEqual(f.posts().map(c=>c.body.clientId),['old']);
  f.advance(999);await f.sync.resync();assert.equal(f.posts().length,1);f.advance(1);await f.sync.resync();assert.deepEqual(f.posts().map(c=>c.body.clientId),['old','new']);
  f.sync.dispose();const g=outbox({rows:f.local,backing:f.backing});await g.sync.resync();assert.equal(g.posts().length,0);g.sync.dispose();
});
for(const error of ['daily_limit','rate_limited','bad_request','text_refused'])test('NQBOARD3 outbox stops at '+error+' and does not loop or retry after reload',async()=>{
  const request=async method=>method==='GET'?{ok:true,data:{enabled:true,entries:[]}}:{ok:false,status:409,error};
  const f=outbox({rows:{board:[row('a'),row('b',NOW+1)],wall:[]},request});
  await f.sync.resync();assert.equal(f.posts().length,1);for(let i=0;i<8;i++){f.advance(60000);await f.sync.resync();}
  f.online(false);await f.sync.resync();f.online(true);await f.sync.resync();assert.equal(f.posts().length,1);assert.equal(f.local.board.length,2);
  f.sync.dispose();const g=outbox({rows:f.local,backing:f.backing,request});await g.sync.resync();assert.equal(g.posts().length,0);g.sync.dispose();
});
test('NQBOARD3 invalid local free text is never POSTed; disabled server and disposed sync never upload',async()=>{
  const unsafe={...row('unsafe'),kind:'free',text:'Gọi em 0912 345 678'};delete unsafe.tpl;
  const f=outbox({rows:{board:[unsafe],wall:[]}});
  await f.sync.resync();assert.equal(f.posts().length,0);f.sync.dispose();
  const g=outbox({rows:{board:[row('safe')],wall:[]},request:async()=>({ok:true,data:{enabled:false,entries:[]}})});
  await g.sync.resync();assert.equal(g.posts().length,0);g.sync.dispose();g.advance(600001);await g.sync.resync();assert.equal(g.posts().length,0);
});
test('NQBOARD3 network failure waits for reconnect; same clientId is retried',async()=>{
  let fail=true,serial=0;
  const f=outbox({rows:{board:[row('lost-ack')],wall:[]},request:async(method,body)=>method==='GET'?{ok:true,data:{enabled:true,entries:[]}}:fail?{ok:false,error:'network'}:{ok:true,data:{enabled:true,entry:{id:String(++serial),surface:'board',kind:'tpl',tpl:body.tpl,text:null,sig:body.sig,khoa:null,day:'2026-11-20',at:NOW}}}});
  await f.sync.resync();f.advance(300001);await f.sync.resync();assert.equal(f.posts().length,1);
  f.online(false);await f.sync.resync();f.online(true);fail=false;await f.sync.resync();assert.equal(f.posts().length,2);assert.equal(f.posts()[1].body.clientId,'lost-ack');f.sync.dispose();
});

test('NQBOARD3 two clients on a local HTTP/PGlite stack: offline board+wall, parent wire value, exactly once and daily limit',{timeout:120000},async t=>{
  const {bootTestServer,getJson}=await import('../../server/test/helpers/client.mjs');
  const {guest}=await import('../../server/test/core_util.mjs');
  const server=await bootTestServer({INVITE_REQUIRED:'false',NQ_BOARD_ENABLED:'true'});t.after(()=>server.app.stop());
  let at=NOW,live=false;server.app.nowMs=()=>at;
  const writer=await guest(server),reader=await guest(server),backing=memory(),posts=[];
  const board=createBoardStore({storage:backing,now:()=>at}),wallStore=createWallStore({storage:backing,now:()=>at});
  const source=readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
  const transport=/async nqBoardApi\(method='GET', body, query=''\) \{([\s\S]*?)\n    \},/.exec(source)[1];
  const send=new Function('mode','conn','session','cfg','fetch','return async function(method="GET",body,query=""){'+transport+'}');
  let loseAck=true;
  const request=async(method,body,query)=>{
    if(method==='POST')posts.push({body,at});
    const result=await send('online',live?'live':'offline',{ensureAccess:async()=>({ok:true,token:writer.accessToken})},{http:server.game},fetch)(method,body,query);
    if(method==='POST'&&loseAck&&result.ok){loseAck=false;return {ok:false,error:'network'};}
    return result;
  };
  const make=()=>createNqSync({templates,storage:backing,now:()=>at,isOnline:()=>live,readFree:()=>true,request,localEntries:s=>(s==='board'?board:wallStore).list()});
  let sync=make();t.after(()=>sync.dispose());
  assert.ok(board.post({kind:'tpl',tpl:tpl(0),sig:'parent'}).ok);at+=10;assert.ok(board.post({kind:'tpl',tpl:tpl(1),sig:'parent'}).ok);
  assert.ok(wallStore.post({role:'alumni',khoa:'1990–1993',kind:'tpl',tpl:tpl(2)}).ok);
  await sync.resync();assert.equal(posts.length,0);live=true;await sync.resync();assert.equal(posts.length,1);assert.equal(posts[0].body.sig,'parent');
  live=false;await sync.resync();at+=1000;live=true;await sync.resync();assert.equal(posts.length,2);assert.equal(posts[0].body.clientId,posts[1].body.clientId,'retry a lost acknowledgement idempotently');
  at+=1000;await sync.resync();at+=1000;await sync.resync();
  for(const surface of ['board','wall']){
    const result=await getJson(server.game+'/v1/nq/board?surface='+surface,{headers:{authorization:'Bearer '+reader.accessToken}});
    assert.equal(result.status,200);assert.equal(result.body.entries.length,surface==='board'?2:1);assert.equal(new Set(result.body.entries.map(r=>r.id)).size,result.body.entries.length);
  }
  assert.ok(posts.slice(1).every((p,i)=>p.at-posts[i].at>=1000));
  sync.dispose();sync=make();at+=1000;await sync.resync();assert.equal(posts.length,4,'acknowledged rows survive reload');
  // More offline history than the server permits today: stop at the first refusal.
  at+=86400000;live=false;await sync.resync();for(let i=0;i<5;i++){assert.ok(board.post({kind:'tpl',tpl:tpl(i),sig:'parent'}).ok);at++;}
  at+=86400000;for(let i=0;i<2;i++){assert.ok(board.post({kind:'tpl',tpl:tpl(i+5),sig:'parent'}).ok);at++;}
  live=true;for(let i=0;i<9;i++){at+=1000;await sync.resync();}
  assert.equal(posts.length,10,'five new admissions and one daily-limit refusal; remaining row stays local');
  at+=300000;await sync.resync();assert.equal(posts.length,10);
  const count=await server.app.db.one("SELECT count(*)::int AS n FROM nq_board_entries WHERE account_id=$1 AND surface='board'",[writer.account.id]);assert.equal(count.n,7);
});

function photoRouter(t){
  let at=NOW;const sessions={byAccount:new Map()},http=createRouter(),requests=[];
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},chat:{isBanned:async()=>false}};
  registerPhoto({http,config:{nqClassPhoto:{enabled:true}},nowMs:()=>at,has:k=>k in services,get:k=>services[k],db:{one:async sql=>sql.includes('social_blocks')?null:{status:'active',age_band:'18+'}}});
  function net(i){
    const id='00000000-0000-4000-8000-'+String(i).padStart(12,'0');sessions.byAccount.set(id,{accountId:id,netId:i,channel:1,state:'active',conn:{},entity:{...SITE.photo}});
    return {online:true,conn:'live',social:{myNetId:()=>i},nqClassPhotoApi:async(method='GET',body)=>{
      let out;requests.push({i,method,body});await http.handle({path:'/v1/nq/classphoto',method,query:'',headers:{authorization:'Bearer '+id,'content-type':'application/json'},body:async()=>Buffer.from(body?JSON.stringify(body):'')},{sent:false,aborted:false,send(status,_headers,text){this.sent=true;const data=JSON.parse(text);out=status===200?{ok:true,data}:{ok:false,status,...data};}});return out;
    }};
  }
  const client=i=>{const n=net(i),s=createClassPhotoSession({net:n,search:'?nq2011sync=1',now:()=>at,getPosition:()=>SITE.photo,site:SITE,onCapture:()=>true});t.after(()=>s.dispose());return s;};
  return {net,client,requests,now:()=>at,advance:ms=>at+=ms};
}
test('NQBOARD3 done UI offers retake without Leave, saved note above actions, and real router preserves start limit',{timeout:30000},async t=>{
  const r=photoRouter(t),h=photoHost(),net=r.net(1);Object.assign(h.game.net,net);
  const ui=createClassPhoto({...h.options,now:r.now});t.after(()=>{ui.dispose();h.cleanup();});
  ui.stage.capture=async()=>true;ui.show();await ui.action('start');await ui.action('shoot');r.advance(5000);ui.session.tick();await flush();await flush();
  assert.equal(ui.session.snapshot().state,'done');
  const panel=h.all(h.doc.body).find(n=>n.dataset.nqClassphoto==='panel'),nodes=h.all(panel),actions=panel.children.find(n=>n.className?.includes('nq-classphoto-footer'));
  assert.ok(h.all(actions).some(n=>n.textContent==='Chụp lại'),'a direct retake action in done');
  assert.ok(!h.all(actions).some(n=>n.textContent==='Rời ảnh'),'no Leave prerequisite');
  const saved=nodes.find(n=>n.textContent==='Ảnh đã lưu trên máy của bạn');assert.ok(nodes.indexOf(saved)<nodes.indexOf(actions));assert.equal(saved.attributes.role,'status');
  await ui.action('start');assert.ok(ui.session.snapshot().startWaitSeconds>0,'real 60s limiter still applies');
  assert.ok(h.all(panel).some(n=>n.textContent.includes('chờ 55 giây')));
  r.advance(56000);await ui.action('start');assert.equal(ui.session.snapshot().state,'hosting');assert.equal(r.requests.filter(q=>q.body?.op==='leave').length,1,'existing conflict recovery performs one Leave');
});
test('NQBOARD3 a completed invitation is hidden while a different host can be joined directly from done',async t=>{
  const r=photoRouter(t),host=r.client(1),guest=r.client(2);await host.act('start');await guest.act('join',{id:host.snapshot().session.id});await host.act('shoot');r.advance(5000);
  await host.poll(true);await guest.poll(true);host.tick();guest.tick();await flush();await flush();assert.equal(guest.snapshot().state,'done');
  const old=host.snapshot().nearby[0]?.id;await guest.poll(true);assert.ok(!guest.snapshot().nearby.some(s=>s.id===old));
  const next=r.client(3);await next.act('start');await guest.poll(true);assert.equal(await guest.act('join',{id:next.snapshot().session.id}),true);assert.equal(guest.snapshot().state,'joined');
});

test('NQBOARD3 installed glue drains only the device user posts when net becomes live',async t=>{
  const THREE=await import('three'),{installNq}=await import('../../js/nq/index.js');
  const h=dom(),storage=memory(),previous={document:globalThis.document,window:globalThis.window};
  const create=h.doc.createElement,canvas=previous.document.createElement.bind(previous.document);
  h.doc.createElement=tag=>tag==='canvas'?canvas(tag):create(tag);h.doc.querySelector=()=>null;h.doc.querySelectorAll=()=>[];h.doc.fonts=previous.document.fonts;
  Object.assign(h.win,{location:{hostname:'localhost',search:'?qa=1&nq2011=1&nq2011sync=1'},__hp:{},setTimeout,clearTimeout,CustomEvent:class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}}});
  storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'guest',at:NOW}));
  let at=NOW;const posts=[],rows=[];
  const game={tier:1,scene:new THREE.Scene(),world:{colliders:[]},pState:{pos:{...SITE.yard.centre,y:2},yaw:0},hooks:{on:()=>()=>{},addInteraction:()=>()=>{}},
    interior:{active:false,adopt(adapter){this.active=!!adapter;},transition:async f=>f()},net:{online:false,conn:'offline',social:{trust:()=>({caps:{freeSay:false,readFree:false}})},
      nqBoardApi:async(method,body,query)=>{
        if(method==='GET')return {ok:true,data:{enabled:true,entries:query==='?surface=board'?rows:[]}};
        posts.push(body);const entry={id:String(posts.length),surface:'board',kind:body.kind,tpl:body.tpl,text:null,sig:body.sig,khoa:null,day:'2026-11-20',at};rows.push(entry);return {ok:true,data:{enabled:true,entry}};
      }}};
  let api;Object.assign(globalThis,{document:h.doc,window:h.win});
  t.after(async()=>{await api?.dispose();Object.assign(globalThis,previous);});
  api=await installNq(game,{win:h.win,doc:h.doc,storage,now:()=>at,AudioContext:null,THREE,search:h.win.location.search});await api.ready;await flush();
  assert.equal(await api.qa.enter('nq_lop_hoc'),true);api.qa.walkTo('write_board');await api.qa.act('write_board');
  h.submit(h.named('board-form'));h.submit(h.named('board-form'));await flush();assert.equal(posts.length,0);
  game.net.online=true;game.net.conn='live';api.tick(at);await flush();await flush();assert.equal(posts.length,1);
  at+=999;api.tick(at);await flush();assert.equal(posts.length,1);at++;api.tick(at);await flush();await flush();assert.equal(posts.length,2);
  assert.ok(posts.every(p=>p.sig==='parent'));assert.equal(new Set(posts.map(p=>p.clientId)).size,2);
  at+=1000;api.tick(at);await flush();assert.equal(posts.length,2);
});
