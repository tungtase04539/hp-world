await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

async function loadModule(spec) {
  const url = new URL(spec, import.meta.url);
  try { return await import(url.href); }
  catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return null;
    throw error;
  }
}
const exhibit = await loadModule('../../js/nq/tex/exhibit.js');
const {contentTable, contentText, uiPlain, uiFormat, isUiText} = await import('../../js/shared/ui_text.js');
const fixture = file => JSON.parse(readFileSync(new URL('./fixtures/nq03/' + file + '.json', import.meta.url), 'utf8'));
const rawHistory = fixture('history'), rawPlaques = fixture('plaques');
const history = contentTable(rawHistory, 'content/nq/history.json');
const plaques = contentTable(rawPlaques, 'content/nq/plaques.json');
const EXPECTED_YEARS = [2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2023];
const rows = value => exhibit?.visibleMilestones(value) ?? [];
const entries = (value = history, lang = 'vi') => exhibit?.exhibitEntries(value, plaques.labels, lang) ?? [];
function canvasSpy() {
  const previous = document.createElement, calls = [], canvases = [];
  document.createElement = name => {
    assert.equal(name, 'canvas');
    const canvas = {width:0, height:0};
    const ctx = new Proxy({canvas, measureText: s => ({width:[...s].length * 14}), fillText(text,x,y,maxW) { calls.push({text,x,y,maxW,font:this.font}); }, strokeText() { assert.fail('unexpected stroke'); }}, {
      get(target,key) { if (key in target) return target[key]; if (key === 'createLinearGradient') return () => ({addColorStop(){}}); return () => {}; },
      set(target,key,value) { target[key]=value; return true; }
    });
    canvas.getContext = () => ctx; canvases.push(canvas); return canvas;
  };
  return {calls,canvases,restore(){document.createElement=previous;}};
}

test('NQ03 approved, sourced and signed-off milestones match all twelve fixture years', () => {
  const visible = rows(history);
  assert.deepEqual(visible.map(m => m.year), EXPECTED_YEARS);
});

test('NQ03 filtering rejects unsigned L, empty sources, non-http links and non-boolean approval', () => {
  const signed = rawHistory.milestones[13];
  const cases = [
    {...signed, ownerOk:undefined}, {...signed,ownerOk:'yesterday'}, {...signed,ownerQ:''},
    {...signed,approved:'true'}, {...signed,conf:'X'}, {...signed,sources:[]},
    {...signed,sources:['file:///example.org/a']}, {...signed,sources:[{url:'javascript:alert(1)'}]},
    {...signed,sources:[{href:'https://'}]}, {...signed,sources:null}
  ];
  assert.deepEqual(rows(contentTable(cases, 'content/nq/history.json')), []);
  for (const [source,host] of [
    ['https://www.example.net/path','example.net'], [{url:'http://example.org/test'},'example.org'],
    [{href:'https://example.net/test'},'example.net'], ['https://[2001:db8::1]/test','[2001:db8::1]'],
    [{url:'invalid',href:'https://example.org/test'},'example.org'], [' https:example.net/path ','example.net']
  ]) {
    const value = contentTable([{...signed,sources:[source]}], 'content/nq/history.json');
    assert.equal(rows(value).length, 1);
    const expected=uiFormat(contentText(plaques.labels,'source'), {domain:contentText(contentTable({value:host},'content/nq/history.json'),'value')});
    assert.equal(uiPlain(entries(value)[0].sourceLine),uiPlain(expected));
  }
});

