// FB-NQID: the client's name validator gives the server's answer on every case, and the
// client keeps a refused cohort-wall note without stopping its outbox.
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {createIdentity,NAME_POLICY}=await import('../../js/nq/role/identity.js');
const {parseName,parseGiven}=await import('../../js/shared/person_name.js');
const {checkBoardText}=await import('../../js/shared/board_text.js');
const server=await import('../../server/src/api/nq_id_rules.js');
const {createNqSync}=await import('../../js/nq/board/sync.js');
const {createWallUI}=await import('../../js/nq/wall/ui.js');
const {createWallStore}=await import('../../js/nq/wall/wall.js');
const {contentTable}=await import('../../js/shared/ui_text.js');
const {L}=await import('../../js/nq/contract.js');
const {vnDay}=await import('../../js/shared/v2/clock.js');
const read=path=>JSON.parse(fs.readFileSync(new URL(path,import.meta.url),'utf8'));
const round2=read('../../server/test/fixtures/fb_nqid_round2.json');
const cases=read('../../server/test/fixtures/fb_nqid_cases.json'),policy=read('../../content/nq/name_policy.json'),boardJson=read('../../content/nq/board_templates.json');
const moderate=s=>checkBoardText(s,{freeSay:true,schoolNames:boardJson.schoolNames});
const NOW=Date.parse('2026-11-18T12:00:00+07:00');
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D');
const client=input=>parseName(input,{policy:NAME_POLICY,moderate});

function everyCase(){
  const people=[...policy.reserved.historical,...policy.reserved.leaders_former_deceased,...Object.values(policy.protected.people).flat()];
  const set=new Set([...cases.matrix,...cases.controls,...cases.valid,...cases.hostile.map(h=>h.input)]);
  for(const name of [...cases.controls,...cases.valid,...people]){
    set.add(fold(name));set.add(name.toLowerCase());set.add(name.toUpperCase());set.add(name.normalize('NFD'));set.add('  '+name.replace(/ /g,'   ')+' ');
    set.add(name.split(' ').toReversed().join(' '));set.add('Bác '+name);
  }
  for(const mark of policy.protected.marks)set.add(mark+' An');
  for(const word of [...policy.titles,...policy.profanity])set.add('Nguyễn '+word);
  for(const row of [...round2.hostile,...round2.legit])set.add(row.input);
  return [...set];
}

test('FB-NQID client and server validators agree on every case',()=>{
  const all=everyCase(),split=[];let accepted=0;
  assert.ok(all.length>1000,'case count '+all.length);
  for(const input of all){
    const local=client(input);
    if(local.ok){
      accepted++;
      // The client stores and sends its canonical spelling; the server accepts exactly that.
      if(!server.checkName(local.name))split.push({input,client:local.name,server:false});
      if(server.checkName(input)!==(input===local.name))split.push({input,client:local.name,server:server.checkName(input)});
      if(server.reservedLike({name:local.name})!==(local.reservedLike===true))split.push({input,reservedLike:local.reservedLike===true});
      if(server.needsReview({name:local.name})!==(local.review===true))split.push({input,review:local.review===true});
    } else if(server.checkName(input))split.push({input,client:local.code+':'+(local.reason??''),server:true});
  }
  assert.deepEqual(split,[]);
  assert.ok(accepted>=36);
});

test('FB-NQID the client refuses all 66 matrix probes and 40 hostile variants, and keeps the 36 real names',()=>{
  for(const input of [...cases.matrix,...cases.hostile.map(h=>h.input)])assert.equal(client(input).ok,false,JSON.stringify(input));
  for(const input of [...cases.controls,...cases.valid]){const r=client(input);assert.equal(r.ok,true,input);assert.equal(r.name,input);}
  for(const input of cases.leakedOnBase)assert.equal(client(input).code,'name_blocked',input);
});

test('FB-NQID the local identity store applies the same answers, including for given names',()=>{
  for(const input of [...cases.leakedOnBase,...cases.hostile.map(h=>h.input)]){
    const identity=createIdentity({storage:null,now:()=>NOW});
    assert.notEqual(identity.set({role:'alumni',name:input,khoa:'1990–1993'}).ok,true,JSON.stringify(input));
    assert.equal(identity.get()?.name,undefined,JSON.stringify(input));
  }
  for(const input of [...cases.controls,...cases.valid]){
    const identity=createIdentity({storage:null,now:()=>NOW});
    assert.deepEqual(identity.set({role:'alumni',name:input,khoa:'1990–1993'}),{ok:true},input);
    assert.equal(identity.get().name,input);
  }
  for(const given of ['An','Lâm','Tùng','Bưởi','Admin','Mod','Lon','Facebook','Hitler','Thầy'])assert.equal(parseGiven(given,{policy:NAME_POLICY,moderate}).ok===true,server.checkGiven(given),given);
});

