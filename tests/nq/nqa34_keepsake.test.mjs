await import('../net/register.mjs');
// NQA34-A4: the visit badge could not be saved or shared. The keepsake card is a
// 1080 x 1350 canvas drawn on the device (medal art + title + person + school),
// saved through a tapped <a download>, never uploaded, and its canvases give
// their memory back as soon as the PNG exists (iOS canvas memory cap).
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {userText,uiPlain}=await import('../../js/shared/ui_text.js');
const {checkBoardText}=await import('../../js/nq/board/rules.js');
const url=new URL('../../js/nq/visit/keepsake.js',import.meta.url);
const K=await import(url).catch(error=>{if(error?.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return {};throw error;});
const read=file=>fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const name=text=>userText(checkBoardText(text,{freeSay:true}));
const student=()=>({name:name('Nguyễn Minh Anh'),khoa:'2024–2027'}), alumnus=()=>({name:name('Trần Thu Hà'),khoa:'1990–1993'});
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function fakeDoc({blob=true}={}) {
  const canvases=[],listeners=new Map(),revoked=[],urls=[];
  const all=n=>[n,...n.children.flatMap(all)];
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};this.textContent='';this.className='';this.calls=[];if(this.tagName==='CANVAS'){this.width=300;this.height=150;this.peak=[0,0];canvases.push(this);}}
    append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}
    setAttribute(k,v){this.attributes[k]=String(v);}
    focus(){this.focused=true;}
    getContext(){
      this.peak=[this.width,this.height];const calls=this.calls;
      return this.ctx??=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?s=>({width:[...String(s)].length*20}):String(k).startsWith('create')?()=>({addColorStop(){}}):(...args)=>{if(k==='fillText'||k==='drawImage')calls.push([k,...args,t.font,t.fillStyle]);},set:(t,k,v)=>{t[k]=v;return true;}});
    }
    toBlob(fn,type){this.blobSize=[this.width,this.height];this.blobType=type;fn(blob?new Blob(['png'],{type}):null);}
  }
  const doc={body:new Element('body'),createElement:tag=>new Element(tag),fonts:{loaded:[],load(f){this.loaded.push(f);return Promise.resolve();}},
    addEventListener(k,fn){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(fn);},removeEventListener(k,fn){listeners.get(k)?.delete(fn);}};
  const win=new EventTarget();win.URL={createObjectURL(b){urls.push(b);return 'blob:nqa34-'+urls.length;},revokeObjectURL:u=>revoked.push(u)};
  return {doc,win,canvases,revoked,urls,all,key:k=>{for(const fn of [...(listeners.get('keydown')??[])])fn({key:k,preventDefault(){}});},listeners:()=>[...listeners.values()].reduce((n,s)=>n+s.size,0)};
}

test('NQA34 keepsake copy: title, "{name} · Khóa {khoa}" for students and alumni, no person line for guests',()=>{
  assert.equal(typeof K.keepsakeLines,'function','js/nq/visit/keepsake.js is missing');
  const plain=lines=>({title:uiPlain(lines.title),person:lines.person&&uiPlain(lines.person),school:uiPlain(lines.school)});
  assert.deepEqual(plain(K.keepsakeLines({person:student()})),{title:'Thẻ kỷ niệm ngày về trường',person:'Nguyễn Minh Anh · Khóa 2024–2027',school:'THPT Ngô Quyền · 20/11/2026'});
  assert.equal(plain(K.keepsakeLines({person:alumnus()})).person,'Trần Thu Hà · Khóa 1990–1993');
  assert.equal(plain(K.keepsakeLines({lang:'en',person:alumnus()})).person,'Trần Thu Hà · Class of 1990–1993');
  // Guests, a missing name, a malformed cohort and unmoderated plain strings: no person line.
  for(const person of [null,undefined,{},{khoa:'1990–1993'},{name:name('Trần Thu Hà')},{name:name('Trần Thu Hà'),khoa:'1990-93'},{name:'Trần Thu Hà',khoa:'1990–1993'}])
    assert.equal(K.keepsakeLines({person}).person,null,JSON.stringify(person??null));
  assert.deepEqual(K.KEEPSAKE_SIZE,{width:1080,height:1350});
});