test('NQ03 entries keep content provenance, stable ids, sorting and one pending item', () => {
  for (const lang of ['vi','en']) {
    const list = entries(history,lang);
    assert.equal(list.length,12);
    assert.equal(list.filter(e=>e.pending).length,1);
    assert.equal(list.find(e=>e.year===2023).pending,false);
    assert.ok(list.every(e=>isUiText(e.text)&&isUiText(e.sourceLine)));
    assert.deepEqual(list.map(e=>e.id), rows(history).map(r=>r.id));
    assert.equal(new Set(list.map(e=>e.id)).size,12);
    assert.equal(uiPlain(list[0].text), history.milestones[0].text[lang]);
  }
  const reversed=contentTable({milestones:[...rawHistory.milestones].reverse()},'content/nq/history.json');
  assert.deepEqual(entries(reversed).map(e=>e.id),entries().map(e=>e.id));
  const missing=contentTable([3,1,2].map(n=>({...rawHistory.milestones[0],id:undefined,year:2050+n})), 'content/nq/history.json');
  assert.deepEqual(entries(missing).map(e=>e.id),['y2051_1','y2052_2','y2053_3']);
  const tied=contentTable(['z','a','b'].map(id=>({...rawHistory.milestones[0],id})), 'content/nq/history.json');
  assert.deepEqual(entries(tied).map(e=>e.id),['a','b','z']);
});

test('NQ03 names are approved text only; real base history is checked without a skip', () => {
  assert.deepEqual((exhibit?.visibleNames(plaques)??[]).map(uiPlain), plaques.figures.filter(f=>f.approved===true).map(f=>f.name.vi));
  assert.deepEqual((exhibit?.visibleNames(plaques.figures,'en')??[]).map(uiPlain), plaques.figures.filter(f=>f.approved===true).map(f=>f.name.en));
  const live=contentTable(JSON.parse(readFileSync(new URL('../../content/nq/history.json',import.meta.url),'utf8')),'content/nq/history.json');
  const expected=live.milestones.filter(r=>r.approved===true && r.sources.some(s=>{try{return ['http:','https:'].includes(new URL(typeof s==='string'?s:s.url??s.href).protocol);}catch{return false;}}) && (['H','M'].includes(r.conf)||(r.conf==='L'&&/^\d{4}-\d{2}-\d{2}$/.test(r.ownerOk)&&r.ownerQ)));
  assert.deepEqual(rows(live).map(r=>r.id),expected.sort((a,b)=>a.year-b.year||a.id.localeCompare(b.id)).map(r=>r.id));
});

test('NQ03 atlas draws every visible year and source in VI/EN, never hidden text or names', () => {
  assert.equal(typeof exhibit?.createExhibitAtlas,'function');
  for (const tier of [0,1,2,3]) for (const lang of ['vi','en']) {
    const spy=canvasSpy(); let atlas;
    try {
      const list=entries(history,lang);
      atlas=exhibit.createExhibitAtlas({tier,entries:list,names:exhibit.visibleNames(plaques,lang),dedication:plaques.dedication,strings:plaques.labels,lang});
      assert.equal(spy.canvases.length,1);
      assert.equal(atlas.texture.image.width,tier<2?1024:2048);
      assert.equal(atlas.texture.image.height,atlas.texture.image.width);
      const texts=spy.calls.map(c=>c.text), all=texts.join('');
      assert.ok(texts.every(t=>t===t.normalize('NFC')));
      for (const [index,entry] of list.entries()) {
        const tile=spy.canvases[0].width/4,x=index%4*tile,y=Math.floor(index/4)*tile;
        const local=spy.calls.filter(c=>c.x>=x&&c.x<x+tile&&c.y>=y&&c.y<y+tile).map(c=>c.text);
        assert.equal(local.filter(t=>t.trim()===String(entry.year)).length,1);
        assert.ok(local.join('').includes(uiPlain(entry.sourceLine)));
        assert.ok(local.join('').includes(uiPlain(entry.text)));
      }
      for (const row of rawHistory.milestones.filter(r=>!EXPECTED_YEARS.includes(r.year))) assert.ok(!all.includes(row.text[lang]));
      assert.ok(!all.includes(rawPlaques.figures[2].name[lang]));
      for (const figure of rawPlaques.figures.slice(0,2)) assert.ok(all.includes(figure.name[lang]));
      assert.ok(all.includes(rawPlaques.dedication.text[lang]));
      assert.ok(all.includes(rawPlaques.dedication.signature[lang]));
      assert.equal(all.split(plaques.labels.pending[lang]).length-1,1);
      const uv=Array.from({length:12},(_,i)=>atlas.uv('panel_'+String(i+1).padStart(2,'0')));
      for (const key of ['names','sources','dedication','spare']) uv.push(atlas.uv(key));
      assert.equal(new Set(uv.map(v=>JSON.stringify(v))).size,16);
      assert.ok(uv.every(v=>[v.u0,v.v0,v.u1,v.v1].every(n=>Number.isFinite(n)&&n>=0&&n<=1)));
      let count=0;atlas.texture.addEventListener('dispose',()=>count++);
      atlas.dispose();atlas.dispose();assert.equal(count,1);
    } finally {atlas?.dispose();spy.restore();}
  }
});

