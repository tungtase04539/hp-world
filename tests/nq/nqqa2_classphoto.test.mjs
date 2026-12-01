// NQQA2 (18/11/2026) — hồi quy ảnh lớp 20/11 tìm thấy khi kiểm đầu-cuối trên máy chủ cục bộ: máy chủ chỉ cho mỗi tài khoản
//  một lần Start mỗi phút nhưng máy khách chỉ báo "Chưa thể vào ảnh"; nay báo còn chờ bao nhiêu giây, và ảnh đủ 12 người /
//  đã đóng có lời riêng.
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {createRouter}=await import('../../server/src/http/router.js');
const {register}=await import('../../server/src/api/nq_classphoto.js');
const {createClassPhotoSession}=await import('../../js/nq/classphoto/session.js');
const {createClassPhoto}=await import('../../js/nq/classphoto/ui.js');
const {SITE}=await import('../../js/nq/site.js');

const NOW=Date.parse('2026-11-20T08:00:00+07:00');
const makeCanvas=globalThis.document.createElement.bind(globalThis.document);

// ---- DOM giả tối thiểu: đủ cho hộp bảng, hộp tường và bảng ảnh lớp -------------------------------------------------------
function dom() {
  class Target {
    listeners=new Map();
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
    removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
    dispatchEvent(event){event.target??=this;for(const fn of [...(this.listeners.get(event.type)??[])])fn(event);return true;}
  }
  const doc=new Target(),win=new Target();
  class Element extends Target {
    constructor(tag){super();this.tagName=String(tag).toUpperCase();this.children=[];this.parentNode=null;this.dataset={};this.style={};this.own='';this.value='';this.hidden=false;}
    get textContent(){return this.own+this.children.map(child=>child.textContent).join('');}
    set textContent(value){this.children=[];this.own=String(value??'');}
    append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
    appendChild(node){this.append(node);return node;}
    replaceChildren(...nodes){for(const node of this.children)node.parentNode=null;this.children=[];this.append(...nodes);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null;}
    setAttribute(key,value){this[key]=String(value);}
    contains(node){for(let at=node;at;at=at.parentNode)if(at===this)return true;return false;}
    querySelector(){return null;}
    focus(){doc.activeElement=this;}
    click(){this.dispatchEvent({type:'click',preventDefault(){},stopPropagation(){}});}
    all(test,found=[]){if(test(this))found.push(this);for(const child of this.children)child.all(test,found);return found;}
  }
  Object.assign(doc,{createElement:tag=>tag==='canvas'?makeCanvas(tag):new Element(tag),body:new Element('body'),head:new Element('head'),
    documentElement:{lang:'vi'},defaultView:win,activeElement:null,querySelector:()=>null,querySelectorAll:()=>[]});
  Object.assign(win,{CustomEvent:class{constructor(type,{detail}={}){this.type=type;this.detail=detail;}},
    location:{hostname:'example.org',search:'?nq2011=1&nq2011sync=1'},setTimeout,clearTimeout});
  return {doc,win,body:doc.body,L:pair=>pair[doc.documentElement.lang==='en'?'en':'vi']};
}

// ---- 2) ảnh lớp: lời báo hạn Start ------------------------------------------------------------------------------------
function photoServer() {
  let at=NOW;
  const sessions={byAccount:new Map()};
  const services={sessions,auth:{verifyAccess:async token=>({sub:token})},chat:{isBanned:async()=>false}};
  const http=createRouter();
  register({http,config:{nqClassPhoto:{enabled:true}},nowMs:()=>at,has:key=>key in services,get:key=>services[key],
    db:{async one(sql){return sql.includes('social_blocks')?null:{status:'active',age_band:'18+'};}}});
  const account=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  async function call(i,method='GET',body){
    let result;
    await http.handle({path:'/v1/nq/classphoto',method,query:'',headers:{authorization:'Bearer '+account(i),'content-type':'application/json'},
      body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))},
    {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  function net(i){
    sessions.byAccount.set(account(i),{accountId:account(i),netId:i,channel:1,state:'active',conn:{},entity:{...SITE.photo}});
    return {online:true,conn:'live',social:{myNetId:()=>i},async nqClassPhotoApi(method='GET',body){
      const r=await call(i,method,body);
      return r.status===200?{ok:true,data:r.body}:{ok:false,error:r.body?.error??'server_error',status:r.status,...(typeof r.body?.id==='string'?{id:r.body.id}:{})};
    }};
  }
  return {net,advance:ms=>{at+=ms;},now:()=>at};
}

// Lời chờ 60 giây của Start đã có ở NQPHOTO2 (tests/nq/nqphoto2_start_limit.test.mjs); tệp này giữ phần ảnh đủ người / đã đóng.
test('NQQA2 a full or closed photo is named as such; other refusals stay generic',async t=>{
  const s=photoServer();
  const host=createClassPhotoSession({net:s.net(1),search:'?nq2011sync=1',now:s.now,getPosition:()=>SITE.photo,site:SITE});
  t.after(()=>host.dispose());
  assert.equal(await host.act('start'),true);
  assert.equal(host.snapshot().refusal,null);
  const id=host.snapshot().session.id,guests=[];
  for(let i=2;i<=13;i++){const g=createClassPhotoSession({net:s.net(i),search:'?nq2011sync=1',now:s.now,getPosition:()=>SITE.photo,site:SITE});guests.push(g);t.after(()=>g.dispose());}
  for(const g of guests.slice(0,11))assert.equal(await g.act('join',{id}),true);
  assert.equal(await guests[11].act('join',{id}),false);
  assert.deepEqual(guests[11].snapshot().refusal,{op:'join',error:'full'});
  s.advance(21000);
  assert.equal(await guests[11].act('join',{id}),false);
  assert.deepEqual(guests[11].snapshot().refusal,{op:'join',error:'closed'});
});
test('NQQA2 the panel has Vietnamese and English lines for a full and a closed photo',()=>{
  const copy=JSON.parse(readFileSync(new URL('../../content/nq/classphoto.json',import.meta.url),'utf8'));
  for(const key of ['full','closed','startWait','unavailable'])for(const lang of ['vi','en'])assert.ok(copy.labels[key]?.[lang]?.trim(),key+':'+lang);
  const ui=readFileSync(new URL('../../js/nq/classphoto/ui.js',import.meta.url),'utf8');
  assert.match(ui,/refused\?\.op===op\?`labels\.\$\{refused\.error\}`:'labels\.unavailable'/);
});
