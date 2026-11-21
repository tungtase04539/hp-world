await import('./net/register.mjs');
const {test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const {El,makeDocument,makeStorage}=await import('./net/dom_stub.mjs');

const {PHONE_APPS}=await import('../js/phone/routes.js');

// The shared DOM stub flattens HTML. Model the shell's nested static template
// and DOM reparenting so the snapshot also detects a control moving parents.
const parentAppend=El.prototype.appendChild;
El.prototype.appendChild=function(el){el.remove?.();return parentAppend.call(this,el);};
const parentInsert=El.prototype.insertBefore;
El.prototype.insertBefore=function(el,ref){if(el===ref)return el;el.remove?.();return parentInsert.call(this,el,ref);};
El.prototype.prepend=function(el){this.insertBefore(el,this.firstChild);};
El.prototype.after=function(el){const p=this.parentNode;p.insertBefore(el,p.children[p.children.indexOf(this)+1]);};
El.prototype.removeAttribute=function(k){delete this[k];};
Object.defineProperty(El.prototype,'lastElementChild',{get(){return this.children.at(-1);}});
Object.defineProperty(El.prototype,'innerHTML',{set(html){
  const stack=[this];this.replaceChildren();
  for(const match of html.matchAll(/<(\/)?([a-z0-9]+)([^>]*)>|([^<]+)/gi)){
    const [,close,tag,attrs,words]=match,parent=stack.at(-1);
    if(words){parent._text+=words;continue;}
    if(close){stack.pop();continue;}
    const n=document.createElement(tag);
    for(const a of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)){
      if(a[1]==='hidden')n.hidden=true;else n.setAttribute(a[1],a[2]??'');
    }
    parent.append(n);stack.push(n);
  }
}});
function setup(touch=false){
  const doc=makeDocument(),win=new EventTarget();
  const create=doc.createElement;doc.createElement=tag=>{const n=create(tag);n.style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};return n;};
  doc.head=doc.createElement('head');doc.body.style=doc.createElement('div').style;doc.documentElement.lang='vi';
  Object.assign(globalThis,{window:win,document:doc,localStorage:makeStorage(),innerWidth:touch?390:1366,innerHeight:touch?844:768,
    matchMedia:q=>({matches:touch?q.includes('coarse'):q.includes('fine')}),getComputedStyle:()=>({getPropertyValue:()=> '0px'}),MutationObserver:class{observe(){}}});
  const game={isTouch:()=>touch,pState:{},dayNight:{clockString:'12:00'}};
  return {doc,game};
}
function tree(el){
  const attributes={};
  for(const k of ['id','className','type','role','hidden','title','aria-label','aria-modal','aria-hidden','aria-pressed','aria-selected','href','viewBox'])
    if(el[k]!==undefined&&el[k]!==''&&el[k]!==false)attributes[k]=k==='href'&&el[k].includes('/assets/')?el[k].slice(el[k].lastIndexOf('/assets/')):el[k];
  return [el.tagName,attributes,el.dataset,el._text,el.children.map(tree)];
}
const digest=el=>createHash('sha256').update(JSON.stringify(tree(el))).digest('hex');

test('PC Home and app DOM match the snapshots taken on hotfix/rel2-live 9b1fc090',async t=>{
  const {doc,game}=setup();
  const {initPhone,openPhone,backPhone,visiblePhoneApps,registerPhoneApp}=await import('../js/phone/registry.js');
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  for(const app of PHONE_APPS)registerPhoneApp({...app,solo:true,unified:true,mount(host){host.append(document.createElement('article'));}});
  initPhone({game});const phone=doc.getElementById('phone');
  assert.equal(openPhone(),true);assert.equal(phone.dataset.phoneLayout,'desktop');
  assert.equal(phone.querySelector('.phoneSections'),null);assert.equal(visiblePhoneApps().length,15);
  const home=digest(phone);openPhone('maps');const maps=digest(phone);
  assert.deepEqual([home,maps],['4895f37e171f1b78d488bb55e0cf14b6ca9646bee5fa20c9fbaee4e14ab47001','41429a53e7a14141283e8b7d73a93f1374a8b1a9a1f892c478fccd7aac8bbe06']);
  assert.equal(backPhone(),true);assert.equal(phone.hidden,false);backPhone();assert.equal(phone.hidden,true);
});

test('the registry dispatches real deep links to their section, retains payloads and returns to each root',async t=>{
  const {doc,game}=setup(true);
  const {initPhone,openPhone,backPhone,registerPhoneApp,notify}=await import('../js/phone/registry.js?touch');
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  initPhone({game});
  const phone=doc.getElementById('phone'),payloads=[];
  const reg=id=>registerPhoneApp({id,title:{vi:id,en:id},icon:'guide',unified:true,solo:true,mount(host,ctx,params){payloads.push([id,params]);host.append(document.createElement('article'));}});
  reg('messages');reg('wallet');reg('quan');reg('quests');reg('maps');
  const tab=()=>phone.querySelector('.phoneSections').children.find(b=>b.getAttribute('aria-selected')==='true').dataset.section;
  openPhone('resident-guide',{step:'controls'});assert.equal(tab(),'quest');assert.deepEqual(payloads.at(-1),['quests',{step:'controls',tab:'resident'}]);
  openPhone('maps',{destination:{x:2,z:3}});assert.equal(tab(),'map');assert.deepEqual(payloads.at(-1)[1].destination,{x:2,z:3});
  notify({app:'messages',title:'test'});phone.querySelector('#phoneBanner').firstChild.onclick();assert.equal(tab(),'contact');
  openPhone('wallet');openPhone('quan');backPhone();assert.equal(payloads.at(-1)[0],'wallet');assert.equal(tab(),'more');
  backPhone();assert.equal(phone.querySelector('#phoneHome').hidden,false);assert.equal(tab(),'more');
  backPhone();assert.equal(phone.hidden,true);
});

test('online wallet shortcuts mount the existing wallet page and the feedback shortcut opens its actual control',async t=>{
  const {doc,game}=setup(true);
  game.net={online:true,hudIdentity:()=>({playerId:'fixture'})};
  const {initPhone,openPhone,backPhone,registerPhoneApp}=await import('../js/phone/registry.js?wallet');
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const pages=[];
  registerPhoneApp({id:'wallet',icon:'wallet',title:{vi:'Ví',en:'Wallet'},solo:true,mount(_host,_ctx,params){pages.push(params.page);}});
  initPhone({game});
  const phone=doc.getElementById('phone');
  for(const page of ['wheel','garage']){
    assert.ok(openPhone(page));assert.equal(pages.at(-1),page);
    assert.equal(phone.querySelector('#phone-section-more').getAttribute('aria-selected'),'true');
    backPhone();assert.equal(phone.querySelector('#phoneHome').hidden,false);
  }
  assert.equal(openPhone('feedback'),false);
  let presses=0;
  const feedback=doc.createElement('button');feedback.id='demoFeedbackButton';feedback.addEventListener('click',()=>presses++);doc.body.append(feedback);
  assert.ok(openPhone('feedback'));assert.equal(presses,1);assert.equal(phone.hidden,true);
  game.net.online=false;
  assert.equal(openPhone('garage'),false);assert.ok(openPhone('feedback'));assert.equal(presses,2);
});
