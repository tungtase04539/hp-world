await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {host,descend}=await import('./fixtures/nq01/rooms.test.mjs');
const classroom=await import('../../js/nq/rooms/lop_hoc.js');
const tradition=await import('../../js/nq/rooms/truyen_thong.js');
const {createTeacherTalk}=await import('../../js/nq/teachers/talk.js');
const {contentTable,contentText,uiFormat,userText,uiPlain}=await import('../../js/shared/ui_text.js');
const {checkBoardText}=await import('../../js/shared/board_text.js');
const read=name=>JSON.parse(fs.readFileSync(new URL('../../content/nq/'+name+'.json',import.meta.url),'utf8'));

for(const note of ['rollcall','fans','lights','door'])test('NQPOLISH2 item 6: '+note+' dismisses after four seconds, pointer holds it',async()=>{
  const h=host();let at=0;const b=classroom.buildCell({doc:h.doc,win:h.win,storage:null,now:()=>at});await b.ready;
  const table=contentTable(read('rooms/lop_hoc'),'content/nq/rooms/lop_hoc.json');
  const show=()=>note==='rollcall'?b.showText(uiFormat(contentText(table,'strings.rollcall','vi'),{name:userText(checkBoardText('Nguyễn Văn An',{freeSay:true})),khoa:'2024–2027'})):b.handleAction(b.cell.pointsOut.find(p=>p.id===note));
  const dialog=()=>descend(h.body).find(n=>n.dataset.nqClassroom==='1');
  try{
    show();at=3999;b.tick(.01,[]);assert.ok(dialog());at=4000;b.tick(.01,[]);assert.equal(dialog(),undefined);
    show();const d=dialog();d.dispatchEvent({type:'pointerenter'});at+=10000;b.tick(.01,[]);assert.equal(dialog(),d,'hover keeps note readable');
    d.dispatchEvent({type:'pointerleave'});at+=3999;b.tick(.01,[]);assert.ok(dialog());at++;b.tick(.01,[]);assert.equal(dialog(),undefined);
    show();const touch=dialog();touch.dispatchEvent({type:'pointerdown',pointerId:5});touch.dispatchEvent({type:'pointerleave'});at+=5000;b.tick(.01,[]);assert.equal(dialog(),touch,'held finger remains protected after leaving bounds');
    touch.dispatchEvent({type:'pointercancel',pointerId:5});at+=4000;b.tick(.01,[]);assert.equal(dialog(),undefined);
    show();const button=descend(dialog()).find(n=>n.tagName==='BUTTON');assert.equal(button.style.minHeight,'44px');button.onclick();assert.equal(dialog(),undefined);
  }finally{b.dispose();assert.equal(dialog(),undefined);}
});

for(const lang of ['vi','en'])test('NQPOLISH2 item 7: primary, continue, disabled status, close; focus follows DOM '+lang,()=>{
  const h=host({lang}),create=h.doc.createElement;h.doc.activeElement=h.body;
  h.doc.createElement=tag=>{
    const el=create(tag),append=el.append.bind(el);el.focus=()=>h.doc.activeElement=el;
    // Like a browser, moving a connected focused node drops its focus.
    el.append=(...nodes)=>{if(nodes.some(n=>n.parentNode&&descend(n).includes(h.doc.activeElement)))h.doc.activeElement=h.body;append(...nodes);};return el;
  };
  const content=read('teachers');let held=1;
  const flowers={state:()=>({held,day:'2026-11-20',claimDay:'2026-11-20',given:{}}),give:()=>{held=0;return {ok:true};}};
  const talk=createTeacherTalk({document:h.doc,L:p=>p[lang],content,flowers});
  try{
    talk.show({teacherId:'nq_t04'});let buttons=descend(talk.root).filter(n=>n.tagName==='BUTTON');
    assert.deepEqual(buttons.map(n=>n.textContent),[content.ui.give[lang],content.ui.next[lang],content.ui.claimed[lang],content.ui.close[lang]]);
    assert.equal(h.doc.activeElement,buttons[0]);assert.equal(buttons[2].disabled,true);
    const tab=()=>h.doc.dispatchEvent({type:'keydown',key:'Tab',preventDefault(){}});
    tab();assert.equal(h.doc.activeElement,buttons[1]);tab();assert.equal(h.doc.activeElement,buttons[3]);
    buttons[1].focus();buttons[1].dispatchEvent({type:'click'});assert.equal(h.doc.activeElement,buttons[1],'continuing the dialogue keeps keyboard focus');
    buttons[0].dispatchEvent({type:'click'});buttons=descend(talk.root).filter(n=>n.tagName==='BUTTON');
    assert.equal(buttons[0].textContent,content.ui.next[lang]);assert.equal(buttons.at(-1).textContent,content.ui.close[lang]);
    assert.equal(buttons[0].disabled??false,false);
  }finally{talk.dispose();assert.equal(talk.listenerCount,0);}
});

for(const lang of ['vi','en'])test('NQPOLISH2 item 9: names and sources reuse approved reader text '+lang,()=>{
  const history=contentTable(read('history'),'content/nq/history.json'),plaques=contentTable(read('plaques'),'content/nq/plaques.json');
  const b=tradition.buildCell({tier:0,history,plaques,lang});
  try{
    const names=b.entriesFor('view_names'),sources=b.entriesFor('view_sources');
    assert.deepEqual(names.map(e=>uiPlain(e.text)),plaques.figures.filter(f=>f.approved).map(f=>f.name));
    assert.ok(sources.length>0);for(const row of sources){assert.ok(uiPlain(row.text).trim());assert.ok(history.milestones.some(m=>m.approved&&m.sources.some(s=>s.domain===uiPlain(row.text))));}
    assert.equal(new Set(sources.map(e=>uiPlain(e.text).toLowerCase())).size,sources.length);
    b.setHistory(contentTable({milestones:[]},'content/nq/history.json'),contentTable({figures:[]},'content/nq/plaques.json'));
    assert.deepEqual(b.entriesFor('view_names'),[]);assert.deepEqual(b.entriesFor('view_sources'),[]);
  }finally{b.dispose();}
});
