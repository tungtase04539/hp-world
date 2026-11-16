await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const hooks = await import('../../js/gamehooks.js');
const {installNq} = await import('../../js/nq/index.js');
const flags = await import('../../js/nq/flag.js');
const {vnDay} = await import('../../js/shared/v2/clock.js');

// Host copied from nq15_sync.test.mjs; no other test module is imported.
class Target {
  listeners = new Map();
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type,new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { event.target ??= this; for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event); this['on'+event.type]?.(event); return true; }
  count() { return [...this.listeners.values()].reduce((n,set)=>n+set.size,0); }
}
const descendants = node => [node,...(node.children ?? []).flatMap(descendants)];
function host({tier=1, at=Date.parse('2026-11-20T07:31:00+07:00'), role='alumni', publicHost=false}={}) {
  const old = Object.fromEntries(['window','document','CustomEvent','location'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const win = new Target(), doc = new Target(), drawn = [], toasts = [], frames = [];
  class Element extends Target {
    constructor(tag) { super(); this.tagName=tag.toUpperCase(); this.children=[]; this.style={}; this.dataset={}; this.attributes={}; this.textContent=''; this.value=''; this.width=0; this.height=0; this.className=''; }
    append(...nodes) { for (const node of nodes) { node.parentNode=this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; }
    replaceChildren(...nodes) { for (const node of this.children) node.parentNode=null; this.children=[]; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children=this.parentNode.children.filter(node=>node!==this); this.parentNode=null; }
    setAttribute(key,value) { this.attributes[key]=String(value); if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value); }
    getAttribute(key) { return this.attributes[key] ?? (key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]:null) ?? null; }
    focus() { doc.activeElement=this; }
    closest() { return null; }
    querySelector(selector) { return doc.find(selector,this); }
    getContext() { return this.ctx ??= new Proxy({measureText:s=>({width:[...s].length*12}),fillText:(s)=>drawn.push(s),strokeText:s=>drawn.push(s)}, {get:(target,key)=>key in target?target[key]:key.startsWith('create')?()=>({addColorStop(){}}):()=>{}}); }
  }
  doc.head=new Element('head'); doc.body=new Element('body'); doc.documentElement={lang:'vi'}; doc.defaultView=win;
  doc.createElement=tag=>new Element(tag); doc.activeElement=doc.body;
  doc.find=(selector,root={children:[doc.head,doc.body]})=>descendants(root).find(node=>{
    const named=/\[name=["']?([^\]"']+)/.exec(selector); if(named)return node.name===named[1];
    const data=/\[data-([\w-]+)(?:=["']?([^\]"']+))?/.exec(selector); if(data)return node.getAttribute?.('data-'+data[1])!=null && (!data[2]||node.getAttribute('data-'+data[1])===data[2]);
    return node.tagName?.toLowerCase()===selector;
  }) ?? null;
  doc.querySelector=s=>doc.find(s);
  globalThis.window=win; globalThis.document=doc;
  globalThis.CustomEvent=win.CustomEvent=class { constructor(type,{detail}={}) { this.type=type; this.detail=detail; } };
  globalThis.location=win.location={hostname:publicHost?'example.org':'localhost',search:'?qa=1&nq2011=1'};
  win.__hp={};
  let now=at, adapter=null;
  const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  if(role)storage.setItem('hp3d.nq.role.v1',JSON.stringify({role,...(role!=='guest'?{name:'Nguyễn Văn An',khoa:role==='alumni'?'1990–1993':'2024–2027'}:{}),at}));
  const player=makeHumanoid({shirt:0xffffff,shorts:0x253853,hat:null,backpack:null});
  const game={tier,scene:new THREE.Scene(),player,hooks,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},world:{colliders:[]},net:{nqBoardApi:async()=>({ok:true,data:{enabled:false,entries:[]}}),social:{trust:()=>({caps:{freeSay:true,readFree:true}})}},
    ui:{toast:text=>toasts.push(text)},releaseKeys(){},dismountNow(){this.pState.mounted=null;},
    place(x,z,yaw){Object.assign(this.pState.pos,{x,z});this.pState.yaw=yaw;},
    interior:{get active(){return !!adapter;},transition:async fn=>fn(),adopt:value=>{adapter=value;}}};
  const renderer={toneMapping:0,toneMappingExposure:1,getSize:v=>v.set(640,360),setRenderTarget(){},render(scene){frames.push(scene);}};
  const event=(type,extra={})=>({type,preventDefault(){},stopPropagation(){},...extra});
  const click=node=>{if(!node)throw Error('missing UI control');node.dispatchEvent(event('click'));};
  return {game,win,doc,storage,values,drawn,toasts,frames,THREE,now:()=>now,advance:ms=>now+=ms,setNow:ms=>now=ms,
    get adapter(){return adapter;},render:()=>adapter?.render(renderer),frame:()=>hooks.emit('frame',.016,now/1000,game),
    nodes:()=>descendants(doc.body),click,submit:form=>form.dispatchEvent(event('submit')),
    restore(){player.group.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();});player.blob?.material.dispose();for(const [key,descriptor]of Object.entries(old)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}}
  };
}

const settle = async () => {
  for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve));
};

async function withBoot(t, {search, defaultLoader = false}, run) {
  const h = host(), calls = [], urls = [];
  let api, loads = 0;
  const fetchMock = t.mock.method(globalThis, 'fetch', async input => {
    urls.push(String(input?.url ?? input));
    return new Response(JSON.stringify({enabled: true, entries: []}), {
      status: 200, headers: {'content-type': 'application/json'}
    });
  });
  h.game.net = {
    online: true,
    social: {trust: () => ({caps: {freeSay: true, readFree: true}})},
    nqBoardApi: async (method, body, query) => {
      calls.push({method, body, query});
      if (method === 'GET') return {ok: true, data: {enabled: true, entries: []}};
      return {ok: true, data: {enabled: true, entry: {
        id: String(calls.length), surface: body.surface, kind: body.kind,
        tpl: body.tpl ?? null, text: body.text ?? null,
        sig: body.sig ?? null, khoa: body.khoa ?? null,
        at: h.now(), day: vnDay(h.now())
      }}};
    }
  };
  try {
    const options = {
      win: h.win, doc: h.doc, storage: h.storage, now: h.now,
      THREE, AudioContext: null, search
    };
    if (!defaultLoader) options.loadSync = async () => {
      loads++;
      return import('../../js/nq/board/sync.js');
    };
    api = await installNq(h.game, options);
    await api.ready;
    await settle();
    const f = {h, api, calls, urls, get loads() { return loads; },
      nqFetches: () => urls.filter(url => url.includes('/v1/nq/'))};
    await run(f);
  } finally {
    try { await api?.dispose(); }
    finally { h.restore(); fetchMock.mock.restore(); }
  }
}

async function act(api, id) {
  assert.equal(api.qa.walkTo(id), true);
  assert.equal(await api.qa.act(id), true);
}

async function drive(f, {postWall = true} = {}) {
  assert.equal(await f.api.qa.enter('nq_hanh_lang'), true);
  const link = f.api.state().actions.find(row => row.act === 'cell_link' && row.point.o.to === 'nq_lop_hoc');
  assert.ok(link);
  await act(f.api, link.id);
  await act(f.api, 'write_board');
  const boardForm = f.h.nodes().find(node => node.name === 'board-form');
  assert.ok(boardForm);
  f.h.submit(boardForm);
  await settle();
  f.h.click(f.h.nodes().find(node => node.className.includes('nqBoardClose')));
  await f.api.qa.leave();
  assert.equal(await f.api.qa.enter('nq_hanh_lang'), true);
  await act(f.api, 'wall');
  const wallForm = f.h.nodes().find(node => node.tagName === 'FORM');
  assert.ok(wallForm);
  if (postWall) f.h.submit(wallForm);
  await settle();
  f.h.win.dispatchEvent(new CustomEvent('hp3d:nq', {
    detail: {type: 'gate_enter', via: 'prompt', gate: 'gate'}
  }));
  await settle();
}

function proof(t, f, name, defaultLoader = false) {
  t.diagnostic('NQSYNCOFF proof ' + JSON.stringify({
    case: name, nqBoardApi: f.calls.length, nqFetches: f.nqFetches().length,
    loadSync: defaultLoader ? 'real default (not wrapped)' : f.loads,
    get: f.calls.filter(call => call.method === 'GET').map(call => call.query),
    post: f.calls.filter(call => call.method === 'POST').length
  }));
}

function assertLocalOnly(f, {defaultLoader = false} = {}) {
  assert.equal(f.calls.length, 0, `NQSYNCOFF default boot made ${f.calls.length} nqBoardApi calls`);
  if (!defaultLoader) assert.equal(f.loads, 0, 'NQSYNCOFF default boot loaded sync');
  assert.equal(f.nqFetches().length, 0);
  assert.equal(f.h.values.has('hp3d.nq.sync.v1'), false);
  assert.equal(JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries.length, 1);
  assert.equal(JSON.parse(f.h.values.get('hp3d.nq.wall.v1')).entries.length, 1);
}

test('NQSYNCOFF release 2 default boot syncs board and wall posts', {timeout: 20000}, async t => {
  await withBoot(t, {search: '?nq2011=1'}, async f => {
    await drive(f);
    proof(t, f, 'a');
    assert.equal(f.loads, 1);
    assert.equal(f.calls.filter(call => call.method === 'POST').length, 2);
    assert.equal(f.h.values.has('hp3d.nq.sync.v1'), true);
  });
});

test('NQSYNCOFF release 2 default boot with real loader syncs both surfaces', {timeout: 20000}, async t => {
  await withBoot(t, {search: '?nq2011=1', defaultLoader: true}, async f => {
    await drive(f);
    proof(t, f, 'a2', true);
    assert.equal(f.calls.filter(call => call.method === 'POST').length, 2);
    assert.equal(f.h.values.has('hp3d.nq.sync.v1'), true);
  });
});

test('NQSYNCOFF explicit opt-in loads real sync and posts the board exactly once', {timeout: 20000}, async t => {
  await withBoot(t, {search: '?nq2011=1&nq2011sync=1'}, async f => {
    await drive(f, {postWall: false});
    proof(t, f, 'b');
    assert.equal(f.loads, 1);
    assert.deepEqual(f.calls.filter(call => call.method === 'GET').map(call => call.query).sort(),
      ['?surface=board', '?surface=wall']);
    const posts = f.calls.filter(call => call.method === 'POST');
    assert.equal(posts.length, 1);
    assert.equal(posts[0].body.surface, 'board');
    assert.equal(f.nqFetches().length, 0);
    assert.equal(JSON.parse(f.h.values.get('hp3d.nq.board.v1')).entries.length, 1);
    assert.equal(f.h.values.has('hp3d.nq.sync.v1'), true);
  });
});

test('NQSYNCOFF explicit opt-out keeps board/wall local through real boot', {timeout:20000}, async t => {
  for (const defaultLoader of [false,true]) await withBoot(t,{search:'?nq2011=1&nq2011sync=0',defaultLoader},async f=>{
    await drive(f);assertLocalOnly(f,{defaultLoader});
  });
});

test('NQSYNCOFF release 2 defaults ON and preserves explicit opt-out', {timeout:20000},()=>{
  assert.equal(flags.NQ_SYNC_DEFAULT,true);
  const OFF=[['',false],['?nq2011=1',true],['?nq2011sync=1',false],['?nq2011=1&nq2011sync=0',false],['?nq2011=1&nq2011sync=1&nq2011sync=1',true],['?nq2011=1&nq2011sync=1',true],['?nq2011=0&nq2011sync=1',false],['?nq2011=1&nq2011=0&nq2011sync=1',false]];
  const ON=[['',true],['?nq2011=1',true],['?nq2011sync=1',true],['?nq2011=1&nq2011sync=0',false],['?nq2011=1&nq2011sync=1&nq2011sync=1',true],['?nq2011=1&nq2011sync=1',true],['?nq2011=0&nq2011sync=1',false],['?nq2011=1&nq2011=0&nq2011sync=1',true]];
  for(const [search,expected]of flags.NQ_DEFAULT?ON:OFF)assert.equal(flags.nqSyncEnabled(search),expected,search);
});

test('NQSYNCOFF endpoint literals remain confined to net.js', {timeout: 20000}, () => {
  const hits = [];
  function walk(dir, relative = 'js') {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const name = relative + '/' + entry.name;
      const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      if (entry.isDirectory()) walk(url, name);
      else if (entry.isFile() && fs.readFileSync(url, 'utf8').includes('/v1/nq/')) hits.push(name);
    }
  }
  walk(new URL('../../js/', import.meta.url));
  assert.deepEqual(hits, ['js/net/net.js']);
});

test('NQSYNCOFF flag source pins the client release 2 default ON exactly once', {timeout: 20000}, () => {
  const source = fs.readFileSync(new URL('../../js/nq/flag.js', import.meta.url), 'utf8');
  assert.equal(source.match(/^export const NQ_SYNC_DEFAULT = true;$/gm)?.length, 1);
  assert.equal(source.match(/NQ_SYNC_DEFAULT\s*=/g)?.length, 1);
});