test('FB-NQID r2 the client gives the server fixture answer on every red-team name: refused, held or shown',()=>{
  const answer=(input,given)=>{
    const r=(given?parseGiven:parseName)(input,{policy:NAME_POLICY,moderate});
    return !r.ok||r.name!==input?'refused':r.review?'held':'shown';
  };
  const wrong=[];
  for(const [rows,given]of [[round2.hostile,false],[round2.legit,false],[round2.givenHostile,true],[round2.givenLegit,true]])for(const row of rows){
    const got=answer(row.input,given);
    if(got!==row.want)wrong.push({input:row.input,want:row.want,got});
    const local=(given?parseGiven:parseName)(row.input,{policy:NAME_POLICY,moderate});
    if(local.ok&&local.name===row.input&&server.needsReview(given?{given:row.input}:{name:row.input})!==(local.review===true))wrong.push({input:row.input,review:'split'});
    if((given?server.checkGiven:server.checkName)(row.input)!==(got!=='refused'))wrong.push({input:row.input,server:'split'});
  }
  assert.deepEqual(wrong,[]);
  assert.deepEqual(round2.hostile.filter(row=>row.want==='shown').map(row=>row.input),['Tô Văn Lâm','Đỗ Nam Trung','Phạm Chính']);
  // A held name is still a valid local identity: the player keeps it on their own device.
  const identity=createIdentity({storage:null,now:()=>NOW});
  assert.deepEqual(identity.set({role:'alumni',name:'Vàng Thị Mỷ',khoa:'1990–1993'}),{ok:true});
  assert.equal(identity.get().name,'Vàng Thị Mỷ');
});

const tpl={o:boardJson.openers[0].id,t:boardJson.targets[0].id,w:boardJson.wishes[0].id};
const at=Date.parse('2026-11-20T08:00:00+07:00');
const local=(surface,id)=>({id,kind:'tpl',tpl:{...tpl},...(surface==='board'?{sig:'student'}:{khoa:'1990–1993'}),day:vnDay(at),at});
const remoteRow=(body,id)=>({id,surface:body.surface,kind:'tpl',tpl:body.tpl,text:null,sig:body.sig??null,khoa:body.khoa??null,day:vnDay(at),at});

test('FB-NQID alumni_only keeps the wall note local, never halts the outbox and retries after a minute',async()=>{
  let clock=at,refuse=true,serial=0;const posts=[],map=new Map();
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  const rows={board:[local('board','b-1')],wall:[local('wall','w-1')]};
  const request=async(method,body)=>{
    if(method==='GET')return {ok:true,data:{enabled:true,entries:[]}};
    posts.push(body.surface);
    if(body.surface==='wall'&&refuse)return {ok:false,status:403,error:'alumni_only'};
    return {ok:true,data:{enabled:true,entry:remoteRow(body,String(++serial))}};
  };
  const sync=createNqSync({request,isOnline:()=>true,storage,now:()=>clock,templates:boardJson,localEntries:surface=>rows[surface]});
  const first=await sync.push('wall',rows.wall[0]);
  assert.deepEqual(first,{ok:false,error:'alumni_only'});
  assert.equal(JSON.parse(map.get('hp3d.nq.sync.v1')??'{}').halted??null,null,'the outbox is not halted');
  clock+=1500;assert.deepEqual(await sync.push('wall',rows.wall[0]),{ok:false,error:'alumni_only'});
  assert.deepEqual(posts,['wall'],'no second request inside the wait');
  // The thank-you board is not stuck behind the deferred wall note.
  clock+=1500;const drained=await sync.resync();
  assert.equal(drained.ok,true,JSON.stringify(drained));assert.deepEqual(posts,['wall','board']);
  // After a minute the wall is retried; once the identity sync has landed it goes through.
  refuse=false;clock+=61000;
  const again=await sync.resync();
  assert.equal(again.ok,true,JSON.stringify(again));assert.deepEqual(posts,['wall','board','wall']);
  sync.dispose();
});

