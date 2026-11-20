await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {default:vm}=await import('node:vm');
const {createNoticeScheduler}=await import('../../js/ui/notice-state.js');
const {createNoticeCenter,noticeRewardText,parseNoticeReward}=await import('../../js/ui/notice-center.js');
const {makeDocument}=await import('../net/dom_stub.mjs');
const {uiPlain}=await import('../../js/shared/ui_text.js');

test('NQHUD2 one priority FIFO preserves every unit of a mixed burst, pauses and resumes remaining time',()=>{
  let now=0;const q=createNoticeScheduler({now:()=>now}),seen=[];
  q.push({source:'info1',ms:1000,priority:'info'});assert.equal(q.tick().source,'info1');
  now=100;q.push({source:'reward',reward:{coins:50},ms:1000});q.push({source:'info2',ms:1000});q.push({source:'reward',reward:{xp:20},ms:1000});
  q.push({source:'act1',priority:'activity',ms:1000});q.push({source:'critical1',critical:true,ms:500});q.push({source:'critical2',critical:true,ms:500});q.push({source:'info3',ms:1000});
  assert.equal(q.tick({blocked:true}).source,'critical1');now=600;assert.equal(q.tick({blocked:true}).source,'critical2');now=1100;assert.equal(q.tick({blocked:true}),null);
  now=100000;assert.equal(q.tick({blocked:true}),null);assert.equal(q.snapshot().delivered,2);
  for(let i=0;i<5;i++){const r=q.tick();assert.ok(r);seen.push(r.source);now+=r.remaining;q.tick();}
  assert.deepEqual(seen,['reward','act1','info1','info2','info3']);assert.equal(q.snapshot().accepted,8);assert.equal(q.snapshot().delivered,8);assert.equal(q.snapshot().merged,1);assert.equal(q.snapshot().outstanding,0);
});
test('NQHUD2 has no overflow drop, and critical notices keep FIFO order',()=>{
  let now=0;const q=createNoticeScheduler({now:()=>now});for(let n=0;n<80;n++)q.push({source:String(n),priority:n<3?'critical':'info',ms:1});
  for(let n=0;n<80;n++){assert.equal(q.tick().source,String(n));now++;}assert.equal(q.tick(),null);assert.equal(q.snapshot().delivered,80);
});
test('NQHUD2 a hidden page preserves even a critical notice until it can be seen',()=>{
  let now=0;const q=createNoticeScheduler({now:()=>now});q.push({source:'critical',priority:'critical',ms:1000});q.tick();now=100;
  assert.equal(q.tick({hidden:true}),null);now=100000;assert.equal(q.tick({hidden:true}),null);assert.equal(q.snapshot().delivered,0);
  assert.equal(q.tick().remaining,900);now+=900;assert.equal(q.tick(),null);assert.equal(q.snapshot().delivered,1);
});
test('NQHUD2 rewards stay typed and bilingual and do not absorb descriptive prose',()=>{
  assert.equal(uiPlain(noticeRewardText({coins:50,xp:20},'vi')),'+50 xu · +20 XP');assert.equal(uiPlain(noticeRewardText({coins:50,xp:20},'en')),'+50 coins · +20 XP');
  assert.deepEqual(parseNoticeReward('+50 xu · +20 XP'),{coins:50,xp:20});assert.equal(parseNoticeReward('Finished: +20 XP'),null);
});