test('NQA34 keepsake card composition: medal art, then title, person and school lines inside the 1080 px card',()=>{
  const h=fakeDoc(),canvas=h.doc.createElement('canvas'),medal={medal:true};
  canvas.width=1080;canvas.height=1350;
  K.drawKeepsakeCard(canvas.getContext('2d'),{person:student(),medal});
  const texts=canvas.calls.filter(c=>c[0]==='fillText'),image=canvas.calls.find(c=>c[0]==='drawImage');
  assert.deepEqual(texts.map(c=>c[1]),['Thẻ kỷ niệm ngày về trường','Nguyễn Minh Anh · Khóa 2024–2027','THPT Ngô Quyền · 20/11/2026']);
  for(const [,text,x,y,maxW,font] of texts){
    assert.equal(x,540,'centred');assert.ok(y>100&&y<1250);assert.ok(maxW<=1080-2*100,'inside the border');
    assert.match(font,/^(600|700) \d+px "Be Vietnam Pro", sans-serif$/);assert.ok([...text].length*20<=maxW,'the fitted line is not squeezed');
  }
  assert.ok(texts[0][3]<texts[1][3]&&texts[1][3]<texts[2][3]);
  assert.equal(image[1],medal);assert.deepEqual(image.slice(2,6),[220,300,640,640]);assert.ok(texts[0][3]<image[3]&&texts[1][3]>image[3]+640,'medal between title and person line');
  // Guest card: the same card without the person line.
  const guest=h.doc.createElement('canvas');K.drawKeepsakeCard(guest.getContext('2d'),{person:null,medal});
  assert.deepEqual(guest.calls.filter(c=>c[0]==='fillText').map(c=>c[1]),['Thẻ kỷ niệm ngày về trường','THPT Ngô Quyền · 20/11/2026']);
  assert.throws(()=>K.drawKeepsakeCard(null,{}),TypeError);
});

test('NQA34 keepsake dialog: tapped download link with new-tab and press-and-hold fallbacks, local-only note, canvases freed',async()=>{
  const h=fakeDoc(),changes=[],toasts=[];let person=student();
  const keepsake=K.createKeepsake({doc:h.doc,win:h.win,getPerson:()=>person,getYear:()=>2026,toast:t=>toasts.push(t),onChange:v=>changes.push(v)});
  assert.equal(await keepsake.open(),true);
  const [card,medal]=h.canvases;
  assert.equal(h.canvases.length,2);assert.deepEqual(card.peak,[1080,1350]);assert.deepEqual(card.blobSize,[1080,1350]);assert.equal(card.blobType,'image/png');assert.deepEqual(medal.peak,[640,640]);
  for(const canvas of h.canvases)assert.deepEqual([canvas.width,canvas.height],[0,0],'canvas memory not released');
  assert.ok(card.calls.some(c=>c[1]==='Nguyễn Minh Anh · Khóa 2024–2027'));assert.ok(medal.calls.some(c=>c[0]==='fillText'),'medal art from badge.js');
  assert.ok(h.doc.fonts.loaded.some(f=>f.startsWith('700 '))&&h.doc.fonts.loaded.some(f=>f.startsWith('600 ')));
  const dialog=h.doc.body.children[0],nodes=h.all(dialog),by=tag=>nodes.filter(n=>n.tagName===tag);
  assert.equal(h.doc.body.children.length,1);assert.equal(dialog.attributes.role,'dialog');assert.equal(dialog.attributes['aria-modal'],'true');assert.equal(dialog.dataset.hud,'1','touches inside must not start the joystick');
  const [img]=by('IMG'),[link]=by('A'),[close]=by('BUTTON');
  assert.equal(img.src,'blob:nqa34-1');assert.equal(img.alt,'Thẻ kỷ niệm ngày về trường của bạn');
  assert.equal(link.textContent,'Tải thẻ về máy');assert.equal(link.href,img.src);assert.match(link.download,/^NgoQuyen-TheKyNiem-.*\.png$/);
  assert.equal(link.target,'_blank','browsers that ignore download open the image in a tab');assert.equal(link.rel,'noopener');
  const order=nodes.map(n=>n.textContent).filter(Boolean);
  assert.deepEqual(order,['Thẻ kỷ niệm ngày về trường','Tải thẻ về máy','Nhấn giữ ảnh để lưu','Thẻ chỉ tạo trên máy của bạn.','Đóng'],'note sits under the button');
  assert.equal(nodes.find(n=>n.textContent==='Nhấn giữ ảnh để lưu').className,'nq-keepsake-hold');
  assert.deepEqual(changes,[true]);assert.equal(keepsake.isOpen(),true);assert.equal(await keepsake.open(),true);assert.equal(h.canvases.length,2,'already open: no second render');
  close.onclick();
  assert.equal(h.doc.body.children.length,0);assert.deepEqual(h.revoked,['blob:nqa34-1']);assert.deepEqual(changes,[true,false]);assert.equal(h.listeners(),0);
  // Later, from another panel: its button or the window event; alumnus this time; Escape closes.
  person=alumnus();const panel=h.doc.createElement('section'),button=keepsake.offer(panel);
  assert.equal(button.textContent,'Xem thẻ kỷ niệm');assert.equal(panel.children[0],button);
  button.onclick();await flush();await flush();
  assert.equal(keepsake.isOpen(),true);assert.ok(h.canvases[2].calls.some(c=>c[1]==='Trần Thu Hà · Khóa 1990–1993'));
  h.key('Escape');assert.equal(keepsake.isOpen(),false);
  person=null;h.win.dispatchEvent(new Event(K.KEEPSAKE_EVENT));await flush();await flush();
  assert.equal(keepsake.isOpen(),true);assert.deepEqual(h.canvases[4].calls.filter(c=>c[0]==='fillText').map(c=>c[1]),['Thẻ kỷ niệm ngày về trường','THPT Ngô Quyền · 20/11/2026']);
  for(const canvas of h.canvases)assert.deepEqual([canvas.width,canvas.height],[0,0]);
  keepsake.dispose();assert.equal(h.doc.body.children.length,0);assert.equal(h.revoked.length,3);assert.equal(await keepsake.open(),false);
  h.win.dispatchEvent(new Event(K.KEEPSAKE_EVENT));await flush();assert.equal(h.canvases.length,6,'disposed: no listener left');assert.deepEqual(toasts,[]);
});

