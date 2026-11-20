await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createInfoPeekState,createInfoPeek}=await import('../../js/nq/ui/info-peek.js');
const {makeDocument}=await import('../net/dom_stub.mjs');
const {default:vm}=await import('node:vm');
const {readFileSync}=await import('node:fs');
const text=await import('../../js/shared/ui_text.js');
const calmState=await import('../../js/nq/ui/calm-state.js');
test('NQHUD2 meaningful value changes expand for four seconds; ticking clock and distance are excluded',()=>{
  let now=0;const s=createInfoPeekState({now:()=>now});assert.equal(s.tick([10,'step1','gather']),false);
  assert.equal(s.tick([60,'step1','gather']),true);now=3999;assert.equal(s.tick([60,'step1','gather']),true);now=4000;assert.equal(s.tick([60,'step1','gather']),false);
  assert.equal(s.tick([60,'step2','gather']),true);now+=4000;assert.equal(s.tick([60,'step2','gather']),false);assert.equal(s.tick([60,'step2','flag']),true);
});
test('NQHUD2 pending meaningful changes defer behind activity/chat/hub; leaving campus clears pending',()=>{
  let now=0;const s=createInfoPeekState({now:()=>now});s.tick([1]);assert.equal(s.tick([2],{blocked:true}),false);now=100000;assert.equal(s.tick([2],{blocked:true}),false);assert.equal(s.tick([2]),true);
  s.hover(true);assert.equal(s.tick([2],{blocked:true}),false);now+=5000;assert.equal(s.tick([2]),false);
  s.tick([3],{enabled:false});assert.equal(s.tick([3]),false);s.hover(true);assert.equal(s.tick([3]),true);s.hover(false);assert.equal(s.tick([3]),false);
});
test('NQHUD2 passive DOM takes no focus, keeps live source nodes, and pointer hover is PC only',()=>{
  const doc=makeDocument(),button=doc.createElement('button'),money=doc.createElement('span');money.textContent='10';money.cloneNode=()=>{const n=doc.createElement('span');n.textContent=money.textContent;return n;};doc.body.append(button,money);doc.activeElement=button;
  doc.querySelector=s=>s.includes('money')?money:null;let now=0,blocked=false;
  const p=createInfoPeek({doc,win:{matchMedia:()=>({matches:true})},button,enabled:()=>true,blocked:()=>blocked,now:()=>now});
  p.tick();const root=doc.body.children.find(n=>Object.hasOwn(n.dataset,'nqInfoPeek'));assert.equal(root.hidden,true);money.textContent='60';p.tick();assert.equal(root.hidden,false);assert.equal(root.textContent,'60');assert.equal(doc.activeElement,button);assert.equal(money.parentNode,doc.body);
  now=4000;p.tick();assert.equal(root.hidden,true);for(const fn of button._listeners.get('pointerenter'))fn({pointerType:'touch'});assert.equal(root.hidden,true);for(const fn of button._listeners.get('pointerenter'))fn({pointerType:'mouse'});assert.equal(root.hidden,false);
  blocked=true;p.tick();assert.equal(root.hidden,true);p.dispose();assert.equal(root.parentNode,null);
});
test('NQHUD2 the actual campus HUD expands its information on a money change (fails on live base)',()=>{
  const doc=makeDocument(),money=doc.createElement('span'),win=new EventTarget();win.CustomEvent=CustomEvent;
  money.textContent='10';money.cloneNode=()=>{const n=doc.createElement('span');n.textContent=money.textContent;return n;};doc.body.append(money);doc.querySelector=s=>s.includes('money')?money:null;
  const context={...text,...calmState,createInfoPeek,copy:JSON.parse(readFileSync(new URL('../../content/nq/calm_hud.json',import.meta.url))),names:JSON.parse(readFileSync(new URL('../../content/nq/namesakes.json',import.meta.url)))};
  const source=readFileSync(process.env.NQHUD2_CALM_SOURCE??new URL('../../js/nq/ui/calm.js',import.meta.url),'utf8').replace(/^import .*;[^\n]*\n/gm,'').replace(/export /g,'');
  vm.createContext(context);vm.runInContext(source+';globalThis.create=createCalmHud;',context);
  const hud=context.create({doc,win,lang:()=> 'vi',game:{pState:{}},inside:()=>true,indoor:()=>false,rows:()=>({}),context:()=>[],closePeers(){},details:()=>[],roomRows:()=>[]});
  hud.tick();money.textContent='60';hud.tick();const peek=doc.body.children.find(n=>Object.hasOwn(n.dataset,'nqInfoPeek'));assert.ok(peek,'passive information is installed in the live HUD');assert.equal(peek.hidden,false);hud.dispose();
});