test('FB-NQID r2 a wall that keeps answering alumni_only is asked again after 1, 4 and 16 minutes, then no more',async()=>{
  let clock=at;const posts=[],map=new Map();
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  const rows={board:[],wall:[local('wall','w-1')]};
  const request=async(method,body)=>{
    if(method==='GET')return {ok:true,data:{enabled:true,entries:[]}};
    posts.push(clock-at);return {ok:false,status:403,error:'alumni_only'};
  };
  const sync=createNqSync({request,isOnline:()=>true,storage,now:()=>clock,templates:boardJson,localEntries:surface=>rows[surface]});
  // One attempt a second for two days of client time.
  for(let step=0;step<2*86400;step+=30){clock=at+step*1000;await sync.resync();}
  assert.equal(posts.length,4,JSON.stringify(posts));
  const gaps=posts.slice(1).map((t,i)=>Math.round((t-posts[i])/60000));
  assert.deepEqual(gaps,[1,4,16]);
  assert.equal(JSON.parse(map.get('hp3d.nq.sync.v1')??'{}').halted??null,null,'the outbox is never halted for it');
  assert.equal(rows.wall.length,1,'the note stays on the device');
  sync.dispose();
});

function fakeDoc(){
  const nodes=[],listeners=new Set();let doc;
  class Node{
    constructor(tag){this.tagName=tag;this.children=[];this.style={};this.value='';this.hidden=false;nodes.push(this);}
    append(...children){for(const child of children){child.parentNode=this;this.children.push(child);}}
    replaceChildren(...children){for(const child of this.children)child.parentNode=null;this.children=[];this.append(...children);}
    setAttribute(key,value){this[key]=value;}
    addEventListener(type,fn){listeners.add({node:this,type,fn});}
    removeEventListener(type,fn){for(const l of listeners)if(l.node===this&&l.type===type&&l.fn===fn)listeners.delete(l);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    focus(){doc.activeElement=this;}
    fire(type,extra={}){for(const l of [...listeners])if(l.node===this&&l.type===type)l.fn({target:this,preventDefault(){},stopPropagation(){},...extra});}
  }
  doc=new Node('document');doc.body=new Node('body');doc.documentElement={lang:'vi'};doc.createElement=tag=>new Node(tag);
  return {doc,nodes,tag:tag=>nodes.filter(n=>n.tagName===tag).at(-1)};
}

test('FB-NQID the wall dialog shows its existing blocked notice when the server answers alumni_only',async()=>{
  const seed=contentTable(read('../../content/nq/wall_seed.json'),'content/nq/wall_seed.json');
  const templates=contentTable(boardJson,'content/nq/board_templates.json');
  for(const [answer,blocked]of [[{ok:false,error:'alumni_only'},true],[{ok:true,id:'remote-wall-1'},false],[{ok:false,error:'network'},false]]){
    const map=new Map(),host=fakeDoc();
    const store=createWallStore({storage:{getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)},now:()=>at});
    const ui=createWallUI({doc:host.doc,L,content:seed,templates,store,getRole:()=>({role:'alumni',khoa:'1990–1993'}),canFreeSay:()=>false,now:()=>at,sync:async()=>answer});
    ui.open();host.tag('form').fire('submit');
    assert.equal(store.list().length,1,'the note is kept on the device');
    assert.ok(host.nodes.some(n=>n.textContent===seed.ui.saved.vi));
    for(let i=0;i<4;i++)await Promise.resolve();
    assert.equal(host.nodes.some(n=>n.textContent===seed.ui.blocked.vi),blocked,JSON.stringify(answer));
    ui.dispose();
  }
});

test('FB-NQID r3 the client gives the server answer on every round-3 name (150 new hostile, 80 real)',()=>{
  const round3=read('../../server/test/fixtures/fb_nqid_round3.json'),wrong=[];
  for(const row of [...round3.hostile,...round3.real]){
    const local=parseName(row.input,{policy:NAME_POLICY,moderate});
    const got=!local.ok||local.name!==row.input?'refused':local.review?'held':'shown';
    if(got!==row.want)wrong.push({input:row.input,want:row.want,got});
    if(server.checkName(row.input)!==(got!=='refused'))wrong.push({input:row.input,server:'split'});
    if(got!=='refused'&&server.needsReview({name:row.input})!==(local.review===true))wrong.push({input:row.input,review:'split'});
  }
  assert.deepEqual(wrong,[]);
  assert.deepEqual(round3.hostile.filter(row=>row.want==='shown'),[]);assert.deepEqual(round3.real.filter(row=>row.want==='refused'),[]);
});