test('NQ03 twenty records remain contiguous and lossless across twelve tiles', () => {
  const input=contentTable({milestones:Array.from({length:20},(_,i)=>({...rawHistory.milestones[0],id:'many_'+i,year:2100+i}))},'content/nq/history.json');
  const list=entries(input), groups=exhibit?.panelGroups(list,12)??[];
  assert.equal(groups.length,12);
  assert.deepEqual(groups.flat(),list);
  assert.ok(Math.max(...groups.map(g=>g.length))-Math.min(...groups.map(g=>g.length))<=1);
  const spy=canvasSpy();let atlas;
  try {
    atlas=exhibit.createExhibitAtlas({tier:1,entries:list,names:[],strings:plaques.labels});
    for(const entry of list)assert.equal(spy.calls.filter(c=>c.text.trim()===String(entry.year)).length,1);
    assert.ok(spy.calls.every(c=>c.y>=0 && c.y<1024));
  } finally {atlas?.dispose();spy.restore();}
});

test('NQ03 atlas rejects untagged text and updates reuse the sole canvas', () => {
  const spy=canvasSpy();let atlas;
  try {
    assert.throws(()=>exhibit.createExhibitAtlas({tier:1,entries:[{id:'bad',year:1,text:'raw',sourceLine:'raw'}],names:[],strings:plaques.labels}),TypeError);
    assert.throws(()=>exhibit.createExhibitAtlas({tier:1,entries:[],names:['raw'],strings:plaques.labels}),TypeError);
    assert.throws(()=>exhibit.createExhibitAtlas({tier:1,entries:[],names:[],dedication:{text:'raw'},strings:plaques.labels}),TypeError);
    assert.throws(()=>exhibit.createExhibitAtlas({tier:1,entries:[],names:[],strings:'raw'}),TypeError);
    const before=spy.canvases.length;
    atlas=exhibit.createExhibitAtlas({tier:1,entries:entries(),names:[],strings:plaques.labels});
    const canvas=atlas.texture.image;
    atlas.update({entries:entries(history,'en'),names:exhibit.visibleNames(plaques,'en'),strings:plaques.labels,lang:'en'});
    atlas.update({entries:[],names:[],dedication:null});
    assert.equal(atlas.texture.image,canvas);
    assert.equal(spy.canvases.length,before+1);
    assert.throws(()=>atlas.update({names:['raw']}),TypeError);
  } finally {atlas?.dispose();spy.restore();}
});

test('NQ03 empty tiles stay textless; sources are distinct and fallback labels stay registered', () => {
  const spy=canvasSpy();let atlas;
  try {
    atlas=exhibit.createExhibitAtlas({tier:1,entries:[],names:[]});
    assert.equal(spy.calls.length,0);
    const list=entries();
    atlas.update({entries:list});
    const domainCalls=spy.calls.filter(c=>c.x>=256&&c.x<512&&c.y>=768);
    const all=domainCalls.map(c=>c.text).join('');
    for(const host of ['example.org','example.net'])assert.equal(all.split(host).length-1,1);
    const pending=spy.calls.filter(c=>c.x>=512&&c.x<768&&c.y>=512&&c.y<768).map(c=>c.text).join('');
    const defaults=contentTable(JSON.parse(readFileSync(new URL('../../content/nq/rooms/truyen_thong.json',import.meta.url),'utf8')),'content/nq/rooms/truyen_thong.json').strings;
    assert.ok(pending.includes(defaults.pending.vi));
    assert.equal(spy.calls.filter(c=>c.x<256&&c.y>=768).length,0,'names tile stays plain without approved names');
  }finally{atlas?.dispose();spy.restore();}
});