function host(setup=()=>{},win={}){
  const doc=makeDocument();for(const id of ['toast','banner']){const n=doc.createElement('aside');n.id=id;n.classList.add('hidden');doc.body.append(n);}
  setup(doc);
  let now=0,serial=0,busy=false;const timers=new Map(),shown=[];
  const later=(fn,ms)=>{timers.set(++serial,{fn,at:now+ms});return serial;},cancel=id=>timers.delete(id);
  const center=createNoticeCenter({doc,win,now:()=>now,later,cancel,blocked:()=>busy,renderIcon:()=>doc.createElement('svg'),onShow:(row,node)=>shown.push({source:row.source,text:node.textContent})});
  const context={document:doc,window:{},icon:()=>doc.createElement('svg'),Event,MutationObserver:class{observe(){}},performance:{now:()=>now},setTimeout:later,clearTimeout:cancel,enqueueHudNotice:(...args)=>center.enqueue(...args)};
  const source=readFileSync(process.env.NQHUD2_UI_SOURCE??new URL('../../js/ui.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,'');
  vm.createContext(context);vm.runInContext(source+';globalThis.api={toast,banner,notice};',context);
  const advance=ms=>{const end=now+ms;for(let n=0;n<1000;n++){const first=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!first||first[1].at>end)break;now=first[1].at;timers.delete(first[0]);first[1].fn();}now=end;};
  return {doc,center,shown,api:context.api,advance,set busy(v){busy=v;center.pump();},visible:()=>['toast','banner'].filter(id=>{const n=doc.getElementById(id);return !n.classList.contains('hidden')&&n.dataset.nqNoticeHeld!=='true';})};
}
test('NQHUD2 public toast/banner share one visible lane; activity deferral loses none (fails on live base)',()=>{
  const h=host();h.api.toast('first',1000);h.api.banner('second',1000);assert.deepEqual(h.visible(),['toast']);
  h.advance(200);h.busy=true;assert.deepEqual(h.visible(),[]);h.advance(10000);assert.equal(h.shown.length,1);
  h.api.toast('critical',500,{priority:'safety'});assert.deepEqual(h.visible(),['toast']);h.advance(500);assert.deepEqual(h.visible(),[]);
  h.busy=false;h.advance(799);assert.deepEqual(h.visible(),['toast']);h.advance(1);assert.deepEqual(h.visible(),['banner']);h.advance(1000);assert.deepEqual(h.visible(),[]);
  assert.equal(h.center.snapshot().delivered,3);h.center.dispose();
});
test('NQHUD2 public reward burst merges across both entry points without replacing another notice',()=>{
  const h=host();h.busy=true;h.api.toast('+50 xu',1000);h.api.banner('+20 XP',1000);for(let n=0;n<12;n++)h.api.toast('message '+n,100);
  h.advance(500);h.busy=false;assert.match(h.doc.getElementById('toast').textContent,/\+50 xu.*\+20 XP/);h.advance(5000);
  assert.equal(h.center.snapshot().accepted,14);assert.equal(h.center.snapshot().delivered,14);assert.equal(h.center.snapshot().outstanding,0);h.center.dispose();
});
test('NQHUD2 owner nodes share the FIFO, pause on reading, and dismiss without dropping queued messages',()=>{
  const h=host(),node=h.doc.createElement('aside');node.textContent='owner';const handle=h.center.enqueueNode(node,{ms:1000,source:'port-kit'});h.api.toast('next',1000);
  h.advance(200);handle.pause(true);h.advance(10000);assert.equal(h.center.snapshot().active.source,'port-kit');handle.pause(false);h.advance(799);assert.equal(h.center.snapshot().active.source,'port-kit');h.advance(1);assert.equal(node.parentNode,null);assert.equal(h.center.snapshot().active.source,'toast');h.advance(1000);assert.equal(h.center.snapshot().outstanding,0);
  const error=h.doc.createElement('aside'),sticky=h.center.enqueueNode(error,{ms:Infinity,priority:'critical'});h.api.banner('waiting',100);h.advance(10000);assert.equal(h.center.snapshot().active.priority,100);sticky.dismiss();h.advance(100);assert.equal(h.center.snapshot().outstanding,0);assert.equal(h.center.snapshot().cancelled,1);h.center.dispose();
});
test('NQHUD2 a persistent update card keeps its remaining turn while the player reads it',()=>{
  const h=host(doc=>{const card=doc.createElement('aside');card.id='updateNotice';doc.body.append(card);}),card=h.doc.getElementById('updateNotice');
  assert.equal(h.center.snapshot().active.source,'updateNotice');h.advance(1000);
  for(const fn of card._listeners.get('focusin'))fn({});h.api.toast('next',500);h.advance(20000);
  assert.equal(h.center.snapshot().active.source,'updateNotice');
  for(const fn of card._listeners.get('focusout'))fn({relatedTarget:null});h.advance(6999);assert.equal(h.center.snapshot().active.source,'updateNotice');
  h.advance(1);assert.equal(card.dataset.nqNoticeHeld,'true');assert.equal(h.center.snapshot().active.source,'toast');h.advance(500);assert.equal(h.center.snapshot().outstanding,0);h.center.dispose();
});
test('NQHUD2 a save-character reminder waits with other owner cards and its original dismissal ends retries',()=>{
  const h=host(doc=>{const card=doc.createElement('aside');card.className='pc-save';doc.body.append(card);doc.querySelectorAll=selector=>doc.body.querySelectorAll(selector);}),card=h.doc.body.querySelector('.pc-save');
  assert.equal(h.center.snapshot().active.source,'save-character');h.advance(1000);h.busy=true;h.advance(20000);assert.equal(card.dataset.nqNoticeHeld,'true');
  h.api.toast('next',500);h.busy=false;assert.equal(h.center.snapshot().active.source,'save-character');h.advance(6999);assert.equal(h.center.snapshot().active.source,'save-character');
  card.hidden=true;h.center.pump();assert.equal(h.center.snapshot().active.source,'toast');h.advance(61000);assert.equal(h.center.snapshot().outstanding,0);assert.equal(h.center.snapshot().accepted,2);h.center.dispose();
});
test('NQHUD2 direct rescue writes and their old hide timer cannot replace or truncate a queued toast',async()=>{
  let mutation;const h=host(()=>{},{MutationObserver:class{constructor(fn){mutation=fn;}observe(){}disconnect(){}}});
  h.api.toast('waiting',1000);const toast=h.doc.getElementById('toast'),rescue=h.doc.createElement('span');rescue.textContent='rescue';rescue.cloneNode=()=>{const n=h.doc.createElement('span');n.textContent=rescue.textContent;return n;};toast.replaceChildren(rescue);
  mutation([{type:'childList',target:toast,addedNodes:[rescue]}]);assert.equal(h.center.snapshot().active.source,'direct-toast');assert.equal(h.shown.at(-1).text,'rescue');
  h.advance(3200);assert.equal(toast.textContent,'waiting');toast.classList.add('hidden');mutation([{type:'attributes',target:toast}]);await Promise.resolve();
  assert.deepEqual(h.visible(),['toast']);h.advance(1000);assert.equal(h.center.snapshot().accepted,2);assert.equal(h.center.snapshot().delivered,2);h.center.dispose();
});
test('NQHUD2 a critical action stays within the native dialog and survives its removal',()=>{
  let dialog;const h=host(doc=>{dialog=doc.createElement('dialog');doc.body.append(dialog);doc.querySelectorAll=selector=>selector==='dialog[open]'&&dialog.parentNode?[dialog]:[];});
  h.api.toast('critical',1000,{priority:'safety'});const toast=h.doc.getElementById('toast');assert.equal(toast.parentNode,dialog);
  h.advance(200);dialog.remove();h.center.pump();assert.equal(toast.parentNode,h.doc.body);assert.equal(toast.textContent,'critical');
  h.advance(799);assert.deepEqual(h.visible(),['toast']);h.advance(1);assert.equal(h.center.snapshot().delivered,1);h.center.dispose();
});
test('NQHUD2 two writes to the retained activity surface preserve both notices and the original action',()=>{
  let mutation,clicked=0;const h=host(doc=>{const create=doc.createElement;doc.createElement=tag=>{const n=create(tag),matches=n.matches.bind(n);n.matches=selector=>selector==='button,a'?['BUTTON','A'].includes(n.tagName):matches(selector);n.cloneNode=()=>{const copy=doc.createElement(tag);copy.textContent=n.textContent;return copy;};return n;};},{MutationObserver:class{constructor(fn){mutation=fn;}observe(){}disconnect(){}}});
  const node=h.doc.createElement('div');node.className='m4-toast';h.doc.body.append(node);
  const text=value=>({nodeType:3,textContent:value,cloneNode:()=>text(value)}),first=text('first'),second=text('second'),button=h.doc.createElement('button');button.textContent='route';button.click=()=>clicked++;
  node.replaceChildren(second,button);mutation([{type:'childList',target:node,addedNodes:[first]},{type:'childList',target:node,addedNodes:[second]},{type:'childList',target:node,addedNodes:[button]}]);
  assert.equal(h.shown.at(-1).text,'first');assert.equal(node.dataset.nqNoticeHeld,'true');h.advance(4000);assert.equal(h.shown.at(-1).text,'secondroute');
  const active=h.doc.body.children.find(n=>n.dataset.nqNoticeHeld==='false'&&n.className==='u3-toast');active.children[1].onclick({preventDefault(){}});
  assert.equal(clicked,1);assert.equal(h.center.snapshot().accepted,2);assert.equal(h.center.snapshot().delivered,1);assert.equal(h.center.snapshot().cancelled,1);h.center.dispose();
});
