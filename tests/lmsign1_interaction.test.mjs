await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const exists=fs.existsSync(new URL('../js/lm/place_signs.js',import.meta.url));
const api=exists?await import('../js/lm/place_signs.js'):null;

test('LMSIGN1 regression: main delegates sign interaction without changing line pins',()=>{
  const main=read('js/main.js');assert.match(main,/installPlaceSigns\(gameCtx/,'entrance signs must install through the actual game context');
  assert.match(main,/signs\.filter\(s => !s\.placeSign\)/);assert.equal(main.split('\n').length-1,1798);
});

test('a screen tap is distinct from camera drag, long press, cancel and multitouch',()=>{
  assert.ok(api,'the entrance interaction API must exist');
  const start={id:1,x:40,y:90,time:100};
  assert.equal(api.isSignTap(start,{id:1,x:43,y:94,time:200}),true);
  for(const end of [{id:2,x:40,y:90,time:200},{id:1,x:48,y:90,time:200},{id:1,x:40,y:90,time:551},{id:1,x:40,y:90,time:99}])assert.equal(api.isSignTap(start,end),false);
  for(const s of [null,{...start,moved:true},{...start,multi:true}])assert.equal(api.isSignTap(s,{id:1,x:40,y:90,time:200}),false);
});

test('the reader registers a blocking modal and restores button focus without text entry',async()=>{
  assert.ok(api,'the entrance interaction API must exist');
  const {createPlaceCard}=await import('../js/ui/place_card.js');
  const events=[];let modal;const doc={activeElement:{tagName:'BUTTON',focus(){events.push('restore');}},createElement(tag){return {tagName:tag.toUpperCase(),children:[],attrs:{},listeners:{},open:false,append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.listeners[k]=v;},showModal(){this.open=true;},close(){this.open=false;},focus(){events.push('focus '+this.tagName);},remove(){}};}};doc.body=doc.createElement('body');
  const game={releaseKeys(){events.push('release');},ui:{registerModal(m){modal=m;return()=>events.push('unregister');}}};
  const card=createPlaceCard(game,doc);assert.equal(modal.blocking,true);assert.equal(card.open('opera'),true);assert.equal(modal.isOpen(),true);
  assert.equal(card.dialog.attrs.role,'dialog');assert.equal(card.dialog.attrs['aria-modal'],'true');assert.equal(card.dialog.lang,'vi');assert.equal(card.dialog.children[0].tagName,'BUTTON');
  assert.ok(card.dialog.children[1].children.some(n=>n.tagName==='UL'));assert.equal(events.at(-1),'focus BUTTON');
  card.close();assert.equal(modal.isOpen(),false);assert.equal(events.at(-1),'restore');assert.equal(card.open('no-such-place'),false);card.dispose();assert.ok(events.includes('unregister'));
});