test('NQA34 keepsake needs the earned badge, frees its canvases on failure and never talks to the network',async()=>{
  const locked=fakeDoc(),none=K.createKeepsake({doc:locked.doc,win:locked.win,getYear:()=>2026,allowed:()=>false});
  assert.equal(await none.open(),false);assert.equal(locked.canvases.length,0);none.dispose();
  const h=fakeDoc({blob:false}),toasts=[],keepsake=K.createKeepsake({doc:h.doc,win:h.win,getYear:()=>2026,toast:t=>toasts.push(t)});
  assert.equal(await keepsake.open({quiet:true}),false);assert.deepEqual(toasts,[]);
  assert.equal(await keepsake.open(),false);assert.deepEqual(toasts,['Chưa tạo được thẻ. Bạn thử lại nhé.']);
  assert.equal(h.doc.body.children.length,0);assert.equal(h.urls.length,0);
  for(const canvas of h.canvases)assert.deepEqual([canvas.width,canvas.height],[0,0]);
  keepsake.dispose();
  const source=read('js/nq/visit/keepsake.js');
  assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|\.net\b|<text|createElementNS/,'local drawing only, no SVG text');
  assert.doesNotMatch(source,/[À-ỹ]/u,'copy lives in content/nq/keepsake.json');
  // Wiring: badge_earned opens the card (medal dialog as fallback); the activities panel offers it later.
  const install=read('js/nq/glue/install.js');
  assert.match(install,/createKeepsake\(\{doc,win,lang,getYear:badgeYear,allowed:\(\)=>tracker\.progress\(\)\.badge,/);
  assert.match(install,/keepsake\.open\(\{quiet:true\}\)\.then\(ok=>\{if\(!ok&&!dead\)view\.badge\(badgeYear\(\)\);\}\)/);
  assert.match(install,/if\(tracker\.progress\(\)\.badge\)keepsake\.offer\(/);
  const css=read('css/nq.css');
  assert.match(css,/\.nq-keepsake img\{[^}]*-webkit-touch-callout:default/);assert.match(css,/@media \(pointer:coarse\)\{\.nq-keepsake-hold\{display:block\}\}/);
  assert.match(css,/\.nq-keepsake :is\(a,button\),\.nq-keepsake-open\{[^}]*min-height:48px/);
});
