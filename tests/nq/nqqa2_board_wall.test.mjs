// NQQA2 (18/11/2026) — hồi quy phần trực tuyến THPT Ngô Quyền tìm thấy khi kiểm đầu-cuối trên máy chủ cục bộ:
//  bảng/tường đang mở phải hiện bài vừa kéo về từ máy chủ (trước đây chỉ vẽ một lần lúc mở, bài của người khác chỉ thấy
//  sau khi đóng rồi mở lại); rời phòng thì đóng hộp bảng/tường đang mở.
await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('three');
const {createBoardUI}=await import('../../js/nq/board/ui.js');
const {createWallUI}=await import('../../js/nq/wall/ui.js');
const {installNq}=await import('../../js/nq/index.js');
const {SITE}=await import('../../js/nq/site.js');
const {board_templates:templates,board_seed:boardSeed,wall_seed:wallSeed}=await import('../../js/nq/glue/content.js');

const NOW=Date.parse('2026-11-20T08:00:00+07:00');
const flush=async(n=6)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setImmediate(resolve));};
const tpl=(i=0)=>({o:templates.openers[i%templates.openers.length].id,t:templates.targets[i%templates.targets.length].id,w:templates.wishes[i%templates.wishes.length].id});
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

// ---- 1) hộp bảng / hộp tường đang mở ---------------------------------------------------------------------------------
test('NQQA2 an open board dialog shows entries that arrive from the server after it opened',t=>{
  const h=dom(),rows=[];
  const ui=createBoardUI({doc:h.doc,L:h.L,templates,seed:boardSeed,store:{list:()=>rows.slice(),post:()=>({ok:false,reason:'invalid'}),countToday:()=>0},emit(){},now:()=>NOW});
  t.after(()=>ui.dispose());
  assert.equal(ui.open(),true);
  const list=h.body.all(node=>node.className==='nqBoardList')[0];
  const before=list.children.slice();
  assert.ok(before.length>0,'seed lines are listed');
  assert.equal(typeof ui.refresh,'function','the dialog exposes a refresh for late pulls');
  ui.refresh();
  assert.deepEqual(list.children,before,'no redraw while the entry set is unchanged (keeps the reading position)');
  // Bài của người chơi khác về sau khi hộp đã mở.
  rows.push({id:'remote-board-7',kind:'tpl',sig:'alumni',tpl:tpl(1),day:'2026-11-20',at:NOW+1000});
  ui.refresh();
  assert.notDeepEqual(list.children,before);
  assert.ok(list.children[0].textContent.includes(templates.wishes[1].vi.slice(0,12))||list.children[0].textContent.includes(h.L(templates.signatures.alumni)),'the newest remote line is first');
  assert.equal(list.children.length,Math.min(20,before.length+1));
  ui.close();
  assert.doesNotThrow(()=>ui.refresh(),'refresh on a closed dialog is inert');
});

test('NQQA2 an open cohort wall shows marks that arrive from the server after it opened',t=>{
  const h=dom(),rows=[];
  const ui=createWallUI({doc:h.doc,L:h.L,content:wallSeed,templates,store:{list:()=>rows.slice(),post:()=>({ok:false,reason:'role'}),countToday:()=>0},
    getRole:()=>({role:'student',khoa:'2024–2027'}),emit(){},now:()=>NOW});
  t.after(()=>ui.dispose());
  assert.equal(ui.open(),true);
  const marks=()=>h.body.all(node=>node.tagName==='ARTICLE').length;
  const seeded=marks();
  assert.ok(seeded>0);
  assert.equal(typeof ui.refresh,'function');
  ui.refresh();
  assert.equal(marks(),seeded);
  rows.push({id:'remote-wall-3',khoa:'1990–1993',kind:'tpl',tpl:tpl(2),day:'2026-11-20',at:NOW+1000});
  ui.refresh();
  assert.equal(marks(),seeded+1,'the alumnus mark posted by another player is visible without reopening');
  ui.close();
  assert.doesNotThrow(()=>ui.refresh());
});

// ---- cài đặt thật (glue): hộp đang mở + rời phòng -------------------------------------------------------------------------------------
function host(storage,request,h=dom()) {
  const previous={window:globalThis.window,document:globalThis.document,CustomEvent:globalThis.CustomEvent};
  const hooks=new Set(),hook=fn=>{hooks.add(fn);return()=>hooks.delete(fn);};
  Object.assign(globalThis,{window:h.win,document:h.doc});
  const game={tier:1,scene:new THREE.Scene(),world:{colliders:[]},pState:{pos:{...SITE.yard.centre,y:2},yaw:0},
    hooks:{on:(_type,fn)=>hook(fn),addInteraction:hook},
    interior:{active:false,adopt(adapter){this.active=!!adapter;},transition:async fn=>fn()},
    net:{online:true,nqBoardApi:request,social:{trust:()=>({caps:{freeSay:false,readFree:false}})}}};
  return {...h,game,hooks,restore:()=>Object.assign(globalThis,previous)};
}
const memory=()=>{const values=new Map();return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};};

test('NQQA2 leaving a room closes an open board dialog, and a late pull redraws the open dialog',{timeout:30000},async()=>{
  const storage=memory();let entries=[],gets=0;
  storage.setItem('hp3d.nq.role.v1',JSON.stringify({role:'student',name:'Nguyễn Văn An',khoa:'2024–2027',at:NOW}));
  const request=async(method,_body,query)=>{
    if(method!=='GET')return {ok:false,status:500,error:'server_error'};
    if(query==='?surface=board')gets++;
    return {ok:true,data:{enabled:true,entries:query==='?surface=board'?entries:[]}};
  };
  const h=host(storage,request);
  h.win.location={hostname:'localhost',search:'?qa=1&nq2011=1&nq2011sync=1'};h.win.__hp={};
  h.doc.fonts=globalThis.document?.fonts;
  let api,now=NOW;
  try{
    api=await installNq(h.game,{win:h.win,doc:h.doc,storage,now:()=>now,AudioContext:null,THREE,search:h.win.location.search});
    await api.ready;await flush();
    assert.equal(await api.qa.enter('nq_lop_hoc'),true);
    // Người khác vừa đăng; lần kéo kế tiếp (sau 60 s tiết lưu) mang bài đó về SAU khi hộp đã mở.
    entries=[{id:'41',surface:'board',kind:'tpl',tpl:tpl(2),text:null,sig:'alumni',khoa:null,day:'2026-11-20',at:NOW+5000}];
    now+=61000;
    assert.equal(api.qa.walkTo('write_board'),true);
    assert.equal(await api.qa.act('write_board'),true);
    const overlay=()=>h.body.all(node=>node.className==='nqBoardOverlay')[0];
    const first=()=>overlay().all(node=>node.className==='nqBoardEntry')[0]?.textContent??'';
    assert.ok(overlay(),'the board dialog is open');
    await flush();
    assert.ok(gets>=2,'opening the board pulled again');
    assert.ok(first().includes(h.L(templates.signatures.alumni)),'the late remote line is drawn in the open dialog: '+first());
    assert.equal(await api.qa.leave(),true);
    assert.equal(overlay(),undefined,'no modal board dialog survives outside the room');
  }finally{await api?.dispose();h.restore();}
});
