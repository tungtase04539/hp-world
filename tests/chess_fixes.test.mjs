import test from 'node:test';
import assert from 'node:assert/strict';
import {mountChess} from '../js/ui3/chess.js';
import {newGame,play} from '../js/shared/xiangqi.js';

class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.style={setProperty(){}};this.hidden=false;this.className='';this.classList={add(){},toggle(){}};}
  append(...items){for(const item of items){if(item.parent)item.parent.children=item.parent.children.filter(child=>child!==item);item.parent=this;this.children.push(item);}}
  setAttribute(k,v){this.attrs[k]=String(v);}
  closest(){return null;}
  remove(){}
  focus(){}
  scrollIntoView(){}
  replaceChildren(...items){this.children=items;}
}
function setup(t,game=newGame(),compact=false) {
  const old={document:globalThis.document,matchMedia:globalThis.matchMedia};
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag),createTextNode:text=>({textContent:text}),documentElement:{dataset:{}}};
  globalThis.matchMedia=query=>({matches:compact&&query.startsWith('(max-width:700px)'),addEventListener(){},removeEventListener(){}});
  const host=new Element('main'),calls=[];
  const view=mountChess(host,{phone:{lang:'en',close:()=>calls.push('close')},point:{en:'Table'},options:{npc:true,clock:0,level:1},online:()=>false,act:async action=>{calls.push(action);return {ok:false};},now:()=>10000});
  const update=g=>view.update({game:g,you:0,seat:0,npc:true});update(game);
  const all=(element=host)=>[element,...(element.children||[]).flatMap(e=>all(e))];
  const find=cls=>all().find(e=>e.className?.split(' ').includes(cls));
  const button=text=>all().find(e=>e.tagName==='button'&&e.textContent===text);
  const square=(cls,pos)=>all().find(e=>e.className===cls&&e.dataset.square===String(pos));
  t.after(()=>{view.destroy();Object.assign(globalThis,old);});
  return {view,update,find,button,square,calls,all};
}
const pointer=(type='touch',x=10,y=10,extra={})=>({button:0,pointerType:type,pointerId:1,isPrimary:true,clientX:x,clientY:y,preventDefault(){},...extra});

test('review dismissal survives timestamp-only polling and results can be reopened',t=>{
  const g={...play(newGame(),54,45),winner:'black',reason:'resign'};
  const ui=setup(t,g);ui.button('View moves').onclick();assert.equal(ui.find('xq-result').hidden,true);
  for(let i=1;i<=4;i++)ui.update({...g,serverAt:i*900});
  assert.equal(ui.find('xq-result').hidden,true);
  const reopen=ui.button('Show result');assert.ok(reopen);assert.equal(reopen.hidden,false);reopen.onclick();assert.equal(ui.find('xq-result').hidden,false);
  ui.button('View moves').onclick();ui.update(newGame());assert.equal(reopen.hidden,true);
  ui.update(g);assert.equal(ui.find('xq-result').hidden,false,'another game resets dismissal');
  ui.button('View moves').onclick();ui.update({...g,ply:2,winner:'red'});assert.equal(ui.find('xq-result').hidden,false,'a new result resets dismissal');
});

test('reopening a compact result dismisses the options sheet so its review controls remain reachable',t=>{
  const game={...play(newGame(),54,45),winner:'black',reason:'resign'},ui=setup(t,game,true);
  ui.button('View moves').onclick();assert.equal(ui.find('xq-panels').hidden,false);
  ui.button('Show result').onclick();
  assert.equal(ui.find('xq-panels').hidden,true,'the sheet must not cover the board result');
  assert.equal(ui.find('xq-result').hidden,false);
  ui.button('View moves').onclick();
  for(let i=0;i<4;i++)ui.update({...game,serverAt:900*i});
  assert.equal(ui.find('xq-result').hidden,true);
});

test('all pieces and destinations share the bottom viewer file numbers and rank numbers',t=>{
  const ui=setup(t);
  for(let pos=0;pos<90;pos++){
    const expected=`file ${9-pos%9}, rank ${Math.floor(pos/9)+1}`;
    assert.ok(ui.square('xq-spot',pos).attrs['aria-label'].includes(expected));
    const piece=ui.square('xq-piece',pos);if(piece)assert.ok(piece.attrs['aria-label'].includes(expected));
  }
  assert.deepEqual(ui.all().filter(e=>e.className==='xq-number').filter((e,i)=>i%2===1).map(e=>e.textContent),['9','8','7','6','5','4','3','2','1']);
});

test('touch scroll cannot select or move; small taps, immediate mouse and keyboard remain usable',async t=>{
  const ui=setup(t),pawn=ui.square('xq-piece',54);
  pawn.onpointerdown(pointer());assert.equal(pawn.attrs['aria-pressed'],'false');
  pawn.onpointermove(pointer('touch',10,40));pawn.onpointerup(pointer('touch',10,10));assert.equal(pawn.attrs['aria-pressed'],'false','moving away then back still cancels');
  pawn.onpointerdown(pointer());pawn.onpointerup(pointer('touch',12,12));assert.equal(pawn.attrs['aria-pressed'],'true');
  const target=ui.square('xq-spot',45);target.onpointerdown(pointer());assert.deepEqual(ui.calls,[]);
  target.onpointermove(pointer('touch',10,40));target.onpointercancel(pointer());target.onpointerup(pointer());assert.deepEqual(ui.calls,[]);
  target.onclick({detail:1});assert.deepEqual(ui.calls,[],'compatibility click does not move');
  pawn.onpointerdown(pointer('mouse'));assert.equal(pawn.attrs['aria-pressed'],'false');
  pawn.onclick({detail:0});assert.equal(pawn.attrs['aria-pressed'],'true');
  target.onpointerdown(pointer());target.onpointerup(pointer('touch',12,12));assert.deepEqual(ui.calls,['move']);
  assert.equal(ui.find('xq-log-card').children[1].hidden,true,'an in-flight move does not imply missing legacy history');
  await Promise.resolve();
});

test('legacy and truncated logs disclose missing history rather than claim no captures',t=>{
  const g=play(newGame(),64,1),ui=setup(t,g);
  assert.match(ui.find('xq-captures').textContent,/Captured|No captures/);
  for(const log of [undefined,[],g.moveLog]){
    ui.update({...g,ply:5,moveLog:log});
    assert.equal(ui.find('xq-captures').hidden,true);
    assert.match(ui.find('xq-log-card').children.map(e=>e.textContent||'').join(' '),/since the update/i);
  }
  ui.update(newGame());assert.equal(ui.find('xq-captures').hidden,false);
  assert.equal(ui.button('Close board'),undefined);
  ui.button('End game, leave').onclick();assert.deepEqual(ui.calls,['leave']);
});
